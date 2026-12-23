import { fresh, index, construct, owned } from "./farm.js";
import { install, quoteLine } from "./lines.js";
import { giveParts, partsOf, refined, BEAMS, FUEL, WAX } from "./costs.js";
import { hire, enqueue } from "./valley.js";
import { connect } from "./freight.js";
import { gameNow } from "./clock.js";
import { orderGood } from "./chain.js";
import { addPlan, setGrowth } from "./plans.js";

const DAY = 86400000;
const buildings = [
  [39, 42, 69],
  [42, 42, 70],
  [45, 42, 71],
  [48, 42, 72],
  [51, 42, 73],
  [54, 42, 74],
  [39, 46, 75],
  [42, 46, 76],
  [45, 46, 77],
  [49, 45, 78],
  [59, 53, 79],
  [60, 42, 80],
  [57, 42, 81],
  [39, 50, 17],
  [42, 48, 11],
  [36, 38, 52],
  [40, 38, 52],
  [44, 38, 52],
  [48, 38, 52],
  [52, 38, 52],
  [56, 38, 52],
  [60, 38, 52],
  [36, 42, 8],
  [36, 45, 8],
  [51, 45, 8],
  [39, 54, 27],
  [42, 54, 27],
  [45, 54, 27],
  [48, 54, 27],
];
const lines = [
  ["cable", 36, 38, 60, 38],
  ["cable", 57, 38, 57, 42],
  ["cable", 39, 42, 57, 42],
  ["cable", 39, 42, 39, 54],
  ["cable", 39, 46, 45, 46],
  ["cable", 39, 48, 42, 48],
  ["cable", 49, 42, 49, 45],
  ["cable", 57, 42, 60, 42],
  ["cable", 57, 42, 57, 53],
  ["cable", 57, 53, 59, 53],
  ["cable", 39, 54, 48, 54],
  ["pipe", 39, 42, 57, 42],
  ["pipe", 39, 42, 39, 54],
  ["pipe", 39, 46, 45, 46],
  ["pipe", 49, 42, 49, 45],
  ["pipe", 49, 45, 51, 45],
  ["pipe", 36, 42, 39, 42],
  ["pipe", 39, 54, 48, 54],
  ["pipe", 39, 48, 42, 48],
  ["pipe", 36, 42, 36, 45],
];
// Preview farm with every works building, for trying the features and tests.
export function worksFarm(now = gameNow()) {
  const s = fresh(now);
  s.level = 9;
  s.coins = 60000;
  s.materials = [400, 400];
  s.seeds.fill(60);
  s.produce.fill(20);
  s.goods.fill(12);
  s.valley.stock.fill(8);
  for (const n of refined) s.valley.stock[n] = 30;
  s.valley.stock[BEAMS] = 0;
  s.valley.stock[FUEL] = 20;
  s.valley.stock[WAX] = 12;
  for (let y = 36; y < 62; y++)
    for (let x = 34; x < 70; x++) s.regrowth[index(x, y)] = now + DAY;
  const put = (x, y, id) => {
    giveParts(s, partsOf(id));
    const error = construct(s, index(x, y), id, false, now);
    if (error)
      throw Error("Cannot place " + id + " at " + x + "," + y + ": " + error);
    delete s.plots[index(x, y)].until;
    delete s.plots[index(x, y)].started;
  };
  for (const [x, y, id] of buildings) put(x, y, id);
  // A belt links the sawmill with the barn.
  for (let x = 41; x < 48; x++) put(x, 51, 82);
  for (let y = 40; y < 42; y++)
    for (let x = 58; x < 63; x++) {
      s.plots[index(x, y)] = { id: 1, planted: now - DAY };
    }
  for (const [k, role] of [5, 6, 7, 4].entries())
    hire(s, k, index(39 + k * 3, 54), role);
  for (const [tool, x, y, u, v] of lines) {
    const quote = quoteLine(s, tool, index(x, y), index(u, v), owned);
    const error = install(s, quote, owned);
    if (error) throw Error(tool + " " + error);
  }
  for (const [x, y] of [
    [48, 42],
    [51, 42],
    [39, 50],
  ])
    enqueue(s, index(x, y), now);
  connect(s, index(39, 50));
  orderGood(s, BEAMS, 6);
  addPlan(s, { id: 16, i: index(52, 54), rotated: false }, now);
  setGrowth(s, index(42, 48), 3);
  return s;
}
