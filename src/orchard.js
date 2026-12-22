import { gameNow } from "./clock.js";

// Append-only inventory IDs. A bonus season affects selling, never seed availability.
export const fieldCrops = [
  ["Potato", 1, 30, 5, 14, 2],
  ["Onion", 1, 40, 6, 18, 0],
  ["Cucumber", 2, 60, 16, 20, 1, 30],
  ["Lettuce", 2, 35, 8, 20, 0],
  ["Garlic", 3, 85, 14, 47, 3],
  ["Bell pepper", 3, 90, 23, 32, 1, 42],
  ["Rice", 4, 135, 24, 83, 2],
  ["Chili", 4, 115, 29, 44, 1, 55],
  ["Blueberry", 5, 145, 36, 59, 1, 65],
  ["Lavender", 5, 170, 32, 119, 0],
  ["Cotton", 6, 200, 39, 149, 2],
  ["Sugarcane", 6, 230, 45, 176, 3],
].map(([name, level, seconds, cost, price, bonus, regrow], i) => ({
  id: 11 + i,
  name,
  level,
  seconds,
  cost,
  price,
  bonus,
  regrow,
}));

export const trees = [
  ["Apple", 5, 2, 85, 120, 34, 2, "#e44432"],
  ["Lemon", 13, 2, 95, 130, 38, 3, "#ffdb32"],
  ["Peach", 14, 3, 115, 150, 48, 1, "#ff9468"],
  ["Cherry", 15, 4, 145, 165, 57, 0, "#ce1748"],
  ["Pear", 16, 5, 175, 180, 68, 2, "#c2de45"],
  ["Orange", 17, 6, 210, 200, 82, 3, "#ff891b"],
].map(([fruit, product, level, cost, seconds, price, bonus, color], i) => ({
  building: 33 + i,
  name: fruit + " tree",
  fruit,
  product,
  level,
  cost,
  seconds: seconds + 180 + 20 * i,
  first: seconds + 180 + 20 * i + 300,
  price,
  bonus,
  color,
  description:
    "Water each cycle for an extra fruit every second watered harvest.",
}));
export const treeFor = (p) => trees[p?.building - 33];
export const fruitReady = (p, now) =>
  (p?.building === 15 || !!treeFor(p)) && !p.until && !(p.fruit > now);
export function treeGrowth(p, now) {
  return Math.min(
    1,
    Math.max(
      0,
      1 -
        (p.fruit - now) /
          ((p.picked ? treeFor(p).seconds : treeFor(p).first) * 1000),
    ),
  );
}
export function treeStage(p, now) {
  const f = treeGrowth(p, now);
  if (f >= 1) return "Ready to pick";
  if (f < 0.5)
    return p.picked ? "Growing back" : f < 0.23 ? "Sapling" : "Young tree";
  return f < 0.72 ? "In bloom" : "Ripening";
}
export function pickFruit(s, i, now = gameNow(), worker) {
  const p = s.plots[i];
  if (!fruitReady(p, now)) return false;
  const tree = treeFor(p);
  const id = tree?.product ?? 5;
  let stock = s.valley.stock;
  if (worker) {
    worker.cargo ??= s.produce.map(() => 0);
    worker.fruitCargo ??= stock.map(() => 0);
    stock = worker.fruitCargo;
  }
  const base = tree ? 1 : (p.rank || 1) + 1;
  // Carry half-fruit credits forward so watering adds exactly 50% over time.
  const halves = (p.half ? 1 : 0) + (p.watered ? base : 0);
  stock[id] += base + Math.floor(halves / 2) + (p.pollinated ? 1 : 0);
  delete p.pollinated;
  p.half = !!(halves % 2);
  p.watered = false;
  p.fruit = now + (tree?.seconds ?? 300) * 1000;
  if (tree) p.picked = true;
  return true;
}
export function unload(s, w) {
  if (!w.cargo) return;
  w.cargo.forEach((n, i) => (s.produce[i] += n));
  w.fruitCargo?.forEach((n, i) => (s.valley.stock[i] += n));
  w.goodsCargo?.forEach((n, i) => (s.goods[i] += n));
  delete w.goodsCargo;
  delete w.cargo;
  delete w.fruitCargo;
}
const bonuses = new Map([
  ...fieldCrops.map((c) => [c.id, c.bonus]),
  ...trees.map((t) => [40 + t.product, t.bonus]),
]);
export const inSeason = (id, season) => bonuses.get(id) === season;
