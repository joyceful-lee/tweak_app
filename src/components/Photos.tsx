import { useEffect, useState } from "react";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { errorMessage, native, photoSource, uploadPhoto } from "../api";
import { ErrorNotice } from "./UI";
export function Photo({ id, linked = true }: { id: string; linked?: boolean }) {
  const [source, setSource] = useState(""),
    [error, setError] = useState(false);
  useEffect(() => {
    let alive = true;
    void photoSource(id)
      .then((value) => {
        if (alive) setSource(value);
      })
      .catch(() => {
        if (alive) setError(true);
      });
    return () => {
      alive = false;
    };
  }, [id]);
  return error ? (
    <span className="photo-error">Photo unavailable</span>
  ) : source ? (
    linked ? (
      <a href={source} target="_blank" rel="noreferrer">
        <img
          src={source}
          alt="Recipe photo"
          loading="lazy"
          onError={() => setError(true)}
        />
      </a>
    ) : (
      <img
        src={source}
        alt="Recipe photo"
        loading="lazy"
        onError={() => setError(true)}
      />
    )
  ) : (
    <span className="photo-error">Loading photo…</span>
  );
}
export function Photos({
  paths,
  onChange,
  onUploaded,
  onBusyChange,
}: {
  paths: string[];
  onChange: (paths: string[]) => void;
  onUploaded: (id: string) => void;
  onBusyChange: (busy: boolean) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function upload(file: Blob) {
    setError("");
    setBusy(true);
    onBusyChange(true);
    try {
      if (paths.length >= 10)
        throw new Error("Each version can have up to 10 photos.");
      const id = await uploadPhoto(file);
      onUploaded(id);
      onChange([...paths, id]);
    } catch (e) {
      setError(errorMessage(e));
    } finally {
      setBusy(false);
      onBusyChange(false);
    }
  }
  async function capture(source = CameraSource.Camera) {
    setError("");
    try {
      const photo = await Camera.getPhoto({
        quality: 85,
        width: 1600,
        height: 1600,
        resultType: CameraResultType.Uri,
        source,
      });
      if (!photo.webPath) throw new Error("No photo was returned.");
      await upload(await fetch(photo.webPath).then((r) => r.blob()));
    } catch (e) {
      const message = errorMessage(e);
      if (!/cancel/i.test(message)) setError(message);
    }
  }
  return (
    <section>
      <div className="section-title">
        <h3>
          Photos <small>{paths.length}/10</small>
        </h3>
        <div className="actions">
          {native && (
            <button
              type="button"
              disabled={busy || paths.length >= 10}
              onClick={() => void capture()}
            >
              Take photo
            </button>
          )}
          {native ? (
            <button
              type="button"
              disabled={busy || paths.length >= 10}
              onClick={() => void capture(CameraSource.Photos)}
            >
              Choose photo
            </button>
          ) : (
            <label className="file-button">
              {busy ? "Uploading…" : "Add photo"}
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={busy || paths.length >= 10}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void upload(file);
                }}
              />
            </label>
          )}
          {!native && (
            <label className="file-button">
              Take photo
              <input
                type="file"
                accept="image/*"
                capture="environment"
                disabled={busy || paths.length >= 10}
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  e.target.value = "";
                  if (file) void upload(file);
                }}
              />
            </label>
          )}
        </div>
      </div>
      <ErrorNotice message={error} />
      <div className="photos">
        {paths.map((id) => (
          <div className="photo" key={id}>
            <Photo id={id} />
            <button
              type="button"
              className="remove-photo"
              aria-label="Remove photo from this version"
              onClick={() => onChange(paths.filter((path) => path !== id))}
            >
              ×
            </button>
          </div>
        ))}
      </div>
      <p className="hint">
        JPEG, PNG or WebP · up to 4 MB each. Photos remain private.
      </p>
    </section>
  );
}
