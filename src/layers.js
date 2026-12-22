// Small, fixed-size world textures survive panning and zooming. Only rebuild
// a patch if its visible crop stages or its worker highlights changed.
import { width, height } from "./world.js";
import { duration, plotEdits } from "./farm.js";
import { drawField, marker } from "./sprites.js";
const size = 640,
  pad = 56,
  pixels = 212;
const side = size + 2 * pad,
  scale = pixels / side;
let allocated = 0,
  compositePixels = 0;
export const layerBytes = () =>
  (allocated * pixels * pixels + compositePixels) * 4;
const thresholds = [0.25, 0.5, 0.58, 0.61125, 0.6425, 0.67375, 0.69, 1];
const fieldCode = (p, now, patch) => {
  if (p.id === undefined) return 1;
  if (p.dry) return 65535;
  const span = duration(p);
  const progress = (now - p.planted) / span;
  const age = p.picks ? 0.58 + 0.42 * progress : progress;
  let stage = 0;
  while (stage < thresholds.length && age >= thresholds[stage]) stage++;
  if (stage < thresholds.length) {
    const at = thresholds[stage];
    const fraction = p.picks ? (at - 0.58) / 0.42 : at;
    patch.next = Math.min(
      patch.next,
      Math.max(now + 1, Math.ceil(p.planted + fraction * span)),
    );
  }
  return 2 + stage + 16 * (p.id * 2 + Number(!!p.watered));
};
function tileCode(p, now, patch) {
  return p &&
    p.wing === undefined &&
    p.item === undefined &&
    p.building === undefined
    ? fieldCode(p, now, patch)
    : 0;
}

// Changes can accumulate while an earlier batch is still painting. Always read
// the current crop and keep the union of pending edits until it is published.
function changes(block, patch, game, now, orders, frame) {
  if (orders && patch.orders === orders) return;
  // A block wakes only for edits, time reversal or the next visual stage.
  if (
    !orders &&
    patch.game === game &&
    now >= patch.checked &&
    now < patch.next
  )
    return;
  patch.game = game;
  patch.checked = now;
  patch.next = Infinity;
  const { items } = block;
  for (let j = 0; j < items.length; j++) {
    const { i, px, py } = items[j];
    const code = orders ? orders[i] : tileCode(game.plots[i], now, patch);
    if (patch.codes[j] === code) continue;
    patch.codes[j] = code;
    const box = (patch.dirty ??= {
      left: px,
      right: px,
      top: py,
      bottom: py,
      frame,
    });
    box.left = Math.min(box.left, px);
    box.right = Math.max(box.right, px);
    box.top = Math.min(box.top, py);
    box.bottom = Math.max(box.bottom, py);
  }
  patch.orders = orders;
}

function repaint(block, patch, game, now, orders) {
  if (!patch.ctx) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = pixels;
    patch.ctx = canvas.getContext("2d", { willReadFrequently: true });
    allocated++;
  }
  // Clip to whole pixels and replay overlapping neighbors in depth order.
  // Bounds include both sprite sizes, the tallest crop and pixel rounding.
  const { ctx, dirty } = patch,
    { items } = block;
  const left = dirty.left - 14,
    right = dirty.right + 14,
    top = dirty.top - 16,
    bottom = dirty.bottom + 11;
  ctx.save();
  ctx.beginPath();
  ctx.rect(left, top, right - left, bottom - top);
  ctx.clip();
  ctx.clearRect(left, top, right - left, bottom - top);
  for (let j = 0; j < items.length; j++) {
    if (!patch.codes[j]) continue;
    const { i, px, py } = items[j];
    if (
      px + 14 <= left ||
      px - 14 >= right ||
      py + 11 <= top ||
      py - 16 >= bottom
    )
      continue;
    if (orders) marker(ctx, px, py, "order", scale);
    else drawField(ctx, game.plots[i], px, py, i, 0, now, scale);
  }
  ctx.restore();
  patch.dirty = null;
}

