import { pruneEffects } from "./effects.js";
import { power } from "./grid.js";
import { drawMeadow, drawWear, showsGrid } from "./groundart.js";
import { treeStyle, treeStyles, treeHeights } from "./treeart.js";
import { drawInputs, missingInputs } from "./utilityicons.js";
import { buildingPlan, fitsMove } from "./expansion.js";
import { onMap, foundation, boundsOf } from "./footprints.js";
import { buildingOrigin, dimensions } from "./architecture.js";
import { yardInset } from "./workshopart.js";
import {
  STONE_YARD,
  LOG_YARD,
  GOLD_MINE,
  STONE_MINE,
  IRON_MINE,
  SOLAR,
  SQUARE,
} from "./sites.js";
import { treeFor } from "./orchard.js";
import { fruitTree } from "./cropart.js";
import { overviewLayers, groundLayer, worldSurface } from "./layers.js";
import { workerInView, spatialIndex, jobTiles } from "./view.js";
import {
  prepareSprites,
  primeMapSprites,
  roomForSprites,
  drawPose,
  drawField,
  drawBuilding,
  drawBarn,
  drawFestival,
  drawRock,
  drawTree,
  drawWildflower,
  drawDecor,
  boundary,
  boundaryRun,
  fenceSpan,
  marker,
} from "./sprites.js";
import { gameNow } from "./clock.js";
import { bounds, zones, label } from "./routines.js";
import { paths, workerNames } from "./catalog.js";
import {
  landscape,
  landscapeMotion,
  ambience,
  visitors,
  personAt,
  campsite,
} from "./ambience.js";

import { festivalDay } from "./festival.js";
import { facility, scaffold } from "./villageart.js";
import { drawTractor } from "./worksart.js";
import {
  risingBuilding,
  plannedSites,
  tractorActors,
  movingGoods,
} from "./worksview.js";
import { radius } from "./land.js";
import { waterAt, wildSite, bridgeAt } from "./seasons.js";
import { FENCE } from "./pastures.js";
import { rails } from "./models.js";
import { dropError } from "./herd.js";
import { drawAnimal, animalArt } from "./animalart.js";
import { drawCart } from "./caravan.js";
import { random, resource, obstacles } from "./land.js";
import { canPlace, mapRevision, sceneryRevision, plotEdits } from "./farm.js";
import {
  footprintCorners,
  ground,
  offset,
  tiles,
  width,
  height,
} from "./world.js";
import { mailbox, structure, polygon, ornament, oval } from "./models.js";
import { center, barn, estate, owned, reserved } from "./farm.js";
function plot(x, y, size) {
  return [
    ground(x, y),
    ground(x + size, y),
    ground(x + size, y + size),
    ground(x, y + size),
  ];
}
const surface = plot(0, 0, tiles);
// A single low-resolution tile mask is projected onto the same ground plane.
function drawSurvey(g, state) {
  const m = state.management,
    view = m.view;
  if (!view?.marks.size) return;
  const canvas = (m.canvas ??= document.createElement("canvas"));
  if (m.drawn !== view) {
    canvas.width = canvas.height = tiles;
    const ctx = canvas.getContext("2d");
    for (const [i, n] of view.marks) {
      ctx.fillStyle = view.palette[n];
      ctx.fillRect(i % tiles, Math.floor(i / tiles), 1, 1);
    }
    m.drawn = view;
  }
  const origin = ground(0, 0),
    a = ground(1, 0),
    b = ground(0, 1);
  g.save();
  g.transform(
    a.x - origin.x,
    a.y - origin.y,
    b.x - origin.x,
    b.y - origin.y,
    origin.x,
    origin.y,
  );
  g.imageSmoothingEnabled = false;
  g.globalAlpha = m.layer === "access" ? 0.45 : 0.68;
  g.drawImage(canvas, 0, 0);
  g.restore();
}
import { drawGrid } from "./gridart.js";
function drawRoutes(g, state) {
  g.save();
  const scale = Math.max(0.35, state.camera.z);
  g.lineWidth = 2.5 / scale;
  const m = state.management,
    s = state.game;
  if (m.tab === "freight") {
    const links = [
      [s.plots[m.site]?.route?.from, m.site],
      [m.site, s.plots[m.site]?.route?.to],
    ];
    for (const [from, to] of links) {
      if (!cells[from] || !cells[to]) continue;
      g.strokeStyle = "#70fddd";
      g.beginPath();
      g.moveTo(cells[from].x, cells[from].y);
      g.lineTo(cells[to].x, cells[to].y);
      g.stroke();
    }
  }
  for (const [k, w] of Object.entries(state.game.valley.workers)) {
    if (m.tab === "freight" && w.role !== 4) continue;
    const actor = state.people[k],
      job = w.queue[0];
    if (!actor || !job) continue;
    g.beginPath();
    g.moveTo(actor.x, actor.y);
    const path = actor.path;
    if (actor.job === job && path?.length) {
      for (let n = path.length - 1; n >= 0; n--) {
        const p = cells[path[n]];
        g.lineTo(p.x, p.y);
      }
    }
    const dest = cells[job.i];
    g.lineTo(dest.x, dest.y);
    g.setLineDash([7 / scale, 4 / scale]);
    g.strokeStyle = job.blocked ? "#ff563b" : "#fff8cb";
    g.stroke();
    g.fillStyle = g.strokeStyle;
    g.beginPath();
    g.arc(dest.x, dest.y, 5 / scale, 0, 2 * Math.PI);
    g.fill();
  }
  g.restore();
}
function zoneOverlays(g, state, labels = false) {
  if (state.review) return;
  const regions = [];
  // Zone visibility belongs to the current screen, even for older saves.
  if (
    state.managingZones ||
    state.tool === "zone" ||
    state.management?.layer === "zones"
  ) {
    const v = state.game.valley;
    const selected = state.managingZones
      ? state.zoneId
      : state.management?.tab === "areas"
        ? state.management.selected
        : null;
    for (const zone of v.zones || []) {
      if (selected == null || zone.id === selected) regions.push(zone);
    }
  }
  g.save();
  for (const z of regions) {
    if (z.a < 0 || z.b < 0) continue;
    const area = bounds(z.a, z.b);
    const { left, top, right, bottom } = area;
    const color = zones[z.kind][1];
    const points = footprintCorners(area);
    const corner = points[0];
    if (!labels) {
      polygon(g, color + "24", points, color, 3);
      continue;
    }
    if (state.tool === "resizeZone") {
      for (const x of [left, right])
        for (const y of [top, bottom]) {
          const c = ground(x + 0.5, y + 0.5);
          oval(g, c.x, c.y, 7 / state.camera.z, 7 / state.camera.z, "#ffe998");
        }
    }
    const text = z.id
      ? label(z)
      : right - left + 1 + " × " + (bottom - top + 1);
    if (state.camera.z < 0.33) continue;
    g.font = "bold 12px system-ui";
    g.textAlign = "center";
    const size = g.measureText(text).width + 18;
    g.fillStyle = color;
    g.beginPath();
    g.roundRect(corner.x - size / 2, corner.y - 18, size, 21, 6);
    g.fill();
    g.fillStyle = "white";
    g.fillText(text, corner.x, corner.y - 3);
  }
  drawAreaPreview(g, state, labels);
  g.restore();
}

