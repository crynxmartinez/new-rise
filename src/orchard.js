import { gameNow } from "./clock.js";
import { fieldCrops, trees, treeOf } from "./plantlist.js";
export { fieldCrops, trees } from "./plantlist.js";

export const treeFor = (p) => treeOf(p?.building);
// Market records mark stock from 40 and animal goods from 60. Later stock
// moves past the animal goods so both stay unique.
export const stockCode = (n) => (n < 20 ? 40 : 80) + n;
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
// A bonus season affects selling, never seed availability.
const bonuses = new Map([
  ...fieldCrops.map((c) => [c.id, c.bonus]),
  ...trees.map((t) => [stockCode(t.product), t.bonus]),
]);
export const inSeason = (id, season) => bonuses.get(id) === season;
