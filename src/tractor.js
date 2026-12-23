import { tend, owned, remaining, crops } from "./farm.js";
import { ready } from "./catalog.js";
import { powered } from "./grid.js";
import { rankAt, rule } from "./policy.js";
import { jobTiles } from "./jobs.js";
import { learned, places, FAST_MOTORS } from "./town.js";
import { TRACTOR_SHED } from "./sites.js";
import { FUEL } from "./costs.js";

const SIZE = 100;
const STEP_MS = 1100;
const STEPS_PER_FUEL = 25;
const MAX_CATCH_UP = 30;

export const reachOf = (p) => 4 + 2 * (p.rank || 1);
export const stepTime = (s, p) =>
  STEP_MS /
  (1 + 0.35 * ((p.rank || 1) - 1)) /
  (learned(s, FAST_MOTORS) ? 1.5 : 1);
export const validTractor = (p) =>
  p.tractor === undefined ||
  (p.building === TRACTOR_SHED &&
    Number.isInteger(p.tractor?.cell) &&
    p.tractor.cell >= 0 &&
    p.tractor.cell < SIZE * SIZE &&
    Number.isInteger(p.tractor.from) &&
    p.tractor.from >= 0 &&
    p.tractor.from < SIZE * SIZE &&
    Number.isFinite(p.tractor.next) &&
    p.tractor.next >= 0 &&
    Number.isInteger(p.tractor.tank) &&
    p.tractor.tank >= 0 &&
    p.tractor.tank <= STEPS_PER_FUEL &&
    (p.tractor.sow === undefined || !!crops[p.tractor.sow]) &&
    (p.tractor.off === undefined || p.tractor.off === true));

const near = (a, b) =>
  Math.max(
    Math.abs((a % SIZE) - (b % SIZE)),
    Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)),
  );
function taken(s) {
  const tiles = new Set();
  for (const w of Object.values(s.valley.workers))
    for (const i of jobTiles(w.queue)) tiles.add(i);
  return tiles;
}
// What a row needs. Empty rows only count while there are seeds for them.
function workAt(s, i, sow, busy, now) {
  const p = s.plots[i];
  if (!p || p.building !== undefined || p.item !== undefined) return "";
  if (p.wing !== undefined || !owned(s, i) || !rankAt(s, i) || busy.has(i))
    return "";
  if (p.dry) return "water";
  if (p.id !== undefined) return remaining(p, now) ? "" : "harvest";
  const spare = s.seeds[sow] > rule(s, "seedFloor");
  return spare && crops[sow]?.level <= s.level ? "plant" : "";
}
function nextCell(s, home, p, busy, now) {
  const reach = reachOf(p),
    x = home % SIZE,
    y = Math.floor(home / SIZE);
  let best,
    top = Infinity;
  for (let v = Math.max(0, y - reach); v <= Math.min(SIZE - 1, y + reach); v++)
    for (
      let u = Math.max(0, x - reach);
      u <= Math.min(SIZE - 1, x + reach);
      u++
    ) {
      const i = v * SIZE + u;
      if (!workAt(s, i, p.tractor.sow, busy, now)) continue;
      const away = near(p.tractor.cell, i);
      if (away < top) {
        best = i;
        top = away;
      }
    }
  return best;
}
// A swath three tiles wide. Crops go straight to the barn.
function workSwath(s, p, center, busy, now) {
  let harvested = 0;
  for (const dy of [-SIZE, 0, SIZE])
    for (const dx of [-1, 0, 1]) {
      const i = center + dx + dy;
      if (near(i, center) > 1 || !s.plots[i]) continue;
      if (workAt(s, i, p.tractor.sow, busy, now) === "harvest") {
        const crop = s.plots[i].id;
        if (tend(s, i, "harvest", 0, now)) continue;
        p.tractor.sow = crop;
        harvested++;
      }
      if (workAt(s, i, p.tractor.sow, busy, now) === "plant")
        tend(s, i, "plant", p.tractor.sow, now);
      // New rows are watered in the same pass.
      if (s.plots[i].dry) tend(s, i, "water", 0, now);
    }
  return harvested;
}
function refuel(s, i, p) {
  if (powered(s, i) || p.tractor.tank > 0) return true;
  if (!s.valley.stock[FUEL]) return false;
  s.valley.stock[FUEL]--;
  p.tractor.tank = STEPS_PER_FUEL;
  return true;
}
export function tractorStatus(s, i, now) {
  const p = s.plots[i];
  if (!ready(p)) return "Under construction";
  if (p.tractor?.off) return "Parked";
  if (!powered(s, i) && !p.tractor?.tank && !s.valley.stock[FUEL])
    return "Needs power or biofuel";
  if (!p.tractor) return "Starting";
  return nextCell(s, i, p, taken(s), now) === undefined
    ? "Waiting for crops to ripen"
    : "Working the fields";
}
export function toggleTractor(s, i) {
  const p = s.plots[i];
  if (p?.building !== TRACTOR_SHED || !ready(p)) return false;
  p.tractor ??= { cell: i, from: i, next: 0, tank: 0 };
  if (p.tractor.off) delete p.tractor.off;
  else p.tractor.off = true;
  return true;
}
export function runTractors(s, now, notify) {
  const sheds = places(s, TRACTOR_SHED);
  if (!sheds.length) return false;
  let changed = false,
    busy;
  for (const i of sheds) {
    const p = s.plots[i];
    if (!ready(p) || p.tractor?.off || s.valley.paused) continue;
    p.tractor ??= { cell: i, from: i, next: now, tank: 0 };
    const t = p.tractor;
    const pace = stepTime(s, p);
    if (now - t.next > pace * MAX_CATCH_UP) t.next = now - pace * MAX_CATCH_UP;
    let total = 0;
    while (t.next <= now) {
      const cell = nextCell(s, i, p, (busy ??= taken(s)), now);
      if (cell === undefined || !refuel(s, i, p)) {
        // Look again soon, but keep the tractor where it stopped.
        t.from = t.cell;
        t.next = now + 3000;
        break;
      }
      t.from = t.cell;
      t.cell = cell;
      if (!powered(s, i)) t.tank--;
      total += workSwath(s, p, cell, busy, now);
      changed = true;
      t.next += pace * Math.max(1, near(t.from, cell) / 3);
    }
    t.next = Math.round(t.next);
    if (total) notify(i, "Tractor · +" + total + " crops");
  }
  return changed;
}
