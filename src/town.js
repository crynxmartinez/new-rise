import { farmFacilities, held } from "./village.js";
import { ready, rank, recipeFor } from "./catalog.js";
import { calendar, DAY } from "./seasons.js";

import {
  OFFICE,
  SQUARE,
  POST,
  WIND,
  SOLAR,
  COLD,
  RELAY,
  BATTERY,
} from "./sites.js";
export * from "./sites.js";
export function places(s, id) {
  const list = [];
  for (const i of farmFacilities(s).town) {
    const p = s.plots[i];
    if (ready(p) && (id === undefined || p.building === id)) list.push(i);
  }
  return list;
}
export const techs = [
  ["Handcarts", 4, 90, 2, 1, 40, null, "Haulers carry 8 instead of 4."],
  ["Orchard care", 4, 75, 2, 1, 45, null, "Harvest crews work 25% faster."],
  ["Animal care", 4, 85, 2, 2, 45, null, "Ranchers work 25% faster."],
  [
    "Freight wagons",
    5,
    155,
    4,
    3,
    75,
    0,
    "Carry 14 units and move freight faster.",
  ],
  [
    "Mechanisation",
    5,
    160,
    3,
    4,
    90,
    1,
    "Powered workshops finish batches 40% sooner.",
  ],
  [
    "Veterinary training",
    5,
    140,
    3,
    2,
    70,
    2,
    "Shortens breeding and recovery for new pairs.",
  ],
  [
    "Regional exchange",
    6,
    230,
    5,
    5,
    120,
    3,
    "Unlock export contracts and a 20% trade bonus.",
  ],
  [
    "Grid engineering",
    6,
    200,
    4,
    5,
    90,
    4,
    "Generators supply two more units per level.",
  ],
];
export const learned = (s, id) => s.valley.town?.learned?.includes(id) ?? false;
export const town = (s) => (s.valley.town ??= {});
export function researchBlock(s, id) {
  const t = techs[id];
  if (!t || learned(s, id)) return "Completed";
  if (!places(s, OFFICE).length) return "Build a farm office";
  if (town(s).project) return "Research in progress";
  if (s.level < t[1]) return "Barn Lv. " + t[1];
  if (t[6] != null && !learned(s, t[6])) return "Requires " + techs[t[6]][0];
  if (id === 1 && !s.valley.harvests) return "Harvest a crop";
  if (id === 2 && !s.animals.length) return "Adopt an animal";
  if (id === 3 && !town(s).loads) return "Deliver one freight load";
  if (
    id === 4 &&
    !places(s).some((i) => [WIND, SOLAR].includes(s.plots[i].building))
  )
    return "Build a generator";
  if (
    s.coins - (s.valley.goldFloor || 0) < t[2] ||
    s.materials[0] < t[3] ||
    s.materials[1] < t[4]
  )
    return "Need supplies above reserves";
  return "";
}
export function research(s, id, now) {
  if (researchBlock(s, id)) return false;
  const [, , gold, wood, stone, seconds] = techs[id];
  s.coins -= gold;
  s.materials[0] -= wood;
  s.materials[1] -= stone;
  town(s).project = { id, end: now + seconds * 1000 };
  return true;
}

export const distance = (a, b) =>
  Math.abs((a % 100) - (b % 100)) +
  Math.abs(Math.floor(a / 100) - Math.floor(b / 100));
