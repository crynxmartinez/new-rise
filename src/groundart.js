import { ground, tiles } from "./world.js";
import { random } from "./land.js";

// Soft color drifts across the whole meadow. One small texture per season is
// projected onto the ground plane, so it costs a single draw at any zoom.
const detail = 2,
  span = tiles * detail;
const meadow = [
  [
    [166, 200, 100],
    [192, 216, 124],
    [213, 226, 140],
  ],
  [
    [146, 186, 88],
    [168, 202, 104],
    [190, 212, 118],
  ],
  [
    [196, 158, 82],
    [219, 182, 106],
    [231, 200, 122],
  ],
  [
    [201, 220, 224],
    [220, 234, 236],
    [240, 247, 246],
  ],
];
function noise(x, y, size, seed) {
  const u = x / size,
    v = y / size,
    a = Math.floor(u),
    b = Math.floor(v);
  const ease = (t) => t * t * (3 - 2 * t);
  const at = (i, j) => random((i + 1) * 131 + (j + 1) * 7919 + seed);
  const s = ease(u - a),
    t = ease(v - b);
  return (
    (at(a, b) * (1 - s) + at(a + 1, b) * s) * (1 - t) +
    (at(a, b + 1) * (1 - s) + at(a + 1, b + 1) * s) * t
  );
}
const fields = [];
function texture(season) {
  if (fields[season]) return fields[season];
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = span;
  const ctx = canvas.getContext("2d"),
    image = ctx.createImageData(span, span);
  const [low, mid, high] = meadow[season];
  for (let y = 0; y < span; y++)
    for (let x = 0; x < span; x++) {
      const value =
        noise(x, y, 26, 11) * 0.55 +
        noise(x, y, 9, 503) * 0.3 +
        noise(x, y, 3, 977) * 0.15;
      const k = Math.min(1, Math.max(0, (value - 0.24) * 1.9)) * 2;
      const [from, to] = k < 1 ? [low, mid] : [mid, high];
      const n = (y * span + x) * 4;
      for (let c = 0; c < 3; c++)
        image.data[n + c] = from[c] + (to[c] - from[c]) * (k < 1 ? k : k - 1);
      image.data[n + 3] = 255;
    }
  ctx.putImageData(image, 0, 0);
  return (fields[season] = canvas);
}
export function drawMeadow(g, season) {
  const o = ground(0, 0),
    a = ground(1, 0),
    b = ground(0, 1);
  g.save();
  g.transform(a.x - o.x, a.y - o.y, b.x - o.x, b.y - o.y, o.x, o.y);
  g.imageSmoothingEnabled = true;
  g.drawImage(texture(season), 0, 0, tiles, tiles);
  g.restore();
}
// Tile lines help while placing things. They stay out of the way otherwise.
export const showsGrid = (state) =>
  !!(state.tool || state.management || state.review || state.mailDrop != null);

let worn;
// Trodden earth where people and carts come and go.
export function drawWear(g, x, y, w, h, season = 0) {
  if (!worn) {
    worn = document.createElement("canvas");
    worn.width = worn.height = 96;
    const ctx = worn.getContext("2d");
    const shade = ctx.createRadialGradient(48, 48, 4, 48, 48, 48);
    shade.addColorStop(0, "#c19a62b8");
    shade.addColorStop(0.55, "#c19a6278");
    shade.addColorStop(1, "#c19a6200");
    ctx.fillStyle = shade;
    ctx.fillRect(0, 0, 96, 96);
  }
  g.save();
  if (season === 3) g.globalAlpha *= 0.55;
  g.drawImage(worn, x - w, y - h, w * 2, h * 2);
  g.restore();
}
