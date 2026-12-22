import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  valid,
  index,
  tend,
  place,
  startClearing,
  finishClearing,
  moveMailbox,
  construct,
  dismantle,
  runMill,
  remaining,
  migrateSave,
} from "../src/farm.js";
import { REGROW, MILL_TIME, resource } from "../src/land.js";
import { order, completeOrder, readyCount } from "../src/orders.js";
test("mailbox can move freely without changing any open request or overwriting land", () => {
  const s = fresh(),
    start = s.mailbox;
  const original = structuredClone(s.orders);
  for (const i of [
    index(39, 40),
    index(49, 49),
    index(52, 47),
    index(52, 49),
    -1,
  ])
    assert.ok(moveMailbox(s, i));
  assert.equal(s.mailbox, start);
  assert.ok(place(s, start, 0));
  assert.ok(tend(s, start, "plow"));
  assert.ok(construct(s, start, 0));
  assert.equal(moveMailbox(s, index(40, 40)), "");
  assert.equal(tend(s, start, "plow"), "");
  assert.deepEqual(s.orders, original);
  assert.ok(valid(JSON.parse(JSON.stringify(s))));
});
test("migration adds the mailbox on a free tile without touching an occupied site", () => {
  const old = fresh();
  old.version = 2;
  old.plots[old.mailbox] = { item: 1 };
  const s = migrateSave(old);
  assert.notEqual(s.mailbox, old.mailbox);
  assert.equal(s.plots[old.mailbox].item, 1);
  assert.ok(valid(s));
});
test("orders require the whole shipment, pay once, and skipping preserves stock", () => {
  const s = fresh();
  s.produce[0] = 4;
  s.xp = 45;
  assert.equal(readyCount(s), 1);
  const request = order(s, 2);
  assert.equal(completeOrder(s, 2, request.number), null);
  assert.equal(s.produce[0], 4);
  const receipt = completeOrder(s, 0, 0);
  assert.equal(s.coins, 135 + receipt.gold + 25);
  assert.equal(s.xp, 57);
  assert.equal(s.delivered, 1);
  assert.equal(completeOrder(s, 0, 0), null);
  assert.equal(s.produce[0], 1);
  const after = structuredClone(s);
  completeOrder(s, 2, 2, true);
  assert.equal(s.coins, after.coins);
  assert.deepEqual(s.produce, after.produce);
  assert.equal(s.xp, after.xp);
  assert.ok(valid(s));
});
test("trees and rocks regenerate only on open land and only inside property can be gathered", () => {
  const s = fresh(),
    t = index(44, 46),
    r = index(45, 49);
  const start = Date.now() - 16000;
  assert.ok(startClearing(s, [t, r], start));
  assert.deepEqual(s.materials, [0, 0]);
  assert.deepEqual(finishClearing(s, start + 15000), [2, 2]);
  assert.deepEqual(s.materials, [2, 2]);
  assert.equal(startClearing(s, [t], start + 10000 + REGROW - 1), false);
  assert.equal(startClearing(s, [t], start + 10000 + REGROW), true);
  assert.equal(construct(s, r, 1), "");
  assert.equal(resource(s, r, start + 15000 + REGROW), -1);
  assert.equal(startClearing(s, [index(20, 20)]), false);
  assert.ok(valid(s));
});
test("well automatically waters new crops in range, structures refund materials", () => {
  const s = fresh(),
    well = index(46, 46),
    near = index(47, 46),
    far = index(48, 46);
  assert.ok(construct(s, well, 2));
  s.materials = [2, 3];
  assert.equal(construct(s, well, 2), "");
  assert.deepEqual(s.materials, [0, 0]);
  for (const i of [near, far]) {
    assert.equal(tend(s, i, "plow"), "");
    assert.equal(tend(s, i, "plant", 0, 20000), "");
  }
  assert.equal(remaining(s.plots[near], 20000), 50);
  assert.equal(remaining(s.plots[far], 20000), Infinity);
  assert.ok(tend(s, well, "plow"));
  assert.ok(valid(s));
  assert.ok(dismantle(s, well));
  assert.deepEqual(s.materials, [2, 3]);
  assert.equal(dismantle(s, well), false);
});
test("mill persists an active batch and pays only after milling", () => {
  let s = fresh();
  const site = index(47, 52);
  s.materials = [4, 2];
  assert.equal(construct(s, site, 3), "");
  assert.equal(runMill(s, site), false);
  s.produce[1] = 3;
  assert.equal(runMill(s, site, 10000), true);
  s = JSON.parse(JSON.stringify(s));
  assert.ok(valid(s));
  assert.equal(dismantle(s, site), false);
  assert.equal(runMill(s, site, 10000 + MILL_TIME - 1), false);
  assert.equal(runMill(s, site, 10000 + MILL_TIME), true);
  assert.equal(s.coins, 225);
  assert.equal(runMill(s, site), false);
});
