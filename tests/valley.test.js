import { supply } from "./supplied.js";
import { lay } from "./networks.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  index,
  valid,
  migrateSave,
  construct,
  trade,
  tend,
  finishClearing,
  remaining,
} from "../src/farm.js";
import { calendar, DAY, price, waterAt, sale } from "../src/seasons.js";
import { rank, recipes } from "../src/catalog.js";
import { supplied, watered } from "../src/land.js";
import {
  enqueue,
  cancelBatch,
  improve,
  relocate,
  updateValley,
  startProject,
  scheduleSite,
  hire,
  command,
  stepWorkers,
  sellProduct,
  stockStall,
  explore,
  pickFruit,
  fill,
  adopt,
} from "../src/valley.js";
import { stepHerd } from "../src/herd.js";
import { collect } from "../src/livestock.js";
import { tourFarm } from "../src/tour.js";

const now = Date.now();
const make = () => {
  const s = fresh(now);
  s.level = 9;
  s.coins = 5000;
  s.materials = [110, 90];
  return s;
};
const plot = index(46, 52);
test("v5 migration preserves data and adds stock, seed slots and an empty workforce", () => {
  const s = fresh(now);
  s.seeds.length = 6;
  s.produce.length = 6;
  delete s.valley;
  const up = migrateSave(s);
  assert.ok(valid(up));
  assert.equal(up.seeds.length, 23);
  assert.equal(up.seeds[0], 12);
  assert.deepEqual(up.valley.workers, {});
  assert.equal(s.seeds.length, 6);
});
test("paid clearing, automatic building, relocation and upgrades survive reload", () => {
  let s = make();
  const i = index(44, 46);
  assert.ok(scheduleSite(s, { id: 11, i }, [i], now));
  assert.equal(s.coins, 4997);
  finishClearing(s, now + 10000);
  updateValley(s, now + 10000);
  assert.equal(s.plots[i].until, now + 34000);
  assert.ok(!relocate(s, i, plot));
  s = JSON.parse(JSON.stringify(s));
  assert.ok(valid(s));
  updateValley(s, now + 34000);
  assert.ok(relocate(s, i, plot));
  assert.equal(s.plots[i], null);
  assert.ok(improve(s, plot, now + 35000));
  assert.ok(!improve(s, plot, now + 35000));
  updateValley(s, now + 50000);
  assert.equal(rank(s.plots[plot]), 2);
  assert.equal(s.coins, 4957);
});
test("each production chain spends once, respects queue limits and pays on return", () => {
  for (const key of Object.keys(recipes)) {
    const s = make(),
      id = +key;
    s.produce.fill(20);
    s.goods.fill(20);
    s.valley.stock.fill(20);
    const [out, secs, n] = recipes[id];
    assert.equal(startProject(s, { id, i: plot }, now), "");
    assert.ok(!enqueue(s, plot, now));
    updateValley(s, now + 30000);
    assert.ok(enqueue(s, plot, now + 30000));
    const before = structuredClone(s);
    assert.ok(enqueue(s, plot, now + 30000));
    assert.ok(!enqueue(s, plot, now + 30000));
    assert.ok(cancelBatch(s, plot));
    assert.deepEqual(s, before);
    assert.ok(enqueue(s, plot, now + 30000));
    updateValley(s, now + 30000 + secs * 2000);
    updateValley(s, now + 30000 + secs * 3000);
    assert.equal(s.valley.stock[out], 20 + n * 2);
    assert.equal(s.plots[plot].queue.length, 0);
    assert.ok(sellProduct(s, out, 1, now));
    assert.ok(valid(s));
  }
});
test("farmer traverses the grid, plows, plants, waits for maturity and carries crops back", () => {
  const s = make(),
    actors = {};
  assert.ok(hire(s, 0));
  assert.ok(!hire(s, 0));
  for (const action of ["Plow", "Plant", "Water", "Harvest", "Deliver"])
    assert.ok(
      command(s, 0, action, action === "Deliver" ? index(49, 51) : plot),
    );
  const visited = new Set(),
    w = s.valley.workers[0];
  let carried = false;
  for (let f = 0; f < 1800; f++) {
    stepWorkers(s, actors, [], 0.05, now + 50 * f);
    visited.add(w.cell);
    if (w.cargo?.[0]) carried = true;
  }
  assert.ok(visited.size > 2);
  assert.ok(carried);
  assert.equal(w.queue.length, 0);
  assert.equal(s.produce[0], 1);
  assert.equal(s.seeds[0], 11);
  assert.ok(valid(s));
});
test("hiring and direct construction respect barn locks and purchase costs", () => {
  const s = fresh(now);
  assert.equal(hire(s, 0), false);
  assert.ok(startProject(s, { i: plot, id: 11 }, now));
  s.level = 4;
  s.materials = [40, 40];
  assert.ok(hire(s, 4));
  assert.equal(command(s, 4, "Build", plot, 11), false);
  assert.equal(command(s, 4, "Upgrade", plot), false);
  assert.equal(startProject(s, { i: plot, id: 11 }, now), "");
  const actors = {};
  for (let n = 0; n < 1100; n++) {
    updateValley(s, now + 50 * n);
    if (n === 500) assert.ok(improve(s, plot, now + 50 * n));
    stepWorkers(s, actors, [], 0.05, now + 50 * n);
  }
  assert.equal(rank(s.plots[plot]), 2);
  assert.ok(valid(s));
});
test("irrigation needs a water source, greenhouse boosts yields, weather waters crops", () => {
  const s = supply(make());
  assert.equal(construct(s, plot, 10), "");
  assert.ok(!supplied(s, plot));
  assert.equal(construct(s, index(46, 51), 8), "");
  assert.ok(!supplied(s, plot));
  lay(s, "pipe", 5146, plot);
  assert.ok(supplied(s, plot));
  assert.ok(watered(s, index(48, 52)));
  const field = index(47, 52);
  assert.equal(tend(s, field, "plow"), "");
  assert.equal(tend(s, field, "plant", 0, now), "");
  assert.equal(remaining(s.plots[field], now), 50);
  for (let j of [5148, 5149, 5150, 5248, 5249, 5250])
    s.regrowth[j] = now + 600000;
  assert.equal(construct(s, index(48, 51), 20), "");
  assert.equal(watered(s, field, true), false);
  s.regrowth[5145] = now + 600000;
  assert.equal(construct(s, 5145, 52), "");
  s.plots[5146].rank = 2;
  lay(s, "cable", 5145, 5148);
  lay(s, "pipe", 5146, 5148);
  assert.equal(tend(s, field, "harvest", 0, now + 50000), "");
  assert.equal(s.produce[0], 2);
  const far = index(40, 41);
  const rain = now + DAY / 3;
  assert.equal(calendar(s, rain).wet, true);
  assert.equal(tend(s, far, "plow"), "");
  assert.equal(tend(s, far, "plant", 0, rain), "");
  assert.equal(s.plots[far].watered, true);
});
test("day, season, contracts and stall sales use farm time", () => {
  const s = supply(make());
  assert.equal(calendar(s, now + DAY * 3).season, 1);
  assert.equal(calendar(s, now + DAY * 0.5).night, true);
  assert.equal(price(s, 20, 1, now), 20);
  sale(s, 1, 20, now);
  assert.equal(price(s, 20, 1, now), 18);
  assert.equal(trade(s, "seeds", 8, 1, now), false);
  assert.ok(trade(s, "seeds", 8, 1, now + DAY * 3));
  assert.equal(construct(s, plot, 19), "");
  s.produce[0] = 3;
  assert.ok(stockStall(s, plot, 0, now));
  assert.equal(s.produce[0], 0);
  const gold = s.coins;
  updateValley(s, now + 45000);
  assert.equal(s.coins, gold + 45);
  assert.equal(s.plots[plot].listing, undefined);
});
test("fishing, restoration, apples and chest rewards cannot be duplicated", () => {
  const s = make();
  assert.ok(waterAt(index(64, 45)));
  explore(s, 4660, now);
  explore(s, 4660, now);
  updateValley(s, now + 8100);
  assert.equal(s.valley.stock[9], 1);
  explore(s, 4146, now);
  explore(s, 4146, now);
  assert.equal(s.coins, 5045);
  explore(s, 5648, now);
  updateValley(s, now + 16000);
  assert.ok(!pickFruit(s, 5648, now + 16000));
  assert.ok(pickFruit(s, 5648, now + 615000));
  assert.equal(s.valley.stock[5], 2);
});
test("feed stations are consumed and rare animals make premium goods", () => {
  const s = make();
  s.produce[1] = 10;
  assert.equal(construct(s, index(46, 48), 6), "");
  assert.ok(fill(s, index(46, 48), "produce"));
  const herd = [];
  for (let n = 0; n < 400; n++)
    stepHerd(s, herd, 0.05, now + 50 * n, 53, () => 0.4);
  assert.ok(s.animals.some((a) => a.treated));
  assert.ok(adopt(s, 1, true, now));
  assert.equal(s.animals[5].born, now);
  assert.ok(collect(s, 5, now + 301000));
  assert.equal(s.valley.stock[11], 1);
  assert.ok(valid(tourFarm(now)));
});

