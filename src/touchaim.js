import { index, inside, needsWater, owned, remaining } from "./farm.js";
import { fruitReady } from "./orchard.js";
import { startStroke } from "./stroke.js";

// Crops are drawn above their own tile and a fingertip covers several tiles, so
// touch looks around the exact point for something the tool can work on.
const RING = [-1, 0, 1].flatMap((v) => [-1, 0, 1].map((u) => ({ u, v })));
// Art rises toward the tiles behind it. Aim slightly in front of the finger.
const LEAN = 0.35;
// These tools only touch ripe or thirsty plants, so a wide brush is harmless.
const WIDE = ["harvest", "water"];

export function useful(game, tool, i, now) {
  const p = game.plots[i];
  if (!p || !owned(game, i)) return false;
  if (tool === "harvest")
    return p.id === undefined
      ? fruitReady(p, now)
      : !p.dry && remaining(p, now) === 0;
  if (tool === "water") return needsWater(p, now);
  if (tool === "plant" || tool === "unplow")
    return ["id", "building", "item", "wing"].every((k) => p[k] === undefined);
  return false;
}

export function around(point) {
  const u = Math.floor(point.u),
    v = Math.floor(point.v);
  const far = (t) =>
    Math.hypot(t.u + 0.5 - point.u - LEAN, t.v + 0.5 - point.v - LEAN);
  return RING.map((d) => ({ u: u + d.u, v: v + d.v }))
    .filter((t) => inside(t.u, t.v))
    .sort((a, b) => far(a) - far(b))
    .map((t) => index(t.u, t.v));
}

// The touched tile wins when it is useful. Otherwise take the closest one.
export function aim(game, tool, point, now) {
  const exact = inside(Math.floor(point.u), Math.floor(point.v))
    ? index(Math.floor(point.u), Math.floor(point.v))
    : -1;
  if (exact >= 0 && useful(game, tool, exact, now)) return exact;
  return around(point).find((i) => useful(game, tool, i, now)) ?? exact;
}

// A drag that starts away from anything useful moves the map instead, so the
// farm never gets stuck under the controls while a tool is selected.
export function touchStroke(game, tool, seed, point, now) {
  const { u, v } = point;
  if (tool === "plow") return startStroke(game, tool, seed, point);
  const target = aim(game, tool, point, now);
  if (target < 0 || !useful(game, tool, target, now)) return null;
  if (!WIDE.includes(tool)) return startStroke(game, tool, seed, { u, v });
  return startStroke(game, tool, seed, point, (at) =>
    around(at).filter((i) => useful(game, tool, i, now)),
  );
}

// Left alone, a browser treats a drag on the farm as a page swipe and spends the
// next tap on stopping it, so the button under that tap never responds.
export function ownTouches(canvas) {
  for (const type of ["touchstart", "touchmove", "touchend"])
    canvas.addEventListener(
      type,
      (event) => {
        if (event.cancelable) event.preventDefault();
      },
      { passive: false },
    );
}
