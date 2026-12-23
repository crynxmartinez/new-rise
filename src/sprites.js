import { festivalDecor } from "./festivalart.js";
import { utilityIcon } from "./utilityicons.js";
import {
  crop,
  soil,
  wilted,
  oval,
  polygon,
  structure,
  rails,
  ornament,
  boulder,
  tree,
  model,
  barnModel,
  barnFlag,
} from "./models.js";
import { drawEstate, dimensions, millRotor } from "./architecture.js";
import { facility, chimneySmoke } from "./villageart.js";
import { conveyorTile } from "./worksart.js";
import { beltLinks } from "./conveyor.js";
import { CONVEYOR } from "./sites.js";
import { links, FENCE } from "./pastures.js";
import { treeFor, treeGrowth } from "./orchard.js";
import { fruitTree } from "./cropart.js";
import { duration } from "./farm.js";
import { supplied } from "./land.js";

// Allocate only the poses in view. Keep a byte budget as well as an entry
// limit because a high-DPI barn is much larger than a distant crop.
export class SpriteCache {
  entries = new Map();
  frame = 0;
  crowded = false;
  beginFrame(bucket) {
    this.frame++;
    if (this.bucket !== bucket) {
      this.bucket = bucket;
      this.crowded = false;
    }
  }
  bytes = 0;
  limit = 32 * 1024 * 1024;
  trim() {
    while (this.bytes > this.limit || this.entries.size > 480) {
      const oldest = this.entries.keys().next().value;
      const image = this.entries.get(oldest);
      // Evicting a sprite already on screen means this view cannot fit.
      // Use smaller images from the next frame instead of rebuilding every pose.
      if (image.lastUsed === this.frame) this.crowded = true;
      this.entries.delete(oldest);
      this.bytes -= image.width * image.height * 4;
      image.width = 0;
    }
  }
  // Only first-time, live sprites can wait. Never bake a placeholder into
  // a terrain texture or slow down the simulation to prepare artwork.
  warm(key, density) {
    if (!this.warming || this.entries.has(density + ":" + key)) return true;
    if (this.buildTime >= 3) {
      this.deferred = true;
      return false;
    }
    return true;
  }
  get(key, scale, w, h, top, draw, pose) {
    const id = scale + ":" + key;
    let image = this.entries.get(id);
    if (image) {
      if (image.lastUsed === this.frame && image.pose === pose) return image;
      if (image.pose !== pose) {
        const ctx = image.getContext("2d");
        ctx.clearRect(-w / 2, -top, w, h);
        ctx.save();
        draw(ctx);
        ctx.restore();
      }
      this.entries.delete(id);
    } else {
      const start = this.warming ? performance.now() : 0;
      image = document.createElement("canvas");
      image.width = Math.ceil(w * scale);
      image.height = Math.ceil(h * scale);
      const ctx = image.getContext("2d", { willReadFrequently: true });
      ctx.setTransform(
        image.width / w,
        0,
        0,
        image.height / h,
        image.width / 2,
        (top * image.height) / h,
      );
      ctx.save();
      draw(ctx);
      ctx.restore();
      this.bytes += image.width * image.height * 4;
      if (this.warming) this.buildTime += performance.now() - start;
    }
    image.pose = pose;
    image.lastUsed = this.frame;
    this.entries.set(id, image);
    this.trim();
    return image;
  }
}
const images = new SpriteCache();
export const cacheBytes = () => images.bytes;
let scale = 1,
  far = false,
  reduced = false;