// Each cell belongs to one fixed block with at most two textures. A mass
// harvest or a new camera view must not rebuild the whole farm in one frame.
export function overviewLayers(cells) {
  const blocks = new Map(),
    at = [];
  for (const tile of cells) {
    const x = Math.floor(tile.x / size) * size - pad,
      y = Math.floor(tile.y / size) * size - pad;
    const key = x + "," + y;
    if (!blocks.has(key)) blocks.set(key, { x, y, items: [] });
    at[tile.i] = blocks.get(key);
    blocks.get(key).items.push({
      i: tile.i,
      y: tile.y,
      px: Math.round((tile.x - x) * scale),
      py: Math.round((tile.y - y) * scale),
    });
  }
  for (const block of blocks.values()) block.items.sort((a, b) => a.y - b.y);
  let frame = 0;
  // A settled wide view needs one blit per layer. Bound each surface
  // and keep using the individual patches while the camera is moving.
  const views = { fields: {}, orders: {} };
  const visible = [],
    pending = [];
  return function drawPatches(g, state, now, orders) {
    const { camera: c, game } = state;
    const halfX = state.w / (2 * c.z),
      halfY = state.h / (2 * c.z);
    const layer = orders ? "orders" : "fields";
    if (!orders) {
      const edits = plotEdits(game).fields;
      for (const i of edits) {
        const patch = at[i]?.fields;
        if (patch) patch.next = 0;
      }
      edits.clear();
    }
    visible.length = pending.length = 0;
    frame++;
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
      visible.push(block);
      changes(block, patch, game, now, orders, frame);
      if (patch.dirty) {
        block.distance = (x + side / 2 - c.x) ** 2 + (y + side / 2 - c.y) ** 2;
        pending.push(block);
      }
    }
    // Center first for a new view. Older edits win to prevent starvation.
    pending.sort(
      (a, b) =>
        a[layer].dirty.frame - b[layer].dirty.frame || a.distance - b.distance,
    );
    let painted = 0;
    const deadline = performance.now() + 2;
    for (const block of pending) {
      repaint(block, block[layer], game, now, orders);
      painted++;
      if (performance.now() >= deadline) break;
    }
    const view = views[layer];
    const remaining = pending.length - painted;
    const { width: w, height: h } = g.canvas;
    const distant = c.z < 0.25 && w * h <= 1800000;
    const transform = distant && g.getTransform();
    const key =
      distant &&
      [w, h, transform.a, transform.d, transform.e, transform.f].join();
    const stable = distant && view.key === key && view.game === game;
    view.key = key;
    view.game = game;
    if (!stable || painted) view.valid = false;
    if (!view.valid) {
      let target = g;
      if (stable && !painted && !remaining) {
        const canvas = (view.canvas ??= document.createElement("canvas"));
        if (!view.ctx || canvas.width !== w || canvas.height !== h) {
          if (view.ctx) compositePixels -= canvas.width * canvas.height;
          canvas.width = w;
          canvas.height = h;
          compositePixels += w * h;
          // Match the destination backing store. A GPU surface copied
          // to a software canvas forces a synchronous readback on edits.
          view.ctx = canvas.getContext("2d", {
            willReadFrequently:
              g.getContextAttributes?.().willReadFrequently === true,
          });
        }
        target = view.ctx;
        target.resetTransform();
        target.clearRect(0, 0, w, h);
        target.setTransform(transform);
        view.valid = true;
      }
      for (const block of visible) {
        const ctx = block[layer].ctx;
        if (ctx) target.drawImage(ctx.canvas, block.x, block.y, side, side);
      }
    }
    if (view.valid) {
      g.save();
      g.resetTransform();
      g.drawImage(view.canvas, 0, 0);
      g.restore();
    }
    return remaining;
  };
}

function worldScale(g) {
  return Math.min(
    0.2,
    Math.max(
      0.1,
      Math.sqrt((2 * g.canvas.width * g.canvas.height) / (width * height)),
    ),
  );
}

export function worldSurface(g, state, variant, layer) {
  const z = worldScale(g);
  const canvas = (layer.canvas ??= document.createElement("canvas"));
  const w = Math.ceil(width * z),
    h = Math.ceil(height * z);
  if (canvas.width !== w) canvas.width = w;
  if (canvas.height !== h) canvas.height = h;
  const ctx = canvas.getContext("2d");
  ctx.resetTransform();
  ctx.clearRect(0, 0, w, h);
  ctx.scale(w / width, h / height);
  layer.key = ["world", z, state.sky.season, variant].join();
  return {
    ctx,
    view: {
      ...state,
      groundLayer: layer,
      w,
      h,
      camera: { x: width / 2, y: height / 2, z },
    },
  };
}

// Reuse terrain and grid at rest. During pans render directly, avoiding a
// second full-size canvas allocation on every animation frame.
export function groundLayer(g, state, draw, variant = "", distant = false) {
  const { camera: c, w, h, dpr, sky } = state;
  const layer = (state.groundLayer ??= {});
  if (distant) {
    // Reproject a single bounded world texture during wide pans and zooms.
    // Leave the grid, actors and fields live. Reuse the same surface up close.
    const key = ["world", worldScale(g), sky.season, variant].join();
    const prepared = state.preparedGround;
    if (prepared?.valid && prepared.key === key) {
      Object.assign(layer, prepared);
    }
    delete state.preparedGround;
    if (layer.key !== key || !layer.valid) {
      const { ctx, view } = worldSurface(g, state, variant, layer);
      draw(ctx, view);
      layer.valid = true;
    }
    g.drawImage(layer.canvas, 0, 0, width, height);
    return;
  }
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