function drawAreaPreview(g, state, labels) {
  const area = state.zoneDrag ?? state.selection;
  if (!area || area.a < 0 || area.b < 0) return;
  const grid = bounds(area.a, area.b);
  const points = footprintCorners(grid);
  const work = area === state.selection;
  const color =
    work && !area.jobs.length
      ? "#e8ab8f"
      : area.demolish
        ? "#ff8270"
        : state.tool === "priority" && state.management
          ? state.management.view.palette[state.management.rank]
          : "#80f4b0";
  const scale = state.camera.z;
  if (!labels) {
    polygon(g, color + "42", points, "#173b34c0", 5 / scale);
    polygon(g, null, points, color, 2.5 / scale);
    return;
  }
  if (work) {
    // Keep individual eligible tiles visible without breaking up the shared footprint.
    for (const i of jobTiles(area.jobs)) {
      const u = i % tiles,
        v = Math.floor(i / tiles);
      const middle = ground(u + 0.5, v + 0.5);
      if (
        Math.abs(middle.x - state.camera.x) > state.w / 2 / scale + 40 ||
        Math.abs(middle.y - state.camera.y) > state.h / 2 / scale + 25
      )
        continue;
      polygon(
        g,
        "#dcffe52c",
        [
          ground(u + 0.16, v + 0.16),
          ground(u + 0.84, v + 0.16),
          ground(u + 0.84, v + 0.84),
          ground(u + 0.16, v + 0.84),
        ],
        "#f4fff3c4",
        1.3 / scale,
      );
    }
  }
  for (const point of points) {
    oval(g, point.x, point.y, 5 / scale, 5 / scale, "#173b34");
    oval(g, point.x, point.y, 3.2 / scale, 3.2 / scale, color);
  }
  const label =
    grid.right - grid.left + 1 + " × " + (grid.bottom - grid.top + 1);
  const corner = points[0];
  g.font = "bold " + 12 / scale + "px system-ui";
  g.textAlign = "center";
  const w = g.measureText(label).width + 16 / scale;
  g.fillStyle = "#173b34";
  g.beginPath();
  g.roundRect(
    corner.x - w / 2,
    corner.y - 23 / scale,
    w,
    18 / scale,
    5 / scale,
  );
  g.fill();
  g.fillStyle = color;
  g.fillText(label, corner.x, corner.y - 10 / scale);
}

