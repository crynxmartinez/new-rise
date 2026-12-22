import assert from "node:assert/strict";
import test from "node:test";
import {
  fresh,
  valid,
  migrateSave,
  trade,
  index,
  tend,
  place,
} from "../src/farm.js";
import {
  barter,
  offers,
  cartPosition,
  schedule,
  parkingRow,
  ARRIVE,
  CLOSE,
  LEAVE,
  tripInfo,
} from "../src/merchant.js";
const now = 100000;
test("Milo approaches, stops, departs, and restocks only on the next trip", () => {
  const s = fresh(now);
  assert.equal(schedule(s, now).status, "arriving");
  assert.equal(barter(s, 0, 0, now + ARRIVE - 1), false);
  const row = parkingRow(s);
  const stop = cartPosition(ARRIVE, row);
  assert.ok(cartPosition(5000, row).x < stop.x);
  assert.equal(stop.moving, false);
  assert.equal(cartPosition(CLOSE - 1, row).x, stop.x);
  assert.equal(barter(s, 0, 0, now + ARRIVE), true);
  assert.equal(s.coins, 87);
  assert.equal(barter(s, 0, 0, now + ARRIVE + 1), false);
  assert.equal(s.seeds[5], 3);
  assert.equal(barter(s, 1, 0, now + CLOSE), false);
  assert.equal(schedule(s, now + CLOSE).status, "leaving");
  assert.ok(cartPosition(CLOSE + 1000, row).x > stop.x);
  assert.equal(cartPosition(LEAVE, row), null);
  assert.equal(schedule(s, now + LEAVE).status, "away");
  const next = now + tripInfo(s, 1).arrival + ARRIVE;
  const price = offers(s, next)[0].price;
  assert.equal(barter(s, 0, 0, next), false);
  assert.equal(barter(s, 0, 1, next), true);
  assert.equal(offers(s, next)[2].crop, 1);
  assert.equal(barter(s, 1, 1, next), false);
  assert.equal(s.coins, 87 - price);
});
test("rare stock is saved, usable, and unavailable for regular purchase", () => {
  const s = fresh(now),
    parked = now + ARRIVE;
  assert.ok(!trade(s, "items", 3, 1));
  assert.ok(!trade(s, "seeds", 5, 1));
  assert.ok(barter(s, 1, 0, parked));
  assert.ok(barter(s, 0, 0, parked));
  assert.equal(place(s, index(42, 42), 3), "");
  const i = index(52, 49);
  assert.equal(tend(s, i, "plant", 5, parked), "");
  assert.equal(tend(s, i, "water", 0, parked), "");
  assert.equal(tend(s, i, "harvest", 0, parked + 90000), "");
  assert.ok(trade(s, "sell", 5, 1, parked + 90000));
  assert.equal(s.coins, 72);
  const restored = migrateSave(JSON.parse(JSON.stringify(s)));
  assert.ok(valid(restored));
  assert.ok(!barter(restored, 1, 0, parked + 65000));
});
test("contract consumes exactly four crops once", () => {
  const s = fresh(now);
  s.produce[0] = 3;
  assert.equal(barter(s, 2, 0, now + ARRIVE), false);
  assert.equal(s.produce[0], 3);
  s.produce[0] = 5;
  assert.ok(barter(s, 2, 0, now + ARRIVE));
  assert.equal(s.coins, 210);
  assert.equal(s.produce[0], 1);
  assert.ok(!barter(s, 2, 0, now + ARRIVE));
});
test("v3 upgrade preserves mailbox, crops, inventory, buildings, and standing orders", () => {
  const old = fresh(now);
  delete old.merchant;
  old.version = 3;
  old.seeds = [5, 4, 3, 2, 1];
  old.produce = [1, 2, 3, 4, 5];
  old.items = [2, 4, 6];
  old.plots[index(40, 41)] = { building: 3, finish: 30000 };
  const before = structuredClone(old);
  const upgraded = migrateSave(old);
  assert.ok(valid(upgraded));
  assert.deepEqual(old, before);
  assert.deepEqual(upgraded.orders, old.orders);
  assert.deepEqual(upgraded.plots, old.plots);
  assert.deepEqual(upgraded.seeds, [...old.seeds, ...Array(18).fill(0)]);
  assert.deepEqual(upgraded.produce, [...old.produce, ...Array(18).fill(0)]);
  assert.deepEqual(upgraded.items, [...old.items, 0]);
  assert.equal(upgraded.mailbox, old.mailbox);
});
