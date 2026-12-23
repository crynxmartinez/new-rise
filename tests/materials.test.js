import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  valid,
  upgrades,
  upgrade,
  affordable,
  construct,
  dismantle,
  migrateSave,
  index,
} from "../src/farm.js";
import {
  products,
  recipeChoices,
  stockCode,
  codeStock,
  professions,
  buildTime,
} from "../src/catalog.js";
import { species } from "../src/livestock.js";
import { buildings } from "../src/land.js";
import { sites } from "../src/sites.js";
import * as costs from "../src/costs.js";
import { improve, sellProduct, updateValley } from "../src/valley.js";
import { fieldCrops } from "../src/orchard.js";
import { supply } from "./supplied.js";

const t = 1710000000000,
  spot = index(48, 53);
function farm(level = 9) {
  const s = fresh(t);
  s.level = level;
  s.coins = 20000;
  s.materials = [400, 400];
  s.regrowth = Object.fromEntries(
    Array.from({ length: 10000 }, (_, i) => [i, t + 1e9]),
  );
  return s;
}
const makers = (n, level) =>
  buildings.flatMap((b, id) =>
    (b.level || 1) <= level
      ? recipeChoices(id).filter((c) => c.recipe[0] === n && c.level <= level)
      : [],
  );
test("every part a barn or building needs can be made at that barn level", () => {
  const makeable = (n, level, seen = []) => {
    if (n === costs.ORE) return buildings[71].level <= level;
    if (seen.includes(n)) return false;
    return makers(n, level).some((c) =>
      c.recipe[3].every(
        ([bag, k]) =>
          bag !== "stock" ||
          (k < 18 && k !== 7) ||
          makeable(k, level, [...seen, n]),
      ),
    );
  };
  upgrades.forEach((cost, level) => {
    for (const [n] of cost?.parts ?? [])
      assert.ok(
        makeable(n, level),
        products[n].name + " for barn " + (level + 1),
      );
  });
  buildings.forEach((b, id) => {
    for (const [n] of costs.partsOf(id))
      assert.ok(makeable(n, b.level), products[n].name + " for " + b.name);
  });
});
test("the first two barns use raw materials and later barns climb the tiers", () => {
  assert.deepEqual(upgrades[2], {
    wood: 6,
    stone: 4,
    coins: 180,
    parts: [],
    hours: 2,
  });
  assert.deepEqual(upgrades[4].parts, [
    [costs.PLANKS, 12],
    [costs.BLOCKS, 10],
  ]);
  assert.deepEqual(upgrades[8].parts, [
    [costs.MASONRY, 14],
    [costs.FRAMES, 10],
    [costs.PARTS, 8],
  ]);
  const s = farm(4);
  assert.ok(!affordable(s));
  s.valley.stock[costs.PLANKS] = 12;
  s.valley.stock[costs.BLOCKS] = 11;
  assert.ok(upgrade(s, t));
  assert.equal(s.valley.stock[costs.PLANKS], 0);
  assert.equal(s.valley.stock[costs.BLOCKS], 1);
  assert.deepEqual(s.materials, [400, 400]);
});
test("a building returns the parts it was built with, and older ones never invent any", () => {
  const s = supply(farm(), 50);
  const before = [...s.valley.stock];
  assert.equal(construct(s, spot, 20, false, t), "");
  assert.equal(s.valley.stock[costs.GLASS], 42);
  assert.ok(valid(s));
  assert.ok(dismantle(s, spot));
  assert.deepEqual(s.valley.stock, before);
  assert.equal(construct(s, spot, 20, false, t), "");
  delete s.plots[spot].parts;
  const paid = [...s.valley.stock];
  assert.ok(dismantle(s, spot));
  assert.deepEqual(s.valley.stock, paid);
});
test("levels 10, 20 and 30 use refined parts while other levels keep their price", () => {
  const s = farm();
  assert.equal(construct(s, spot, 4, false, t), "");
  assert.ok(improve(s, spot, t));
  updateValley(s, t + 90000);
  s.plots[spot].rank = 9;
  assert.ok(!improve(s, spot, t + 90000));
  s.valley.stock[costs.PLANKS] = 8;
  s.valley.stock[costs.BLOCKS] = 6;
  assert.ok(improve(s, spot, t + 90000));
  assert.equal(s.valley.stock[costs.PLANKS], 0);
});
test("older saves gain empty shelves and keep their wax and cargo", () => {
  const s = farm(4);
  s.valley.stock = s.valley.stock.slice(0, 18).map((_, n) => n);
  s.wax = 6;
  s.valley.workers[0] = {
    role: 0,
    cell: spot,
    queue: [],
    note: "Ready",
    cargo: s.produce.map(() => 0),
    fruitCargo: Array(18).fill(1),
  };
  assert.ok(!valid(structuredClone(s)));
  const next = migrateSave(structuredClone(s));
  assert.ok(valid(next));
  assert.deepEqual(next.valley.stock.slice(0, 18), s.valley.stock);
  assert.equal(next.valley.stock[costs.WAX], 6);
  assert.equal(next.wax, undefined);
  assert.equal(next.valley.workers[0].fruitCargo.length, products.length);
  assert.deepEqual(migrateSave(structuredClone(next)), next);
});
test("market records never confuse stock with crops or animal goods", () => {
  const codes = products.map((_, n) => stockCode(n));
  assert.equal(new Set(codes).size, products.length);
  products.forEach((_, n) => assert.equal(codeStock(stockCode(n)), n));
  for (const kind of species.keys()) {
    assert.ok(!codes.includes(60 + kind));
    assert.equal(codeStock(60 + kind), -1);
  }
  for (const c of fieldCrops) assert.equal(codeStock(c.id), -1);
  const s = farm();
  s.coins = 100;
  s.valley.stock[costs.MASONRY] = 3;
  assert.ok(sellProduct(s, costs.MASONRY, 3, t));
  assert.deepEqual(s.valley.sales.counts, { [stockCode(costs.MASONRY)]: 3 });
});
test("refining always raises the value of its ingredients", () => {
  const price = ([bag, n, q]) =>
    q *
    (bag === "materials"
      ? [8, 10][n]
      : bag === "stock"
        ? products[n].price
        : 0);
  for (let id = 69; id < 69 + sites.length - 24; id++)
    for (const { recipe } of recipeChoices(id))
      assert.ok(
        products[recipe[0]].price * recipe[2] >
          recipe[3].reduce((sum, need) => sum + price(need), 0),
        products[recipe[0]].name,
      );
  assert.ok(buildTime(69) > 0 && buildTime(82) === 0);
  assert.ok(professions.length >= 5);
});
