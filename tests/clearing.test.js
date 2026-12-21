import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  valid,
  index,
  canPlace,
  construct,
  moveMailbox,
  place,
  tend,
  clearingPlan,
  startClearing,
  finishClearing,
} from "../src/farm.js";
import { resource, REGROW } from "../src/land.js";
import { buildYard } from "../src/yard.js";
import { FENCE, COOP, starterKit } from "../src/pastures.js";
import { startStroke } from "../src/stroke.js";

const tree = index(44, 46),
  rock = index(45, 49);

test("price preview is free, multi-tile clearing is affordable in full or does nothing", () => {
  const s = fresh(),
    now = Date.now();
  s.coins = 7;
  const before = structuredClone(s);
  const plan = clearingPlan(
    s,
    [tree, rock, tree, index(20, 20), s.mailbox, index(40, 40)],
    now,
  );
  assert.deepEqual(plan.counts, [1, 1]);
  assert.equal(plan.cost, 8);
  assert.equal(startClearing(s, [tree, rock], now), false);
  assert.deepEqual(s, before);
  assert.equal(
    startClearing(s, [s.mailbox, index(20, 20), -1, index(50, 50)], now),
    false,
  );
  s.coins = 8;
  assert.ok(startClearing(s, [tree, rock, tree], now));
  assert.equal(s.coins, 0);
  assert.deepEqual(s.materials, [0, 0]);
  assert.equal(s.clearing[tree], now + 10000);
  assert.equal(s.clearing[rock], now + 15000);
});

test("pending work survives reload and credits each deadline exactly once", () => {
  let s = fresh();
  delete s.clearing;
  assert.ok(valid(s));
  const now = Date.now();
  assert.ok(startClearing(s, [tree, rock], now));
  assert.equal(startClearing(s, [tree], now + 50), false);
  assert.equal(s.coins, 127);
  assert.deepEqual(finishClearing(s, now + 9999), [0, 0]);
  assert.equal(resource(s, tree, now + 9999), 0);
  s = JSON.parse(JSON.stringify(s));
  assert.ok(valid(s));
  assert.deepEqual(finishClearing(s, now + 10000), [2, 0]);
  assert.equal(resource(s, tree, now + 10000), -1);
  assert.equal(resource(s, rock, now + 10000), 1);
  assert.deepEqual(finishClearing(s, now + 14999), [0, 0]);
  assert.deepEqual(finishClearing(s, now + 15000), [0, 2]);
  assert.deepEqual(finishClearing(s, now + 15001), [0, 0]);
  assert.deepEqual(s.materials, [2, 2]);
  assert.deepEqual(s.clearing, {});
  assert.equal(resource(s, tree, now + 10000 + REGROW), 0);
  assert.ok(valid(s));
});

test("idle jobs pay on return even after the obstacle has regrown", () => {
  const s = fresh(),
    now = Date.now();
  assert.ok(startClearing(s, [rock], now));
  const later = now + REGROW + 16000;
  assert.deepEqual(finishClearing(s, later), [0, 2]);
  assert.equal(resource(s, rock, later), 1);
  assert.ok(startClearing(s, [rock], later));
  assert.equal(s.coins, 125);
});

test("buildings, decorations, mailbox moves and plowing cannot bypass payment or timers", () => {
  const s = fresh(),
    now = Date.now();
  function blocked() {
    assert.equal(canPlace(s, tree), false);
    assert.ok(tend(s, tree, "plow"));
    assert.ok(construct(s, tree, FENCE));
    assert.ok(place(s, tree, 0));
    assert.ok(moveMailbox(s, tree));
    assert.equal(s.plots[tree], null);
    assert.equal(starterKit(s)[FENCE], 32);
  }
  blocked();
  assert.ok(startClearing(s, [tree], now));
  blocked();
  const drag = startStroke(s, "plow", 0, { u: 43.5, v: 46.5 });
  drag.extend({ u: 45.5, v: 46.5 });
  assert.equal(drag.count, 1);
  assert.equal(s.coins, 131);
  assert.equal(s.plots[tree], null);
  finishClearing(s, now + 10000);
  assert.equal(tend(s, tree, "plow"), "");
  assert.equal(resource(s, tree, now + REGROW + 10001), -1);
});

test("a blocked yard quotes just the footprint, then waits for every obstacle", () => {
  const s = fresh(),
    now = Date.now();
  const site = index(44, 48);
  const first = buildYard(s, COOP, site);
  assert.ok(first.error);
  assert.deepEqual(first.sites, [index(43, 46), index(44, 46)]);
  assert.ok(startClearing(s, first.sites, now));
  assert.equal(starterKit(s)[COOP], 1);
  assert.deepEqual(buildYard(s, COOP, site).sites, []);
  assert.equal(starterKit(s)[FENCE], 32);
  finishClearing(s, now + 10000);
  assert.equal(buildYard(s, COOP, site).error, "");
  assert.ok(valid(s));
});

test("invalid deadlines and non-obstacle jobs are rejected on save load", () => {
  const s = fresh();
  for (const jobs of [
    null,
    [],
    { [tree]: -1 },
    { [rock]: 1.5 },
    { "012": 10 },
    { [index(40, 40)]: 100 },
    { [s.mailbox]: 100 },
  ]) {
    s.clearing = jobs;
    assert.equal(valid(s), false);
  }
});