function drawOrders(g, state, visible) {
  const sets = [];
  for (const w of Object.values(state.game.valley.workers)) {
    if (w.queue.length) sets.push(jobTiles(w.queue));
  }
  if (!sets.length) return;
  if (
    sets.length &&
    state.camera.z < 0.78 &&
    (state.camera.z < 0.44 || sets.some((set) => set.size > 80))
  ) {
    // One projection for all hands. An unchanged job index needs no tile checks.
    const last = state.orderLayer;
    if (
      !last ||
      last.sets.length !== sets.length ||
      sets.some((set, n) => set !== last.sets[n])
    ) {
      const tiles = new Uint8Array(cells.length);
      for (const set of sets) for (const i of set) tiles[i] = 1;
      state.orderLayer = { sets: sets.slice(), tiles };
    }
    drawPatches(g, state, 0, state.orderLayer.tiles);
    return;
  }
  const c = state.camera,
    hw = state.w / 2 / c.z + 45,
    hh = state.h / 2 / c.z + 30;
  for (const { i, x, y } of visible) {
    if (i < 0 || Math.abs(x - c.x) > hw || Math.abs(y - c.y) > hh) continue;
    for (const orders of sets)
      if (orders.has(i)) {
        marker(g, x, y, "order");
        break;
      }
  }
}
// Names and routes answer a question, so show them for the person being
// pointed at or followed, for anyone who is stuck, or in the workers layer.
function explains(state, a, k, job) {
  if (state.management?.layer === "workers" || state.tool === "work")
    return true;
  if (job?.blocked || String(state.follow) === k) return true;
  const spot = cells[state.hover];
  return (
    !!spot && Math.abs(spot.x - a.x) < 40 && Math.abs(spot.y - a.y + 14) < 46
  );
}
function workerMarkers(g, state, now) {
  // At map scale a dash is less than a pixel. Draw all routes in one pass.
  const routes = state.camera.z < 0.25 ? new Path2D() : null;
  g.save();
  for (const [k, w] of Object.entries(state.game.valley.workers)) {
    const a = state.people[k],
      job = w.queue[0];
    if (!a || (!job && !a.sleeping && !a.activity && !w.leaving)) continue;
    if (a.sleeping) {
      const house = cells[w.home];
      if (house && state.camera.z >= 0.48 && workerInView(house, state)) {
        g.fillStyle = "#173844";
        g.beginPath();
        g.roundRect(house.x - 17, house.y - 94, 34, 19, 8);
        g.fill();
        g.fillStyle = "#ffe698";
        g.font = "bold 12px Georgia";
        g.textAlign = "center";
        g.fillText("Zzz", house.x, house.y - 80);
      }
      continue;
    }
    const clearing =
      job?.done > now && (job.action === "Mine" || job.action === "Chop");
    const detail = explains(state, a, k, job);
    if (!detail && !clearing) continue;
    if (detail && a.walking && a.path?.length) {
      const line = routes || g;
      if (!routes) g.beginPath();
      let connected = workerInView(a, state);
      if (connected) line.moveTo(a.x, a.y);
      for (let j = a.path.length - 1; j >= 0; j--) {
        const p = cells[a.path[j]];
        if (!workerInView(p, state)) {
          connected = false;
          continue;
        }
        if (connected) line.lineTo(p.x, p.y);
        else line.moveTo(p.x, p.y);
        connected = true;
      }
      if (!routes) {
        g.strokeStyle = "#fff3aa";
        g.lineWidth = 3;
        g.setLineDash([4, 6]);
        g.stroke();
        g.setLineDash([]);
      }
    }
    if (detail && job && !job.done && workerInView(cells[job.i], state))
      footprint(g, { ...cells[job.i], size: 1 }, "#ffe25624", "#fff39a");
    if (state.camera.z < 0.48 || !workerInView(a, state)) continue;
    const caption =
      workerNames[k] +
      " · " +
      (w.leaving
        ? "Leaving"
        : !job
          ? a.activity
          : job.wait
            ? "Waiting"
            : job.action);
    const text = clearing
      ? caption + " · " + Math.ceil((job.done - now) / 1000) + "s"
      : caption;
    g.font = "bold 12px system-ui";
    g.textAlign = "center";
    const width = g.measureText(text).width + 14;
    g.fillStyle = "#15373aed";
    g.beginPath();
    g.roundRect(
      a.x - width / 2,
      a.y - (clearing ? 81 : 67),
      width,
      clearing ? 24 : 19,
      6,
    );
    g.fill();
    g.fillStyle = "#fff1ba";
    g.fillText(text, a.x, a.y - (clearing ? 67 : 53));
    if (clearing) {
      const seconds = obstacles[job.action === "Mine" ? 1 : 0].seconds;
      const progress = Math.max(0, 1 - (job.done - now) / (seconds * 1000));
      g.fillStyle = "#ffca58";
      g.fillRect(a.x - width / 2 + 6, a.y - 63, (width - 12) * progress, 3);
    }
  }
  if (routes) {
    g.strokeStyle = "#fff3aa66";
    g.lineWidth = 3;
    g.stroke(routes);
  }
  g.restore();
}
let grid;
function terrain(g, state) {
  const pad = plot(-0.8, -0.8, tiles + 1.6);
  const [a, b, c, d] = pad;
  const lower = (p) => ({ ...p, y: p.y + 23 });
  polygon(g, "#8f9b69", [b, c, lower(c), lower(b)]);
  polygon(g, "#a9b67a", [c, d, lower(d), lower(c)]);
  polygon(g, "#dae5a4", pad);
  polygon(g, "#b59b66", plot(-0.24, -0.24, tiles + 0.48));
  polygon(g, "#0e1d29", surface);
  g.save();

  polygon(
    g,
    ["#c7db88", "#aaca70", "#e0b975", "#d7e7e6"][state.sky.season],
    surface,
  );

  const { camera } = state;
  drawMeadow(g, state.sky.season);
  g.restore();
  if (camera.z >= 0.25 && showsGrid(state)) drawTileGrid(g);
}
function drawTileGrid(g) {
  g.save();
  g.strokeStyle = "#738b4eb0";
  g.lineWidth = 0.88;
  if (!grid) {
    grid = new Path2D();
    for (let i = 0; i <= tiles; i++)
      for (const [p, q] of [
        [ground(0, i), ground(tiles, i)],
        [ground(i, 0), ground(i, tiles)],
      ]) {
        grid.moveTo(p.x, p.y);
        grid.lineTo(q.x, q.y);
      }
  }
  g.stroke(grid);
  g.restore();
}
function fence(g, front, { camera: c, w, h, game, cart }) {
  const { u, size } = estate(game);
  const n = front ? u + size + 0.025 : u - 0.025;
  for (let axis = 0; axis < 2; axis++) {
    const nearCart = cart && Math.abs((axis ? cart.u : cart.v) - n) < 3;
    const along = cart && (axis ? cart.v : cart.u);
    for (let i = u; i <= u + size;) {
      const p = axis ? ground(n, i) : ground(i, n);
      // Keep the merchant's crossing and the final post individually drawn.
      const run =
        c.z < 0.25 &&
        i + fenceSpan <= u + size &&
        !(nearCart && along > i - 1 && along < i + fenceSpan + 1);
      const pad = run ? 48 * fenceSpan : 0;
      if (
        Math.abs(c.x - p.x) <= w / 2 / c.z + 60 + pad &&
        Math.abs(c.y - p.y) <= h / 2 / c.z + 65 + pad
      ) {
        if (run) boundaryRun(g, p.x, p.y, axis);
        else {
          const gate = nearCart && Math.abs(along - i - 0.5) < 1.25;
          boundary(g, p.x, p.y, axis, i < u + size && !gate);
        }
      }
      i += run ? fenceSpan : 1;
    }
  }
}
// A large selection stays still while the farm moves beneath it.
function tilePath(ids) {
  const path = new Path2D();
  for (const i of ids) {
    const { u, v } = cells[i];
    const [first, ...rest] = plot(u, v, 1);
    path.moveTo(first.x, first.y);
    for (const point of rest) path.lineTo(point.x, point.y);
    path.closePath();
  }
  return path;
}
function footprint(g, b, color, edge) {
  polygon(g, color, plot(b.u, b.v, b.size), edge, 2.6);
}

