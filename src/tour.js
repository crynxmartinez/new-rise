import { construct as buildFull } from "./farm.js";
import { expansionPlan, occupyWings } from "./expansion.js";
import { gameNow } from "./clock.js";
import { assignZone, createZone, setHome } from "./routines.js";
import { fresh, index, placeAnchor, owned, tend } from "./farm.js";
import { giveParts, partsOf, refined } from "./costs.js";
import { buildYard } from "./yard.js";
import { enqueue, hire, command, stockStall, adopt } from "./valley.js";
// Preview farms arrive built, so each building brings its own parts.
function construct(s, i, id, ...rest) {
  giveParts(s, partsOf(id));
  return placeAnchor(s, i, id, ...rest);
}
export function tourFarm(now = gameNow()) {
  const s = fresh(now);
  s.level = 9;
  s.coins = 7500;
  s.materials = [180, 150];
  s.seeds.fill(26);
  s.produce.fill(12);
  s.goods.fill(10);
  s.valley.stock.fill(6);
  for (let x = 39; x <= 60; x++)
    for (let y = 39; y <= 59; y++) s.regrowth[index(x, y)] = now + 86400000;
  buildYard(s, 4, index(44, 48));
  buildYard(s, 5, index(52, 44));
  for (const [x, y, id] of [
    [40, 48, 27],
    [40, 50, 27],
    [45, 49, 6],
    [53, 45, 7],
    [42, 43, 3],
    [44, 43, 11],
    [46, 43, 12],
    [48, 43, 14],
    [49, 45, 24],
    [47, 46, 26],
    [55, 43, 15],
    [56, 43, 15],
    [57, 43, 15],
    [56, 47, 8],
    [56, 48, 9],
    [54, 50, 10],
    [58, 49, 20],
    [54, 53, 19],
    [52, 53, 25],
    [46, 53, 25],
    [44, 53, 23],
    [43, 53, 26],
    [47, 55, 13],
    [49, 55, 17],
    [51, 55, 18],
    [53, 55, 16],
    [55, 55, 26],
    [45, 55, 24],
  ]) {
    const i = index(x, y);
    construct(s, i, id);
    if (id === 6) s.plots[i].feed = 8;
    if (id === 19) stockStall(s, i, 6, now);
    if ([3, 11, 12, 13, 14, 16, 17, 18].includes(id)) {
      enqueue(s, i, now);
      enqueue(s, i, now);
    }
  }
  for (let x = 42; x <= 56; x++) construct(s, index(x, 52), 21);
  for (let y = 44; y < 52; y++) construct(s, index(47, y), 22);
  for (let x = 52; x <= 55; x++)
    for (let y = 47; y <= 49; y++)
      s.plots[index(x, y)] = { id: [0, 1, 6][y - 47], planted: now - 75000 };
  for (let x = 43; x <= 45; x++)
    for (let y = 54; y <= 56; y++)
      if (!s.plots[index(x, y)])
        s.plots[index(x, y)] = { id: 2, planted: now - 75000 };
  for (let k = 0; k < 5; k++) {
    hire(s, k);
    s.valley.workers[k].cell = index(47 + k, 52);
  }
  for (let x = 52; x <= 55; x++) command(s, 0, "Harvest", index(x, 47));
  command(s, 0, "Deliver", index(49, 51));
  construct(s, index(56, 51), 24, false, now);
  command(s, 3, "Feed", index(44, 49), 0);
  adopt(s, 0, true, now);
  hire(s, 5, index(40, 50));
  setHome(s, 0, index(40, 48));
  assignZone(s, 0, createZone(s, 0, index(52, 47), index(55, 49), 1));
  assignZone(s, 5, createZone(s, 6, index(39, 53), index(41, 55), 0));
  assignZone(s, 3, createZone(s, 3, index(42, 46), index(46, 50)));
  for (const i of [index(42, 43), index(44, 43), index(54, 53)])
    s.plots[i].auto = { target: 10, reserve: 2, product: 41 };
  return s;
}

