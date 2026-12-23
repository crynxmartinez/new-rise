import { supply } from "./supplied.js";
import { demolitionPlan, applyDemolition } from "../src/demolition.js";
import assert from "node:assert/strict";
import test from "node:test";
import {
  fresh,
  construct,
  valid,
  dismantle,
  canPlace,
  tend,
  setPlot,
} from "../src/farm.js";
import { maxLevel } from "../src/footprints.js";
import { buildings } from "../src/land.js";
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
  s.materials = [100, 100];
  for (let j = 5000; j <= 5700; j++) s.regrowth[j] = Number.MAX_SAFE_INTEGER;
  return s;
}

test("new lots charge once, reject collisions, rotate and move as a whole", () => {
  let s = farm();
  s.plots[i + 101] = {};
  assert.ok(construct(s, i, 11, false, t));
  assert.deepEqual(s.materials, [100, 100]);
  assert.equal(s.plots[i], null);
  s.plots[i + 101] = null;
  assert.equal(construct(s, i, 11, false, t), "");
  assert.deepEqual(s.plots[i].wings, [1, 100, 101]);
  const first = i + 1;
  assert.equal(walkable(s, first, t), false);
  assert.equal(canPlace(s, first, t), false);
  assert.ok(tend(s, first, "plant", 0, t));
  assert.ok(tend(s, first, "unplow", 0, t));
  s = unpack(partsOf(s, [], t + 1000)).game;
  const dest = i + 300;
  s.plots[dest + 101] = {};
  assert.ok(!relocate(s, i, dest));
  assert.equal(s.plots[first].wing, i);
  s.plots[dest + 101] = null;
  assert.ok(relocate(s, i, dest));
  assert.equal(s.plots[first], null);
  for (const d of s.plots[dest].wings)
    assert.equal(s.plots[dest + d].wing, dest);
  assert.ok(valid(s));
  const broken = structuredClone(s);
  broken.plots[dest + 101] = null;
  assert.equal(valid(broken), false);
  assert.ok(dismantle(s, dest));
  assert.equal(s.plots.filter((p) => p?.wing !== undefined).length, 0);
  assert.equal(construct(s, i, 27, true, t), "");
  assert.deepEqual(s.plots[i].wings, [100]);
  assert.equal(construct(s, i + 1, 2, false, t), "");
  assert.equal(s.plots[i + 1].wings, undefined);
  assert.ok(valid(s));
});
test("only levels 10, 20 and 30 expand a building, preserving the original site and save", () => {
  let s = farm(),
    now = t;
  s.coins = 50000;
  s.level = 9;
  supply(s);
  assert.equal(construct(s, i, 46, false, t), "");
  for (let level = 2; level <= 30; level++) {
    const old = s.plots[i].wings;
    const side = { 10: -100, 20: -1, 30: 100 }[level];
    const plan = expansionPlan(s, i, now, side);
    assert.equal(!!plan, !!side);
    if (side) assert.equal(plan.options.length, 4);
    assert.ok(improve(s, i, now, side));
    if (side) {
      assert.ok(old.every((d) => s.plots[i].wings.includes(d)));
      assert.equal(
        s.plots[i].wings.length + 1,
        { 10: 9, 20: 12, 30: 16 }[level],
      );
      s = unpack(partsOf(s, [], now + 1000)).game;
    } else assert.deepEqual(s.plots[i].wings, old);
    now += 61000;
    updateValley(s, now);
    assert.equal(s.plots[i].rank, level);
    assert.ok(valid(s));
  }
  assert.ok(!improve(s, i, now));
});
test("a blocked shelter upgrade spends neither supplies nor gold", () => {
  const s = supply(farm());
  s.plots[i] = { building: 5, rank: 9 };
  for (const d of [1, -1, 100, -100]) s.plots[i + d] = {};
  s.valley.stock[8] = 1;
  assert.ok(expansionPlan(s, i, t).blocked);
  assert.ok(!improve(s, i, t));
  assert.equal(s.valley.stock[8], 1);
  assert.equal(s.coins, 700);
  s.plots[i - 1] = null;
  assert.ok(improve(s, i, t));
  updateValley(s, t + 61000);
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

test("a blocked or invalid choice never falls back to a different side or spends supplies", () => {
  const s = supply(farm());
  s.plots[i] = { building: 11, rank: 9 };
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
test("compact old buildings retain their land between milestones", () => {
  for (const side of [-100, 1, 100, -1]) {
    const s = supply(farm());
    s.plots[i] = { building: 5, rank: 2 };
    assert.equal(expansionPlan(s, i, t), null);
    assert.ok(improve(s, i, t));
    updateValley(s, t + 31000);
    assert.equal(s.plots[i].wings, undefined);
    assert.ok(valid(s));
    s.plots[i].rank = 9;
    assert.ok(improve(s, i, t + 32000, side));
    assert.deepEqual(s.plots[i].wings, [side]);
    assert.ok(valid(s));
  }
});
test("area demolition includes whole buildings once and protects crops, in-use and partial structures", () => {
  const s = supply(farm());
  s.plots[i] = { building: 11, rank: 9 };
  improve(s, i, t, 1);
  updateValley(s, t + 61000);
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

test("a shelter cannot expand over the last walking spaces in a fenced pasture", () => {
  const s = farm();
  for (let x = -1; x <= 3; x++)
    for (let y = -1; y <= 3; y++)
      if (x === -1 || y === -1 || x === 3 || y === 3)
        setPlot(s, i + 100 * y + x, { building: 1 });
  assert.equal(construct(s, i, 5, false, t), "");
  s.plots[i].rank = 9;
  assert.equal(s.animals.filter((a) => a.home === i).length, 3);
  assert.equal(
    expansionPlan(s, i, t, 1).selected.cells[0].reason,
    "Enlarge the pasture first",
  );
  assert.equal(improve(s, i, t, 1), false);
  assert.equal(s.coins, 700);
});
test("all expandable sites retain exactly one producer through each milestone", () => {
  for (const [id, b] of buildings.entries()) {
    if (maxLevel(id) !== 30) continue;
    const s = farm();
    s.level = 9;
    s.coins = 50000;
    supply(s);
    const site = 5240;
    assert.equal(construct(s, site, id, false, t), "", b.name);
    let now = t;
    for (const level of [10, 20, 30]) {
      const p = s.plots[site];
      p.rank = level - 1;
      const plan = expansionPlan(s, site, now);
      const choice = plan.options.find((o) => !o.blocked && o.id > 0);
      assert.ok(choice, b.name);
      assert.ok(improve(s, site, now, choice.id), b.name);
      now += 61000;
      updateValley(s, now);
      assert.equal(p.rank, level, b.name);
      assert.equal(s.plots.filter((q) => q?.building === id).length, 1, b.name);
      assert.ok(valid(s), b.name);
    }
  }
});
test("large buildings cannot wrap across a world edge", () => {
  const s = farm();
  s.level = 9;
  assert.ok(construct(s, 5299, 11, false, t));
  assert.equal(s.plots[5300], null);
});