const cells = Array.from({ length: tiles ** 2 }, (_, i) => {
  const { x, y } = center(i),
    u = i % tiles,
    v = Math.floor(i / tiles);
  return { x, y, i, r: random(i + 1000), u, v };
});
const drawPatches = overviewLayers(cells);
const visibleCells = spatialIndex([...cells, { ...barn, i: -1 }]);
const worldCells = visibleCells(width / 2, height / 2, width / 2, height / 2);
// One animated stroke per second. The countdown uses wall time so it survives reloads.
function clearingWork(g, id, finish, now, t, zoom, treeHeight) {
  const seconds = Math.max(0, (finish - now) / 1000);
  const progress = Math.max(0, 1 - seconds / obstacles[id].seconds);
  const phase = t % 1;
  if (zoom > 0.5) {
    g.save();
    g.translate(27, -10);
    g.rotate(-1.3 + 1.7 * Math.sin(Math.PI * phase) ** 2);
    g.fillStyle = "#673619";
    g.fillRect(-2.6, -27, 5.2, 32);
    g.fillStyle = "#fdc169";
    g.fillRect(-1.6, -27, 2.6, 31);
    const points = id
      ? [
          [-16, -19],
          [-11, -26],
          [0, -30],
          [11, -27],
          [15, -21],
          [5, -24],
          [-6, -24],
        ]
      : [
          [-13, -33],
          [-5, -29],
          [5, -29],
          [5, -22],
          [-5, -22],
          [-13, -18],
        ];
    polygon(
      g,
      "#cededf",
      points.map(([x, y]) => ({ x, y })),
      "#3e4141",
      1.5,
    );
    g.fillStyle = "#875833";
    g.fillRect(-2, -28, 4, 5);
    g.restore();
    const k = phase * 2.1;
    if (k < 1)
      for (let j = 0; j < 5; j++) {
        const x = 3 + (j - 2) * 14 * k,
          y = -18 - (j % 2 ? 63 : 93) * k + 100 * k * k;
        oval(
          g,
          x,
          y,
          2.6 - k,
          1.7 - k,
          id ? "#ebeee3" : "#fbc455",
          j + phase * 8,
        );
      }
  }
  g.save();
  g.translate(0, -(id ? 46 : treeHeight + 12));
  const size = Math.min(1.5, Math.max(0.68, 1 / zoom));
  g.scale(size, size);
  g.beginPath();
  g.roundRect(-25, -13, 50, 26, 7);
  g.fillStyle = "#173733";
  g.fill();
  g.strokeStyle = "#ffd488";
  g.lineWidth = 1.6;
  g.stroke();
  g.fillStyle = "#fff5d9";
  g.font = "bold 12px system-ui";
  g.textAlign = "center";
  g.fillText(Math.ceil(seconds) + "s", 0, 2);
  g.fillStyle = "#071c1e";
  g.fillRect(-19, 5, 38, 4);
  g.fillStyle = "#ffca58";
  g.fillRect(-19, 5, 38 * progress, 4);
  g.restore();
}
function ownership(g, e) {
  g.beginPath();
  for (const s of [surface, plot(e.u, e.v, e.size)]) {
    g.moveTo(s[0].x, s[0].y);
    for (const p of s.slice(1)) g.lineTo(p.x, p.y);
    g.closePath();
  }
  g.fillStyle = "#1e54385e";
  g.fill("evenodd");
  footprint(g, e, null, "#ffecaa");
}

// Open yards, mines and panels have no windows to light.
const unlit = new Set([
  SOLAR,
  SQUARE,
  GOLD_MINE,
  STONE_MINE,
  IRON_MINE,
  STONE_YARD,
  LOG_YARD,
]);
function litWindows(p, x, y) {
  const { w, d } = dimensions(p);
  const inset = yardInset(p.building, w, d);
  const front = offset(w * 0.24 - inset / 2, d / 2 - 0.15 - inset, 0.7),
    side = offset(w / 2 - 0.14 - inset, -inset / 2, 0.7);
  return [
    { x: x + front.x, y: y + front.y, r: 30 },
    { x: x + side.x, y: y + side.y, r: 26 },
  ];
}
// Bare earth in front of doors and along the paths between them.
function trodden(g, { game, camera: c, sky }, visible) {
  const { season } = sky;
  const door = ground(barn.u + barn.size / 2, barn.v + barn.size + 0.35);
  drawWear(g, door.x, door.y, 128, 66, season);
  for (const { i, x, y } of visible) {
    const p = game.plots[i];
    if (p?.building === undefined) continue;
    if (p.wings?.length) {
      const o = buildingOrigin(p.wings),
        { width: w, height: d } = boundsOf(p.wings);
      drawWear(
        g,
        x + o.x - d * 12,
        y + o.y + d * 11,
        w * 46 + d * 24,
        w * 21 + d * 20,
        season,
      );
    } else if (c.z >= 0.44 && paths.includes(p.building))
      drawWear(g, x, y, 66, 42, season);
  }
}

// Reuse grass, bridges, and water at rest. Keep nearby trees in depth order
// with moving actors, and render work sites live even at minimum zoom.
function* scenery(g, state, visible, now, overview, sliced = false) {
  const { game, camera: c } = state;
  terrain(g, state);
  landscape(g, state);
  ownership(g, estate(game));
  if (c.z >= 0.25) trodden(g, state, visible);
  const halfX = state.w / (2 * c.z),
    halfY = state.h / (2 * c.z);
  // Reuse the depth-ordered lists until the terrain, camera or occupancy changes.
  // Store tile coordinates only. Workers can replace a crop at any time.
  const layer = state.groundLayer;
  const objects = (layer.objects ??= []),
    pathsOnGround = (layer.paths ??= []),
    fields = (layer.fields ??= []);
  objects.length = pathsOnGround.length = fields.length = 0;
  const multi = new Set();
  let expires = Infinity;
  let count = 0;
  if (sliced) yield;
  for (const tile of visible) {
    if (sliced && ++count % 128 === 0) yield;
    const { x, y, i, r } = tile;
    const p = game.plots[i];
    if (p?.wing !== undefined || p?.wings?.length) {
      // The anchor may be outside the visible chunk while part of its roof is visible.
      const root = p.wing ?? i;
      if (multi.has(root)) continue;
      multi.add(root);
      const origin = buildingOrigin(game.plots[root].wings),
        base = cells[root];
      objects.push({ ...base, x: base.x + origin.x, y: base.y + origin.y });
      continue;
    }
    if (
      Math.abs(x - c.x) > halfX + 160 ||
      y < c.y - halfY - 120 ||
      y > c.y + halfY + 220
    )
      continue;
    if (i < 0 || i === game.mailbox || i === state.camp || game.clearing?.[i]) {
      objects.push(tile);
      continue;
    }
    if (reserved(i)) continue;
    if (p) {
      if (!groundPlot(p)) objects.push(tile);
      else if (
        Math.abs(x - c.x) <= halfX + 50 &&
        Math.abs(y - c.y) <= halfY + 60
      ) {
        if (p.building === undefined) fields.push(tile);
        else pathsOnGround.push(tile);
      }
      continue;
    }
    if (game.regrowth[i] > now) expires = Math.min(expires, game.regrowth[i]);
    const node = resource(game, i, now);
    if (node < 0) {
      if (
        c.z >= 0.48 &&
        r <= 0.23 &&
        i !== game.mailbox &&
        !waterAt(i) &&
        !bridgeAt(i) &&
        !wildSite(game, i)
      ) {
        drawWildflower(g, x, y, r, state.sky.season);
      }
      continue;
    }
    if (!overview) {
      objects.push(tile);
      continue;
    }
    g.save();
    g.translate(x, y);
    if (node === 1) drawRock(g);
    else {
      const size = 0.64 + r * 0.58;
      g.scale(size, size);
      drawTree(g, treeStyle(i), state.sky.season);
    }
    g.restore();
  }
  if (multi.size) objects.sort((a, b) => a.y - b.y);
  state.groundLayer.expires = expires;
}
const buildingColors = [
  "none",
  "hue-rotate(115deg)",
  "hue-rotate(28deg)",
  "hue-rotate(295deg)",
];
function groundPlot(p) {
  return (
    p &&
    p.item === undefined &&
    p.wing === undefined &&
    (p.building === undefined || paths.includes(p.building))
  );
}

