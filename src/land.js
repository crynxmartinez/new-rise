import { sites, PUMP } from "./sites.js";
import { trees } from "./orchard.js";
import { gameNow } from "./clock.js";
import { extra, rank, ready } from "./catalog.js";
import { wild, waterAt } from "./seasons.js";
import { tiles } from "./world.js";
export const buildings = [
  {
    name: "Stone road",
    wood: 0,
    stone: 1,
    description: "A paved path between plots.",
  },
  {
    name: "Rail fence",
    wood: 1,
    stone: 0,
    description:
      "Drag a line or rectangle. Click a rail to add a people-only gate.",
  },
  {
    name: "Water well",
    wood: 2,
    stone: 3,
    description: "Automatically waters crops and fruit trees within two tiles.",
  },
  {
    name: "Grain mill",
    wood: 4,
    stone: 2,
    description: "Mill 3 wheat into flour in 30s. Collect 90 gold.",
  },
  {
    name: "Chicken coop",
    wood: 3,
    stone: 0,
    description: "Adds 4 spaces for hens. Upgrade to 6 or 8.",
  },
  {
    name: "Livestock pen",
    wood: 4,
    stone: 0,
    description: "Houses cows, sheep and goats. Upgrade to 6 or 8.",
  },
  ...extra,
  ...trees,
  {
    name: "Seed Depot",
    level: 4,
    wood: 6,
    stone: 4,
    description:
      "Order seeds for your fields and vegetable gardens. Choose how many plantings to keep in stock.",
  },
  ...[
    ["Duck pond", 2, 5, "Ducks swim, preen and lay eggs."],
    [
      "Rabbit hutch",
      4,
      7,
      "Rabbits grow soft fiber and hop around their yard.",
    ],
    ["Pigsty", 5, 8, "Pigs root for truffles and produce fertilizer."],
    [
      "Apiary",
      6,
      9,
      "Colonies visit blossoms, pollinate trees and yield honey and wax.",
    ],
    ["Stable", 7, 12, "Horses haul carts along roads and earn delivery fares."],
  ].map(([name, level, wood, description]) => ({
    name,
    level,
    wood,
    stone: 0,
    description,
  })),
];
buildings.push(...sites);
export const MILL_TIME = 30000;
export const MILL_GOLD = 90;
export const obstacles = [
  { name: "Tree", action: "Chop", cost: 3, seconds: 10, yield: 2 },
  { name: "Rock", action: "Mine", cost: 5, seconds: 15, yield: 2 },
];
export const REGROW = 180000;
export function random(n) {
  const a = Math.sin(n * 92.31 + 17) * 15432;
  return a - Math.floor(a);
}
const grove = [
  [19, 21],
  [18, 21],
  [19, 20],
  [19, 27],
  [19, 26],
  [20, 26],
  [25, 18],
  [26, 18],
  [30, 19],
  [32, 23],
  [32, 24],
  [27, 29],
  [28, 30],
  [24, 31],
  [31, 28],
  [32, 29],
  [23, 19],
];
const quarry = [
  [20, 24],
  [26, 22],
  [28, 26],
  [25, 21],
  [21, 29],
  [29, 19],
  [17, 27],
  [24, 17],
  [30, 29],
  [19, 19],
];
const nodes = Array.from({ length: tiles ** 2 }, (_, i) => {
  const u = i % tiles,
    v = Math.floor(i / tiles);
  const x = u - tiles / 2 + 25,
    y = v - tiles / 2 + 25;
  if (x >= 15 && x < 35 && y >= 15 && y < 35) {
    if (grove.some(([a, b]) => a === x && b === y)) return 0;
    if (quarry.some(([a, b]) => a === x && b === y)) return 1;
    return -1;
  }
  if (y === 28 && x >= 11 && x <= 39) return -1;
  const cluster = Math.sin(0.72 * u + 0.34 * v) + Math.cos(0.92 * v - 0.3 * u);
  if (random(i) < 0.18 + cluster * 0.14) return 0;
  return random(i + 893) < 0.046 ? 1 : -1;
});
export function resource(s, i, now = gameNow()) {
  if (
    s.plots[i] ||
    i === s.mailbox ||
    s.kept?.[i] === 2 ||
    s.regrowth[i] > now ||
    (wild(s, i) && !s.clearing?.[i])
  )
    return -1;
  return nodes[i] ?? -1;
}
export function radius(p) {
  const id = p.building;
  if (id === PUMP) return rank(p) + 2;
  if (id === 2 || id === 10 || id === 20) return rank(p) + 1;
  if (id === 8) return rank(p) + 3;
  if (id === 9) return 1;
  return 0;
}
export function* area(i, r) {
  const u = i % tiles,
    v = Math.floor(i / tiles);
  for (let y = Math.max(0, v - r); y <= Math.min(tiles - 1, v + r); y++)
    for (let x = Math.max(0, u - r); x <= Math.min(tiles - 1, u + r); x++)
      yield y * tiles + x;
}
// Flood outward from all water tanks once. Each channel is visited at most
// once, even in a connected network with no nearby sprinklers.
const networks = new WeakMap();
export function waterChanged(s, p) {
  if (radius(p) > 0) networks.delete(s.plots);
}
export const nearWater = (i) => [...area(i, 2)].some((j) => waterAt(j));
function irrigation(s) {
  const { plots } = s;
  if (networks.has(plots)) return networks.get(plots);
  const supply = new Uint8Array(plots.length);
  const wet = new Uint8Array(plots.length);
  const green = new Uint8Array(plots.length);
  const channels = [];
  const connect = (i, r) => {
    for (const n of area(i, r)) {
      if (supply[n]) continue;
      supply[n] = 1;
      const p = plots[n];
      if (p?.building === 9 && ready(p)) channels.push(n);
    }
  };
  plots.forEach((p, i) => {
    if (p?.building === 8 && ready(p)) connect(i, radius(p));
  });
  plots.forEach((p, i) => {
    if (p?.building === PUMP && ready(p) && nearWater(i)) {
      connect(i, radius(p));
      for (const j of area(i, radius(p))) wet[j] = 1;
    }
  });
  for (const i of channels) connect(i, 1);
  plots.forEach((p, i) => {
    if (!ready(p)) return;
    const id = p.building;
    if (id !== 2 && id !== 20 && !((id === 9 || id === 10) && supply[i]))
      return;
    for (const n of area(i, radius(p))) {
      wet[n] = 1;
      if (id === 20) green[n] = 1;
    }
  });
  const result = { supply, wet, green };
  networks.set(plots, result);
  return result;
}
export function supplied(s, i) {
  return !!irrigation(s).supply[i];
}
export function watered(s, i, greenhouse = false) {
  const map = irrigation(s);
  return !!(greenhouse ? map.green : map.wet)[i];
}
