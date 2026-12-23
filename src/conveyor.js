import { CONVEYOR } from "./sites.js";
import { mapRevision } from "./farm.js";
import { learned, FAST_MOTORS } from "./town.js";
import { BARN, freightNodes, haulPlan, transport } from "./freight.js";

const SIZE = 100;
const BELT_MS = 2500;
const sides = [1, -1, SIZE, -SIZE];
const beside = (a, b) =>
  Math.abs((a % SIZE) - (b % SIZE)) +
    Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE)) ===
  1;

// Belts that touch form one line. A line serves every building beside it.
const cache = new WeakMap();
export function beltLines(s) {
  const revision = mapRevision(s);
  const known = cache.get(s);
  if (known?.revision === revision) return known.lines;
  // Lines keep their pace when something else on the map changes.
  const before = new Map(known?.lines.map((l) => [l.tiles[0], l]));
  const seen = new Set(),
    lines = [];
  for (let i = 0; i < s.plots.length; i++) {
    if (s.plots[i]?.building !== CONVEYOR || seen.has(i)) continue;
    const tiles = [i],
      serves = new Set();
    seen.add(i);
    for (let k = 0; k < tiles.length; k++)
      for (const d of sides) {
        const j = tiles[k] + d;
        if (j < 0 || j >= SIZE * SIZE || !beside(tiles[k], j)) continue;
        if (inBarn(j)) {
          serves.add(BARN);
          continue;
        }
        const p = s.plots[j];
        if (p?.building === CONVEYOR) {
          if (!seen.has(j)) {
            seen.add(j);
            tiles.push(j);
          }
        } else if (p?.building !== undefined) serves.add(j);
        else if (p?.wing !== undefined) serves.add(p.wing);
      }
    const { next = 0, moved } = before.get(i) ?? {};
    lines.push({ tiles, serves, next, moved, crew: { cell: i, queue: [] } });
  }
  cache.set(s, { revision, lines });
  return lines;
}
// Which neighbors a belt joins, as bits: right, left, front, back.
export function beltLinks(s, i) {
  let links = 0;
  for (const [n, d] of sides.entries()) {
    const j = i + d;
    if (j < 0 || j >= SIZE * SIZE || !beside(i, j)) continue;
    if (s.plots[j]?.building === CONVEYOR) links |= 1 << n;
  }
  return links;
}
const inBarn = (i) => {
  const x = i % SIZE,
    y = Math.floor(i / SIZE),
    bx = BARN % SIZE,
    by = Math.floor(BARN / SIZE);
  return Math.abs(x - bx) <= 1 && Math.abs(y - by) <= 1;
};
export const lineAt = (s, i) => beltLines(s).find((l) => l.tiles.includes(i));
export const beltServes = (s, i) =>
  beltLines(s).some((l) => l.serves.has(i) && l.serves.size > 1);
// Belts follow the same supply rules as haulers and never touch reserves.
export function runBelts(s, now) {
  const lines = beltLines(s);
  if (!lines.length || s.valley.paused) return false;
  const wait = BELT_MS / (learned(s, FAST_MOTORS) ? 1.5 : 1);
  let changed = false;
  for (const line of lines) {
    if (line.serves.size < 2 || line.next > now) continue;
    line.next = now + wait;
    if (!freightNodes(s).some((i) => line.serves.has(i) && s.plots[i].route))
      continue;
    const reachable = (_, i) => line.serves.has(i);
    const load = haulPlan(s, line.crew, now, { reachable });
    if (!load || transport(s, line.crew, load).error) continue;
    transport(s, line.crew, {
      action: "Unload",
      i: line.crew.freight.to,
    });
    // A full store sends the load back to where it came from.
    if (line.crew.freight)
      transport(s, line.crew, { action: "Unload", i: BARN });
    line.moved = { at: now, key: load.shipment.key };
    changed = true;
  }
  return changed;
}
