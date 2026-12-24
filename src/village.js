import { credit } from "./reserves.js";
import {
  fieldCrops,
  newTrees,
  earlyTrees,
  treeOf,
  treeWith,
  FIRST_CROPS,
} from "./plantlist.js";
import { DAY } from "./seasons.js";
import { gameNow } from "./clock.js";
import {
  SEED_DEPOT,
  COTTAGE,
  ready,
  workerNames,
  professions,
  recipeFor,
} from "./catalog.js";
import { STATION, TRACTOR_SHED } from "./sites.js";
import { SIZE, canPlace, place, setPlot, mapRevision } from "./farm.js";

export const neighbors = [
  [
    "Bea",
    "Baker",
    "I'm making soup for the village. Could you spare a few carrots?",
    "Berry pie recipe",
    "#d15a53",
  ],
  [
    "Tomas",
    "Carpenter",
    "A storm broke the school fence. Can you help with timber?",
    "Four timber for building",
    "#876046",
  ],
  [
    "Lila",
    "Florist",
    "I need bright flowers for the market. I'll bring you a seed.",
    "Flower arch and sunflower seeds",
    "#b84f87",
  ],
  [
    "Sora",
    "Animal keeper",
    "I'm cooking breakfast for the stable crew. Have any eggs?",
    "Three animal feed",
    "#238a86",
  ],
  [
    "Niko",
    "Orchard keeper",
    "I'm filling picnic baskets for the harvest crew.",
    "Apple tree decoration",
    "#708a37",
  ],
  [
    "Mira",
    "Cook",
    "I'm testing a new recipe at the inn. Can you help?",
    "Kitchen garden seeds",
    "#6553a0",
  ],
];
const cropWish = (c) => [
  c.name,
  "produce",
  c.id,
  2,
  Math.ceil(c.price * 2.8),
  "Buy " +
    c.name.toLowerCase() +
    " seeds at the market and sow on plowed soil.",
];
const fruitWish = (t) => [
  t.fruit,
  "stock",
  t.product,
  1,
  Math.ceil(t.price * 1.45),
  "Open Plant → Fruit trees and grow a " + t.fruit.toLowerCase() + " tree.",
];
// Saved favors point at a place in this list. Add new wishes at the end.
export const needs = [
  [
    "Carrot",
    "produce",
    0,
    3,
    45,
    "Buy carrot seeds, plow three tiles, then plant and harvest.",
  ],
  ["Timber", "materials", 0, 2, 24, "Chop a tree or buy timber in the market."],
  [
    "Sunflower",
    "produce",
    5,
    1,
    75,
    "Accept for a seed, then plant it on plowed land.",
  ],
  ["Egg", "goods", 0, 2, 36, "Collect from chickens or send a rancher."],
  [
    "Wheat",
    "produce",
    1,
    2,
    55,
    "Plant wheat seeds and harvest the ripe stalks.",
  ],
  ["Bread", "stock", 1, 1, 155, "Bake flour and eggs in a bakery."],
  ["Planks", "stock", 7, 1, 42, "Process timber at the sawmill."],
  ["Apple", "stock", 5, 2, 94, "Pick ripe apples at the orchard."],
  ["Cheese", "stock", 2, 1, 124, "Process milk at the dairy."],
  ["Jam", "stock", 4, 1, 140, "Use strawberries at the preserves kitchen."],
  ...fieldCrops.slice(0, FIRST_CROPS).map(cropWish),
  ...earlyTrees.slice(1).map(fruitWish),
  ...fieldCrops.slice(FIRST_CROPS).map(cropWish),
  ...newTrees.map(fruitWish),
];
export const bagFor = (s, key) => (key === "stock" ? s.valley.stock : s[key]);
export function initVillage(s, now = gameNow()) {
  const v = s.valley;
  if (!v.village) {
    v.village = {
      next: now + 35000,
      visit: 0,
      friends: neighbors.map(() => 0),
      favors: [],
      garden: [],
      departed: {},
    };
  }
  for (const w of Object.values(v.workers))
    if (
      w.home === undefined &&
      w.due === undefined &&
      !w.leaving &&
      !w.temporary
    )
      w.legacy = true;
  return v.village;
}
export function validVillage(v) {
  const c = v.village;
  if (c === undefined) return true;
  const num = (x) => Number.isSafeInteger(x) && x >= 0,
    tile = (x) => num(x) && x < 10000,
    opt = (x) => x === undefined || num(x);
  const list = (a, n) => Array.isArray(a) && a.length <= n;
  const validRequest = (f) =>
    num(f?.id) &&
    !!neighbors[f.id] &&
    num(f.type) &&
    !!needs[f.type] &&
    num(f.end);
  return (
    num(c.next) &&
    num(c.visit) &&
    list(c.friends, 6) &&
    c.friends.length === 6 &&
    c.friends.every(num) &&
    list(c.favors, 3) &&
    c.favors.every(validRequest) &&
    new Set(c.favors.map((f) => f.id)).size === c.favors.length &&
    (!c.guest ||
      (validRequest(c.guest) &&
        tile(c.guest.cell) &&
        tile(c.guest.gate) &&
        ["arrive", "stay", "exit"].includes(c.guest.mode) &&
        opt(c.guest.since))) &&
    list(c.garden, 10000) &&
    c.garden.every((p) => garden(p) && num(p.color) && p.color <= 3) &&
    !!c.departed &&
    typeof c.departed === "object" &&
    !Array.isArray(c.departed) &&
    Object.entries(c.departed).every(
      ([k, w]) =>
        num(+k) &&
        workerNames[k] &&
        (w?.role === undefined || (num(w.role) && !!professions[w.role])) &&
        num(w?.xp) &&
        num(w.tools) &&
        w.tools <= 3 &&
        num(w.pack) &&
        w.pack <= 3,
    ) &&
    Object.values(v.workers).every(
      (w) =>
        opt(w?.due) &&
        opt(w?.left) &&
        opt(w?.leaving) &&
        (w?.pendingHome === undefined || tile(w.pendingHome)),
    )
  );
}
export function requestType(s, id) {
  const known = s.valley.village.friends[id];
  const workshop = (b) => s.plots.some((p) => p?.building === b && ready(p));
  if (known) {
    // Only ask for new goods the player can supply or is already growing.
    if (known % 2 === 0) {
      const growing = new Set(),
        orchard = new Set();
      for (const p of s.plots) {
        if (p?.id >= 11) growing.add(p.id);
        if (treeOf(p?.building)) orchard.add(p.building);
      }
      const choices = needs.slice(10).flatMap(([, key, n], j) => {
        const plant = key === "produce" ? fieldCrops[n - 11] : treeWith(n);
        if (plant.level > s.level) return [];
        return bagFor(s, key)[n] ||
          (key === "produce" && s.seeds[n]) ||
          (key === "produce" ? growing.has(n) : orchard.has(plant.building))
          ? [j + 10]
          : [];
      });
      if (choices.length)
        return choices[(s.valley.village.visit + id) % choices.length];
    }
    if (id === 0 && workshop(14)) return 9;
    if (
      id === 0 &&
      workshop(11) &&
      workshop(3) &&
      s.animals.some((a) => a.kind === 0)
    )
      return 5;
    if (id === 1 && workshop(17)) return 6;
    if (id === 4 && (workshop(15) || workshop(earlyTrees[0].building)))
      return 7;
    if (id === 5 && workshop(12) && s.animals.some((a) => a.kind === 1))
      return 8;
  }
  return [0, 1, 2, 3, 4, 4][id];
}
const townSite = (id) =>
  (id >= 45 && id < 69) || (id >= STATION && id <= TRACTOR_SHED);
