import type { PhotoPosition } from "./types";
export const centered: PhotoPosition = { x: 50, y: 50 };
export function dragPosition(
  start: PhotoPosition,
  delta: { x: number; y: number },
  image: { width: number; height: number },
  frame: { width: number; height: number },
): PhotoPosition {
  if (!image.width || !image.height) return start;
  const scale = Math.max(
    frame.width / image.width,
    frame.height / image.height,
  );
  const overflowX = image.width * scale - frame.width,
    overflowY = image.height * scale - frame.height;
  const clamp = (n: number) => Math.min(100, Math.max(0, n));
  return {
    x: overflowX > 0.5 ? clamp(start.x - (delta.x / overflowX) * 100) : start.x,
    y: overflowY > 0.5 ? clamp(start.y - (delta.y / overflowY) * 100) : start.y,
  };
}