export function prepareSprites(state) {
  const z = state.camera.z;
  reduced = !!state.lowPower;
  far = z < (reduced ? 0.68 : 0.44);
  // A jump to the map crosses several detail bands in a handful of
  // frames. Prepare the destination sprites once as we enter the overview.
  const jump = far && state.zoomTarget < 0.25 && state.zoomTarget < z;
  const density = (jump ? state.zoomTarget : z) * state.dpr;
  scale = far
    ? density < 0.32
      ? 0.375
      : 0.75
    : density <= 0.9
      ? 1
      : density <= 1.45
        ? 1.5
        : density <= 2.1 || reduced
          ? 2
          : 3;
  images.beginFrame(scale + (reduced ? 10 : 0));
  // Charge only new sprite creation against this budget. Keep spreading
  // outstanding work after a jump, instead of flushing it on one frame.
  if (state.warming || (jump && z - state.zoomTarget > 0.002))
    images.remaining = 60;
  else if (images.deferred && images.remaining > 0) images.remaining--;
  else images.remaining = 0;
  images.warming = images.remaining > 0;
  images.deferred = false;
  images.buildTime = 0;
  images.herdTime = 0;
  if (images.crowded) scale = Math.min(1, scale);
  images.limit = (reduced ? 14 : 32) * 1048576;
  images.trim();
}
export function roomForSprites() {
  return images.bytes < images.limit * 0.95 && images.entries.size < 465;
}
// Prepare only a few map sprites between frames. Leave the current
// view's scale unchanged and skip extra buildings near the cache limit.
export function primeMapSprites(work) {
  const oldScale = scale,
    oldFar = far,
    oldWarming = images.warming;
  try {
    scale = 0.375;
    far = true;
    images.warming = false;
    work();
  } finally {
    scale = oldScale;
    far = oldFar;
    images.warming = oldWarming;
  }
}
// Reuse one surface per actor and scale. Only the pose updates at sprite
// cadence. Positions, depth order, paths and hit testing still update every frame.
const previousPoses = new WeakMap();
const actorIds = new WeakMap();
let nextActor = 0;
export function drawPose(
  g,
  a,
  t,
  draw,
  highlight = false,
  crowdedHerd = false,
  data,
  now,
) {
  if (!images.warming && !crowdedHerd && !reduced && !far && scale >= 2)
    return draw(g);
  let id = actorIds.get(a);
  if (id === undefined) {
    id = ++nextActor;
    actorIds.set(a, id);
  }
  const moving = a.walking || a.working || a.next != null || a.reaction > 0;
  // Keep movement smooth, but share the redraw budget across a crowded pasture.
  const rate =
    crowdedHerd && far
      ? moving
        ? 8
        : 4
      : crowdedHerd
        ? moving
          ? 14
          : 6
        : moving
          ? far
            ? 15
            : 24
          : far
            ? 6
            : 12;
  const frame = Math.floor(t * rate + ((id * 0.618) % 1));
  const density = far
    ? scale
    : crowdedHerd && reduced && scale <= 1.5
      ? 1
      : Math.min(reduced ? 1.5 : 2, scale);
  // Share matching adult poses in large herds. Positions, reactions,
  // juveniles and selected animals remain independent.
  const share =
    crowdedHerd &&
    (far || scale <= 1.5) &&
    !highlight &&
    !data?.born &&
    !(a.reaction > 0);
  // At this zoom, workers with identical clothes and strides differ by
  // less than a pixel. Keep tool swings, visitors and freight independent.
  const hand =
    far &&
    a.k !== undefined &&
    a.guest === undefined &&
    !a.seated &&
    !a.chat &&
    !a.activity &&
    !a.transport &&
    a.swing == null &&
    ((a.walking && !a.working) ||
      (a.working && ["Harvest", "Pick", "Plow"].includes(a.job?.action)));
  const ready = share && data.ready <= now;
  const steps = far ? 4 : 8;
  const stride =
    share && a.next != null
      ? Math.round(
          ((a.distance || 0) * steps) /
            ((a.kind === 0 ? 3.3 : 6) * 2 * Math.PI),
        ) % steps
      : -1;
  const key = share
    ? "herd:" +
      [
        a.kind,
        a.kind === 0 ? a.id % 2 : 0,
        a.coat,
        a.rare,
        a.face,
        a.action,
        stride,
        stride < 0 || a.kind === 7
          ? Math.floor(t * 5 + a.id * 1.618) % (far ? 2 : 4)
          : 0,
        Math.round(a.dip * 2),
        Math.round(a.settle * 2),
        ready,
        a.kind === 2
          ? Math.min(4, Math.max(0, Math.ceil((data.ready - now) / 30000)))
          : 0,
      ].join()
    : hand
      ? "hand:" +
        [
          a.k,
          a.face,
          !!a.walking,
          a.working ? a.job?.action : "",
          Math.round(Math.sin(a.step) * 5),
          a.load ? a.cargoKind : "",
        ].join()
      : "actor" + id;
  // Spread new herd artwork across frames. While an animation pose
  // waits, keep moving its last sprite with the animal. Selection,
  // facing, products and reactions always take effect immediately.
  const miss = share && !images.entries.has(density + ":" + key);
  if (miss && images.herdTime > 2) {
    const prior = previousPoses.get(a);
    if (
      prior?.image.width &&
      t >= prior.time &&
      t - prior.time < 0.15 &&
      prior.face === a.face &&
      prior.data === data &&
      prior.ready === ready
    ) {
      g.drawImage(prior.image, a.x - 58, a.y - 100, 116, 120);
      return;
    }
  }
  if (!images.warm(key, density)) {
    oval(g, a.x, a.y - 8, 10, 9, a.k !== undefined ? "#df9839" : "#fff2cf");
    return;
  }
  const pose =
    share || hand
      ? 0
      : [frame, rate, highlight, a.face, a.action, a.job?.action].join();
  const started = miss ? performance.now() : 0;
  const image = images.get(
    key,
    density,
    116,
    120,
    100,
    (ctx) => {
      ctx.translate(-a.x, -a.y);
      draw(ctx);
    },
    pose,
  );
  if (miss) images.herdTime += performance.now() - started;
  if (share) {
    let prior = previousPoses.get(a);
    if (!prior) {
      prior = {};
      previousPoses.set(a, prior);
    }
    prior.image = image;
    prior.time = t;
    prior.face = a.face;
    prior.data = data;
    prior.ready = ready;
  } else previousPoses.delete(a);
  g.drawImage(image, a.x - 58, a.y - 100, 116, 120);
}
export function drawField(g, p, x, y, i, t, now, patchScale = 0) {
  const planted = p.id !== undefined,
    simple = far || patchScale;
  const age =
    planted && !p.dry ? Math.max(0, (now - p.planted) / duration(p)) : 0;
  const progress = p.picks && age < 1 ? 0.58 + 0.42 * age : age;
  const ripe = progress >= 1;
  // Seedlings share art across species. Keep the exact maturity boundary.
  const stage = !planted
    ? -1
    : progress < 0.58
      ? Math.floor(progress * (simple ? 4 : 24))
      : progress < 0.69
        ? 20 + Math.floor((progress - 0.58) * 32)
        : ripe
          ? 30
          : 29;
  const species = progress < 0.58 ? -1 : p.id;
  const count = simple ? 1 : reduced ? 6 : 16;
  let phase = planted ? Math.floor((((t + i) % Math.PI) * count) / Math.PI) : 0;
  const prefix =
    "p" + [species, stage, count, p.dry ? 2 : +!!p.watered].join() + ":";
  // Draw the correct growth stage immediately. Let extra sway poses
  // reuse phase zero while first-time artwork is over budget.
  if (phase && images.warming && !images.warm(prefix + phase, scale)) phase = 0;
  const key = prefix + phase;
  const image = images.get(key, patchScale || scale, 90, 84, 52, (ctx) => {
    soil(ctx, p.dry ? "dry" : p.watered ? "wet" : "");
    if (planted && p.dry) {
      wilted(ctx, (phase * Math.PI) / count);
      oval(ctx, 0, -24, 7, 7, "#254553");
      utilityIcon(ctx, "water", 0, -24, 12);
    } else if (planted) {
      const growth =
        stage < 20
          ? stage / (simple ? 4 : 24)
          : stage < 29
            ? 0.58 + (stage - 20) / 32
            : stage === 30
              ? 1
              : 0.8;
      crop(ctx, p.id, growth, (phase * Math.PI) / count);
    }
  });
  if (patchScale)
    g.drawImage(
      image,
      Math.round(x - image.width / 2),
      Math.round(y - (52 * image.height) / 84),
    );
  else g.drawImage(image, x - 45, y - 52, 90, 84);
  if (ripe && !simple) {
    const sx = x + 15 * Math.sin(i),
      sy = y - 36 + 4 * Math.cos(t * 3 + i);
    const star = images.get("star", scale, 12, 12, 6, (ctx) => {
      oval(ctx, 0, 0, 1.7, 4.8, "#fffaca");
      oval(ctx, 0, 0, 4.8, 1.7, "#fff8aa");
    });
    g.drawImage(star, sx - 6, sy - 6, 12, 12);
  }
}
function loadingSite(g) {
  polygon(g, "#ae8854", [
    { x: 0, y: -23 },
    { x: 39, y: -3 },
    { x: 4, y: 21 },
    { x: -37, y: 3 },
  ]);
  g.fillStyle = "#e8ba70";
  g.fillRect(-12, -23, 24, 22);
  g.fillStyle = "#8a5e3a";
  g.fillRect(-12, -15, 24, 4);
}
const smoky = new Set([11, 12, 13, 14, 17, 18, 72, 73, 74, 76, 78]);
export function drawBuilding(g, state, p, i, t, now) {
  const id = p.building,
    game = state.game;
  if (id === CONVEYOR) {
    const links = beltLinks(game, i);
    const image = images.get("belt" + links, scale, 92, 64, 38, (ctx) =>
      conveyorTile(ctx, links),
    );
    g.drawImage(image, -46, -38, 92, 64);
    return;
  }
  if (p.wings?.length) {
    const shape = dimensions(p);
    const { w, d, tier } = shape;
    const width = 52 * w + 42 * d + 48,
      top = 160 + Math.ceil((23 * w + 29 * d) / 2),
      height = top + Math.ceil((23 * w + 29 * d) / 2) + 18;
    const key = "estate:" + [id, w, d, tier].join();
    if (!images.warm(key, Math.min(scale, 1.5))) return loadingSite(g);
    const image = images.get(
      key,
      Math.min(scale, 1.5),
      width,
      height,
      top,
      (ctx) => drawEstate(ctx, id, shape),
    );
    g.drawImage(image, -width / 2, -top, width, height);
    if (id === 3)
      millRotor(g, shape, t * (p.finish > now || p.queue?.length ? 1.8 : 0.28));
    if (!far && p.queue?.length && smoky.has(id)) {
      g.save();
      g.translate(-w * 23 + 16, -(shape.wall + shape.peak) * 52 - w * 11);
      chimneySmoke(g, t);
      g.restore();
    }
    return;
  }
  const tree = treeFor(p);
  if (tree) {
    const steps = far ? 8 : 24;
    const stage = Math.floor(treeGrowth(p, now) * steps);
    const count = far ? 1 : reduced ? 4 : 12;
    const phase = Math.floor((((t + i) % Math.PI) * count) / Math.PI);
    const key = "fruit" + [id, stage, +!!p.picked, phase, count].join();
    if (!images.warm(key, scale)) return loadingSite(g);
    const image = images.get(key, scale, 76, 96, 84, (ctx) =>
      fruitTree(ctx, tree, stage / steps, p.picked, (phase * Math.PI) / count),
    );
    g.drawImage(image, -38, -84, 76, 96);
    if (p.watered && !far) oval(g, 0, -2, 15, 4, "#44bbff88");
    return;
  }
  const neighbors = id === FENCE ? links(game.plots, i) : null;
  const occupied =
    id === 27 && Object.values(game.valley.workers).some((w) => w.home === i);
  const running = [7, 9, 10, 63].includes(id)
    ? supplied(game, i)
    : p.finish > now || !!p.queue?.length;
  const live = id === 3 || [13, 17, 24, 26, 52].includes(id) || running;
  const render = (ctx) => {
    if (id === FENCE) rails(ctx, p.rotated, neighbors, p.gate);
    else if (id >= 6)
      facility(
        ctx,
        id,
        t,
        [7, 9, 10, 63].includes(id) ? { ...p, running } : p,
        state.sky.season,
      );
    else structure(ctx, id, p.rotated, t, running);
  };
  if (!images.warming && live && !far && !reduced) return render(g);
  const key =
    "b" +
    [
      id,
      !!p.rotated,
      p.gate,
      neighbors?.map(Number).join(""),
      p.color,
      p.rank,
      !!p.feed,
      running,
      state.sky.season,
    ].join();
  // Stagger machinery animation so identical workshops share a single pose.
  const pose = live
    ? Math.floor(t * (far ? 6 : 15) + ((id * 0.618) % 1))
    : undefined;
  if (!images.warm(key, scale)) return loadingSite(g);
  const image = images.get(key, scale, 132, 180, 134, render, pose);
  g.drawImage(image, -66, -134, 132, 180);
  if (occupied) chimneySmoke(g, t);
}
export function drawDecor(g, item, t) {
  if (item === 3 && !far) return ornament(g, item, t);
  const image = images.get("d" + item, scale, 108, 152, 112, (ctx) =>
    ornament(ctx, item, t),
  );
  g.drawImage(image, -54, -112, 108, 152);
}
export function drawBridge(g, x, y) {
  const image = images.get("bridge", scale, 96, 84, 52, (ctx) => {
    const { box } = model(ctx);
    for (let j = 0; j < 5; j++)
      box(-0.5 + j * 0.2, -0.49, 0, 0.19, 0.98, 0.08, [
        "#e8b579",
        "#734022",
        "#714b32",
      ]);
    for (const y of [-0.47, 0.45]) {
      box(-0.5, y, 0.28, 1, 0.05, 0.07, ["#ffdfa4", "#925835", "#64391f"]);
      box(-0.45, y, 0, 0.08, 0.08, 0.38, ["#ffdea3", "#af7740", "#633815"]);
    }
  });
  g.drawImage(image, x - 48, y - 52, 96, 84);
}
export function drawRock(g) {
  g.drawImage(
    images.get("rock", scale, 100, 88, 56, boulder),
    -50,
    -56,
    100,
    88,
  );
}
const grass = ["#82a83d", "#6f9a34", "#b08a3c", "#a9a88c"];
function wildflower(g, r, season) {
  for (let k = 0; k < 5; k++) {
    const x = Math.sin(k * 16 + r) * 14,
      y = Math.cos(k * 12 + r) * 9;
    oval(
      g,
      x,
      y,
      1.5,
      season === 3 ? 3 : 4,
      grass[season],
      k % 2 ? 0.56 : -0.5,
    );
    // Only dry stems stand above the snow.
    if (r < 0.07 && season < 3) {
      oval(g, x, y - 3, 2.7, 2.7, r < 0.025 ? "#ffc638" : "#fff9da");
      oval(g, x, y - 3, 1, 1, "#eda622");
    }
  }
}
// Group the small variations in grass while keeping the two flower colors distinct.
export function drawWildflower(g, x, y, r, season = 0) {
  const sample =
    r < 0.025
      ? 0.01
      : r < 0.07
        ? 0.05
        : Math.max(0.075, Math.floor(r * 40) / 40);
  const image = images.get(
    "flowers" + sample + "," + season,
    scale,
    40,
    36,
    20,
    (ctx) => wildflower(ctx, sample, season),
  );
  g.drawImage(image, x - 20, y - 20, 40, 36);
}
export function drawTree(g, style, season = 0) {
  g.drawImage(
    images.get("tree" + style + "," + season, scale, 140, 140, 110, (ctx) =>
      tree(ctx, style, season),
    ),
    -70,
    -110,
    140,
    140,
  );
}
// Reuse a single small canvas for the bunting. It sways by only a couple
// of pixels, so the world map needs just one pose for each season.
export function drawFestival(g, season, t) {
  const pose = far ? 0 : Math.floor(t * (reduced ? 8 : 16));
  const image = images.get(
    "festival" + season,
    Math.min(2, scale),
    320,
    204,
    104,
    (ctx) => festivalDecor(ctx, season, t),
    pose,
  );
  g.drawImage(image, -160, -104, 320, 204);
}
export function drawBarn(g, level, t, night) {
  g.drawImage(
    images.get("barn" + level + night, scale, 360, 370, 270, (ctx) =>
      barnModel(ctx, level, null, night),
    ),
    -180,
    -270,
    360,
    370,
  );
  barnFlag(g, level, t);
}
export const fenceSpan = 10;
export function boundaryRun(g, x, y, axis) {
  const dx = axis ? -38 : 48,
    dy = axis ? 29 : 23;
  const span = dx * (fenceSpan - 1);
  const w = 116 + Math.abs(span),
    h = 78 + dy * (fenceSpan - 1);
  const image = images.get("edgeRun" + axis, scale, w, h, 38, (ctx) => {
    for (let j = 0; j < fenceSpan; j++) {
      boundary(ctx, j * dx - span / 2, j * dy, axis, true);
    }
  });
  g.drawImage(image, x + (span - w) / 2, y - 38, w, h);
}
export function boundary(g, x, y, axis, rail) {
  const image = images.get("edge" + axis + rail, scale, 116, 78, 38, (ctx) => {
    const wood = ["#fffde6", "#f9ecc0", "#c3ae83"];
    const { box } = model(ctx);
    if (rail) {
      const edge = axis ? { x: -38, y: 29 } : { x: 48, y: 23 };
      polygon(ctx, "#59401c42", [
        { x: 0, y: 0 },
        edge,
        { x: edge.x + 11, y: edge.y - 1 },
        { x: 11, y: -1 },
      ]);
      for (const z of [0.12, 0.31])
        box(
          -0.035,
          -0.035,
          z,
          axis ? 0.07 : 1.06,
          axis ? 1.06 : 0.07,
          0.075,
          wood,
        );
    }
    box(-0.063, -0.063, 0, 0.126, 0.126, 0.5, wood);
  });
  g.drawImage(image, x - 58, y - 38, 116, 78);
}
export function marker(g, x, y, type, patchScale = 0) {
  const [fill, line] =
    type === "order"
      ? ["#ffda5138", "#ffdb53"]
      : type === "plan"
        ? ["#ff964144", "#e38438"]
        : ["#ffdd5070", "#fff3a2"];
  const image = images.get(type, patchScale || scale, 92, 58, 29, (ctx) =>
    polygon(
      ctx,
      fill,
      [
        { x: -5, y: -26 },
        { x: 43, y: -3 },
        { x: 5, y: 26 },
        { x: -43, y: 3 },
      ],
      line,
      2.6,
    ),
  );
  if (patchScale)
    g.drawImage(
      image,
      Math.round(x - image.width / 2),
      Math.round(y - image.height / 2),
    );
  else g.drawImage(image, x - 46, y - 29, 92, 58);
}
