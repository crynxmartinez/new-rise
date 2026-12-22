import { closed, large, pressure, pipeLimit, noSource } from "./lines.js";

const tiles = (n) => n + " " + (n === 1 ? "tile" : "tiles");
const previews = new WeakMap();

export const pressureLeft = (d, limit) => Math.max(0, limit - d);
export function waterTip(value, d, limit = pipeLimit) {
  if (closed(value))
    return "Valve closed\nSelect Valve and click here to reopen it.";
  if (d === noSource)
    return "No water source\nConnect to a working pump, well or tank. Check for closed valves.";
  if (d > limit) {
    const extra = d - limit;
    return (
      "Low pressure · " +
      tiles(extra) +
      " beyond reach\nSmall pipes reach " +
      limit +
      " tiles. Select Main and upgrade " +
      extra +
      " small pipe " +
      (extra === 1 ? "tile" : "tiles") +
      " along the route back to the source."
    );
  }
  return (
    (large(value) ? "Water main" : "Small pipe") +
    " · " +
    (d === limit
      ? "At the pressure limit"
      : tiles(limit - d) + " of small pipe left") +
    " · " +
    Math.floor((100 * pressureLeft(d, limit)) / limit) +
    "% pressure left"
  );
}

// Each quote has a fixed path. Only recalculate when the route, pipes or
// available sources change, never for ordinary camera movement or animation.
export function waterPreview(grid, q) {
  if (
    !q ||
    q.district ||
    !["pipe", "main"].includes(q.tool) ||
    !q.ids.length ||
    !q.edits.length
  )
    return null;
  const limit = grid.limit;
  const cached = previews.get(q);
  if (cached?.base === grid.dist && cached.limit === limit) return cached;
  const mask = grid.lines.w.slice();
  for (const [i, v] of q.edits) mask[i] = v;
  const dist = pressure(mask, null, grid.waterOutlets);
  let reached = 0,
    over = 0,
    blocked = false,
    furthest = 0;
  for (const i of q.ids) {
    const d = dist[i];
    if (closed(mask[i])) blocked = true;
    if (d === noSource) continue;
    if (d > limit) over = Math.max(over, d - limit);
    else {
      reached++;
      furthest = Math.max(furthest, d);
    }
  }
  const count = reached + " / " + q.ids.length + " tiles in reach";
  const summary = blocked
    ? count + " · Open the closed valve."
    : over
      ? tiles(over) +
        " too far. Use Main to stay within the " +
        limit +
        "-tile limit."
      : !reached
        ? "No water source · Connect a working pump, well or tank."
        : furthest === limit
          ? "At the " + limit + "-tile limit. Continue with Main."
          : tiles(limit - furthest) +
            " of small pipe left · " +
            furthest +
            " / " +
            limit +
            " used.";
  const title = blocked
    ? "Valve closed"
    : over
      ? "Low pressure"
      : reached
        ? "Water pressure"
        : "Disconnected";
  const result = {
    base: grid.dist,
    limit,
    dist,
    mask,
    summary,
    title,
    reached,
    over,
    blocked,
  };
  previews.set(q, result);
  return result;
}