// Tile centers are not valid depth boundaries for flat surfaces. Paint the
// visible ground before sorting moving characters against upright objects.
function drawFarmGround(g, state, t, now) {
  const { game, camera, groundLayer: layer } = state;
  if (camera.z < 0.44 || (camera.z < 0.78 && layer.fields.length > 220))
    drawPatches(g, state, now);
  else
    for (const { i, x, y } of layer.fields)
      drawField(g, game.plots[i], x, y, i, t, now);
  for (const { i, x, y } of layer.paths) {
    if (
      camera.z < 0.25 &&
      (Math.abs(x - camera.x) > state.w / (2 * camera.z) + 50 ||
        Math.abs(y - camera.y) > state.h / (2 * camera.z) + 60)
    )
      continue;
    const p = game.plots[i];
    g.save();
    g.translate(x, y);
    if (p.color) g.filter = buildingColors[p.color];
    drawBuilding(g, state, p, i, t, now);
    g.restore();
  }
  if (camera.z >= 0.44) movingGoods(g, game, now);
}
// One pass after opening. Prime the same bounded sprite cache used by
// paint and one bounded terrain surface. Live actors are always drawn separately.
function* mapArtwork(g, state) {
  const { game } = state;
  const target = document.createElement("canvas");
  target.width = target.height = 1;
  const ctx = target.getContext("2d", { willReadFrequently: true });
  drawBarn(ctx, game.level, 0, state.sky.night);
  yield;
  for (let axis = 0; axis < 2; axis++) {
    boundaryRun(ctx, 0, 0, axis);
    yield;
  }
  drawRock(ctx);
  for (let k = 0; k < treeStyles; k++) {
    drawTree(ctx, k, state.sky.season);
    yield;
  }
  const layer = (state.preparedGround = {});
  const { ctx: surface, view } = worldSurface(
    g,
    state,
    groundKey(state, true, true),
    layer,
  );
  yield* scenery(surface, view, worldCells, gameNow(), true, true);
  layer.valid = true;
  yield;
  const seen = new Set();
  for (let i = 0; i < game.plots.length; i++) {
    if (i % 256 === 0) yield;
    const p = game.plots[i];
    if (!p || p.wing !== undefined || p.building === undefined) continue;
    const key = [p.building, p.rank, p.rotated, p.gate, p.color].join();
    if (seen.has(key)) continue;
    if (!roomForSprites()) return;
    seen.add(key);
    drawBuilding(ctx, state, p, i, performance.now() / 1000, gameNow());
    yield;
  }
}
function groundKey(state, distant, overview) {
  const { game } = state;
  return [
    distant ? sceneryRevision(game) : mapRevision(game),
    !distant && showsGrid(state),
    game.level,
    game.mailbox,
    state.camp,
    overview,
    Object.keys(game.valley.found).length,
    Object.keys(game.clearing ?? {}).join("."),
  ].join();
}
export function primeOverview(g, state, budget) {
  if (state.mapReady) return;
  if (state.camera.z < 0.44 || state.stressed) state.mapReady = true;
  else
    primeMapSprites(() => {
      const deadline = performance.now() + budget;
      const items = (state.mapArtwork ??= mapArtwork(g, state));
      do {
        if (items.next().done) {
          state.mapReady = true;
          break;
        }
      } while (performance.now() < deadline);
    });
  if (state.mapReady) {
    delete state.mapArtwork;
    if (!state.preparedGround?.valid) delete state.preparedGround;
  }
}

