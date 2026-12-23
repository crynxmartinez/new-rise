import { pay } from "./ledger.js";
import { room } from "./reserves.js";
import { WAX } from "./costs.js";
import { yards, homeCapacity } from "./pastures.js";
import { gameNow } from "./clock.js";
import { price, sale } from "./seasons.js";
export const maturity = 300000;
export const species = [
  {
    name: "Chicken",
    home: 4,
    level: 1,
    product: "Egg",
    action: "Collect egg",
    seconds: 60,
    price: 12,
    cost: 80,
  },
  {
    name: "Cow",
    home: 5,
    level: 1,
    product: "Milk",
    action: "Milk cow",
    seconds: 100,
    price: 32,
    cost: 190,
  },
  {
    name: "Sheep",
    home: 5,
    level: 1,
    product: "Wool",
    action: "Shear",
    seconds: 120,
    price: 40,
    cost: 160,
  },
  ...[
    ["Duck", "Duck egg", "Gather egg", 150, 47, 210, 2, 40],
    ["Goat", "Goat milk", "Milk goat", 210, 68, 310, 3, 5],
    ["Rabbit", "Soft fiber", "Brush rabbit", 240, 85, 380, 4, 41],
    ["Pig", "Truffle", "Collect truffle", 300, 115, 470, 5, 42],
    ["Bee colony", "Honey", "Gather honey", 360, 125, 550, 6, 43],
    ["Horse", "Cart delivery", "Collect fare", 420, 165, 710, 7, 44],
  ].map(([name, product, action, seconds, price, cost, level, home]) => ({
    name,
    product,
    action,
    seconds,
    price,
    cost,
    level,
    home,
  })),
];
export const traits = [
  "Hardy",
  "Quick producer",
  "Easy keeper",
  "Prize quality",
  "Fertile",
  "Golden",
  "Friendly",
];
export const traitInfo = [
  "Standard care",
  "15% shorter cycles",
  "Free feeding",
  "Extra goods at high happiness",
  "20% shorter breeding",
  "Golden coat and extra goods",
  "15 extra happiness",
];
export const coats = ["Natural", "Chestnut", "Silver", "Dappled"];
export const identity = (s, id) => s.animals[id]?.uid ?? id;
export function registerAnimal(s, a) {
  a.uid = s.nextAnimal ?? s.animals.length;
  s.nextAnimal = a.uid + 1;
  s.animals.push(a);
}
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
  return { ...save, version: 5, animals, goods: species.map(() => 0) };
}
const count = (n) => Number.isSafeInteger(n) && n >= 0;
export function validLivestock(s) {
  const paired = new Set(),
    ids = new Map();
  if (
    !Array.isArray(s.animals) ||
    (s.nextAnimal !== undefined && !count(s.nextAnimal))
  )
    return false;
  if (s.familyBook !== undefined) {
    if (
      !s.familyBook ||
      typeof s.familyBook !== "object" ||
      Array.isArray(s.familyBook)
    )
      return false;
    for (const [key, a] of Object.entries(s.familyBook)) {
      if (
        !count(+key) ||
        !validName(a?.name) ||
        !species[a.kind] ||
        (a.parents !== undefined &&
          (!Array.isArray(a.parents) || !a.parents.every(count)))
      )
        return false;
      ids.set(+key, a.kind);
    }
  }
  for (const [id, a] of s.animals.entries()) {
    const uid = identity(s, id);
    if (
      !count(uid) ||
      uid >= (s.nextAnimal ?? s.animals.length) ||
      ids.has(uid) ||
      !a
    )
      return false;
    ids.set(uid, a.kind);
  }
  function validFamily(a, id) {
    if (
      (a.coat !== undefined && (!count(a.coat) || !coats[a.coat])) ||
      (a.trait !== undefined && (!count(a.trait) || !traits[a.trait])) ||
      (a.favorite !== undefined && typeof a.favorite !== "boolean")
    )
      return false;
    if (
      a.nest?.genes &&
      (!count(a.nest.genes.coat) ||
        !coats[a.nest.genes.coat] ||
        !count(a.nest.genes.trait) ||
        !traits[a.nest.genes.trait] ||
        typeof a.nest.genes.rare !== "boolean")
    )
      return false;
    if (a.restUntil !== undefined && !count(a.restUntil)) return false;
    if (
      a.parents !== undefined &&
      (!count(a.born) ||
        !Array.isArray(a.parents) ||
        a.parents.length !== 2 ||
        (a.kind !== 7 && a.parents[0] === a.parents[1]) ||
        !a.parents.every(
          (parent) =>
            count(parent) &&
            parent < identity(s, id) &&
            ids.get(parent) === a.kind,
        ))
    )
      return false;
    if (a.nest === undefined) return true;
    const mate = a.nest?.mate;
    if (
      !count(mate) ||
      (mate === id && a.kind !== 7) ||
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
    s.goods.length === species.length &&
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
    s.level < (spec.level || 1) ||
    s.coins < spec.cost ||
    s.animals.length >= herdCapacity(s)
  )
    return false;
  pay(s, -spec.cost, "Animals");
  registerAnimal(s, {
    kind,
    trait: [1, 2, 3, 4, 6][Math.floor(Math.random() * 5)],
    coat: Math.floor(Math.random() * 4),
    born: now,
    ready: now + Math.max(maturity, spec.seconds * 1000),
    fed: false,
  });
  return true;
}
export function feed(s, id, now = gameNow()) {
  const a = s.animals[id];
  if (!a || a.fed || a.ready <= now || (a.trait !== 2 && !s.produce[1]))
    return false;
  if (a.trait !== 2) s.produce[1]--;
  applyFeed(a, now);
  return true;
}
export function applyFeed(a, now) {
  a.treated = now + 180000;
  if (a.ready <= now || a.fed) return;
  a.fed = true;
  a.ready = Math.max(
    a.born !== undefined ? a.born + maturity : now,
    now + Math.ceil((a.ready - now) / 2),
  );
}
export function happiness(a, now = gameNow()) {
  return Math.min(
    100,
    50 +
      (a.trait === 6 ? 15 : 0) +
      (a.home !== undefined ? 10 : 0) +
      (a.treated > now ? 30 : 0) +
      (a.drank > now ? 15 : 0) +
      (a.pet > now ? 15 : 0),
  );
}
export function collect(s, id, now = gameNow(), worker) {
  const a = s.animals[id];
  if (!a || a.ready > now) return false;
  if (worker) {
    worker.cargo ??= s.produce.map(() => 0);
    worker.goodsCargo ??= species.map(() => 0);
    worker.fruitCargo ??= s.valley.stock.map(() => 0);
  }
  const goods = worker?.goodsCargo ?? s.goods;
  goods[a.kind]++;
  if (a.trait === 5 || (a.trait === 3 && happiness(a, now) >= 80))
    goods[a.kind]++;
  if (s.valley && (a.rare || happiness(a, now) >= 90)) {
    if (a.kind < 3) (worker?.fruitCargo ?? s.valley.stock)[10 + a.kind]++;
    else goods[a.kind]++;
  }
  if (a.kind === 6 && a.dug) {
    s.fertilizer = (s.fertilizer || 0) + 1;
    delete a.dug;
  }
  if (a.kind === 7) {
    s.valley.stock[WAX]++;
  }
  a.fed = false;
  const level = s.plots[a.home]?.rank || 1;
  a.ready =
    now +
    Math.round(
      (species[a.kind].seconds * (a.trait === 1 ? 850 : 1000)) /
        (1 + (level - 1) * 0.25),
    );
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
  const revenue = qty * price(s, species[kind].price, 60 + kind, now);
  if (room(s, 2) < revenue) return false;
  s.goods[kind] -= qty;
  pay(s, revenue, "Animal sales");
  sale(s, 60 + kind, qty, now, revenue);
  return true;
}
