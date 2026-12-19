import { expect, it } from "vitest";
import { dragPosition } from "../../src/photo-position";
it("dragging moves only the cropped axis and clamps the visible region to the photo edges", () => {
  expect(
    dragPosition(
      { x: 50, y: 50 },
      { x: 20, y: 20 },
      { width: 200, height: 100 },
      { width: 100, height: 100 },
    ),
  ).toEqual({ x: 30, y: 50 });
  expect(
    dragPosition(
      { x: 50, y: 50 },
      { x: 0, y: -1000 },
      { width: 100, height: 200 },
      { width: 100, height: 100 },
    ),
  ).toEqual({ x: 50, y: 100 });
  expect(
    dragPosition(
      { x: 50, y: 50 },
      { x: 0, y: 1000 },
      { width: 100, height: 200 },
      { width: 100, height: 100 },
    ),
  ).toEqual({ x: 50, y: 0 });
});