export function held(s, key, i, before) {
  let total = 0;
  for (const f of s.valley.village?.favors ?? []) {
    if (f === before) break;
    const [, bag, n, qty] = needs[f.type];
    if (!f.release && bag === key && i === n) total += qty;
  }
  return total;
}
export function available(s, f) {
  const [, key, i] = needs[f.type];
  return Math.max(0, bagFor(s, key)[i] - held(s, key, i, f));
}
export function favorAction(s, id, action, now = gameNow()) {
  const c = s.valley.village,
    g =
      c.guest?.id === id && c.guest.mode !== "exit" && c.guest.end > now
        ? c.guest
        : null;
  const tracked = c.favors.find((f) => f.id === id);
  if (tracked?.end <= now) return "This favor has expired.";
  const f = tracked || g;
  if (!f) return "That visit has ended.";
  const [, key, n, q, pay] = needs[f.type];
  if (action === "release" && tracked) {
    tracked.release = !tracked.release;
    return tracked.release ? "Goods released" : "Goods reserved";
  }
  if (action === "accept" && g && !tracked && c.favors.length < 3) {
    c.favors.push({ id, type: g.type, end: now + DAY });
    if (!c.packet && g.type === 0) {
      c.packet = true;
      if (s.produce[0] < 3 && (s.seeds[0] < 3 || s.coins < 3)) {
        s.seeds[0] += 3;
        credit(s, 2, 3);
        return "Bea left 3 carrot seeds and 3 gold.";
      }
    }
    if (g.type === 2 && c.flowerGift !== c.visit) {
      c.flowerGift = c.visit;
      s.seeds[5]++;
      return "Lila left a sunflower seed.";
    }
    return "Favor tracked in the mailbox";
  }
  const intro =
    action === "intro" && id === 0 && !c.friends[0] && g && !tracked;
  if (action === "deliver") {
    if (available(s, f) < q) return "Gather the missing goods first.";
    bagFor(s, key)[n] -= q;
    credit(s, 2, pay);
  } else if (!intro && action !== "decline") return "Choose another favor.";
  if (tracked) c.favors.splice(c.favors.indexOf(tracked), 1);
  if (g) {
    g.mode = "exit";
    g.since = now;
  }
  if (action === "decline") return "No hard feelings.";
  const level = ++c.friends[id];
  let prize = "";
  if (level === 1) {
    if (id === 1) credit(s, 0, 4);
    if (id === 2) {
      s.seeds[5] += 2;
      c.garden.push({ building: 28, color: 0 });
    }
    if (id === 3) s.valley.stock[3] += 3;
    if (id === 4) s.items[2]++;
    if (id === 5) s.seeds[0] += 6;
    prize = " · " + neighbors[id][3];
  }
  if (level === 3 || level === 6) {
    s.items[level === 3 ? 0 : 3]++;
    prize = level === 3 ? " · Flower box" : " · Star lantern";
  }
  return (
    (intro ? "Welcome!" : "+" + pay + " gold") + " · +1 friendship" + prize
  );
}
export function legacyHands(s) {
  return Object.values(s.valley.workers).filter(
    (w) => w.legacy && w.home === undefined,
  );
}
export function acknowledge(s, now = gameNow()) {
  legacyHands(s).forEach((w, i) => {
    delete w.legacy;
    w.due = now + (2 + i) * DAY;
  });
}
export function vacant(s) {
  const used = new Set(
    Object.values(s.valley.workers).flatMap((w) => [w.home, w.pendingHome]),
  );
  const free = [];
  for (const i of venuesFor(s).homes)
    if (ready(s.plots[i]) && !used.has(i)) free.push(i);
  return free;
}
export const garden = (p) =>
  [23, 24, 25, 26, 28, 29, 30, 31, 32].includes(p?.building);
