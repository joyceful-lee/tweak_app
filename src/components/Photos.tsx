import { useEffect, useRef, useState } from "react";
import { Camera, CameraResultType, CameraSource } from "@capacitor/camera";
import { errorMessage, native, photoSource, uploadPhoto } from "../api";
import { ErrorNotice, Modal } from "./UI";
import type { PhotoPosition, PhotoPositions } from "../types";
import { centered, dragPosition } from "../photo-position";
export function Photo({
  id,
  linked = true,
  position = centered,
}: {
  id: string;
  linked?: boolean;
  position?: PhotoPosition;
}) {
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
          style={{ objectPosition: `${position.x}% ${position.y}%` }}
          onError={() => setError(true)}
        />
      </a>
    ) : (
      <img
        src={source}
        alt="Recipe photo"
        loading="lazy"
        style={{ objectPosition: `${position.x}% ${position.y}%` }}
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
  positions,
  onPositionsChange,
}: {
  paths: string[];
  onChange: (paths: string[]) => void;
  onUploaded: (id: string) => void;
  onBusyChange: (busy: boolean) => void;
  positions: PhotoPositions;
  onPositionsChange: (positions: PhotoPositions) => void;
}) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [adjusting, setAdjusting] = useState<string | null>(null);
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
          <div className="photo-editor-item" key={id}>
            <div className="photo">
              <Photo id={id} position={positions[id]} />
              <button
                type="button"
                className="remove-photo"
                aria-label="Remove photo from this version"
                onClick={() => onChange(paths.filter((path) => path !== id))}
              >
                ×
              </button>
            </div>
            <button
              type="button"
              className="adjust-photo"
              disabled={busy}
              onClick={() => setAdjusting(id)}
            >
              Adjust framing
            </button>
          </div>
        ))}
      </div>
      <p className="hint">
        You can add JPEG, PNG, or WebP photos up to 4 MB each. Only your account
        can access them.
      </p>
      {adjusting && (
        <PhotoFraming
          id={adjusting}
          initial={positions[adjusting] || centered}
          onClose={() => setAdjusting(null)}
          onApply={(position) => {
            onPositionsChange({ ...positions, [adjusting]: position });
            setAdjusting(null);
          }}
        />
      )}
    </section>
  );
}
function PhotoFraming({
  id,
  initial,
  onClose,
  onApply,
}: {
  id: string;
  initial: PhotoPosition;
  onClose: () => void;
  onApply: (position: PhotoPosition) => void;
}) {
  const [position, setPosition] = useState(initial),
    [source, setSource] = useState(""),
    [error, setError] = useState("");
  const image = useRef<HTMLImageElement>(null);
  const drag = useRef<{ x: number; y: number; position: PhotoPosition } | null>(
    null,
  );
  useEffect(() => {
    let alive = true;
    void photoSource(id)
      .then((value) => {
        if (alive) setSource(value);
      })
      .catch((e) => {
        if (alive) setError(errorMessage(e));
      });
    return () => {
      alive = false;
    };
  }, [id]);
  return (
    <Modal title="Adjust photo framing" onClose={onClose}>
      <p>
        Drag the photo or use the sliders to choose what appears in cropped
        previews.
      </p>
      <ErrorNotice message={error} />
      <div
        className="crop-stage"
        onPointerDown={(event) => {
          if (!image.current?.naturalWidth) return;
          event.preventDefault();
          drag.current = { x: event.clientX, y: event.clientY, position };
          event.currentTarget.setPointerCapture(event.pointerId);
        }}
        onPointerMove={(event) => {
          if (!drag.current || !image.current) return;
          const frame = event.currentTarget.getBoundingClientRect();
          setPosition(
            dragPosition(
              drag.current.position,
              {
                x: event.clientX - drag.current.x,
                y: event.clientY - drag.current.y,
              },
              {
                width: image.current.naturalWidth,
                height: image.current.naturalHeight,
              },
              frame,
            ),
          );
        }}
        onPointerUp={() => {
          drag.current = null;
        }}
        onPointerCancel={() => {
          drag.current = null;
        }}
      >
        {source ? (
          <img
            ref={image}
            draggable={false}
            src={source}
            alt="Preview of the cropped recipe photo"
            style={{ objectPosition: `${position.x}% ${position.y}%` }}
          />
        ) : (
          <span>Loading photo…</span>
        )}
      </div>
      <label>
        Horizontal position
        <input
          type="range"
          min="0"
          max="100"
          step="0.1"
          value={position.x}
          onChange={(event) =>
            setPosition({ ...position, x: Number(event.target.value) })
          }
        />
      </label>
      <label>
        Vertical position
        <input
          type="range"
          min="0"
          max="100"
          step="0.1"
          value={position.y}
          onChange={(event) =>
            setPosition({ ...position, y: Number(event.target.value) })
          }
        />
      </label>
      <p className="hint">
        The original image is preserved. Your framing is saved when you save the
        recipe version.
      </p>
      <div className="actions modal-actions">
        <button type="button" onClick={() => setPosition({ ...centered })}>
          Center photo
        </button>
        <button type="button" onClick={onClose}>
          Cancel
        </button>
        <button
          type="button"
          className="primary"
          disabled={!source || !!error}
          onClick={() => onApply(position)}
        >
          Use this framing
        </button>
      </div>
    </Modal>
  );
}
