import { index, inside, PLOW_COST, tend, SIZE, remaining } from "./farm.js";

import { fruitReady } from "./orchard.js";
import { bounds } from "./routines.js";

// Use a single time for the entire selection. No plot scans during pointer movement.
export function harvestBox(s, a, b, now) {
  if (a < 0 || b < 0 || a >= SIZE * SIZE || b >= SIZE * SIZE) return 0;
  const { left, top, right, bottom } = bounds(a, b);
  let n = 0;
  for (let v = top; v <= bottom; v++)
    for (let u = left; u <= right; u++) {
      const i = index(u, v),
        p = s.plots[i];
      if (
        !p ||
        !(p.id !== undefined ? remaining(p, now) === 0 : fruitReady(p, now))
      )
        continue;
      if (!tend(s, i, "harvest", 0, now)) n++;
    }
  return n;
}

// Walk grid boundaries in pointer order, including tiles between mouse events.
// A line through a corner enters the diagonal tile without touching either side.
export function* crossedTiles(start, end) {
  let u = Math.floor(start.u),
    v = Math.floor(start.v);
  const lastU = Math.floor(end.u),
    lastV = Math.floor(end.v);
  const du = end.u - start.u,
    dv = end.v - start.v;
  const su = Math.sign(du),
    sv = Math.sign(dv);
  while (true) {
    if (inside(u, v)) yield index(u, v);
    if (u === lastU && v === lastV) return;
    const nextU =
      u === lastU ? Infinity : (u + (su > 0 ? 1 : 0) - start.u) / du;
    const nextV =
      v === lastV ? Infinity : (v + (sv > 0 ? 1 : 0) - start.v) / dv;
    if (nextU <= nextV + 1e-10) u += su;
    if (nextV <= nextU + 1e-10) v += sv;
  }
}

// nearby(point) lists extra tiles a fingertip covers. A mouse stays exact.
export function startStroke(game, tool, seed, start, nearby) {
  if (!["plow", "unplow", "plant", "harvest", "water"].includes(tool))
    return null;
  const visited = new Set();
  let previous = start;
  return {
    tool,
    count: 0,
    tiles: [],
    error: "",
    get empty() {
      if (tool === "plow") return game.coins < PLOW_COST;
      return tool === "plant" && !game.seeds[seed];
    },
    extend(point) {
      const exact = [...crossedTiles(previous, point)];
      const tiles = nearby
        ? exact.flatMap((i) =>
            nearby({ u: (i % SIZE) + 0.5, v: Math.floor(i / SIZE) + 0.5 }),
          )
        : exact;
      for (const tile of tiles) {
        if (this.empty) {
          if (!this.count && tool === "plow")
            this.error = "Not enough gold to plow";
          break;
        }
        if (visited.has(tile)) continue;
        visited.add(tile);
        const restored = game.restored?.[tile];
        const error = tend(game, tile, tool, seed);
        if (error) this.error ||= error;
        else {
          this.count++;
          if (tool === "plow") this.tiles.push([tile, restored]);
        }
      }
      previous = point;
    },
  };
}
