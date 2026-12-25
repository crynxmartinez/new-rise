import { tiles } from "./world.js";

// Local offsets keep the original utility, job and save address fixed.
const wide = new Set([4, 6, 19, 27, 39, 40, 41, 42, 49, 50, 51, 55, 66, 67]);
const square = new Set([
  3, 5, 11, 12, 13, 14, 16, 17, 18, 44, 45, 47, 48, 53, 58, 64, 65, 68, 69, 70,
  71, 72, 73, 74, 75, 76, 77, 78, 80, 81, 93,
]);
const large = new Set([20, 46, 79]);
const scalable = new Set([
  3, 4, 5, 11, 12, 13, 14, 16, 17, 18, 19, 20, 40, 41, 42, 43, 44, 45, 46, 47,
  48, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75, 76, 77, 78,
]);
export const maxLevel = (id) =>
  scalable.has(id) ? 30 : id === 27 ? 4 : id === 82 || id === 93 ? 1 : 3;
export const stageOf = (level) => Math.floor(level / 10);
export const nextGrowth = (p) => {
  const milestone = (stageOf(p.rank || 1) + 1) * 10;
  return milestone <= maxLevel(p.building) ? milestone : null;
};
export function baseSize(id, rotated = false) {
  const w = large.has(id) ? 3 : square.has(id) || wide.has(id) ? 2 : 1;
  const h = large.has(id) || square.has(id) ? 2 : 1;
  return rotated ? [h, w] : [w, h];
}
export function offsets(left, top, width, height) {
  const parts = [];
  for (let y = top; y < top + height; y++)
    for (let x = left; x < left + width; x++)
      if (x || y) parts.push(y * tiles + x);
  return parts;
}
export function foundation(id, rotated = false) {
  return offsets(0, 0, ...baseSize(id, rotated));
}
export const dy = (d) => Math.round(d / tiles);
export const dx = (d) => d - dy(d) * tiles;
export function onMap(i, d) {
  const x = (i % tiles) + dx(d),
    y = Math.floor(i / tiles) + dy(d);
  return x >= 0 && x < tiles && y >= 0 && y < tiles;
}
const shapes = new WeakMap();
const single = { left: 0, right: 0, top: 0, bottom: 0, width: 1, height: 1 };
export function boundsOf(parts) {
  if (!parts?.length) return single;
  if (shapes.has(parts)) return shapes.get(parts);
  let left = 0,
    top = 0,
    right = 0,
    bottom = 0;
  for (const d of parts) {
    const x = dx(d),
      y = dy(d);
    left = Math.min(left, x);
    right = Math.max(right, x);
    top = Math.min(top, y);
    bottom = Math.max(bottom, y);
  }
  const shape = {
    left,
    right,
    top,
    bottom,
    width: right - left + 1,
    height: bottom - top + 1,
  };
  shapes.set(parts, shape);
  return shape;
}
export const sizeLabel = (parts) => {
  const { width, height } = boundsOf(parts);
  return width + " × " + height;
};
export function perimeterDistance(from, i, parts) {
  const b = boundsOf(parts),
    x = (from % tiles) - (i % tiles),
    y = Math.floor(from / tiles) - Math.floor(i / tiles);
  return (
    Math.max(0, b.left - x, x - b.right) + Math.max(0, b.top - y, y - b.bottom)
  );
}
