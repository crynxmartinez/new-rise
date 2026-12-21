import { demolitionPlan, applyDemolition } from "../src/demolition.js";
import assert from "node:assert/strict";
import test from "node:test";
import {
  fresh,
  valid,
  dismantle,
  canPlace,
  tend,
  setPlot,
} from "../src/farm.js";
import { expansionPlan } from "../src/expansion.js";
import {
  improve,
  relocate,
  updateValley,
  hire,
  stepWorkers,
} from "../src/valley.js";
import { createZone, assignZone } from "../src/routines.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { walkable } from "../src/navigation.js";
import { needsBed } from "../src/residences.js";
const t = 1710000000000,
  i = 5246;
function farm() {
  const s = fresh(t);
  s.level = 6;
  s.coins = 700;
  for (let j = 5000; j <= 5700; j++) s.regrowth[j] = Number.MAX_SAFE_INTEGER;
  return s;
}
test("upgrades reserve real tiles, survive reload, move and dismantle as one building", () => {
  let s = farm();
  setPlot(s, i, { building: 11 });
  assert.equal(expansionPlan(s, i, t).current, "1 × 1");
  assert.ok(improve(s, i, t));
  const first = i + s.plots[i].wings[0];
  assert.equal(walkable(s, first, t), false);
  assert.equal(canPlace(s, first, t), false);
  assert.ok(tend(s, first, "plant", 0, t));
  assert.ok(tend(s, first, "unplow", 0, t));
  s = unpack(partsOf(s, [], t + 1000)).game;
  updateValley(s, t + 16000);
  assert.equal(s.plots[i].rank, 2);
  assert.ok(improve(s, i, t + 16000));
  updateValley(s, t + 47000);
  assert.equal(s.plots[i].rank, 3);
  assert.equal(s.plots[i].wings.length, 3);
  assert.equal(s.plots[first].wing, i);
  assert.equal(s.coins, 580);
  assert.ok(valid(s));
  const dest = i + 300;
  s.plots[dest - 1] = {};
  assert.ok(!relocate(s, i, dest));
  assert.equal(s.plots[first].wing, i);
  s.plots[dest - 1] = null;
  assert.ok(relocate(s, i, dest));
  assert.equal(s.plots[first], null);
  for (const d of s.plots[dest].wings)
    assert.equal(s.plots[dest + d].wing, dest);
  assert.ok(valid(s));
  const broken = structuredClone(s);
  broken.plots[dest - 1] = null;
  assert.equal(valid(broken), false);
  assert.ok(dismantle(s, dest));
  assert.equal(s.plots.filter((p) => p?.wing !== undefined).length, 0);
  assert.ok(valid(s));
});
test("a blocked shelter upgrade spends neither supplies nor gold", () => {
  const s = farm();
  s.plots[i] = { building: 5 };
  for (const d of [1, -1, 100, -100]) s.plots[i + d] = {};
  s.valley.stock[8] = 1;
  assert.ok(expansionPlan(s, i, t).blocked);
  assert.equal(improve(s, i, t), false);
  assert.equal(s.valley.stock[8], 1);
  assert.equal(s.coins, 700);
  s.plots[i - 1] = null;
  assert.ok(improve(s, i, t));
  updateValley(s, t + 16000);
  assert.ok(!improve(s, i, t + 16000));
  assert.equal(s.coins, 700);
  assert.ok(valid(s));
});
test("restore skips crops and stops farm routines until plow is requested again", () => {
  let s = farm();
  s.plots[i] = {};
  s.plots[i + 1] = { id: 0, planted: t };
  const coins = s.coins;
  assert.equal(tend(s, i, "unplow", 0, t), "");
  assert.ok(tend(s, i + 1, "unplow", 0, t));
  assert.equal(s.plots[i + 1].id, 0);
  assert.equal(s.coins, coins);
  s = unpack(partsOf(s, [], t)).game;
  hire(s, 0);
  assignZone(s, 0, createZone(s, 0, i, i));
  const actors = {};
  for (let j = 0; j < 400; j++) stepWorkers(s, actors, [], 0.05, t + 50 * j);
  assert.equal(s.plots[i], null);
  assert.equal(tend(s, i, "plow", 0, t + 20100), "");
  assert.equal(s.restored[i], undefined);
  assert.ok(valid(s));
});
test("only active unhoused workers with no reserved cottage can move in", () => {
  assert.ok(needsBed({}));
  for (const w of [
    undefined,
    { leaving: true },
    { home: 0 },
    { pendingHome: 30 },
  ])
    assert.ok(!needsBed(w));
});

