import { yards, homeCapacity } from "./pastures.js";
import { gameNow } from "./clock.js";
import { price, sale } from "./seasons.js";
export const maturity = 180000;
export const species = [
  {
    name: "Chicken",
    product: "Egg",
    action: "Collect egg",
    seconds: 60,
    price: 12,
    cost: 80,
  },
  {
    name: "Cow",
    product: "Milk",
    action: "Milk cow",
    seconds: 100,
    price: 32,
    cost: 190,
  },
  {
    name: "Sheep",
    product: "Wool",
    action: "Shear",
    seconds: 120,
    price: 40,
    cost: 160,
  },
];
const names = [
  "Pip",
  "Maple",
  "Clover",
  "Cloud",
  "Mochi",
  "Hazel",
  "Bean",
  "Pepper",
  "Biscuit",
  "Peach",
  "Basil",
  "Willow",
];
export const validName = (name) =>
  typeof name === "string" &&
  /^[\p{L}\p{N} .'-]{1,22}$/u.test(name) &&
  !!name.trim();
export const animalName = (id, s) =>
  validName(s?.animals[id]?.nickname)
    ? s.animals[id].nickname
    : (names[id] ??
      (species[s?.animals[id]?.kind]?.name || "Animal") + " " + (id + 1));
export const capacity = names.length;
export function herdCapacity(s) {
  let slots = capacity;
  for (const i of yards(s).homes.keys()) slots += homeCapacity(s.plots[i]);
  return slots;
}
export function addLivestock(save, now = gameNow()) {
  const animals = [0, 0, 1, 2, 2].map((kind, i) => ({
    kind,
    ready: now + [15, 37, 30, 45, 68][i] * 1000,
    fed: false,
  }));
  return { ...save, version: 5, animals, goods: [0, 0, 0] };
}
const count = (n) => Number.isSafeInteger(n) && n >= 0;
export function validLivestock(s) {
  const paired = new Set();
  function validFamily(a, id) {
    if (a.restUntil !== undefined && !count(a.restUntil)) return false;
    if (
      a.parents !== undefined &&
      (!count(a.born) ||
        !Array.isArray(a.parents) ||
        a.parents.length !== 2 ||
        a.parents[0] === a.parents[1] ||
        !a.parents.every(
          (parent) =>
            count(parent) && parent < id && s.animals[parent]?.kind === a.kind,
        ))
    )
      return false;
    if (a.nest === undefined) return true;
    const mate = a.nest?.mate;
    if (
      !count(mate) ||
      mate === id ||
      !count(a.nest.due) ||
      s.animals[mate]?.kind !== a.kind ||
      paired.has(id) ||
      paired.has(mate)
    )
      return false;
    paired.add(id);
    paired.add(mate);
    return true;
  }
  return (
    Array.isArray(s.goods) &&
    s.goods.length === 3 &&
    s.goods.every(count) &&
    Array.isArray(s.animals) &&
    s.animals.length >= 5 &&
    // Dismantling a home cannot invalidate or delete an existing herd.
    Array.isArray(s.plots) &&
    s.animals.length <= capacity + 8 * s.plots.length &&
    s.animals.every(
      (a, id) =>
        count(a?.kind) &&
        validFamily(a, id) &&
        !!species[a.kind] &&
        count(a.ready) &&
        typeof a.fed === "boolean",
    )
  );
}
export function buyAnimal(s, kind, now = gameNow()) {
  const spec = species[kind];
  if (
    !count(kind) ||
    !spec ||
    s.coins < spec.cost ||
    s.animals.length >= herdCapacity(s)
  )
    return false;
  s.coins -= spec.cost;
  s.animals.push({
    kind,
    born: now,
    ready: now + spec.seconds * 1000,
    fed: false,
  });
  return true;
}
export function feed(s, id, now = gameNow()) {
  const a = s.animals[id];
  if (!a || a.fed || a.ready <= now || !s.produce[1]) return false;
  s.produce[1]--;
  applyFeed(a, now);
  return true;
}
export function applyFeed(a, now) {
  a.treated = now + 180000;
  if (a.ready <= now || a.fed) return;
  a.fed = true;
  a.ready = Math.max(
    a.parents ? a.born + maturity : now,
    now + Math.ceil((a.ready - now) / 2),
  );
}
export function happiness(a, now = gameNow()) {
  return Math.min(
    100,
    50 +
      (a.home !== undefined ? 10 : 0) +
      (a.treated > now ? 30 : 0) +
      (a.drank > now ? 15 : 0) +
      (a.pet > now ? 15 : 0),
  );
}
export function collect(s, id, now = gameNow()) {
  const a = s.animals[id];
  if (!a || a.ready > now) return false;
  s.goods[a.kind]++;
  if (s.valley && (a.rare || happiness(a, now) >= 90))
    s.valley.stock[10 + a.kind]++;
  a.fed = false;
  const level = s.plots[a.home]?.rank || 1;
  a.ready =
    now +
    Math.round((species[a.kind].seconds * 1000) / (1 + (level - 1) * 0.25));
  return true;
}
export function sellGoods(s, kind, qty, now = gameNow()) {
  if (
    !count(kind) ||
    !species[kind] ||
    !count(qty) ||
    !qty ||
    qty > s.goods[kind]
  )
    return false;
  s.goods[kind] -= qty;
  const revenue = qty * price(s, species[kind].price, 60 + kind, now);
  s.coins += revenue;
  sale(s, 60 + kind, qty, now, revenue);
  return true;
}
