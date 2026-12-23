import { obstacle } from "./expansion.js";
import { foundation } from "./footprints.js";
import { gameNow } from "./clock.js";
import { paths } from "./catalog.js";
import {
  canPlace,
  construct,
  owned,
  reserved,
  index,
  SIZE,
  inside,
} from "./farm.js";
import { FENCE, shelter, setGate, starterKit } from "./pastures.js";
import { buildings, resource } from "./land.js";

// A single plan drives the preview and the all-or-nothing purchase on release.
export function yardPlan(
  s,
  id,
  from,
  to = from,
  rotated = false,
  now = gameNow(),
) {
  const pieces = [],
    floor = [];
  const plan = { pieces, floor, error: "", cost: 0 };
  const blocked = [];
  const fail = (message) => ({ ...plan, error: message });
  if (!owned(s, from) || !owned(s, to)) return fail("Stay inside your farm");
  let x = from % SIZE,
    y = Math.floor(from / SIZE),
    X = to % SIZE,
    Y = Math.floor(to / SIZE);
  const kit = starterKit(s);
  if (shelter(id)) {
    if ((buildings[id].level || 1) > s.level)
      return fail("Upgrade the barn first");
    X = x + 2;
    Y = y + 2;
    x -= 2;
    y -= 2;
    plan.home = index(x + 1, y + 1);
    plan.cost = kit[id] ? 0 : buildings[id].wood;
  } else if (id === FENCE) {
    [x, X] = [Math.min(x, X), Math.max(x, X)];
    [y, Y] = [Math.min(y, Y), Math.max(y, Y)];
    if ((X - x === 1 || Y - y === 1) && x < X && y < Y) {
      if (X - x >= Y - y) y = Y = Math.floor(from / SIZE);
      else x = X = from % SIZE;
    }
  } else return fail("Choose a fence or an animal home");
  const homeTiles = new Set(
    plan.home === undefined
      ? []
      : [plan.home, ...foundation(id).map((d) => plan.home + d)],
  );
  const loop = x < X && y < Y;
  // Prefer a gate with a clear step on both sides, facing the camera.
  let entrance,
    best = -Infinity;
  const clear = (i) =>
    owned(s, i) &&
    !homeTiles.has(i) &&
    i !== s.mailbox &&
    !reserved(i) &&
    (paths.includes(s.plots[i]?.building) || canPlace(s, i, now));
  let error = "",
    rails = 0;
  for (let u = x; u <= X; u++)
    for (let v = y; v <= Y; v++) {
      const i = index(u, v);
      if (!inside(u, v) || !owned(s, i))
        return fail(
          "Outside your land · Keep the whole yard and its fence inside the boundary",
        );
      const edge = u === x || u === X || v === y || v === Y;
      if (!edge && plan.home === undefined) continue;
      if (!edge) floor.push(i);
      if (edge && s.plots[i]?.building === FENCE) continue;
      if (resource(s, i, now) >= 0 && !reserved(i)) {
        if (edge || homeTiles.has(i)) blocked.push(i);
      } else if (!canPlace(s, i, now) || i === s.mailbox || reserved(i)) {
        plan.blocked ??= [];
        plan.blocked.push(i);
        error ||=
          (obstacle(s, i, 0, now) || "Occupied") +
          " at " +
          (u + 1) +
          ", " +
          (v + 1) +
          (shelter(id)
            ? " · Need a 5×5 yard. Try Find space."
            : " · Clear this tile first.");
      }
      if (!edge && i !== plan.home) continue;

      const turn =
        x === X && y === Y ? rotated : loop ? v !== Y && v !== y : x === X;
      const piece = { i, id: edge ? FENCE : id, rotated: edge && turn };
      pieces.push(piece);
      if (loop && edge && ((u !== x && u !== X) || (v !== y && v !== Y))) {
        const step = turn ? 1 : SIZE;
        const distance = Math.abs(turn ? v - (y + Y) / 2 : u - (x + X) / 2);
        const score =
          (clear(i - step) && clear(i + step) ? 1000 : 0) +
          (v === Y ? 200 : u === X ? 100 : 0) -
          distance;
        if (score > best) {
          best = score;
          entrance = piece;
        }
      }
      if (edge) rails++;
    }
  if (entrance) entrance.gate = true;
  plan.rails = rails;
  plan.cost += Math.max(0, rails - kit[FENCE]) * buildings[FENCE].wood;
  if (error) return fail(error);
  if (!pieces.length) return fail("Fence already built");
  if (plan.cost > s.materials[0])
    return fail("Need " + (plan.cost - s.materials[0]) + " more timber");
  if (blocked.length) {
    const sites = blocked.filter((i) => !s.clearing?.[i]);
    return {
      ...fail(
        sites.length
          ? "Clear " +
              sites.length +
              " obstacle" +
              (sites.length === 1 ? "" : "s") +
              " first"
          : "Waiting for clearing",
      ),
      sites,
    };
  }
  return plan;
}
export function buildYard(
  s,
  kind,
  from,
  to = from,
  turn = false,
  now = gameNow(),
) {
  const plan = yardPlan(s, kind, from, to, turn, now);
  if (plan.error) return plan;
  for (const { i, id, rotated, gate } of plan.pieces) {
    construct(s, i, id, rotated, now);
    if (gate) setGate(s, i, "closed");
  }
  return plan;
}
