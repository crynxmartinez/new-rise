import assert from "node:assert/strict";
import { setPlot, owned } from "../src/farm.js";
import { install, quoteLine } from "../src/lines.js";
export function lay(s, tool, a, b = a, flip = false) {
  const plan = quoteLine(s, tool, a, b, owned, flip);
  assert.equal(install(s, plan, owned), "");
  return plan.cost;
}
export function services(s, first, last = first) {
  const cash = s.coins;
  setPlot(s, first - 100, { building: 52 });
  setPlot(s, first - 200, { building: 8, rank: 2 });
  lay(s, "cable", first - 100, last, true);
  lay(s, "main", first - 200, last, true);
  s.coins = cash;
}
