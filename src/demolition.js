import { canDismantle, dismantle, SIZE } from "./farm.js";
import { paths } from "./catalog.js";
import { buildings } from "./land.js";
import { bounds } from "./routines.js";
import { FENCE, shelter } from "./pastures.js";
import { garden } from "./village.js";
import { treeFor } from "./orchard.js";
import { refundParts, sumParts } from "./costs.js";

export const removalFilters = {
  fences: "Fences only",
  roads: "Roads only",
  all: "Everything",
};

export function demolitionPlan(s, a, b, filter = "all") {
  if (!Object.hasOwn(removalFilters, filter)) return null;
  if (![a, b].every((i) => Number.isInteger(i) && i >= 0 && i < s.plots.length))
    return null;
  const area = bounds(a, b),
    { left, right, top, bottom } = area;
  const seen = new Set(),
    targets = [],
    remove = [],
    keep = [],
    counts = new Map(),
    returned = [];
  let wood = 0,
    stone = 0,
    starter = 0,
    skipped = 0;
  const inside = (i) =>
    i % SIZE >= left &&
    i % SIZE <= right &&
    i >= top * SIZE &&
    i < (bottom + 1) * SIZE;
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      const tile = y * SIZE + x,
        i = s.plots[tile]?.wing ?? tile;
      const p = s.plots[i];
      if (p?.building === undefined || treeFor(p) || garden(p) || seen.has(i))
        continue;
      seen.add(i);
      if (filter === "fences" && p.building !== FENCE) continue;
      if (filter === "roads" && !paths.includes(p.building)) continue;
      const cells = [i, ...(p.wings ?? []).map((d) => i + d)];
      if (
        !cells.every(inside) ||
        !canDismantle(s, i) ||
        (shelter(p.building) && s.animals.some((a) => a.home === i))
      ) {
        skipped++;
        keep.push(...cells);
        continue;
      }
      targets.push({ i, plot: p });
      remove.push(...cells);
      counts.set(p.building, (counts.get(p.building) ?? 0) + 1);
      const cost = buildings[p.building];
      if (p.starter) starter++;
      else {
        wood += cost.wood;
        stone += cost.stone;
        returned.push(refundParts(p));
      }
    }
  return {
    a,
    b,
    area,
    filter,
    targets,
    remove,
    keep,
    counts,
    wood,
    stone,
    parts: sumParts(returned),
    starter,
    skipped,
    fences: counts.get(FENCE) || 0,
  };
}

// Recheck the approved set, including object identity, before changing the first tile.
export function applyDemolition(s, approved) {
  const current = demolitionPlan(s, approved.a, approved.b, approved.filter);
  if (
    !current ||
    !current.targets.length ||
    current.targets.length !== approved.targets.length ||
    current.targets.some(
      ({ i, plot }, k) =>
        i !== approved.targets[k].i || plot !== approved.targets[k].plot,
    )
  )
    return false;
  for (const { i } of current.targets) dismantle(s, i);
  return true;
}
