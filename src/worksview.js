import { dimensions, buildingOrigin } from "./architecture.js";
import { foundation } from "./footprints.js";
import { polygon } from "./models.js";
import { ground } from "./world.js";
import { center } from "./farm.js";
import { places } from "./town.js";
import { planCells } from "./plans.js";
import { beltLines, beltLinks } from "./conveyor.js";
import { stepTime } from "./tractor.js";
import { buildStage, drawSlab, beltCrate } from "./worksart.js";
import { TRACTOR_SHED, CONVEYOR } from "./sites.js";

const SIZE = 100,
  WALL = 52,
  BELT_GLIDE_MS = 4000,
  WHEEL_TURN = 0.055;

// New buildings appear as a slab, then walls, then a roof.
export function risingBuilding(g, p, now, draw) {
  const { w, d, wall, peak } = p.wings?.length
    ? dimensions(p)
    : { w: 1, d: 1, wall: 0.8, peak: 0.4 };
  drawSlab(g, w, d);
  const stage = buildStage(p, now);
  if (!stage) return;
  const bottom = (w + d) * 15,
    tall = bottom * 2 + (wall + peak) * WALL;
  g.save();
  g.beginPath();
  g.rect(-300, bottom - (tall * stage) / 3.6, 600, tall);
  g.clip();
  draw();
  g.restore();
}
export function plannedSites(g, state, draw) {
  const { game, camera: c } = state;
  for (const plan of game.valley.plans ?? []) {
    const { x, y } = center(plan.i);
    if (
      Math.abs(x - c.x) > state.w / (2 * c.z) + 200 ||
      Math.abs(y - c.y) > state.h / (2 * c.z) + 200
    )
      continue;
    for (const i of planCells(game, plan)) {
      const u = i % SIZE,
        v = Math.floor(i / SIZE);
      polygon(
        g,
        "#ffd76a55",
        [
          ground(u, v),
          ground(u + 1, v),
          ground(u + 1, v + 1),
          ground(u, v + 1),
        ],
        "#fff3c4",
        1.6 / c.z,
      );
    }
    const wings = foundation(plan.id, plan.rotated);
    const shift = buildingOrigin(wings);
    g.save();
    g.globalAlpha = 0.5;
    g.translate(x + shift.x, y + shift.y);
    draw(plan, wings);
    g.restore();
  }
}
const spins = new WeakMap();
// Tractors slide between swaths. Parked ones stay inside the shed.
export function tractorActors(s, now) {
  const list = [];
  for (const i of places(s, TRACTOR_SHED)) {
    const p = s.plots[i],
      t = p.tractor;
    if (!t || t.off || t.cell === i) continue;
    const a = center(t.from),
      b = center(t.cell);
    const pace =
      stepTime(s, p) *
      Math.max(
        1,
        Math.max(
          Math.abs((t.from % SIZE) - (t.cell % SIZE)),
          Math.abs(Math.floor(t.from / SIZE) - Math.floor(t.cell / SIZE)),
        ) / 3,
      );
    const k =
      t.from === t.cell
        ? 1
        : Math.max(0, Math.min(1, 1 - (t.next - now) / pace));
    const x = a.x + (b.x - a.x) * k,
      y = a.y + (b.y - a.y) * k;
    const last = spins.get(p) ?? { x, y, spin: 0, face: 1 };
    const dx = x - last.x;
    const next = {
      x,
      y,
      spin: last.spin + Math.hypot(dx, y - last.y) * WHEEL_TURN,
      face: Math.abs(dx) > 0.05 ? Math.sign(dx) : last.face,
    };
    spins.set(p, next);
    list.push({ ...next, tractor: i, moving: k < 1 });
  }
  return list;
}
export function movingGoods(g, s, now) {
  if (!places(s, CONVEYOR).length) return;
  for (const line of beltLines(s)) {
    if (!(now - line.moved?.at < BELT_GLIDE_MS)) continue;
    const phase = ((now - line.moved.at) / 1000) % 1;
    for (const i of line.tiles) {
      const { x, y } = center(i);
      g.save();
      g.translate(x, y);
      beltCrate(g, beltLinks(s, i), phase);
      g.restore();
    }
  }
}