export function storeDecor(state, i) {
  const s = state.game,
    p = s.plots[i],
    stock = s.valley.village.garden;
  if (!p || p.until) return false;
  if (p.item !== undefined) {
    if (place(s, i, -1)) return false;
  } else if (garden(p)) {
    stock.push({ building: p.building, color: p.color || 0 });
    setPlot(s, i, null);
  } else return false;
  state.undoDecor = {
    i,
    p,
    revision: mapRevision(s),
    entry: p.item === undefined ? stock.at(-1) : null,
  };
  return true;
}
export function restoreGarden(s, p, i) {
  const stock = s.valley.village.garden,
    index = stock.indexOf(p);
  if (index < 0 || !canPlace(s, i) || i === s.mailbox) return false;
  stock.splice(index, 1);
  setPlot(s, i, p);
  return true;
}
export function undoStore(state) {
  const u = state.undoDecor,
    s = state.game;
  if (!u || u.revision !== mapRevision(s) || s.mailbox === u.i) return false;
  const ok = u.entry
    ? restoreGarden(s, u.entry, u.i)
    : !place(s, u.i, u.p.item);
  if (ok) delete state.undoDecor;
  return ok;
}

// Update social destinations as the player edits buildings. No map scans on ticks.
const venues = new WeakMap();
function venuesFor(s) {
  if (!venues.has(s)) {
    venues.set(s, {
      feeders: new Set(),
      work: new Set(),
      rows: new Map(),
      stalls: new Set(),
      homes: new Set(),
      depots: new Set(),
      town: new Set(),
    });
    s.plots.forEach((p, i) => {
      if (p) updateSpot(s, i, p);
    });
  }
  return venues.get(s);
}
export const farmFacilities = (s) => venuesFor(s);
export function updateSpot(s, i, p) {
  const venuesForFarm = venues.get(s);
  if (!venuesForFarm) return;
  const { rows, stalls, homes, feeders, work } = venuesForFarm;
  if (townSite(p?.building)) venuesForFarm.town.add(i);
  else venuesForFarm.town.delete(i);
  if (p?.building === SEED_DEPOT) venuesForFarm.depots.add(i);
  else venuesForFarm.depots.delete(i);
  if (p?.building === 6) feeders.add(i);
  else feeders.delete(i);
  if (recipeFor(p) || p?.building === 19) work.add(i);
  else work.delete(i);
  if (p?.building === 19) stalls.add(i);
  else stalls.delete(i);
  if (p?.building === COTTAGE) homes.add(i);
  else homes.delete(i);
  const y = Math.floor(i / SIZE);
  if (garden(p) || p?.building === 19 || p?.item === 0 || p?.item === 2) {
    if (!rows.has(y)) rows.set(y, new Set());
    rows.get(y).add(i);
  } else rows.get(y)?.delete(i);
}
export function* destinations(s, cell) {
  const { rows } = venuesFor(s);
  const y = Math.floor(cell / SIZE);
  for (let row = y - 10; row <= y + 10; row++)
    if (rows.has(row)) yield* rows.get(row);
}
export function activeStall(s) {
  for (const i of venuesFor(s).stalls) if (s.plots[i]?.listing) return i;
}