test("choose a side at both levels without changing the building's anchor", () => {
  for (const side of [-100, 1, 100, -1]) {
    const s = farm();
    setPlot(s, i, { building: 4 });
    assert.equal(expansionPlan(s, i, t).options.length, 4);
    assert.ok(improve(s, i, t, side));
    updateValley(s, t + 16000);
    const plan = expansionPlan(s, i, t + 16000);
    assert.deepEqual(
      plan.options.map((o) => o.id).sort((a, b) => a - b),
      Math.abs(side) === 1 ? [-100, 100] : [-1, 1],
    );
    assert.equal(improve(s, i, t + 16000, -side), false);
    const turn = plan.options.at(-1).id;
    assert.ok(improve(s, i, t + 16000, turn));
    for (const d of [side, turn, side + turn])
      assert.equal(s.plots[i + d].wing, i);
    assert.equal(s.coins, 580);
    assert.ok(valid(s));
  }
});
test("a blocked or invalid choice never falls back to a different side or spends supplies", () => {
  const s = farm();
  s.plots[i] = { building: 11 };
  s.valley.stock[8] = 1;
  const initial = expansionPlan(s, i, t, 1);
  assert.ok(!initial.blocked);
  s.plots[i + 1] = {};
  assert.ok(expansionPlan(s, i, t, 1).blocked);
  assert.ok(!improve(s, i, t, 1));
  assert.ok(!improve(s, i, t, 99));
  assert.equal(s.valley.stock[8], 1);
  assert.equal(s.plots[i].until, undefined);
  assert.ok(improve(s, i, t, -1));
  assert.equal(s.valley.stock[8], 0);
});
test("older one-tile level two buildings can choose any clear quadrant", () => {
  const s = farm();
  s.plots[i] = { building: 5, rank: 2 };
  const plan = expansionPlan(s, i, t);
  assert.equal(plan.options.length, 4);
  assert.ok(improve(s, i, t, 101));
  assert.deepEqual(s.plots[i].wings, [1, 100, 101]);
  assert.ok(valid(s));
});
test("area demolition includes whole buildings once and protects crops, in-use and partial structures", () => {
  const s = farm();
  s.plots[i] = { building: 11 };
  improve(s, i, t, 1);
  updateValley(s, t + 16000);
  s.plots[i + 2] = { building: 1, starter: true };
  s.plots[i + 3] = { building: 0 };
  s.plots[i + 100] = { id: 0, planted: t };
  s.plots[i + 101] = { building: 4 };
  s.animals[0].home = i + 101;
  s.plots[i + 102] = { building: 12, queue: [t + 99999] };
  s.plots[i + 103] = { building: 27 };
  hire(s, 0, i + 103);
  const partial = demolitionPlan(s, i + 1, i + 1);
  assert.equal(partial.targets.length, 0);
  assert.equal(partial.skipped, 1);
  const plan = demolitionPlan(s, i + 103, i);
  assert.equal(plan.targets.length, 3);
  assert.equal(plan.skipped, 3);
  assert.equal(plan.starter, 1);
  assert.equal(plan.fences, 1);
  const before = [...s.materials];
  assert.ok(applyDemolition(s, plan));
  for (let d = 0; d < 4; d++) assert.equal(s.plots[i + d], null);
  for (let d = 100; d < 104; d++) assert.ok(s.plots[i + d]);
  assert.deepEqual(s.materials, [before[0] + 4, before[1] + 3]);
  assert.ok(!applyDemolition(s, plan));
  assert.ok(valid(s));
});
test("area removal leaves both stored-style and built garden decorations in place", () => {
  const s = farm();
  s.plots[i] = { building: 23, color: 1 };
  s.plots[i + 1] = { item: 0 };
  s.plots[i + 2] = { building: 0 };
  const plan = demolitionPlan(s, i, i + 2);
  assert.deepEqual(plan.remove, [i + 2]);
  assert.ok(applyDemolition(s, plan));
  assert.deepEqual(s.plots[i], { building: 23, color: 1 });
  assert.deepEqual(s.plots[i + 1], { item: 0 });
});

test("dismantle filters only refund and remove matching structures", () => {
  for (const [filter, offsets, refund] of [
    ["roads", [0, 1, 2], [0, 2]],
    ["fences", [3, 4], [1, 0]],
    ["all", [0, 1, 2, 3, 4, 5], [3, 5]],
  ]) {
    const s = farm();
    for (const [d, building] of [0, 21, 22, 1, 1, 2].entries())
      s.plots[i + d] = { building };
    s.plots[i + 3].starter = true;
    s.plots[i + 4].gate = "closed";
    const plan = demolitionPlan(s, i + 5, i, filter);
    assert.deepEqual(
      plan.remove,
      offsets.map((d) => i + d),
    );
    assert.equal(plan.fences, filter === "roads" ? 0 : 2);
    assert.equal(plan.starter, filter === "roads" ? 0 : 1);
    assert.deepEqual([plan.wood, plan.stone], refund);
    const before = [...s.materials];
    assert.ok(applyDemolition(s, plan));
    for (let d = 0; d <= 5; d++)
      assert.equal(s.plots[i + d] === null, offsets.includes(d));
    assert.deepEqual(
      s.materials,
      before.map((n, k) => n + refund[k]),
    );
  }
});
test("a missing match or invalid filter never broadens a dismantle selection", () => {
  const s = farm();
  s.plots[i] = { building: 0 };
  const empty = demolitionPlan(s, i, i, "fences");
  assert.equal(empty.targets.length, 0);
  assert.equal(applyDemolition(s, empty), false);
  assert.equal(demolitionPlan(s, i, i, "unknown"), null);
  const roads = demolitionPlan(s, i, i, "roads");
  s.plots[i].building = 1;
  assert.equal(applyDemolition(s, roads), false);
  assert.equal(s.plots[i].building, 1);
});

test("changes during demolition review cancel the entire batch", () => {
  const s = farm();
  s.plots[i] = { building: 1 };
  s.plots[i + 1] = { building: 11 };
  const plan = demolitionPlan(s, i, i + 1);
  s.plots[i + 1].queue = [t + 90000];
  assert.equal(applyDemolition(s, plan), false);
  assert.ok(s.plots[i]);
  assert.equal(demolitionPlan(s, -1, i), null);
});
