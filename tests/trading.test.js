import assert from "node:assert/strict";
import test from "node:test";
import { fresh, valid, migrateSave, crops, dismantle } from "../src/farm.js";
import { DAY } from "../src/seasons.js";
import {
  tripInfo,
  offers,
  ivyChest,
  buyChest,
  schedule,
  barter,
  ARRIVE,
  LEAVE,
  cartPosition,
} from "../src/merchant.js";
import { refreshOrders, order, completeOrder } from "../src/orders.js";
import { SEED_DEPOT } from "../src/catalog.js";
import { seedQuote, restock, depotLevel } from "../src/operations.js";
import { createZone } from "../src/routines.js";
import { improve, updateValley, startProject } from "../src/valley.js";
const t = 1800000000000;
test("the cart skips days, rotates deals, and remembers each purchase", () => {
  const s = fresh(t);
  s.coins = 100000;
  const gaps = new Set(),
    vendors = new Set();
  let last;
  for (let n = 0; n < 40; n++) {
    const trip = tripInfo(s, n),
      now = t + trip.arrival + ARRIVE;
    const clock = schedule(s, now);
    assert.equal(clock.visit, n);
    assert.equal(clock.status, "parked");
    vendors.add(clock.ivy);
    const stock = offers(s, now);
    if (n) {
      const gap = trip.day - tripInfo(s, n - 1).day;
      assert.ok(gap >= 2 && gap <= 4);
      gaps.add(gap);
      for (let i = 0; i < 3; i++)
        assert.notDeepEqual(
          [stock[i].label, stock[i].amount],
          [last[i].label, last[i].amount],
        );
      assert.equal(barter(s, 0, n - 1, now), false);
    }
    last = stock;
    for (const [i, item] of stock.slice(0, 2).entries()) {
      const bag = item.bag === "stock" ? s.valley.stock : s[item.bag],
        before = bag[item.id];
      assert.ok(barter(s, i, n, now));
      assert.equal(bag[item.id], before + item.amount);
      assert.ok(!barter(s, i, n, now));
    }
    if (clock.ivy) {
      const extra = ivyChest(n);
      const bag = extra.bag === "stock" ? s.valley.stock : s[extra.bag],
        before = bag[extra.id];
      assert.ok(buyChest(s, n, now));
      assert.ok(!buyChest(s, n, now));
      assert.equal(bag[extra.id], before + extra.qty);
    }
    const saved = migrateSave(structuredClone(s));
    assert.ok(valid(saved));
    assert.deepEqual(offers(saved, now), offers(s, now));
    assert.ok(offers(saved, now)[1].sold);
    const away = schedule(saved, t + trip.arrival + LEAVE);
    assert.equal(away.status, "away");
    assert.equal(cartPosition(away.phase, 52), null);
  }
  assert.equal(vendors.size, 2);
  assert.equal(gaps.size, 3);
  s.valley.offset = tripInfo(s, 40).arrival;
  assert.equal(schedule(s, t + ARRIVE).visit, 40);
});
test("old five-minute sales cannot block calendar visits", () => {
  const s = fresh(t);
  delete s.merchant.calendarTrips;
  s.merchant.stockVisit = 500;
  s.merchant.sold.fill(true);
  s.valley.ivy = 12;
  s.valley.premium = 13;
  const m = migrateSave(s);
  assert.equal(m.valley.ivy, undefined);
  assert.ok(barter(m, 0, 1, t + tripInfo(m, 1).arrival + ARRIVE));
});
test("daily mailbox replaces unfinished requests without charges or repeat rerolls", () => {
  const s = fresh(t);
  s.produce.fill(10);
  for (let day = 1; day <= 50; day++) {
    const previous = s.orders.map((_, i) => order(s, i));
    assert.ok(refreshOrders(s, day));
    const today = s.orders.map((_, i) => order(s, i));
    assert.equal(new Set(today.map((item) => item.goods[0].id)).size, 3);
    for (const [i, request] of previous.entries()) {
      assert.notEqual(request.goods[0].id, today[i].goods[0].id);
      assert.equal(completeOrder(s, i, request.number), null);
    }
    assert.equal(refreshOrders(s, day), false);
    assert.equal(s.coins, 135);
    assert.equal(s.xp, 0);
    assert.ok(s.produce.every((n) => n === 10));
  }
  assert.ok(completeOrder(s, 0, s.orders[0].number));
  assert.ok(valid(s));
  delete s.orderDay;
  const old = structuredClone(s.orders);
  assert.ok(refreshOrders(s, 500));
  assert.deepEqual(s.orders, old);
});
test("depot buys for field and garden sizes, respects manual targets, upgrades and gold reserve", () => {
  const s = fresh(t);
  s.level = 5;
  s.materials = [6, 4];
  s.coins = 5000;
  s.seeds.fill(0);
  const i = 5352;
  s.regrowth[i] = t + 999999;
  const z = createZone(s, 0, 4742, 4445);
  createZone(s, 6, 4547, 4648);
  createZone(s, 1, 4345, 4446);
  assert.equal(startProject(s, { i, id: SEED_DEPOT }, t), "");
  assert.equal(depotLevel(s), 0);
  const v = s.valley;
  v.seedRounds = 1;
  v.minimum = { 0: 3, 1: 4, 5: 9, 22: 9 };
  v.goldFloor = 5000;
  assert.equal(restock(s, t), 0);
  updateValley(s, t + 13000);
  assert.equal(depotLevel(s), 1);
  const q = seedQuote(s, v.minimum, 1, 4980, t);
  assert.deepEqual(q.fields, { 0: 20 });
  assert.equal(q.cost, 20);
  v.goldFloor = 4980;
  assert.equal(restock(s, t), 20);
  assert.equal(s.coins, 4980);
  v.goldFloor = 0;
  assert.ok(restock(s, t));
  assert.equal(s.seeds[0], 20);
  assert.equal(s.seeds[1], 4);
  assert.equal(s.seeds[5], 0);
  assert.equal(s.seeds[22], 0);
  assert.equal(restock(s, t), 0);
  assert.ok(improve(s, i, t + 15000));
  assert.equal(depotLevel(s), 1);
  updateValley(s, t + 31000);
  assert.equal(depotLevel(s), 2);
  v.seedRounds = 2;
  z.crop = 1;
  assert.equal(restock(s, t), 28 * crops[1].cost);
  assert.equal(s.seeds[1], 32);
  assert.ok(valid(s));
  assert.equal(depotLevel(migrateSave(structuredClone(s))), 2);
  dismantle(s, i);
  assert.equal(depotLevel(s), 0);
  s.seeds[1] = 0;
  assert.equal(restock(s, t), 4 * crops[1].cost);
  const seasonal = crops.findIndex((c) => c.season === 1);
  assert.ok(seasonal > 0);
  v.minimum[seasonal] = 2;
  assert.equal(restock(s, t), 0);
  assert.equal(restock(s, t + 3 * DAY), 2 * crops[seasonal].cost);
});
