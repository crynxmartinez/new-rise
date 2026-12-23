import { products } from "./catalog.js";
import { calendar, DAY } from "./seasons.js";
import { limits, credit } from "./reserves.js";
import { held } from "./village.js";
import { learned, places, town, FAIR_DEALING } from "./town.js";
import { ready } from "./catalog.js";
import { STATION } from "./sites.js";
import { canMake, makersOf } from "./chain.js";

export const CONTRACT_LEVEL = 4;
const CYCLE_DAYS = 2;
const LOCAL_SLOTS = 3,
  RAIL_SLOTS = 2;
const buyers = [
  "Brookside builders",
  "Hillside market",
  "Lakeside hotel",
  "Millbrook bakery",
  "Valley school",
  "Harbor traders",
];
const railBuyers = [
  "Northline Railway",
  "Capital City stores",
  "Coast Express",
];

function roll(a, b, salt) {
  let x =
    ((a >>> 0) ^ Math.imul(b + 1, 0x9e3779b1) ^ Math.imul(salt, 0x85ebca6b)) >>>
    0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}
export const cycleOf = (s, now) =>
  Math.floor(calendar(s, now).day / CYCLE_DAYS);
export const stationReady = (s) =>
  places(s, STATION).some((i) => ready(s.plots[i]));
// Goods a farm of this level can make, dearest materials last.
const choices = (s) =>
  products
    .map((p, n) => ({ n, price: p.price }))
    .filter(({ n, price }) => price > 0 && makersOf(n).length && canMake(s, n));

export function contractOffer(s, cycle, slot) {
  const rail = slot >= LOCAL_SLOTS;
  const seed = s.merchant.start;
  const pick = (salt) => roll(seed, cycle * 8 + slot, salt);
  const list = choices(s);
  const budget = Math.min(
    (160 + 90 * s.level) * (rail ? 3 : 1),
    limits(s)[2] * 0.4,
  );
  const goods = [];
  for (let k = 0; k < (rail ? 3 : 2) && list.length; k++) {
    const [item] = list.splice(pick(11 + k) % list.length, 1);
    const share = budget / (rail ? 3 : 2);
    const qty = Math.max(1, Math.min(40, Math.round(share / item.price)));
    goods.push([item.n, qty]);
  }
  const value = goods.reduce((sum, [n, q]) => sum + q * products[n].price, 0);
  const names = rail ? railBuyers : buyers;
  return {
    cycle,
    slot,
    rail,
    name: names[pick(3) % names.length],
    goods,
    gold: Math.round((value * (rail ? 1.9 : 1.6)) / 5) * 5,
    days: rail ? 3 : 2,
  };
}
export function contractOffers(s, now) {
  if (s.level < CONTRACT_LEVEL) return [];
  const cycle = cycleOf(s, now);
  const taken = s.valley.contracts?.taken;
  const count = LOCAL_SLOTS + (stationReady(s) ? RAIL_SLOTS : 0);
  return Array.from({ length: count }, (_, slot) =>
    contractOffer(s, cycle, slot),
  ).filter((o) => !(taken?.cycle === cycle && taken.slots.includes(o.slot)));
}
export const contractRoom = (s) => (stationReady(s) ? 4 : 2);
const book = (s) => (s.valley.contracts ??= { active: [], done: 0 });
export function acceptContract(s, slot, now) {
  const offer = contractOffers(s, now).find((o) => o.slot === slot);
  if (!offer) return "This contract has gone";
  const c = book(s);
  if (c.active.length >= contractRoom(s)) return "Finish a contract first";
  const slots = c.taken?.cycle === offer.cycle ? c.taken.slots : [];
  c.taken = { cycle: offer.cycle, slots: [...slots, slot] };
  c.active = [
    ...c.active,
    {
      id: offer.cycle * 8 + slot,
      name: offer.name,
      rail: offer.rail,
      goods: offer.goods.map(([n, q]) => [n, q, 0]),
      gold: offer.gold,
      end: now + offer.days * DAY,
    },
  ];
  return "";
}
export const contractNeeds = (c) =>
  c.goods.map(([n, q, given]) => [n, q - given]).filter(([, left]) => left > 0);
// Hands over whatever is in the barn. The last crate pays the contract.
export function supplyContract(s, id) {
  const c = s.valley.contracts?.active.find((x) => x.id === id);
  if (!c) return { error: "This contract has ended" };
  let sent = 0;
  const goods = c.goods.map(([n, q, given]) => {
    const spare = Math.max(0, s.valley.stock[n] - held(s, "stock", n));
    const amount = Math.min(q - given, spare);
    s.valley.stock[n] -= amount;
    sent += amount;
    return [n, q, given + amount];
  });
  if (!sent) return { error: "None of these goods are in the barn" };
  const next = { ...c, goods };
  const all = s.valley.contracts.active;
  if (contractNeeds(next).length) {
    s.valley.contracts.active = all.map((x) => (x === c ? next : x));
    return { sent };
  }
  const paid = Math.round(c.gold * (learned(s, FAIR_DEALING) ? 1.15 : 1));
  s.valley.contracts.active = all.filter((x) => x !== c);
  s.valley.contracts.done++;
  credit(s, 2, paid, "Contracts");
  town(s).reputation = (town(s).reputation || 0) + (c.rail ? 3 : 1);
  return { sent, paid };
}
function giveBack(s, c) {
  for (const [n, , given] of c.goods) s.valley.stock[n] += given;
}
export function dropContract(s, id) {
  const c = s.valley.contracts?.active.find((x) => x.id === id);
  if (!c) return false;
  giveBack(s, c);
  s.valley.contracts.active = s.valley.contracts.active.filter((x) => x !== c);
  return true;
}
// Late contracts end without a fine and return what was already sent.
export function expireContracts(s, now, notify) {
  const active = s.valley.contracts?.active;
  if (!active?.some((c) => c.end <= now)) return false;
  for (const c of active.filter((x) => x.end <= now)) {
    giveBack(s, c);
    notify(5049, c.name + " contract ended · Goods returned");
  }
  s.valley.contracts.active = active.filter((c) => c.end > now);
  return true;
}
const count = (n) => Number.isSafeInteger(n) && n >= 0;
export const validContracts = (c) =>
  c === undefined ||
  (Array.isArray(c?.active) &&
    c.active.length <= 4 &&
    count(c.done) &&
    (c.taken === undefined ||
      (count(c.taken?.cycle) &&
        Array.isArray(c.taken.slots) &&
        c.taken.slots.length <= LOCAL_SLOTS + RAIL_SLOTS &&
        c.taken.slots.every(count))) &&
    c.active.every(
      (x) =>
        count(x?.id) &&
        typeof x.name === "string" &&
        // Shown in the page, so an imported farm may only use plain words.
        /^[A-Za-z][A-Za-z .'-]{0,39}$/.test(x.name) &&
        typeof x.rail === "boolean" &&
        count(x.gold) &&
        x.gold <= 100000 &&
        count(x.end) &&
        Array.isArray(x.goods) &&
        x.goods.length > 0 &&
        x.goods.length <= 3 &&
        x.goods.every(
          (g) =>
            Array.isArray(g) &&
            !!products[g[0]] &&
            count(g[1]) &&
            g[1] <= 99 &&
            count(g[2]) &&
            g[2] <= g[1],
        ),
    ));
