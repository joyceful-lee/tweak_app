import { useEffect, useState } from "react";
import { api, errorMessage } from "../api";
import type { Dish, Version } from "../types";
import { statusNames } from "../types";
import { ConfirmButton, ErrorNotice, Modal } from "./UI";
import { RecipeEditor } from "./RecipeEditor";
import { Photo } from "./Photos";
import { exportPdf, recipeText, saveFile } from "../exports";
import { recipeIcon } from "../recipe-icon";
import { MaterialIcon } from "./MaterialIcon";
export function Recipes({
  dishes,
  refresh,
}: {
  dishes: Dish[];
  refresh: () => Promise<void>;
}) {
  const [search, setSearch] = useState(""),
    [status, setStatus] = useState(""),
    [selected, setSelected] = useState<Dish | null>(null),
    [creating, setCreating] = useState(false);
  const filtered = dishes.filter(
    (d) =>
      (!status || d.status === status) &&
      `${d.name} ${d.description} ${d.best?.tags.join(" ") || ""}`
        .toLowerCase()
        .includes(search.toLowerCase()),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <h1>Recipes</h1>
        </div>
        <button className="primary" onClick={() => setCreating(true)}>
          + New recipe
        </button>
      </div>
      <div className="filters">
        <label className="search">
          <span className="sr-only">Search recipes or tags</span>
          <input
            type="search"
            placeholder="Search recipes or tags…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </label>
        <label>
          <span className="sr-only">Filter by status</span>
          <select value={status} onChange={(e) => setStatus(e.target.value)}>
            <option value="">All recipes</option>
            {Object.entries(statusNames).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <span className="muted">{filtered.length} recipes</span>
      </div>
      {filtered.length ? (
        <div className="recipe-grid">
          {filtered.map((d) => (
            <button
              className="recipe-card"
              key={d.id}
              onClick={() => setSelected(d)}
            >
              <div
                className={`recipe-cover ${d.best?.photo_paths?.length ? "has-photo" : ""}`}
              >
                {d.best?.photo_paths?.length ? (
                  <Photo
                    id={d.best.photo_paths[0]}
                    linked={false}
                    position={d.best.photo_positions?.[d.best.photo_paths[0]]}
                  />
                ) : (
                  <span className="recipe-placeholder" aria-hidden="true">
                    <MaterialIcon name={recipeIcon(d)} />
                  </span>
                )}
                <span className="status-badge">
                  {statusNames[d.status] || d.status}
                </span>
              </div>
              <div className="recipe-card-body">
                <h2>{d.name}</h2>
                {d.description && <p>{d.description}</p>}
                <div className="tags">
                  {d.best?.tags.slice(0, 3).map((t) => (
                    <span key={t}>{t}</span>
                  ))}
                </div>
                <footer>
                  <span>
                    {d.best
                      ? `★ Best: version ${d.best.version_number}`
                      : "No best version selected"}
                  </span>
                  <span aria-hidden="true">↗</span>
                </footer>
              </div>
            </button>
          ))}
        </div>
      ) : (
        <div className="empty">
          <span aria-hidden="true">
            <MaterialIcon name="restaurant" />
          </span>
          <h2>{dishes.length ? "No recipes match" : "No recipes yet"}</h2>
          <p>
            {dishes.length
              ? "Try another search or filter."
              : "Add your first recipe, or restore your imported recipes in Settings."}
          </p>
          <button onClick={() => setCreating(true)}>Add a recipe</button>
        </div>
      )}
      {creating && (
        <RecipeEditor onClose={() => setCreating(false)} onSaved={refresh} />
      )}{" "}
      {selected && (
        <RecipeDetail
          dish={dishes.find((d) => d.id === selected.id) || selected}
          onClose={() => setSelected(null)}
          refresh={refresh}
        />
      )}
    </>
  );
}
function RecipeDetail({
  dish,
  onClose,
  refresh,
}: {
  dish: Dish;
  onClose: () => void;
  refresh: () => Promise<void>;
}) {
  const [versions, setVersions] = useState<Version[]>([]),
    [active, setActive] = useState(""),
    [editing, setEditing] = useState<"edit" | "fork" | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [busy, setBusy] = useState(false),
    [compare, setCompare] = useState("");
  const version = versions.find((v) => v.id === active),
    comparison = versions.find((v) => v.id === compare);
  async function reload() {
    const next = await api<Version[]>(`dishes/${dish.id}/versions`);
    setVersions(next);
    setActive((current) =>
      next.some((v) => v.id === current)
        ? current
        : dish.best_version || next.at(-1)?.id || "",
    );
    await refresh();
  }
  useEffect(() => {
    let alive = true;
    void api<Version[]>(`dishes/${dish.id}/versions`)
      .then((next) => {
        if (alive) {
          setVersions(next);
          setActive(dish.best_version || next.at(-1)?.id || "");
        }
      })
      .catch((e) => {
        if (alive) setError(errorMessage(e));
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [dish.id, dish.best_version]);
  async function action(work: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await work();
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal title={dish.name} onClose={onClose}>
      <p className="muted">{dish.description}</p>
      <ErrorNotice message={error} />
      <div className="actions">
        <label>
          Status
          <select
            value={dish.status}
            disabled={busy}
            onChange={(e) =>
              void action(async () => {
                await api(`dishes/${dish.id}`, "PATCH", {
                  status: e.target.value,
                });
                await refresh();
              })
            }
          >
            {Object.entries(statusNames).map(([key, label]) => (
              <option key={key} value={key}>
                {label}
              </option>
            ))}
          </select>
        </label>
        <label>
          Version
          <select value={active} onChange={(e) => setActive(e.target.value)}>
            {versions.map((v) => (
              <option key={v.id} value={v.id}>
                Version {v.version_number}
                {v.id === dish.best_version ? " ★ Best" : ""}
              </option>
            ))}
          </select>
        </label>
      </div>
      {loading && <p role="status">Loading versions…</p>}
      {version ? (
        <>
          <div className="version-heading">
            <div>
              <span className="eyebrow">VERSION {version.version_number}</span>
              <p className="muted">
                {new Date(version.created_at).toLocaleDateString()}
              </p>
            </div>
            <div className="actions">
              <button disabled={busy} onClick={() => setEditing("edit")}>
                Edit
              </button>
              <button
                className="primary"
                disabled={busy}
                onClick={() => setEditing("fork")}
              >
                + New version
              </button>
              <button
                disabled={busy || dish.best_version === version.id}
                onClick={() =>
                  void action(async () => {
                    await api(`dishes/${dish.id}/best`, "PATCH", {
                      version_id: version.id,
                    });
                    await refresh();
                  })
                }
              >
                {dish.best_version === version.id
                  ? "★ Best version"
                  : "☆ Make best"}
              </button>
            </div>
          </div>
          <div className="recipe-content">
            <section>
              <h3>Ingredients</h3>
              <ul>
                {version.ingredients.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ul>
            </section>
            <section>
              <h3>Directions</h3>
              <ol>
                {version.directions.map((s, i) => (
                  <li key={i}>{s}</li>
                ))}
              </ol>
            </section>
          </div>
          <div className="tags">
            {version.tags.map((t) => (
              <span key={t}>{t}</span>
            ))}
          </div>
          {version.notes && (
            <section className="testing-notes">
              <h3>Testing notes</h3>
              <p className="pre-wrap">{version.notes}</p>
            </section>
          )}
          <div className="photos">
            {version.photo_paths.map((id) => (
              <div className="photo" key={id}>
                <Photo id={id} position={version.photo_positions?.[id]} />
              </div>
            ))}
          </div>
          {versions.length > 1 && (
            <section>
              <label>
                Compare with
                <select
                  value={compare}
                  onChange={(e) => setCompare(e.target.value)}
                >
                  <option value="">Choose a version</option>
                  {versions
                    .filter((v) => v.id !== active)
                    .map((v) => (
                      <option key={v.id} value={v.id}>
                        Version {v.version_number}
                      </option>
                    ))}
                </select>
              </label>
              {comparison && (
                <div className="comparison">
                  <h3>
                    Changes from version {comparison.version_number} to{" "}
                    {version.version_number}
                  </h3>
                  {(
                    ["ingredients", "directions", "notes", "tags"] as const
                  ).map((key) => {
                    const previous = Array.isArray(comparison[key])
                      ? (comparison[key] as string[]).join("\n")
                      : (comparison[key] as string);
                    const current = Array.isArray(version[key])
                      ? (version[key] as string[]).join("\n")
                      : (version[key] as string);
                    return previous === current ? null : (
                      <section key={key}>
                        <h4>{key}</h4>
                        <div className="comparison-columns">
                          <div>
                            <small>Before</small>
                            <p className="pre-wrap">{previous || "(empty)"}</p>
                          </div>
                          <div>
                            <small>After</small>
                            <p className="pre-wrap">{current || "(empty)"}</p>
                          </div>
                        </div>
                      </section>
                    );
                  })}
                  {JSON.stringify(comparison.photo_paths) !==
                    JSON.stringify(version.photo_paths) && (
                    <p>Photo selection changed.</p>
                  )}
                </div>
              )}
            </section>
          )}
          <div className="actions export-actions">
            <button
              disabled={busy}
              onClick={() =>
                void action(() =>
                  saveFile(
                    `${dish.name}-v${version.version_number}.txt`,
                    recipeText(dish, version),
                  ),
                )
              }
            >
              Export text
            </button>
            <button
              disabled={busy}
              onClick={() => void action(() => exportPdf(dish, version))}
            >
              Export PDF
            </button>
            <ConfirmButton
              onConfirm={async () => {
                await api(`versions/${version.id}`, "DELETE");
                await reload();
              }}
            >
              Delete version
            </ConfirmButton>
          </div>
        </>
      ) : (
        !loading && (
          <p>
            This recipe has no versions. You can delete the empty recipe and add
            it again.
          </p>
        )
      )}
      <div className="actions modal-actions">
        <ConfirmButton
          onConfirm={async () => {
            await api(`dishes/${dish.id}`, "DELETE");
            await refresh();
            onClose();
          }}
        >
          Delete recipe
        </ConfirmButton>
        <button onClick={onClose}>Done</button>
      </div>
      {editing && version && (
        <RecipeEditor
          dish={dish}
          version={version}
          fork={editing === "fork"}
          onClose={() => setEditing(null)}
          onSaved={reload}
        />
      )}
    </Modal>
  );
}
