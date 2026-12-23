import { tiles } from "./world.js";
import { rank } from "./catalog.js";
import { shelter, yards } from "./pastures.js";
import { canPlace, setPlot, owned, reserved, penStats } from "./farm.js";
import { resource, obstacles, buildings } from "./land.js";
import { gameNow } from "./clock.js";

import {
  maxLevel,
  baseSize,
  foundation,
  sizeLabel,
  boundsOf,
  offsets,
  onMap,
  stageOf,
} from "./footprints.js";
export { sizeLabel } from "./footprints.js";
const directions = [-1, 1, -tiles, tiles];
function free(s, from, i, j, now) {
  if (!onMap(i, j - i)) return false;
  if (from !== undefined && (j === from || s.plots[j]?.wing === from))
    return true;
  return j !== s.mailbox && !s.clearing?.[j] && canPlace(s, j, now);
}
export function obstacle(s, i, d, now) {
  const j = i + d;
  if (!onMap(i, d) || !owned(s, j)) return "Outside your farm";
  if (free(s, undefined, i, j, now)) return "";
  if (reserved(j)) return "Barn";
  if (j === s.mailbox) return "Mailbox";
  if (s.clearing?.[j]) return "Clearing in progress";
  const p = s.plots[j];
  if (p?.wing !== undefined || p?.building !== undefined)
    return buildings[s.plots[p.wing ?? j].building].name;
  if (p?.item !== undefined) return "Decoration";
  if (p?.id !== undefined) return "Growing crop";
  if (p) return "Plowed soil";
  return obstacles[resource(s, j, now)]?.name ?? "Protected terrain";
}

export function buildingPlan(s, i, id, rotated = false, now = gameNow()) {
  const wings = foundation(id, rotated);
  const cells = [0, ...wings].map((d) => {
    const j = i + d;
    const reason = obstacle(s, i, d, now);
    const removable =
      !!reason &&
      onMap(i, d) &&
      owned(s, j) &&
      !reserved(j) &&
      j !== s.mailbox &&
      !s.plots[j] &&
      !s.clearing?.[j] &&
      resource(s, j, now) >= 0;
    return { i: j, d, reason, removable };
  });
  const hard = cells.find((c) => c.reason && !c.removable);
  return {
    wings,
    cells,
    error: hard?.reason || "",
    sites: cells.filter((c) => c.removable).map((c) => c.i),
  };
}
export function expansionPlan(s, i, now = gameNow(), direction) {
  const p = s.plots[i];
  if (!p || rank(p) >= maxLevel(p.building) || (rank(p) + 1) % 10 !== 0)
    return null;
  const { left, top, width, height } = boundsOf(p.wings);
  const zone = shelter(p.building) && yards(s).homes.get(i);
  const pasture = zone && penStats(s, i, now);
  // Add one continuous strip. Avoid long narrow buildings.
  const options = directions
    .filter((d) =>
      Math.abs(d) === 1 ? width <= height + 1 : height <= width + 1,
    )
    .map((id) => {
      const horizontal = Math.abs(id) === 1;
      const wings = offsets(
        left - (id === -1),
        top - (id === -tiles),
        width + Number(horizontal),
        height + Number(!horizontal),
      );
      const cells = wings
        .filter((d) => !p.wings?.includes(d))
        .map((d) => ({ d, reason: obstacle(s, i, d, now) }));
      if (
        pasture &&
        !cells.some((c) => c.reason) &&
        cells.length > pasture.space - pasture.count
      ) {
        for (const c of cells) c.reason = "Enlarge the pasture first";
      }
      return { id, wings, cells, blocked: cells.some((c) => c.reason) };
    });
  const selected =
    direction === undefined
      ? (options.find((o) => !o.blocked) ?? options[0])
      : options.find((o) => o.id === direction);
  return {
    current: sizeLabel(p.wings),
    next: selected ? sizeLabel(selected.wings) : null,
    options,
    selected,
    wings: selected?.wings,
    blocked: !selected || selected.blocked,
  };
}
export function fitsMove(s, from, to, now = gameNow()) {
  const p = s.plots[from];
  return (
    !!p &&
    from !== to &&
    free(s, from, to, to, now) &&
    (p.wings || []).every((d) => free(s, from, to, to + d, now))
  );
}
export function clearWings(s, i) {
  for (const d of s.plots[i]?.wings || [])
    if (s.plots[i + d]?.wing === i) setPlot(s, i + d, null);
}
export function occupyWings(s, i, wings) {
  if (!wings?.length) return;
  s.plots[i].wings = wings;
  for (const d of wings) setPlot(s, i + d, { wing: i });
}
export function validFootprint(s, i, p) {
  if (p.wing !== undefined) {
    const root = s.plots[p.wing];
    return (
      Object.keys(p).length === 1 &&
      Number.isInteger(p.wing) &&
      Array.isArray(root?.wings) &&
      root.wings.includes(i - p.wing)
    );
  }
  const lv = rank(p) + (p.upgrading ? 1 : 0),
    stage = stageOf(lv);
  if (p.wings === undefined) return !stage;
  const ds = p.wings;
  if (
    !Array.isArray(ds) ||
    !ds.length ||
    ds.length > 24 ||
    !ds.every(Number.isInteger) ||
    ds.includes(0) ||
    new Set(ds).size !== ds.length
  )
    return false;
  const { width, height } = boundsOf(ds);
  if (width * height !== ds.length + 1 || width > 5 || height > 5) return false;
  const [w, h] = baseSize(p.building, p.rotated);
  // Pre-update buildings may have started as a single tile or a two/four-tile upgrade.
  const bases = [
    [w, h],
    [1, 1],
  ];
  if (maxLevel(p.building) === 30 && lv >= 2) bases.push([1, 2], [2, 1]);
  if (maxLevel(p.building) === 30 && lv >= 3) bases.push([2, 2]);
  return (
    bases.some(
      ([a, b]) => width >= a && height >= b && width + height === a + b + stage,
    ) &&
    ds.every(
      (d) =>
        onMap(i, d) &&
        owned(s, i + d) &&
        !reserved(i + d) &&
        s.plots[i + d]?.wing === i,
    )
  );
}
