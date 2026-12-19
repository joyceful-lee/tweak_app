import { useRef, useState, type FormEvent } from "react";
import { api, errorMessage } from "../api";
import type { Dish, PhotoPositions, RecipeBody, Version } from "../types";
import { ErrorNotice, Modal } from "./UI";
import { Photos } from "./Photos";
export function OrderedLines({
  label,
  values,
  onChange,
}: {
  label: string;
  values: string[];
  onChange: (values: string[]) => void;
}) {
  function move(index: number, offset: number) {
    const copy = [...values];
    [copy[index], copy[index + offset]] = [copy[index + offset], copy[index]];
    onChange(copy);
  }
  return (
    <fieldset>
      <legend>{label}</legend>
      {values.map((value, index) => (
        <div className="line-editor" key={index}>
          <span className="line-number">{index + 1}</span>
          <input
            aria-label={`${label} ${index + 1}`}
            value={value}
            onChange={(e) =>
              onChange(values.map((v, i) => (i === index ? e.target.value : v)))
            }
          />
          <button
            type="button"
            aria-label={`Move ${label.toLowerCase()} ${index + 1} up`}
            disabled={index === 0}
            onClick={() => move(index, -1)}
          >
            ↑
          </button>
          <button
            type="button"
            aria-label={`Move ${label.toLowerCase()} ${index + 1} down`}
            disabled={index === values.length - 1}
            onClick={() => move(index, 1)}
          >
            ↓
          </button>
          <button
            type="button"
            aria-label={`Remove ${label.toLowerCase()} ${index + 1}`}
            disabled={values.length === 1}
            onClick={() => onChange(values.filter((_, i) => i !== index))}
          >
            ×
          </button>
        </div>
      ))}
      <button
        type="button"
        className="text-button"
        onClick={() => onChange([...values, ""])}
      >
        + Add {label === "Ingredients" ? "ingredient" : "step"}
      </button>
    </fieldset>
  );
}
export function RecipeEditor({
  dish,
  version,
  fork = false,
  onClose,
  onSaved,
}: {
  dish?: Dish;
  version?: Version;
  fork?: boolean;
  onClose: () => void;
  onSaved: () => Promise<void>;
}) {
  const [name, setName] = useState(dish?.name || ""),
    [description, setDescription] = useState(dish?.description || ""),
    [ingredients, setIngredients] = useState(
      version?.ingredients.length ? version.ingredients : [""],
    ),
    [directions, setDirections] = useState(
      version?.directions.length ? version.directions : [""],
    ),
    [notes, setNotes] = useState(version?.notes || ""),
    [tags, setTags] = useState(version?.tags.join(", ") || ""),
    [paths, setPaths] = useState(version?.photo_paths || []),
    [positions, setPositions] = useState<PhotoPositions>(
      version?.photo_positions || {},
    ),
    [busy, setBusy] = useState(false),
    [uploading, setUploading] = useState(false),
    [error, setError] = useState("");
  const uploaded = useRef<string[]>([]);
  async function cleanup(keep: string[] = []) {
    await Promise.all(
      uploaded.current
        .filter((id) => !keep.includes(id))
        .map((id) => api(`photos/${id}`, "DELETE").catch(() => {})),
    );
  }
  function close() {
    if (!busy && !uploading) void cleanup().finally(onClose);
  }
  async function save(event: FormEvent) {
    event.preventDefault();
    if (uploading || busy) return;
    setBusy(true);
    setError("");
    try {
      const body: RecipeBody = {
        ingredients: ingredients.map((s) => s.trim()).filter(Boolean),
        directions: directions.map((s) => s.trim()).filter(Boolean),
        notes,
        tags: tags
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
        photo_paths: paths,
        photo_positions: Object.fromEntries(
          paths.filter((id) => positions[id]).map((id) => [id, positions[id]]),
        ),
      };
      if (!body.ingredients.length || !body.directions.length)
        throw new Error("Add at least one ingredient and one direction.");
      if (!dish) {
        await api("dishes", "POST", {
          ...body,
          name,
          description,
          status: "in_testing",
        });
      } else if (fork && version) {
        await api(`dishes/${dish.id}/versions`, "POST", {
          ...body,
          base_version_id: version.id,
        });
      } else if (version) {
        await api(`versions/${version.id}`, "PATCH", body);
      }
      await cleanup(paths);
      uploaded.current = [];
      await onSaved().finally(onClose);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={
        !dish
          ? "New recipe"
          : fork
            ? "Create a new version"
            : `Edit version ${version?.version_number}`
      }
      onClose={close}
    >
      <form onSubmit={save}>
        {!dish && (
          <>
            <label>
              Recipe name
              <input
                value={name}
                maxLength={300}
                onChange={(e) => setName(e.target.value)}
                required
                autoFocus
              />
            </label>
            <label>
              Description
              <textarea
                value={description}
                onChange={(e) => setDescription(e.target.value)}
              />
            </label>
          </>
        )}
        <OrderedLines
          label="Ingredients"
          values={ingredients}
          onChange={setIngredients}
        />
        <OrderedLines
          label="Directions"
          values={directions}
          onChange={setDirections}
        />
        <label>
          Tags <span className="muted">(separate with commas)</span>
          <input value={tags} onChange={(e) => setTags(e.target.value)} />
        </label>
        <label>
          Testing notes
          <textarea
            rows={4}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Describe the results and any changes you want to try."
          />
        </label>
        <Photos
          paths={paths}
          onChange={setPaths}
          onUploaded={(id) => uploaded.current.push(id)}
          onBusyChange={setUploading}
          positions={positions}
          onPositionsChange={setPositions}
        />
        <ErrorNotice message={error} />
        <div className="actions modal-actions">
          <button type="button" disabled={busy || uploading} onClick={close}>
            Cancel
          </button>
          <button className="primary" disabled={busy || uploading}>
            {busy ? "Saving…" : fork ? "Save new version" : "Save recipe"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
