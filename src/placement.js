import { owned, canPlace, SIZE, index, inside } from "./farm.js";
import { foundation, onMap } from "./footprints.js";
import { nearWater, resource } from "./land.js";
import { gameNow } from "./clock.js";
import { wild } from "./seasons.js";
import { reserved } from "./farm.js";
// Search only on demand. A clear lot wins over a nearer site needing removal.
export function findLot(
  s,
  origin,
  id,
  rotated = false,
  yard = false,
  now = gameNow(),
) {
  const offsets = yard
    ? Array.from(
        { length: 25 },
        (_, n) => (n % 5) - 2 + (Math.floor(n / 5) - 2) * SIZE,
      )
    : [0, ...foundation(id, rotated)];
  const x = origin % SIZE,
    y = Math.floor(origin / SIZE);
  let fallback;
  for (let r = 0; r < SIZE; r++) {
    for (let v = Math.max(0, y - r); v <= Math.min(SIZE - 1, y + r); v++) {
      for (let u = x - r; u <= x + r; u += Math.abs(v - y) === r ? 1 : 2 * r) {
        if (!inside(u, v)) continue;
        const i = index(u, v);
        if (!owned(s, i) || (id === 57 && !nearWater(i))) continue;
        let clear = true,
          valid = true;
        for (const d of offsets) {
          const j = i + d;
          if (
            !onMap(i, d) ||
            !owned(s, j) ||
            s.mailbox === j ||
            s.clearing?.[j] ||
            s.plots[j] ||
            reserved(j) ||
            wild(s, j)
          ) {
            valid = false;
            break;
          }
          if (!canPlace(s, j, now)) {
            if (resource(s, j, now) < 0) {
              valid = false;
              break;
            }
            clear = false;
          }
        }
        if (valid && clear) return { i, clear };
        if (valid) fallback ??= { i, clear };
      }
    }
  }
  return fallback;
}
