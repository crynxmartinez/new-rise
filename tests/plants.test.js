import test from "node:test";
import assert from "node:assert/strict";
import * as farm from "../src/farm.js";
import { buildings } from "../src/land.js";
import {
  products,
  recipes,
  alternatives,
  codeStock,
  buildTime,
} from "../src/catalog.js";
import * as plant from "../src/plantlist.js";
import { treeFor, stockCode, inSeason } from "../src/orchard.js";
import { needs, initVillage } from "../src/village.js";
import { order, completeOrder } from "../src/orders.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { hire } from "../src/valley.js";
import { SHED, CONVEYOR } from "../src/sites.js";

const t = 1710000000000,
  i = farm.index(46, 53);
const { crops, fresh, valid, migrateSave, tend, index } = farm;
// A farm exactly as the game stored it before the later plants existed.
function oldFarm() {
  const s = fresh(t);
  s.level = 6;
  assert.ok(hire(s, 0));
  initVillage(s, t);
  s.seeds = s.seeds.slice(0, plant.EARLY_CROPS);
  s.produce = s.produce.slice(0, plant.EARLY_CROPS);
  s.produce[22] = 7;
  s.valley.stock = s.valley.stock.slice(0, 32);
  s.valley.stock[31] = 5;
  s.valley.workers[0].cargo = Array(plant.EARLY_CROPS).fill(1);
  s.valley.workers[0].fruitCargo = Array(32).fill(0);
  s.orders = s.orders.map((o) => ({ ...o, level: 6, expanded: true }));
  return s;
}
test("plant and building numbers used by saves never move", () => {
  assert.equal(crops.length, plant.MAX_CROPS);
  assert.equal(crops[22].name, "Sugarcane");
  assert.equal(crops[plant.RADISH].name, "Radish");
  assert.equal(crops[plant.DRAGON_FRUIT].name, "Dragon fruit");
  assert.equal(buildings[38].name, "Orange tree");
  assert.equal(buildings[39].name, "Seed Depot");
  assert.equal(buildings[CONVEYOR].name, "Conveyor");
  assert.equal(buildings[SHED].name, "Decoration shed");
  for (const tree of plant.trees) {
    assert.equal(buildings[tree.building], tree);
    assert.equal(treeFor({ building: tree.building }), tree);
    assert.equal(products[tree.product].name, tree.fruit);
    assert.equal(products[tree.product].price, tree.price);
    assert.equal(buildTime(tree.building), 0);
  }
  assert.equal(products[31].name, "Beeswax");
  assert.equal(products[plant.OLIVE_OIL].name, "Olive oil");
  assert.equal(products[plant.DRIED].name, "Dried fruit");
  assert.equal(needs[22][0], "Lemon");
  assert.equal(needs[27][0], "Radish");
});
test("old farms gain room for the new plants and lose nothing", () => {
  const old = oldFarm(),
    before = structuredClone(old);
  const s = migrateSave(old);
  assert.ok(valid(s));
  assert.equal(s.seeds.length, crops.length);
  assert.equal(s.produce[22], 7);
  assert.equal(s.valley.stock[31], 5);
  assert.equal(s.valley.stock.length, products.length);
  assert.equal(s.valley.workers[0].cargo.length, crops.length);
  assert.deepEqual(s.orders, before.orders);
  assert.deepEqual(
    [0, 1, 2].map((k) => order(s, k).goods),
    [0, 1, 2].map((k) => order({ ...s, orders: before.orders }, k).goods),
  );
  assert.ok([0, 1, 2].every((k) => order(s, k).goods.every((g) => g.id < 23)));
  const again = unpack(partsOf(s, [], t)).game;
  assert.ok(valid(migrateSave(again)));
});
test("a farm saved by the previous version opens from its stored parts", () => {
  const old = oldFarm(),
    parts = partsOf(old, [], t);
  const { game } = unpack(parts);
  assert.ok(valid(game));
  assert.equal(game.seeds.length, crops.length);
  assert.equal(game.produce[22], 7);
  assert.equal(game.valley.stock[31], 5);
  assert.equal(game.valley.workers[0].cargo.length, crops.length);
  assert.equal(game.valley.workers[0].cargo[22], 1);
  assert.deepEqual(game.orders, old.orders);
});
test("new orders can ask for the new crops", () => {
  const s = migrateSave(oldFarm()),
    seen = new Set();
  for (let k = 0; k < 60; k++) {
    for (const g of order(s, 0).goods) seen.add(g.id);
    completeOrder(s, 0, order(s, 0).number, true);
  }
  assert.ok([...seen].some((id) => id >= plant.RADISH));
  assert.ok([...seen].every((id) => crops[id].level <= 6));
});
test("every new crop can be sown, watered, picked and sold", () => {
  for (let id = plant.RADISH; id < crops.length; id++) {
    const s = fresh(t),
      c = crops[id];
    s.level = c.level;
    s.coins = 100;
    s.seeds[id] = 1;
    assert.equal(tend(s, i, "plow", 0, t), "");
    assert.equal(tend(s, i, "plant", id, t), "", c.name);
    let now = t;
    for (let k = 0; k < farm.pickings({ id }); k++) {
      assert.equal(tend(s, i, "water", 0, now), "", c.name);
      now += 1000 * (k ? c.regrow : c.seconds);
      assert.equal(tend(s, i, "harvest", 0, now), "", c.name);
    }
    assert.equal(s.produce[id], c.regrow ? 3 : 1, c.name);
    assert.ok(s.produce[id] * c.price > c.cost, c.name + " earns gold");
    assert.ok(farm.trade(s, "sell", id, 1, now));
    assert.ok(valid(s), c.name);
  }
});
test("new trees grow, give fruit and stay separate in the market", () => {
  for (const tree of plant.newTrees) {
    const s = fresh(t);
    s.level = tree.level;
    s.coins = 5000;
    assert.equal(farm.plantTree(s, i, tree.building, false, t), "", tree.name);
    assert.ok(valid(s), tree.name);
    s.plots[i].fruit = t;
    assert.equal(codeStock(stockCode(tree.product)), tree.product);
    assert.ok(inSeason(stockCode(tree.product), tree.bonus));
  }
});
test("goods made from the new plants are worth more than what goes in", () => {
  const worth = ([bag, id, n]) =>
    (bag === "produce" ? crops[id].price : products[id].price) * n;
  const made = new Set();
  for (const [site, list] of Object.entries(alternatives))
    for (const [name, level, recipe] of list) {
      const [product, , amount, parts] = recipe;
      if (product >= plant.OLIVE_OIL) made.add(product);
      if (product < plant.OLIVE_OIL && !/Water|Grape|Pome|Plum|Rasp/.test(name))
        continue;
      const cost = parts.reduce((sum, part) => sum + worth(part), 0);
      assert.ok(products[product].price * amount > cost, name);
      assert.ok(recipes[site], name);
      // Never offer a recipe before its plants can be grown.
      for (const [bag, id] of parts) {
        const grown = bag === "produce" ? crops[id] : plant.treeWith(id);
        if (grown) assert.ok(grown.level <= level, name);
      }
    }
  for (let id = plant.OLIVE_OIL; id <= plant.DRIED; id++)
    assert.ok(made.has(id), products[id].name);
});
test("every crop belongs to one shop heading", () => {
  const sizes = plant.cropGroups.map(
    (_, g) => crops.filter((c, id) => plant.cropGroup(id) === g).length,
  );
  assert.ok(sizes.every((n) => n >= 4));
  assert.equal(
    sizes.reduce((a, b) => a + b),
    crops.length,
  );
  assert.equal(index(46, 53), i);
});
