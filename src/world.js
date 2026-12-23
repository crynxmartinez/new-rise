// Tile axes follow the ground plane. Height only affects rendering.
export const tiles = 100,
  width = tiles * 94,
  height = tiles * 77.8;
export const clamp = (n, l, h) => Math.max(l, Math.min(n, h));
export function offset(u, v, z = 0) {
  return { x: 48 * u - 38 * v, y: 23 * u + 29 * v - 52 * z };
}
export function ground(u, v, z = 0) {
  const p = offset(u - tiles / 2, v - tiles / 2, z);
  return { x: width / 2 + p.x, y: height / 2 + p.y };
}
export function tileAt({ x, y }) {
  const dx = x - width / 2,
    dy = y - height / 2;
  return {
    u: tiles / 2 + (29 * dx + 38 * dy) / 2266,
    v: tiles / 2 + (48 * dy - 23 * dx) / 2266,
  };
}
export function lot(u, v, size) {
  return { u, v, size, ...ground(u + size / 2, v + size / 2) };
}
export function limits(w, h) {
  const fit = Math.min(w / width, h / height);
  const cover = Math.max(w / width, h / height);
  return {
    min: fit,
    start: clamp(Math.min(w / 920, h / 645), 0.56, 1.65),
    max: Math.max(3.6, cover * 2.2),
  };
}
export function constrain(camera, w, h) {
  const halfX = Math.min(width / 2, w / (2 * camera.z)),
    halfY = Math.min(height / 2, h / (2 * camera.z));
  camera.x = clamp(camera.x, halfX, width - halfX);
  camera.y = clamp(camera.y, halfY, height - halfY);
  return camera;
}
export function project(camera, w, h, x, y) {
  return {
    x: camera.x + (x - w / 2) / camera.z,
    y: camera.y + (y - h / 2) / camera.z,
  };
}
// Convert all four corners, since the isometric axes are not screen axes.
export function screenBox(a, b) {
  const points = [a, { x: b.x, y: a.y }, b, { x: a.x, y: b.y }];
  const grid = points.map(tileAt);
  const range = (axis) =>
    grid.map((p) => clamp(Math.floor(p[axis]), 0, tiles - 1));
  const u = range("u"),
    v = range("v");
  const minX = Math.min(a.x, b.x),
    maxX = Math.max(a.x, b.x),
    minY = Math.min(a.y, b.y),
    maxY = Math.max(a.y, b.y);
  return {
    points,
    left: Math.min(...u),
    right: Math.max(...u),
    top: Math.min(...v),
    bottom: Math.max(...v),
    has(i) {
      const p = ground((i % tiles) + 0.5, Math.floor(i / tiles) + 0.5);
      return (
        p.x >= minX - 0.5 &&
        p.x <= maxX + 0.5 &&
        p.y >= minY - 0.5 &&
        p.y <= maxY + 0.5
      );
    },
  };
}
export function zoomAt(camera, w, h, x, y, z) {
  const p = project(camera, w, h, x, y);
  const { min, max } = limits(w, h);
  z = clamp(z, min, max);
  return constrain(
    { x: p.x - (x - w / 2) / z, y: p.y - (y - h / 2) / z, z },
    w,
    h,
  );
}

export function moveCamera(camera, keys, seconds, w, h) {
  const dx = Number(keys.has("d")) - Number(keys.has("a"));
  const dy = Number(keys.has("s")) - Number(keys.has("w"));
  if (!dx && !dy) return;
  const step = (seconds * 660) / (camera.z * Math.hypot(dx, dy));
  camera.x += dx * step;
  camera.y += dy * step;
  constrain(camera, w, h);
}
