// Small, fixed-size world textures survive panning and zooming. Only rebuild
// a patch if its visible crop stages or its worker highlights changed.
import { duration } from "./farm.js";
import { drawField, marker } from "./sprites.js";
const size = 1024,
  pad = 56,
  pixels = 320;
const side = size + 2 * pad;
let allocated = 0;
export const layerBytes = () => allocated * pixels * pixels * 4;
const fieldCode = (p, now) => {
  if (p.id === undefined) return 1;
  if (p.dry) return 500;
  const progress = (now - p.planted) / duration(p);
  const age = p.picks ? 0.58 + 0.42 * progress : progress;
  const stage =
    age >= 1
      ? 6
      : age >= 0.69
        ? 5
        : age >= 0.58
          ? 4
          : Math.max(0, Math.floor(age * 4));
  return 2 + stage + 8 * (p.id * 2 + Number(!!p.watered));
};
// Each map cell belongs to exactly one fixed block. A 100 x 100 world
// uses 35 blocks, each with at most one crop and one order texture.
export function overviewLayers(cells) {
  const blocks = new Map();
  for (const tile of cells) {
    const x = Math.floor(tile.x / size) * size - pad,
      y = Math.floor(tile.y / size) * size - pad;
    const key = x + "," + y;
    if (!blocks.has(key)) blocks.set(key, { x, y, items: [] });
    blocks.get(key).items.push(tile);
  }
  for (const block of blocks.values()) block.items.sort((a, b) => a.y - b.y);
  return function drawPatches(g, state, now, orders) {
    const { camera: c, game } = state;
    const halfX = state.w / (2 * c.z),
      halfY = state.h / (2 * c.z);
    const layer = orders ? "orders" : "fields";
    for (const block of blocks.values()) {
      const { x, y, items } = block;
      if (
        x > c.x + halfX ||
        y > c.y + halfY ||
        x + side < c.x - halfX ||
        y + side < c.y - halfY
      )
        continue;
      const patch = (block[layer] ??= { codes: new Uint16Array(items.length) });
      if (orders && patch.orders === orders) {
        if (!patch.empty) g.drawImage(patch.ctx.canvas, x, y, side, side);
        continue;
      }
      let dirty = false,
        empty = true;
      for (let j = 0; j < items.length; j++) {
        const i = items[j].i;
        let code = 0;
        if (orders) code = orders[i];
        else {
          const p = game.plots[i];
          if (
            p &&
            p.wing === undefined &&
            p.item === undefined &&
            p.building === undefined
          )
            code = fieldCode(p, now);
        }
        if (code) empty = false;
        if (patch.codes[j] !== code) {
          patch.codes[j] = code;
          dirty = true;
        }
      }
      if (orders) {
        patch.orders = orders;
        patch.empty = empty;
      }
      if (empty) continue;
      if (!patch.ctx) {
        const canvas = document.createElement("canvas");
        canvas.width = canvas.height = pixels;
        patch.ctx = canvas.getContext("2d", { willReadFrequently: true });
        allocated++;
      }
      const ctx = patch.ctx;
      if (dirty) {
        ctx.resetTransform();
        ctx.clearRect(0, 0, pixels, pixels);
        ctx.scale(pixels / side, pixels / side);
        ctx.translate(-x, -y);
        for (let j = 0; j < items.length; j++)
          if (patch.codes[j]) {
            const tile = items[j];
            if (orders) marker(ctx, tile.x, tile.y, "order");
            else
              drawField(
                ctx,
                game.plots[tile.i],
                tile.x,
                tile.y,
                tile.i,
                0,
                now,
              );
          }
      }
      g.drawImage(ctx.canvas, x, y, side, side);
    }
  };
}

// Reuse terrain and grid at rest. During pans render directly, avoiding a
// second full-size canvas allocation on every animation frame.
export function groundLayer(g, state, draw, variant = "") {
  const { camera: c, w, h, dpr, sky } = state;
  const key = [
    w,
    h,
    dpr,
    c.x.toFixed(2),
    c.y.toFixed(2),
    c.z.toFixed(6),
    sky.season,
    variant,
  ].join();
  const layer = (state.groundLayer ??= {});
  if (layer.key !== key) {
    layer.key = key;
    layer.valid = false;
    layer.expires = Infinity;
    draw(g, state);
    return;
  }
  if (!layer.valid) {
    const canvas = (layer.canvas ??= document.createElement("canvas"));
    if (canvas.width !== g.canvas.width) canvas.width = g.canvas.width;
    if (canvas.height !== g.canvas.height) canvas.height = g.canvas.height;
    const ctx = canvas.getContext("2d");
    ctx.resetTransform();
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(g.getTransform());
    draw(ctx, state);
    layer.valid = true;
  }
  g.save();
  g.resetTransform();
  g.drawImage(layer.canvas, 0, 0);
  g.restore();
}
