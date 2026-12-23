import test from "node:test";
import assert from "node:assert/strict";
import { fresh, construct, valid, index, setPlot } from "../src/farm.js";
import { lay } from "./networks.js";
import { enqueue, updateValley, runMachines } from "../src/valley.js";
import { selectRecipe } from "../src/catalog.js";
import {
  orderGood,
  cancelOrder,
  firstOrder,
  planOrders,
  runOrders,
  trace,
  bottlenecks,
  describe,
  validOrders,
  MAX_GOODS_ORDERS,
} from "../src/chain.js";
import * as c from "../src/costs.js";
import { supply } from "./supplied.js";

const t = 1710000000000;
const spots = [
  index(40, 53),
  index(43, 53),
  index(46, 53),
  index(52, 53),
  index(55, 53),
];
function farm(ids, level = 9) {
  const s = supply(fresh(t), 200);
  s.level = level;
  s.coins = 90000;
  s.materials = [500, 500];
  s.regrowth = Object.fromEntries(
    Array.from({ length: 10000 }, (_, i) => [i, t + 1e9]),
  );
  ids.forEach((id, k) => {
    assert.equal(construct(s, spots[k], id, false, t), "", "build " + id);
    s.plots[spots[k]].rank = 5;
  });
  s.valley.stock.fill(0);
  powerAll(s);
  return s;
}
// A row of wind turbines on one long cable keeps every workshop running.
function powerAll(s) {
  const start = index(37, 52);
  for (let k = 0; k < 8; k++)
    setPlot(s, start + 2 * k, { building: 52, rank: 3 });
  lay(s, "cable", start, start + 14);
  lay(s, "cable", start, index(56, 53), true);
}
function run(s, seconds, from = t) {
  for (let n = 1; n <= seconds; n++) updateValley(s, from + n * 1000);
  return from + seconds * 1000;
}

test("asking for frames makes the planks, beams and bars on the way", () => {
  const s = farm([17, 70, 72]);
  s.valley.stock[c.ORE] = 20;
  s.materials[0] = 300;
  assert.equal(orderGood(s, c.FRAMES, 3), "");
  const steps = Object.fromEntries(
    planOrders(s).steps.map((x) => [x.n, x.batches]),
  );
  assert.deepEqual(steps, {
    [c.PLANKS]: 12,
    [c.BEAMS]: 6,
    [c.BARS]: 3,
    [c.FRAMES]: 3,
  });
  run(s, 900);
  assert.equal(s.valley.stock[c.FRAMES], 3);
  assert.equal(s.valley.orders, undefined);
  for (const n of [c.PLANKS, c.BEAMS, c.BARS])
    assert.ok(s.valley.stock[n] <= 1, "no pile of leftovers");
  assert.ok(valid(s));
});
test("a workshop borrowed for an order returns to its own recipe", () => {
  const s = farm([69]);
  assert.ok(selectRecipe(s, spots[0], 1));
  s.plots[spots[0]].auto = { target: 2, reserve: 0, product: 41 };
  assert.equal(orderGood(s, c.BLOCKS, 2), "");
  runMachines(s, t, [spots[0]]);
  assert.equal(s.plots[spots[0]].variant, undefined);
  assert.equal(s.plots[spots[0]].was, 1);
  assert.ok(valid(s));
  run(s, 120);
  assert.equal(s.plots[spots[0]].variant, 1);
  assert.equal(s.plots[spots[0]].was, undefined);
  assert.equal(s.valley.orders, undefined);
});
test("goods another order still needs do not complete an order early", () => {
  const s = farm([17, 70]);
  assert.equal(orderGood(s, c.BEAMS, 2), "");
  assert.equal(orderGood(s, c.PLANKS, 3), "");
  run(s, 400);
  assert.equal(s.valley.orders, undefined);
  assert.equal(s.valley.stock[c.BEAMS], 2);
  assert.ok(s.valley.stock[c.PLANKS] >= 3);
});
test("orders use stock already in the barn for the steps in between", () => {
  const s = farm([17, 70]);
  s.valley.stock[c.PLANKS] = 4;
  s.materials[0] = 0;
  orderGood(s, c.BEAMS, 2);
  assert.deepEqual(
    planOrders(s).steps.map((x) => x.n),
    [c.BEAMS],
  );
  assert.ok(runOrders(s, t, enqueue));
  assert.equal(s.valley.stock[c.PLANKS], 0);
});
test("orders merge, move up, cancel and stay inside their limits", () => {
  const s = farm([17]);
  assert.notEqual(orderGood(s, c.PLANKS, 0), "");
  assert.notEqual(orderGood(s, c.ORE, 3), "");
  s.level = 3;
  assert.match(orderGood(s, c.FRAMES, 1), /barn level 7/);
  s.level = 9;
  orderGood(s, c.PLANKS, 90);
  assert.equal(orderGood(s, c.PLANKS, 90), "");
  assert.deepEqual(s.valley.orders, [{ n: c.PLANKS, qty: 99, left: 99 }]);
  assert.notEqual(orderGood(s, c.PLANKS, 1), "");
  orderGood(s, 1, 2);
  assert.ok(firstOrder(s, 1));
  assert.equal(s.valley.orders[0].n, 1);
  assert.ok(cancelOrder(s, 1));
  assert.ok(!cancelOrder(s, 1));
  for (const bad of [
    {},
    [{ n: 7, qty: 1, left: 2 }],
    [{ n: c.ORE, qty: 1, left: 1 }],
    [{ n: 7, qty: 1, left: 0 }],
    Array(MAX_GOODS_ORDERS + 1).fill({ n: 7, qty: 1, left: 1 }),
  ])
    assert.ok(!validOrders(bad));
  s.valley.orders = [{ n: 99, qty: 1, left: 1 }];
  assert.ok(!valid(s));
});
test("the bottleneck finder names the first missing link", () => {
  const s = farm([17, 70]);
  s.materials[0] = 1;
  orderGood(s, c.BEAMS, 1);
  let [b] = bottlenecks(s);
  assert.deepEqual(b.steps, [c.BEAMS, c.PLANKS]);
  assert.equal(describe(b), "Beams waiting for planks · needs 1 more timber");
  s.materials[0] = 50;
  assert.equal(bottlenecks(s).length, 0);
  orderGood(s, c.GLASS, 1);
  [b] = bottlenecks(s);
  assert.equal(b.action, "guideBuild:73");
  s.level = 3;
  assert.match(trace(s, c.GLASS).reason, /barn level 5/);
  s.level = 9;
  delete s.valley.orders;
  s.plots[spots[0]].auto = { target: 5, reserve: 0, product: 41 };
  for (let k = 0; k < 8; k++) setPlot(s, index(37, 52) + 2 * k, null);
  updateValley(s, t + 1000);
  [b] = bottlenecks(s);
  assert.match(b.reason, /power/);
});
test("an order without ingredients lets go of the workshop it borrowed", () => {
  const s = farm([69]);
  const i = spots[0];
  s.valley.stock[c.BLOCKS] = 2;
  s.materials[1] = 0;
  assert.equal(orderGood(s, c.MASONRY, 5), "");
  let now = run(s, 5);
  assert.equal(s.plots[i].was, 0);
  now = run(s, 300, now);
  assert.equal(s.plots[i].was, undefined);
  assert.equal(s.plots[i].variant, undefined);
  s.valley.stock[c.BLOCKS] = 20;
  run(s, 600, now);
  assert.equal(s.valley.orders?.length ?? 0, 0);
});