const networks = new WeakMap();
export function power(s) {
  return (
    networks.get(s) || {
      lit: new Set(),
      links: [],
      generated: 0,
      demand: 0,
      charged: 0,
      capacity: 0,
    }
  );
}
export function powered(s, i) {
  return networks.get(s)?.lit.has(i) ?? false;
}
export function updatePower(s, now) {
  const facilities = farmFacilities(s);
  if (!facilities.town.size && !networks.has(s)) return;
  const prior = networks.get(s);
  if (prior && now < prior.next) return;
  const grid = {
    next: now + 2000,
    lit: new Set(),
    links: [],
    generated: 0,
    demand: 0,
    charged: 0,
    capacity: 0,
  };
  networks.set(s, grid);
  const anchors = [],
    relays = [],
    users = [],
    batteries = [];
  const night = calendar(s, now).night;
  for (const i of places(s)) {
    const p = s.plots[i],
      id = p.building;
    if (id === WIND || id === SOLAR) {
      anchors.push(i);
      grid.lit.add(i);
      if (id === WIND || !night)
        grid.generated +=
          ((id === WIND ? 3 : 5) + (learned(s, 7) ? 2 : 0)) * rank(p);
    } else if (id === RELAY) relays.push(i);
    else if (id === BATTERY) batteries.push(i);
    else if (id === COLD) users.push(i);
  }
  for (const i of facilities.work)
    if (ready(s.plots[i]) && recipeFor(s.plots[i])) users.push(i);
  grid.demand = users.length;
  const parent = (i) => anchors.find((a) => distance(i, a) <= 6);
  for (const a of anchors)
    for (const r of relays)
      if (!grid.lit.has(r) && distance(a, r) <= 6) {
        anchors.push(r);
        grid.lit.add(r);
        grid.links.push([a, r]);
      }
  const banks = batteries.filter((i) => {
    const from = parent(i);
    if (from === undefined) return false;
    grid.links.push([from, i]);
    grid.capacity += 180 * rank(s.plots[i]);
    grid.lit.add(i);
    return true;
  });
  let supply = grid.generated;
  const dt = Math.max(
    1,
    Math.min(10, Math.floor((now - (prior?.at ?? now)) / 1000)),
  );
  grid.at = now;
  for (const i of users) {
    const from = parent(i);
    if (from === undefined) continue;
    if (!supply) {
      const battery = banks.find((j) => s.plots[j].charge >= dt);
      if (battery === undefined) continue;
      s.plots[battery].charge -= dt;
    } else supply--;
    grid.lit.add(i);
    grid.links.push([from, i]);
  }
  let surplus = supply * dt;
  for (const i of banks) {
    const p = s.plots[i],
      gain = Math.min(180 * rank(p) - (p.charge || 0), surplus);
    p.charge = (p.charge || 0) + gain;
    surplus -= gain;
    grid.charged += p.charge;
  }
}
export const markets = [
  ["Brookside bakery", "stock", 1, 3, 435],
  ["Hillside dairy", "stock", 2, 3, 335],
  ["Juniper café", "stock", 4, 3, 355],
  ["Lake district", "stock", 6, 4, 585],
  ["Port merchants", "stock", 8, 6, 635],
  ["Grand hotel", "stock", 1, 10, 1740],
];
export function offers(s, now) {
  const day = calendar(s, now).day;
  return [day % 3, (day + 1) % 3, ...(learned(s, 6) ? [3 + (day % 3)] : [])];
}
export const reputation = (s) => s.valley.town?.reputation || 0;
export const villageLevel = (s) =>
  1 + Math.min(4, Math.floor(reputation(s) / 3));
export function requestTrade(s, i, id, now) {
  const p = s.plots[i],
    day = calendar(s, now).day;
  if (
    p?.building !== POST ||
    !ready(p) ||
    !p.route ||
    p.route.drain ||
    p.order ||
    !offers(s, now).includes(id) ||
    p.lastTrade === day
  )
    return false;
  p.order = id + 1;
  return true;
}
export function deliverTrade(s, i, now) {
  const p = s.plots[i],
    o = markets[p?.order - 1];
  if (!o || !ready(p)) return false;
  const [, bag, id, n, gold] = o,
    key = bag + "." + id;
  if (!(p.bin?.[key] >= n)) return false;
  p.bin[key] -= n;
  if (!p.bin[key]) delete p.bin[key];
  if (!Object.keys(p.bin).length) delete p.bin;
  delete p.order;
  p.lastTrade = calendar(s, now).day;
  const income = Math.floor(
    gold * (learned(s, 6) ? 1.2 : 1) * (1 + 0.05 * (villageLevel(s) - 1)),
  );
  s.coins += income;
  const t = town(s);
  t.reputation = (t.reputation || 0) + 2;
  t.exports = (t.exports || 0) + 1;
  return income;
}
export function festival(s, now) {
  const day = calendar(s, now).day,
    t = town(s);
  if (
    !places(s, SQUARE).length ||
    t.festival === day ||
    s.valley.stock[1] - held(s, "stock", 1) < 2 ||
    s.coins < 30 + (s.valley.goldFloor || 0)
  )
    return false;
  s.valley.stock[1] -= 2;
  s.coins -= 30;
  t.festival = day;
  t.reputation = (t.reputation || 0) + 1;
  for (const w of Object.values(s.valley.workers)) {
    w.morale = 100;
    w.energy = 100;
  }
  return true;
}
export function tickTown(s, now, notify) {
  const t = s.valley.town;
  if (t?.project?.end <= now) {
    const office = places(s, OFFICE)[0];
    if (office !== undefined) {
      const id = t.project.id;
      (t.learned ??= []).push(id);
      delete t.project;
      notify(office, techs[id][0] + " researched");
    }
  }
  updatePower(s, now);
}
export { DAY as contractLength };
