import { useState, type FormEvent } from "react";
import { api, errorMessage } from "../api";
import type { Note } from "../types";
import { ConfirmButton, ErrorNotice, Modal } from "./UI";
export function Notebook({
  notes,
  refresh,
}: {
  notes: Note[];
  refresh: () => Promise<void>;
}) {
  const [search, setSearch] = useState(""),
    [editing, setEditing] = useState<Note | true | null>(null);
  const filtered = notes.filter((n) =>
    `${n.title} ${n.content} ${n.tags.join(" ")}`
      .toLowerCase()
      .includes(search.toLowerCase()),
  );
  return (
    <>
      <div className="page-heading">
        <div>
          <span className="eyebrow">THOUGHTS FROM THE KITCHEN</span>
          <h1>Your notebook</h1>
          <p className="muted">
            Ideas, substitutions, and small discoveries worth keeping.
          </p>
        </div>
        <button className="primary" onClick={() => setEditing(true)}>
          + New note
        </button>
      </div>
      <label className="search">
        <span className="sr-only">Search notes</span>
        <input
          type="search"
          value={search}
          placeholder="Find a note…"
          onChange={(e) => setSearch(e.target.value)}
        />
      </label>
      <div className="note-grid">
        {filtered.map((n) => (
          <button
            className="note-card"
            key={n.id}
            onClick={() => setEditing(n)}
          >
            <span className="eyebrow">
              {new Date(n.created_at).toLocaleDateString()}
            </span>
            <h2>{n.title || "Untitled note"}</h2>
            <p className="pre-wrap">{n.content.slice(0, 240)}</p>
            <div className="tags">
              {n.tags.map((t) => (
                <span key={t}>{t}</span>
              ))}
            </div>
          </button>
        ))}
      </div>
      {!filtered.length && (
        <div className="empty">
          <h2>
            {notes.length ? "No matching notes" : "Make room for a good idea"}
          </h2>
          <p>Your kitchen notes will live here.</p>
        </div>
      )}
      {editing && (
        <NoteEditor
          note={editing === true ? undefined : editing}
          onClose={() => setEditing(null)}
          refresh={refresh}
        />
      )}
    </>
  );
}
function NoteEditor({
  note,
  onClose,
  refresh,
}: {
  note?: Note;
  onClose: () => void;
  refresh: () => Promise<void>;
}) {
  const [title, setTitle] = useState(note?.title || ""),
    [content, setContent] = useState(note?.content || ""),
    [tags, setTags] = useState(note?.tags.join(", ") || ""),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false);
  async function save(event: FormEvent) {
    event.preventDefault();
    setBusy(true);
    try {
      await api(note ? `notes/${note.id}` : "notes", note ? "PATCH" : "POST", {
        title,
        content,
        tags: tags
          .split(",")
          .map((t) => t.trim())
          .filter(Boolean),
      });
      await refresh().finally(onClose);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
    }
  }
  return (
    <Modal
      title={note ? "Edit note" : "New note"}
      onClose={() => !busy && onClose()}
    >
      <form onSubmit={save}>
        <label>
          Title
          <input
            value={title}
            maxLength={500}
            onChange={(e) => setTitle(e.target.value)}
            autoFocus
          />
        </label>
        <label>
          Your notes
          <textarea
            rows={12}
            value={content}
            maxLength={100000}
            onChange={(e) => setContent(e.target.value)}
            required
          />
        </label>
        <label>
          Tags (separate with commas)
          <input value={tags} onChange={(e) => setTags(e.target.value)} />
        </label>
        <ErrorNotice message={error} />
        <div className="actions modal-actions">
          {note && (
            <ConfirmButton
              onConfirm={async () => {
                await api(`notes/${note.id}`, "DELETE");
                await refresh();
                onClose();
              }}
            >
              Delete note
            </ConfirmButton>
          )}
          <button type="button" onClick={onClose} disabled={busy}>
            Cancel
          </button>
          <button className="primary" disabled={busy}>
            {busy ? "Saving…" : "Save note"}
          </button>
        </div>
      </form>
    </Modal>
  );
}
