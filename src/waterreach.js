import { closed, large, pressure, pipeLimit, noSource } from "./lines.js";

const tiles = (n) => n + " " + (n === 1 ? "tile" : "tiles");
const previews = new WeakMap();

export function waterTip(value, d) {
  if (closed(value))
    return "Valve closed\nSelect Valve and click here to reopen it.";
  if (d === noSource)
    return "No water source\nConnect to a working pump, well or tank. Check for closed valves.";
  if (d > pipeLimit) {
    const extra = d - pipeLimit;
    return (
      "Low pressure · " +
      tiles(extra) +
      " beyond reach\nSmall pipes reach " +
      pipeLimit +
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
    (d === pipeLimit
      ? "At the pressure limit"
      : tiles(pipeLimit - d) + " of small pipe left")
  );
}

// Each quote has a fixed path. Only recalculate when the route, pipes or
// available sources change, never for ordinary camera movement or animation.
export function waterPreview(grid, q) {
  if (
    !q ||
    !["pipe", "main"].includes(q.tool) ||
    !q.ids.length ||
    !q.edits.length
  )
    return null;
  const cached = previews.get(q);
  if (cached?.base === grid.dist) return cached;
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
    if (d > pipeLimit) over = Math.max(over, d - pipeLimit);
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
        pipeLimit +
        "-tile limit."
      : !reached
        ? "No water source · Connect a working pump, well or tank."
        : furthest === pipeLimit
          ? "At the " + pipeLimit + "-tile limit. Continue with Main."
          : tiles(pipeLimit - furthest) +
            " of small pipe left · " +
            furthest +
            " / " +
            pipeLimit +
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