import { install, quoteLine } from "./lines.js";
import { connect } from "./freight.js";
export function supplyFarm(now = gameNow()) {
  const s = tourFarm(now);
  for (const [i, id] of [
    [4142, 45],
    [4144, 46],
    [4046, 47],
    [4148, 48],
    [4340, 49],
    [4540, 50],
    [4640, 51],
    [4245, 52],
    [4247, 53],
    [4249, 54],
    [5356, 55],
    [4349, 56],
    [5348, 58],
    [5142, 27],
    [5140, 27],
  ]) {
    if (construct(s, i, id, false, now))
      throw Error("Cannot place " + id + " at " + i);
  }
  for (const i of [4342, 4344, 5354]) {
    const p = s.plots[i];
    delete p.queue;
    delete p.listing;
    connect(s, i);
  }
  s.plots[4142].bin = { "produce.1": 18 };
  s.plots[4342].route.to = 4344;
  s.plots[4344].route.to = 5354;
  s.plots[5354].route.from = 4344;
  s.valley.stock[0] = s.valley.stock[1] = s.produce[1] = 0;
  s.valley.harvests = 5;
  s.valley.town = { learned: [0] };
  hire(s, 6, 5142, 4);
  hire(s, 7, 5140, 4);
  if (construct(s, 4244, 8, false, now)) throw Error("Demo tank");
  for (const [tool, a, b] of [
    ["cable", 4245, 4342],
    ["cable", 4342, 4344],
    ["cable", 4245, 4249],
    ["cable", 4246, 4046],
    ["cable", 4249, 4349],
    ["pipe", 4244, 4344],
  ]) {
    const error = install(s, quoteLine(s, tool, a, b, owned), owned);
    if (error) throw Error(error);
  }
  return s;
}

export function utilityFarm(now = gameNow()) {
  const s = fresh(now);
  s.level = 2;
  s.coins = 2400;
  s.materials = [80, 80];
  for (let y = 40; y < 55; y++)
    for (let x = 47; x < 64; x++) s.regrowth[y * 100 + x] = now + 86400000;
  for (const [i, id] of [
    [4359, 52],
    [4759, 57],
    [4756, 10],
    [4559, 0],
    [4757, 0],
    [4758, 0],
  ]) {
    const error = construct(s, i, id, false, now);
    if (error) throw Error(error);
  }
  for (const i of [4954, 4955]) tend(s, i, "plant", 0, now);
  return s;
}

export function buildingFarm(now = gameNow()) {
  const s = fresh(now);
  s.level = 9;
  s.coins = 50000;
  s.materials = [500, 500];
  for (let y = 29; y < 52; y++)
    for (let x = 31; x < 62; x++) s.regrowth[index(x, y)] = now + 86400000;
  for (const [x, y, id, level = 1] of [
    [38, 45, 11, 9],
    [42, 42, 11, 10],
    [46, 38, 11, 20],
    [50, 36, 11, 30],
    [35, 40, 4],
    [38, 37, 27],
    [41, 34, 3],
    [44, 31, 20],
    [44, 47, 5],
    [48, 44, 46],
    [52, 41, 53],
    [56, 38, 12],
  ]) {
    const i = index(x, y);
    giveParts(s, partsOf(id));
    const error = buildFull(s, i, id, false, now);
    if (error) throw Error(i + " " + error);
    const p = s.plots[i];
    for (let n = 10; n <= level; n += 10) {
      p.rank = n - 1;
      const plan = expansionPlan(s, i, now, n === 20 ? 100 : 1);
      if (plan.blocked) throw Error("Demo expansion " + i);
      occupyWings(s, i, plan.wings);
    }
    p.rank = level;
  }
  // Leave enough parts in the barn to try out the next upgrades.
  for (const n of refined) s.valley.stock[n] += 40;
  return s;
}