export function paint(g, state, time) {
  const { game, w, h, camera: c, dpr, hover } = state;
  const now = gameNow(),
    t = time / 1000;
  g.setTransform(dpr, 0, 0, dpr, 0, 0);
  g.fillStyle = "#c9d5bf";
  g.fillRect(0, 0, w, h);
  g.translate(w / 2, h / 2);
  g.scale(c.z, c.z);
  g.translate(-c.x, -c.y);
  // Run before the utilities overlay can return early, even on a preview copy.
  if (state.effects.length) pruneEffects(state.effects, now);
  prepareSprites(state);
  const halfX = w / (2 * c.z),
    halfY = h / (2 * c.z);
  const visible = visibleCells(c.x, c.y, halfX, halfY);
  const overview = c.z < 0.78;
  const distant =
    c.z < 0.25 ||
    (state.zoomTarget < 0.25 &&
      c.z < 0.44 &&
      (state.preparedGround?.valid ||
        state.groundLayer?.key?.startsWith("world,")));
  const key = groundKey(state, distant, overview);
  if (state.preparedGround?.expires <= now) delete state.preparedGround;
  if (state.groundLayer?.expires <= now) state.groundLayer.valid = false;
  groundLayer(
    g,
    state,
    (ctx, view) =>
      scenery(ctx, view, distant ? worldCells : visible, now, overview).next(),
    key,
    distant,
  );
  // The world texture already includes the meadow. Keep the tool grid live
  // so entering build mode never has to regenerate a 100 × 100 surface.
  if (distant && c.z >= 0.12 && showsGrid(state)) drawTileGrid(g);
  landscapeMotion(g, state, t, c.z < 0.44);
  const dark =
    state.sky.night || state.sky.hour < 6.84 || state.sky.hour > 17.76;
  state.lights = [];
  state.windows = [];
  state.stalls = [];
  drawFarmGround(g, state, t, now);
  fence(g, false, state);
  if (state.tool === "protect" || state.tool === "regrow") {
    for (const cell of visible)
      if (game.kept?.[cell.i])
        footprint(g, { ...cell, size: 1 }, "#16875ca0", "#91ffe5");
  }
  if (state.tool === "draft" && state.draft)
    for (const p of state.draft)
      for (const d of [0, ...foundation(p.id, p.rotated)])
        footprint(g, { ...cells[p.i + d], size: 1 }, "#2688b8b0", "#b6f7ff");
  if (state.management && state.management.tab !== "power")
    drawSurvey(g, state);
  zoneOverlays(g, state);
  const cell = cells[hover];
  if (cell && reserved(hover)) footprint(g, barn, "#ffe99280", "#fff5ab");
  const staffed = new Set(
    Object.values(game.valley.workers)
      .filter((w) => w.queue[0]?.done > now)
      .map((w) => w.queue[0].i),
  );
  const actors = state.herd
    .filter(
      (a) =>
        a.cell >= 0 &&
        !(state.tool === "carry" && a.id === state.carry && cell),
    )
    .concat(
      Object.values(state.people).filter((a) => !a.sleeping),
      state.visitor ? [state.visitor] : [],
      state.shopper ? [state.shopper] : [],
      state.cart?.lead ? [state.cart] : [],
      tractorActors(game, now),
    )
    .filter(
      (a) =>
        Math.abs(a.x - c.x) <= halfX + 115 &&
        Math.abs(a.y - c.y) <= halfY + 130,
    )
    .sort((a, b) => a.y - b.y);
  let actor = 0;
  const drawThrough = (depth) => {
    while (actor < actors.length && actors[actor].y < depth) {
      const a = actors[actor++];
      if (a === state.cart) drawCart(g, a, t, state.ivy);
      else if (a.tractor) {
        g.save();
        g.translate(a.x, a.y);
        drawTractor(g, a, t);
        g.restore();
      } else if (a.k !== undefined)
        drawPose(g, a, t, (ctx) => personAt(ctx, a));
      else {
        const highlight = hover === -10 - a.id;
        drawPose(
          g,
          a,
          t,
          (ctx) => drawAnimal(ctx, a, game, t, now, highlight),
          highlight,
          actors.length >= 32 && !highlight,
          game.animals[a.id],
          now,
        );
      }
    }
  };
  for (const { x, y, i, r, v } of state.groundLayer.objects) {
    if (
      distant &&
      (Math.abs(x - c.x) > halfX + 420 || Math.abs(y - c.y) > halfY + 480)
    )
      continue;
    if (actor < actors.length && actors[actor].y < y) drawThrough(y);
    const p = game.plots[i];
    if (i === state.camp && !p && i !== game.mailbox) {
      campsite(g, x, y);
      continue;
    }
    const mail = i >= 0 && i === game.mailbox;
    const node = !p && !mail && i >= 0 ? resource(game, i, now) : -1;
    g.save();
    g.translate(x, y);
    const passing =
      state.cart &&
      Math.abs(x - state.cart.x - 25) < 120 &&
      Math.abs(v + 0.5 - state.cart.v) < 0.95;
    const fade =
      cell &&
      i !== (game.plots[hover]?.wing ?? hover) &&
      Math.abs(cell.x - x) < 40 &&
      y - cell.y > 0 &&
      y - cell.y < 96;
    if (i === -1) {
      if (state.peek) g.globalAlpha = 0.28;
      if (
        cell &&
        !reserved(hover) &&
        Math.abs(cell.x - x) < 103 &&
        y - cell.y > 0 &&
        y - cell.y < 184
      )
        g.globalAlpha = 0.36;
      drawBarn(g, game.level, t, state.sky.night);
      if (festivalDay(state.sky.day)) drawFestival(g, state.sky.season, t);
    } else if (mail) {
      mailbox(g, state.ready > 0, t);
    } else if (p?.building !== undefined) {
      if (state.peek) g.globalAlpha = 0.25;
      else if (fade) g.globalAlpha = 0.52;
      if (p.color && p.building === 1)
        g.filter =
          p.color === 3
            ? "hue-rotate(82deg) saturate(.9)"
            : p.color === 1
              ? "grayscale(1) brightness(1.9)"
              : "grayscale(.88)";
      else if (p.color) g.filter = buildingColors[p.color];
      if (p.until && !p.upgrading) {
        risingBuilding(g, p, now, () => drawBuilding(g, state, p, i, t, now));
        scaffold(g, t, p, now, staffed.has(i));
      } else {
        if (
          dark &&
          p.building === 25 &&
          state.lights.length < 96 &&
          c.z >= 0.22
        )
          state.lights.push(i);
        if (p.building === 19) state.stalls.push(i);
        if (
          dark &&
          p.wings?.length &&
          c.z >= 0.32 &&
          state.windows.length < 48 &&
          !unlit.has(p.building)
        )
          state.windows.push(...litWindows(p, x, y));
        const preview = state.review?.site === i && state.review.preview;
        if (preview) {
          const from = buildingOrigin(p.wings),
            to = buildingOrigin(preview.wings);
          g.translate(to.x - from.x, to.y - from.y);
        }
        drawBuilding(g, state, preview || p, i, t, now);
      }
      if (p.upgrading) scaffold(g, t, p, now, staffed.has(i));
      if (p.finish <= now) {
        oval(g, 0, -93 + Math.sin(t * 3) * 2, 6, 6, "#fffbc3");
        oval(g, 0, -93 + Math.sin(t * 3) * 2, 4, 4, "#ffb528");
      }
    } else if (p?.item !== undefined) {
      if (fade) g.globalAlpha = 0.45;
      if (
        dark &&
        (p.item === 1 || p.item === 3) &&
        state.lights.length < 96 &&
        c.z >= 0.22
      )
        state.lights.push(i);
      drawDecor(g, p.item, t);
    } else if (node === 1) {
      const left = game.clearing?.[i] - now;
      drawRock(g);
      if (left < 9000) {
        g.strokeStyle = "#39414d";
        g.lineWidth = 2;
        g.beginPath();
        g.moveTo(-5, -24);
        g.lineTo(2, -17);
        g.lineTo(-5, -12);
        if (left < 4400) g.lineTo(4, -3);
        g.stroke();
      }
    } else if (node === 0) {
      if (passing) g.globalAlpha = 0.18;
      else if ((fade || i === hover) && !game.clearing?.[i])
        g.globalAlpha = 0.4;
      const size = 0.64 + r * 0.58;
      if (!owned(game, i) && r < 0.4 && c.z > 0.24) {
        g.save();
        g.translate(21, -15);
        g.scale(0.63, 0.63);
        drawTree(g, 1, state.sky.season);
        g.restore();
      }
      const left = game.clearing?.[i] - now;
      g.rotate(
        left < 900
          ? 1.4 * Math.max(0, 1 - left / 900) ** 2
          : Math.sin(t * 2 + i) *
              (state.sky.weather === "Breeze" ? 0.065 : 0.012),
      );
      g.scale(size, size);
      drawTree(g, treeStyle(i), state.sky.season);
    }
    g.restore();
  }
  drawThrough(Infinity);
  fence(g, true, state);
  if (state.cart && !state.cart.lead) {
    g.save();
    drawCart(g, state.cart, t, state.ivy);
    g.restore();
  }
  if (state.management?.tab === "power") {
    drawGrid(g, state, cells, visible);
    return;
  }
  if (!state.management && !state.review && !state.peek && !overview) {
    const grid = power(game);
    if (grid.faults.size)
      for (const { i, x, y } of state.groundLayer.objects) {
        if (!grid.faults.has(i)) continue;
        const p = game.plots[i],
          mask = missingInputs(grid, p.building, i);
        if (!mask || p.until) continue;
        // Shortage badges stay small until the building is pointed at.
        const pointed = (game.plots[hover]?.wing ?? hover) === i;
        drawInputs(
          g,
          mask,
          x,
          y - (p.wings?.length ? 85 : 57),
          (pointed ? 1.1 : 0.72) / c.z,
        );
      }
  }
  if (game.valley.plans && !state.review)
    plannedSites(g, state, (plan, wings) =>
      drawBuilding(
        g,
        state,
        { building: plan.id, rotated: plan.rotated, wings },
        plan.i,
        t,
        now,
      ),
    );
  ambience(g, state, t, now);
  zoneOverlays(g, state, true);
  if (state.management?.layer === "workers") drawRoutes(g, state);
  if (!state.review) {
    workerMarkers(g, state, now);
    if (!state.management) drawOrders(g, state, visible);
  }
  visitors(g, state, now, t);
  for (const [key, finish] of Object.entries(game.clearing ?? {})) {
    if (staffed.has(+key)) continue;
    const { x, y, r } = cells[key];
    if (Math.abs(x - c.x) > halfX + 75 || Math.abs(y - c.y) > halfY + 160)
      continue;
    const id = resource(game, +key, now);
    if (id < 0) continue;
    const height = (0.64 + r * 0.58) * treeHeights[treeStyle(+key)] * 52;
    g.save();
    g.translate(x, y);
    clearingWork(g, id, finish, now, t, c.z, height);
    g.restore();
  }
  if (state.inspection?.until > now) {
    for (const i of state.inspection.tiles)
      footprint(g, { ...cells[i], size: 1 }, "#f04e38aa", "#fff1b8");
  }
  if (state.review?.area) {
    const r = state.review;
    const { left, right, top, bottom } = r.area;
    polygon(
      g,
      "#75281918",
      [
        ground(left, top),
        ground(right + 1, top),
        ground(right + 1, bottom + 1),
        ground(left, bottom + 1),
      ],
      "#fff5cf",
      2 / c.z,
    );
    r.paths ??= [
      [tilePath(r.remove), r.plan ? "#16966095" : "#e03322aa", "#ffdbbc"],
      [tilePath(r.keep), r.plan ? "#ce3627ac" : "#ffcf4780", "#ffdf7e"],
    ];
    g.save();
    for (const [path, color, edge] of r.paths) {
      g.fillStyle = color;
      g.fill(path);
      if (c.z >= 0.35) {
        g.strokeStyle = edge;
        g.lineWidth = 2.6;
        g.stroke(path);
      }
    }
    g.restore();
    return;
  }
  if (state.tool === "construct" && state.suggested != null)
    footprint(g, { ...cells[state.suggested], size: 1 }, "#f5c546aa", "#fff");
  if (state.roadTiles)
    for (const i of state.roadTiles)
      footprint(
        g,
        { ...cells[i], size: 1 },
        canPlace(game, i, now) && game.mailbox !== i
          ? "#79efac96"
          : "#d15b5b80",
        "#ffefba",
      );
  if (state.plan) {
    const { error, pieces, floor } = state.plan;
    const panels = new Set(
      pieces.filter((p) => p.id === FENCE).map((p) => p.i),
    );
    for (const i of new Set([...floor, ...pieces.map((p) => p.i)]))
      footprint(
        g,
        { ...cells[i], size: 1 },
        state.plan.blocked?.length
          ? state.plan.blocked.includes(i)
            ? "#f43421cc"
            : "#ead98855"
          : error
            ? "#de493d80"
            : "#87ee8d65",
        error ? "#fff1dd" : "#fffeda",
      );
    g.save();
    g.globalAlpha = error ? 0.38 : 0.82;
    for (const p of pieces) {
      const { x, y } = center(p.i);
      g.save();
      g.translate(x, y);
      if (p.id === FENCE)
        rails(
          g,
          p.rotated,
          [-1, 1, -tiles, tiles].map(
            (d) =>
              panels.has(p.i + d) || game.plots[p.i + d]?.building === FENCE,
          ),
          p.gate ? "closed" : undefined,
        );
      else {
        const wings = foundation(p.id, p.rotated),
          shift = buildingOrigin(wings);
        g.translate(shift.x, shift.y);
        drawBuilding(g, state, { building: p.id, wings }, p.i, t, now);
      }
      g.restore();
    }
    g.restore();
    return;
  }
  if (cell && state.tool === "carry") {
    const a = state.herd[state.carry];
    const error = dropError(
      game,
      state.herd,
      state.carry,
      hover,
      state.stopRow,
      now,
    );
    footprint(
      g,
      { ...cell, size: 1 },
      error ? "#e65a3a80" : "#31d68988",
      error ? "#ff997c" : "#fffac8",
    );
    if (a) {
      g.save();
      g.translate(cell.x, cell.y - 14 + Math.sin(t * 4) * 2);
      animalArt(g, { id: a.id, kind: a.kind, face: a.face }, t);
      for (const side of [-1, 1]) {
        const x = side * (a.kind === 0 ? 10 : 17);
        oval(g, x, 2, 9, 5, "#985733", side * -0.34);
        oval(g, x, 0, 8, 4, "#ffdc99", side * -0.34);
        oval(g, x + side * 6, -3, 3, 5, "#ffedbe", side * 0.5);
      }
      g.restore();
    }
    return;
  }
  if (cell && !reserved(hover)) {
    const moving = state.mailDrop != null || state.tool === "mailmove";
    const editing = state.tool === "edit" && state.moving != null;
    const preview =
      moving ||
      editing ||
      state.tool === "restore" ||
      state.tool === "sapling" ||
      state.tool === "construct" ||
      (state.tool === "place" && state.item >= 0);
    const plan =
      state.tool === "construct" || state.tool === "draft"
        ? buildingPlan(game, hover, state.design, state.rotated, now)
        : null;
    const ok = plan
      ? !plan.error && !plan.sites.length
      : editing
        ? fitsMove(game, state.moving, hover, now)
        : preview
          ? canPlace(game, hover) && hover !== game.mailbox
          : owned(game, hover);
    const base = editing ? state.moving : (game.plots[hover]?.wing ?? hover);
    if (plan?.wings.length) {
      for (const part of plan.cells) {
        if (!onMap(hover, part.d)) continue;
        footprint(
          g,
          { ...cells[part.i], size: 1 },
          part.reason
            ? part.removable
              ? "#eeb73590"
              : "#ce483aaa"
            : "#44cf8988",
          part.reason ? "#ffba8d" : "#d0ffca",
        );
      }
    }
    if ((editing || !state.tool) && game.plots[base]?.wings) {
      const target = editing ? hover : base;
      for (const d of [0, ...game.plots[base].wings]) {
        const part = cells[target + d];
        if (!part || !onMap(target, d)) continue;
        footprint(
          g,
          { ...part, size: 1 },
          ok ? "#ffea8733" : "#de593466",
          ok ? "#ffecab" : "#ff815e",
        );
      }
    }
    if (preview && ok) {
      const size = radius({ building: state.design });
      if (state.tool === "construct" && size)
        footprint(
          g,
          { u: cell.u - size, v: cell.v - size, size: 2 * size + 1 },
          "#49e3ef3c",
          "#abfbef",
        );
      g.save();
      g.globalAlpha = 0.75;
      g.translate(cell.x, cell.y);
      if (moving) mailbox(g, true, t);
      else if (state.tool === "place") ornament(g, state.item, t);
      else {
        const p =
          state.tool === "restore"
            ? state.restore
            : editing
              ? game.plots[state.moving]
              : {
                  building: state.design,
                  rotated: state.rotated,
                  wings: plan?.wings,
                };
        if (p?.wings?.length) {
          const shift = buildingOrigin(p.wings);
          g.translate(shift.x, shift.y);
          drawBuilding(g, state, p, hover, t, now);
        } else if (p?.item !== undefined) ornament(g, p.item, t);
        else if (treeFor(p)) {
          if (editing) drawBuilding(g, state, p, hover, t, now);
          else fruitTree(g, treeFor(p), 0.12, false, t);
        } else if (p?.building >= 6)
          facility(g, p.building, t, p, state.sky.season);
        else if (p) structure(g, p.building, p.rotated, t);
      }
      g.restore();
    }
    footprint(
      g,
      { ...cell, size: 1 },
      ok ? "#fff8c332" : "#e65a3a55",
      ok ? "#fffde3" : "#ff8c67",
    );
  }
}
export function miniMap(g, state) {
  const { game, camera: c, w, h } = state;
  const { width: mw, height: mh } = g.canvas;
  const dirty = plotEdits(game).mini;
  let base = state.miniBase;
  const rebuild =
    !base ||
    base.game !== game ||
    base.level !== game.level ||
    base.canvas.width !== mw ||
    base.canvas.height !== mh ||
    dirty.size > 64;
  if (rebuild) {
    const canvas = document.createElement("canvas");
    canvas.width = mw;
    canvas.height = mh;
    base = state.miniBase = {
      canvas,
      game,
      level: game.level,
      counts: new Uint16Array(mw * mh),
      occupied: new Uint8Array(cells.length),
    };
  }
  if (rebuild || dirty.size) {
    // Several plots can touch the same minimap pixel. Count owners so
    // removing a plot never erases its neighbor or leaves a brown fringe.
    const { canvas, occupied, counts } = base;
    const ctx = canvas.getContext("2d");
    const sx = mw / width,
      sy = mh / height;
    ctx.fillStyle = "#a36b32";
    // Upload once on first load, even when thousands of cells are planted.
    const raster = rebuild ? ctx.createImageData(mw, mh) : null;
    function update(i) {
      const value = Number(!!game.plots[i]);
      if (occupied[i] === value) return;
      occupied[i] = value;
      const { x, y } = cells[i];
      const l = Math.round((x - 22) * sx),
        r = Math.max(l + 1, Math.round((x + 22) * sx));
      const t = Math.round((y - 18) * sy),
        b = Math.max(t + 1, Math.round((y + 18) * sy));
      for (let v = t; v < b; v++)
        for (let u = l; u < r; u++) {
          const k = v * mw + u;
          if (value) {
            if (counts[k]++ !== 0) continue;
            if (raster) {
              const j = k * 4;
              raster.data[j] = 0xa3;
              raster.data[j + 1] = 0x6b;
              raster.data[j + 2] = 0x32;
              raster.data[j + 3] = 255;
            } else ctx.fillRect(u, v, 1, 1);
          } else if (--counts[k] === 0) ctx.clearRect(u, v, 1, 1);
        }
    }
    if (rebuild) {
      for (let i = 0; i < cells.length; i++) update(i);
      ctx.putImageData(raster, 0, 0);
    } else dirty.forEach(update);
    dirty.clear();
    base.key = null;
  }
  const key = [
    c.x - w / 2 / c.z,
    c.y - h / 2 / c.z,
    w / c.z,
    h / c.z,
    state.cart?.x ?? -1000,
    state.cart?.y ?? -1000,
  ]
    .map((n, i) => Math.round(n * (i % 2 ? mh / height : mw / width) * 4))
    .join();
  if (base.key === key) return;
  base.key = key;
  g.resetTransform();
  g.clearRect(0, 0, mw, mh);
  g.setTransform(mw / width, 0, 0, mh / height, 0, 0);
  polygon(g, "#548267", surface);
  footprint(g, estate(game), "#bfd97c", "#ffdf86");
  g.drawImage(base.canvas, 0, 0, width, height);
  footprint(g, barn, "#db5334", "#fff");
  if (state.cart) oval(g, state.cart.x, state.cart.y, 85, 85, "#ffb338");
  g.strokeStyle = "#fffdeb";
  g.lineWidth = 32;
  g.strokeRect(c.x - w / 2 / c.z, c.y - h / 2 / c.z, w / c.z, h / c.z);
}
