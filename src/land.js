import { power, refreshGrid, piped, appliance } from "./grid.js";
import { radius } from "./utilitytech.js";
export { radius };
import { sites, lateSites, INDUSTRIAL } from "./sites.js";
import { earlyTrees, newTrees } from "./plantlist.js";
import { gameNow } from "./clock.js";
import { extra, ready } from "./catalog.js";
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
    description:
      "Waters a 3×3 area at level 1 without pipes or power. Add a pipe to supply 4 L/min per level.",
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
    description: "Adds 4 spaces for hens. Each upgrade adds 2 spaces.",
  },
  {
    name: "Livestock pen",
    wood: 4,
    stone: 0,
    description: "Houses cows, sheep and goats. Each upgrade adds 2 spaces.",
  },
  ...extra,
  ...earlyTrees,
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
// Building numbers are saved with the farm. Add new ones at the end.
buildings.push(...sites, ...newTrees, ...lateSites);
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
export function* area(i, r) {
  const u = i % tiles,
    v = Math.floor(i / tiles);
  for (let y = Math.max(0, v - r); y <= Math.min(tiles - 1, v + r); y++)
    for (let x = Math.max(0, u - r); x <= Math.min(tiles - 1, u + r); x++)
      yield y * tiles + x;
}
const networks = new WeakMap();
export function waterChanged(s, p) {
  if (radius(p) > 0) networks.delete(s);
  if (appliance(p)) refreshGrid(s);
}
export const nearWater = (i) => [...area(i, 2)].some((j) => waterAt(j));
function irrigation(s) {
  const grid = power(s),
    prior = networks.get(s);
  if (prior?.revision === grid.revision) return prior;
  const wet = new Uint8Array(s.plots.length),
    green = new Uint8Array(s.plots.length);
  for (const i of grid.sites) {
    const p = s.plots[i],
      id = p.building;
    if (!ready(p) || !radius(p)) continue;
    if (
      (id !== 2 && !grid.water.lit.has(i)) ||
      ((id === 20 || id === INDUSTRIAL) && !grid.lit.has(i))
    )
      continue;
    for (const n of area(i, radius(p))) {
      wet[n] = 1;
      if (id === 20) green[n] = 1;
    }
  }
  const result = { wet, green, revision: grid.revision };
  networks.set(s, result);
  return result;
}
export const supplied = piped;
export function watered(s, i, greenhouse = false) {
  const map = irrigation(s);
  return !!(greenhouse ? map.green : map.wet)[i];
}
