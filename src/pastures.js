import { routesChanged } from "./routes.js";
import { tiles } from "./world.js";

export const FENCE = 1,
  COOP = 4,
  PEN = 5;
export const animalHomes = [COOP, PEN, 40, 41, 42, 43, 44];
export const shelter = (id) => animalHomes.includes(id);
export const accepts = (id, kind) =>
  id !== undefined && id === [COOP, PEN, PEN, 40, PEN, 41, 42, 43, 44][kind];
const allowance = { [FENCE]: 32, [COOP]: 1, [PEN]: 1 };
export function validHomes(s) {
  const left = { ...allowance };
  for (const p of s.plots) {
    if (!p) continue;
    if (p.starter !== undefined && (p.starter !== true || !left[p.building]))
      return false;
    if (p.starter) left[p.building]--;
    if (
      p.gate !== undefined &&
      (p.building !== FENCE || !["open", "closed"].includes(p.gate))
    )
      return false;
  }
  return s.animals.every(
    (a) =>
      (a.pasture === undefined ||
        (a.home === undefined &&
          Number.isInteger(a.pasture) &&
          a.pasture >= 0 &&
          a.pasture < s.plots.length)) &&
      (a.home === undefined ||
        (Number.isInteger(a.home) &&
          accepts(s.plots[a.home]?.building, a.kind))),
  );
}

// Only changes to rails, gates and shelters affect the enclosure map.
const cache = new WeakMap();
const stocks = new WeakMap();
export function starterKit(game) {
  if (!stocks.has(game)) {
    const available = { ...allowance };
    for (const p of game.plots) if (p?.starter) available[p.building]--;
    stocks.set(game, available);
  }
  return stocks.get(game);
}
export function invalidateYards(game, resetStock = false) {
  if (resetStock) stocks.delete(game);
  cache.delete(game);
}
function enclosed(game, home, gates = null, known) {
  if (known?.has(home)) return known.get(home);
  const region = new Set([home]);
  const start = (tiles - 10 - game.level * 10) / 2;
  for (const i of region) {
    const x = i % tiles,
      y = Math.floor(i / tiles);
    if (
      x <= start ||
      y <= start ||
      x >= tiles - start - 1 ||
      y >= tiles - start - 1 ||
      known?.get(i) === null
    ) {
      if (known) for (const tile of region) known.set(tile, null);
      return null;
    }
    for (const n of [i - 1, i + 1, i - tiles, i + tiles]) {
      const p = game.plots[n];
      if (gates && p?.gate) gates.add(n);
      if (p?.building !== FENCE || (!gates && p.gate === "open")) region.add(n);
    }
  }
  if (known) for (const tile of region) known.set(tile, region);
  return region;
}
export function yardGates(game, home) {
  const layout = yards(game);
  const key = layout.homes.get(home) || layout.outings.get(home) || home;
  if (!layout.gates.has(key)) {
    const gates = new Set();
    layout.gates.set(key, enclosed(game, home, gates) ? [...gates] : []);
  }
  return layout.gates.get(key);
}
export function yards(game) {
  if (cache.has(game)) return cache.get(game);
  const openRegions = new Map(),
    closedRegions = new Map();
  const homes = new Map(),
    outings = new Map(),
    inside = new Set();
  game.plots.forEach((p, i) => {
    if (!shelter(p?.building) || (p.until && !p.upgrading)) return;
    const visited = openRegions.has(i);
    const region = enclosed(game, i, null, openRegions);
    homes.set(i, region);
    if (!region) {
      const pasture = enclosed(game, i, new Set(), closedRegions);
      if (pasture) outings.set(i, pasture);
    }
    if (region && !visited) for (const tile of region) inside.add(tile);
  });
  const result = { homes, inside, outings, openRegions, gates: new Map() };
  cache.set(game, result);
  return result;
}
// Also recognize a hand-built pen without a shelter. Reuse the topology
// cache until a fence, gate, or shelter changes.
export function fencedArea(game, i) {
  const layout = yards(game);
  return enclosed(game, i, null, layout.openRegions);
}
export function animalZone(game, data) {
  if (data.home !== undefined) return yards(game).homes.get(data.home);
  return data.pasture !== undefined
    ? fencedArea(game, data.pasture)
    : undefined;
}
// Homes retain their previous capacity during upgrades or while the gate is open.
export function homeCapacity(plot) {
  return shelter(plot?.building) && (!plot.until || plot.upgrading)
    ? 2 + 2 * (plot.rank || 1)
    : 0;
}
export function homeSpace(game, home) {
  return (
    homeCapacity(game.plots[home]) -
    game.animals.filter((a) => a.home === home).length
  );
}
export function assign(game, id, home) {
  const a = game.animals[id];
  if (!a || !accepts(game.plots[home]?.building, a.kind)) return false;
  if (a.home !== home && homeSpace(game, home) <= 0) return false;
  delete a.pasture;
  if (a.home === home) delete a.home;
  else a.home = home;
  return true;
}
export function setGate(game, i, mode) {
  const p = game.plots[i];
  if (p?.building !== FENCE || !["open", "closed", "rail"].includes(mode))
    return false;
  if (mode === "rail") delete p.gate;
  else p.gate = mode;
  routesChanged(game);
  invalidateYards(game);
  return true;
}
export function links(plots, i) {
  const x = i % tiles;
  return [-1, 1, -tiles, tiles].map(
    (d, k) =>
      !((k === 0 && x === 0) || (k === 1 && x === tiles - 1)) &&
      plots[i + d]?.building === FENCE,
  );
}
