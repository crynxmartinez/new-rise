import { services } from "./networks.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  crops,
  fresh,
  valid,
  construct,
  index,
  dismantle,
  plantTree,
  removeTree,
  tend,
  trade,
  remaining,
  pickings,
  migrateSave,
} from "../src/farm.js";
import { createZone, assignZone } from "../src/routines.js";
import {
  enqueue,
  cancelBatch,
  hire,
  relocate,
  stepWorkers,
  updateValley,
  pickFruit,
  sellProduct,
} from "../src/valley.js";
import { trees, fieldCrops, treeStage } from "../src/orchard.js";
import { workBox } from "../src/workbox.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { selectRecipe } from "../src/catalog.js";
import { requestType, initVillage, needs } from "../src/village.js";
import { order, completeOrder } from "../src/orders.js";
import { price } from "../src/seasons.js";
import { resumeWorkers } from "./simulate.js";
const t = 1700000000000,
  i = index(46, 52);
function farm() {
  const s = fresh(t);
  s.level = 6;
  s.coins = 4000;
  s.valley.workerTime = t;
  return s;
}
test("new seeds unlock by level and regrowth needs no spare seeds", () => {
  for (const c of fieldCrops) {
    const s = farm();
    s.level = c.level - 1;
    assert.equal(trade(s, "seeds", c.id, 1, t), false);
    s.level++;
    assert.ok(trade(s, "seeds", c.id, 1, t));
    assert.equal(tend(s, i, "plow", 0, t), "");
    assert.equal(tend(s, i, "plant", c.id, t), "");
    assert.equal(s.seeds[c.id], 0);
    let time = t;
    for (let left = c.regrow ? 3 : 1; left > 0; left--) {
      assert.equal(pickings(s.plots[i]), left);
      if (s.plots[i].dry) assert.equal(tend(s, i, "water", 0, time), "");
      time += remaining(s.plots[i], time) * 1000;
      assert.ok(tend(s, i, "harvest", 0, time - 1));
      assert.equal(tend(s, i, "harvest", 0, time), "");
      assert.ok(tend(s, i, "harvest", 0, time));
      assert.ok(valid(s));
    }
    assert.deepEqual(s.plots[i], {});
    assert.equal(s.produce[c.id], c.regrow ? 3 : 1);
    assert.ok(trade(s, "sell", c.id, s.produce[c.id], time));
  }
});
test("tree stages, exact ripeness across moves, repeated picks and explicit removal", () => {
  for (const tree of trees) {
    const s = farm();
    s.level = tree.level - 1;
    assert.ok(plantTree(s, i, tree.building, false, t));
    s.level++;
    assert.ok(construct(s, i, tree.building));
    const coins = s.coins;
    assert.equal(plantTree(s, i, tree.building, false, t), "");
    assert.ok(plantTree(s, i, tree.building, false, t));
    assert.equal(s.coins, coins - tree.cost);
    const p = s.plots[i],
      end = p.fruit;
    assert.deepEqual(
      [0, 0.3, 0.6, 0.8, 1].map((f) => treeStage(p, t + tree.first * 1000 * f)),
      ["Sapling", "Young tree", "In bloom", "Ripening", "Ready to pick"],
    );
    assert.ok(relocate(s, i, i + 1));
    assert.equal(s.plots[i + 1].fruit, end);
    assert.equal(pickFruit(s, i + 1, end - 1), false);
    assert.equal(tend(s, i + 1, "harvest", 0, end), "");
    assert.ok(relocate(s, i + 1, i));
    assert.equal(pickFruit(s, i, end), false);
    assert.equal(treeStage(p, end), "Growing back");
    assert.ok(pickFruit(s, i, p.fruit));
    assert.equal(s.valley.stock[tree.product], 2);
    assert.ok(sellProduct(s, tree.product, 2, p.fruit));
    assert.ok(valid(s));
    assert.ok(!dismantle(s, i));
    assert.ok(!removeTree(s, i));
    assert.ok(removeTree(s, i, true));
  }
});
test("convert only by choice, keep decorative apples safe, reject lumberjacks", () => {
  const s = farm();
  s.plots[i] = { item: 2 };
  hire(s, 1);
  assert.ok(plantTree(s, i, 33, false, t));
  assert.ok(!pickFruit(s, i, t));
  assert.equal(plantTree(s, i, 33, true, t), "");
  assert.equal(workBox(s, 1, { action: "Chop" }, i, i, [], t).jobs.length, 0);
  assert.equal(s.plots[i].fruit, t + 600000);
});
test("automatic farmer visits ripe fruit, carries it to the barn, and repeats after regrowth", () => {
  let s = farm();
  hire(s, 0);
  const start = index(46, 53);
  for (const [k, tree] of trees.entries())
    s.plots[start + k] = { building: tree.building, fruit: t };
  s.plots[start + 6] = { building: 15, fruit: t };
  s.plots[start + 7] = { building: 33, fruit: t };
  assert.equal(
    workBox(s, 0, { action: "Pick" }, start, start + 6, [], t).jobs.length,
    7,
  );
  assert.ok(assignZone(s, 0, createZone(s, 5, start, start + 6)));
  const actors = {};
  let carried = false,
    walking = false;
  for (let j = 0; j < 1200; j++) {
    const now = t + 50 * j;
    stepWorkers(s, actors, [], 0.05, now);
    const w = s.valley.workers[0];
    if (actors[0]?.walking) walking = true;
    if (w.fruitCargo && !carried) {
      carried = true;
      assert.equal(
        s.valley.stock.reduce((a, b) => a + b),
        0,
      );
      assert.deepEqual(
        unpack(partsOf(s, [], now)).game.valley.workers[0].fruitCargo,
        w.fruitCargo,
      );
    }
  }
  assert.ok(carried && walking);
  assert.equal(s.valley.stock[5], 3);
  assert.deepEqual(s.valley.stock.slice(13, 18), [1, 1, 1, 1, 1]);
  assert.equal(s.plots[start + 7].fruit, t);
  s.valley.workerTime = t + 60000;
  resumeWorkers(s, t + 590000);
  assert.ok(s.valley.stock.slice(13, 18).every((n) => n >= 2));
  assert.ok(valid(s));
});
test("field automation delivers three picks then replants only after the last", () => {
  const s = farm();
  hire(s, 0);
  s.seeds[13] = 1;
  assignZone(s, 0, createZone(s, 0, i, i, 13));
  resumeWorkers(s, t + 410000);
  assert.equal(s.produce[13], 3);
  assert.deepEqual(s.plots[i], {});
  s.seeds[13] = 1;
  resumeWorkers(s, t + 445000);
  assert.equal(s.plots[i].id, 13);
});
test("upgrade old browser and database saves, including worker loads, prices and pending orders", () => {
  const s = farm();
  hire(s, 0);
  s.seeds.length = s.produce.length = 11;
  s.valley.stock.length = 13;
  s.seeds[5] = 4;
  s.valley.stock[5] = 7;
  s.valley.sales = { day: 0, counts: { 20: 12 } };
  s.valley.workers[0].cargo = [...s.produce];
  s.valley.workers[0].cargo[10] = 2;
  const before = structuredClone(s);
  for (const up of [migrateSave(s), unpack(partsOf(s, [], t)).game]) {
    assert.ok(valid(up));
    assert.equal(up.seeds[5], 4);
    assert.equal(up.valley.stock[5], 7);
    assert.equal(up.valley.workers[0].cargo[10], 2);
    assert.deepEqual(up.valley.sales.counts, { 60: 12 });
    assert.equal(price(up, 100, 20, t), 115);
    assert.deepEqual(order(up, 0), order(s, 0));
  }
  assert.deepEqual(before, s);
  const bad = farm();
  bad.seeds.pop();
  assert.throws(() => unpack(partsOf(bad, [], t)));
});
test("new visitor and mailbox goods respect unlocks and recipes refund exactly", () => {
  const s = farm();
  initVillage(s, t);
  s.valley.village.friends[0] = 2;
  s.valley.stock[14] = 1;
  assert.equal(needs[requestType(s, 0)][0], "Peach");
  s.level = 2;
  assert.notEqual(needs[requestType(s, 0)][0], "Peach");
  let found = false;
  for (let k = 0; k < 20; k++) {
    const o = order(s, 0);
    for (const g of o.goods) {
      assert.ok(crops[g.id].level <= 2);
      if (g.id === 13) found = true;
    }
    completeOrder(s, 0, o.number, true);
  }
  assert.ok(found);
  s.plots[i] = { building: 14 };
  s.valley.stock[13] = 1;
  assert.ok(!selectRecipe(s, i, 2));
  s.level = 4;
  assert.ok(selectRecipe(s, i, 2));
  assert.ok(enqueue(s, i, t));
  assert.ok(!selectRecipe(s, i, 1));
  assert.ok(cancelBatch(s, i));
  assert.equal(s.valley.stock[14], 1);
  assert.equal(s.valley.stock[13], 1);
  s.plots[i].auto = { target: 1, reserve: 0 };
  services(s, i);
  updateValley(s, t);
  updateValley(s, t + 46000);
  assert.equal(s.valley.stock[4], 1);
  assert.ok(valid(s));
});
