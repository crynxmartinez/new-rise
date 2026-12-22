import { tiles } from "./world.js";
import { rank } from "./catalog.js";
import { canPlace, setPlot, owned, reserved } from "./farm.js";
import { resource, obstacles, buildings } from "./land.js";
import { gameNow } from "./clock.js";

// Only the anchor runs production. Extra tiles point to it and share its lifetime.
const growing = new Set([
  3, 4, 5, 40, 41, 42, 43, 44, 11, 12, 13, 14, 16, 17, 18, 20,
]);
const directions = [-1, 1, -tiles, tiles];
const squares = [-1, 1].flatMap((x) =>
  [-tiles, tiles].map((y) => [x, y, x + y]),
);
export const sizeLabel = (wings = []) =>
  wings.length === 3 ? "2 × 2" : wings.length ? "2 × 1" : "1 × 1";

function onMap(i, j) {
  return (
    j >= 0 && j < tiles * tiles && Math.abs((i % tiles) - (j % tiles)) <= 1
  );
}
function free(s, from, i, j, now) {
  if (!onMap(i, j)) return false;
  if (from !== undefined && (j === from || s.plots[j]?.wing === from))
    return true;
  return j !== s.mailbox && !s.clearing?.[j] && canPlace(s, j, now);
}
function obstacle(s, i, d, now) {
  const j = i + d;
  if (!onMap(i, j) || !owned(s, j)) return "Outside your farm";
  if (free(s, i, i, j, now)) return "";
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

// Choices are relative to the original anchor. An existing room never moves.
export function expansionPlan(s, i, now = gameNow(), direction) {
  const p = s.plots[i];
  if (!growing.has(p?.building)) return null;
  const current = sizeLabel(p.wings);
  if (rank(p) >= 3) return { current };
  const first = rank(p) === 1;
  const shapes = first
    ? directions.map((d) => [d])
    : squares.filter((ds) => !p.wings || ds.includes(p.wings[0]));
  const options = shapes.map((wings) => {
    const added = wings.filter((d) => !p.wings?.includes(d));
    const id = added.length === 3 ? added[2] : added[0];
    const cells = added.map((d) => ({ d, reason: obstacle(s, i, d, now) }));
    return { id, wings, cells, blocked: cells.some((c) => c.reason) };
  });
  // The default direction leaves space when possible for a later 2 × 2 upgrade.
  const square =
    first &&
    direction === undefined &&
    squares.find((ds) => ds.every((d) => free(s, i, i, i + d, now)));
  const selected =
    direction === undefined
      ? (options.find((o) => o.id === square?.[0]) ??
        options.find((o) => !o.blocked) ??
        options[0])
      : options.find((o) => o.id === direction);
  return {
    current,
    next: first ? "2 × 1" : "2 × 2",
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
  if (!wings) return;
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
  if (p.wings === undefined) return true; // Older upgrades keep their existing one-tile plot.
  const ds = p.wings,
    lv = rank(p) + (p.upgrading ? 1 : 0);
  if (!growing.has(p.building) || !Array.isArray(ds)) return false;
  const shape =
    lv === 2
      ? ds.length === 1 && directions.includes(ds[0])
      : lv === 3 &&
        ds.length === 3 &&
        squares.some((a) => a.every((d, k) => d === ds[k]));
  return (
    shape && ds.every((d) => onMap(i, i + d) && s.plots[i + d]?.wing === i)
  );
}