test("partial farms and malformed saved commands cannot corrupt inventories", () => {
  const base = JSON.parse(JSON.stringify(tourFarm(now)));
  assert.ok(valid(base));
  for (const change of [
    (s) => (s.valley.stock[2] = -1),
    (s) =>
      (s.valley.workers[0].queue[0] = {
        action: "Plant",
        i: plot,
        choice: 5555,
      }),
    (s) => (s.valley.workers[0].cargo = [1]),
    (s) => s.valley.pending.push({ sites: [-5] }),
    (s) => (s.valley.cast = { i: 10000, end: now }),
    (s) => (s.valley.sales = { day: 0 }),
    (s) => (s.plots[plot] = { building: 11, queue: ["invalid"] }),
    (s) =>
      (s.plots[plot] = {
        building: 19,
        listing: { n: 993, qty: 1, each: 10, next: now },
      }),
    (s) => (s.plots[plot] = { building: 19, until: now }),
  ]) {
    const copy = structuredClone(base);
    change(copy);
    assert.equal(valid(copy), false);
  }
});
test("real-time jobs settle once after an extended break", () => {
  const s = make(),
    i = index(44, 46);
  assert.ok(scheduleSite(s, { id: 11, i }, [i], now));
  assert.ok(valid(JSON.parse(JSON.stringify(s))));
  const after = now + DAY;
  finishClearing(s, after);
  updateValley(s, after);
  assert.equal(s.plots[i].building, 11);
  assert.ok(!s.plots[i].until);
  assert.equal(s.valley.pending.length, 0);
  assert.equal(updateValley(s, after).length, 0);
  assert.ok(valid(s));
});

