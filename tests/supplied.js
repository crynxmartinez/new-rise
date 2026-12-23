import { refined } from "../src/costs.js";
// Stock every building material, for tests that are not about costs.
export function supply(s, n = 500) {
  for (const id of refined) s.valley.stock[id] += n;
  return s;
}