test("lumberjack and miner resume paid jobs after reload without charging twice", () => {
  let s = make(),
    people = {};
  assert.ok(hire(s, 1));
  assert.ok(hire(s, 2));
  const gold = s.coins;
  assert.ok(command(s, 1, "Chop", index(44, 46)));
  assert.ok(command(s, 2, "Mine", index(45, 49)));
  assert.ok(!command(s, 1, "Mine", index(45, 49)));
  for (let f = 0; f < 500; f++) {
    if (f === 165) {
      assert.equal(Object.keys(s.clearing).length, 2);
      s = migrateSave(JSON.parse(JSON.stringify(s)));
      assert.ok(valid(s));
      people = {};
    }
    const time = now + f * 50;
    finishClearing(s, time);
    stepWorkers(s, people, [], 0.05, time);
  }
  assert.deepEqual(s.materials, [112, 92]);
  assert.equal(s.coins, gold - 8);
  assert.equal(
    s.valley.workers[1].queue.length + s.valley.workers[2].queue.length,
    0,
  );
});
test("a rancher collects once and feeds the selected hen after it moves", () => {
  const s = make(),
    people = {},
    herd = [{ cell: index(48, 51) }];
  s.animals[0].ready = now;
  s.produce[1] = 1;
  assert.ok(hire(s, 3));
  assert.ok(command(s, 3, "Collect", index(47, 51), 0));
  assert.ok(command(s, 3, "Feed", index(47, 51), 0));
  for (let f = 0; f < 170; f++) {
    if (f === 4) herd[0].cell = index(46, 51);
    stepWorkers(s, people, herd, 0.05, now + f * 50);
  }
  assert.equal(s.goods[0], 1);
  assert.equal(s.produce[1], 0);
  assert.ok(s.animals[0].fed);
  assert.ok(valid(s));
});
