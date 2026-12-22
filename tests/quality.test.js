import assert from "node:assert/strict";
import test from "node:test";
import { fresh, valid, setPlot } from "../src/farm.js";
import {
  applyLayout,
  quote,
  selectLayout,
  layoutSteps,
  fieldSteps,
  historyEdit,
  tracked,
} from "../src/layout.js";
import {
  today,
  watchMoney,
  report,
  restock,
  cartQuote,
  checkout,
  surplus,
  sellSurplus,
  penStats,
  moveGroup,
  gaps,
  setPriority,
} from "../src/operations.js";
import {
  startProject,
  hire,
  stepWorkers,
  updateValley,
  command,
} from "../src/valley.js";
import { createZone, assignZone, planWork } from "../src/routines.js";
import { gameNow } from "../src/clock.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { demolitionPlan, applyDemolition } from "../src/demolition.js";
import { invalidateYards } from "../src/pastures.js";
const now = gameNow(),
  i = 5352;
function init() {
  const game = fresh(now);
  game.level = 8;
  game.coins = 2000;
  game.materials = [100, 100];
  for (let j = 4200; j < 6600; j++) game.regrowth[j] = now + 999999;
  return { game, herd: game.animals.map((a, id) => ({ id, cell: 4958 + id })) };
}
test("box plow and seed prices, undo and redo never revert unrelated work", () => {
  const state = init(),
    s = state.game;
  const q = quote(s, fieldSteps(s, i, i + 102));
  assert.equal(q.price, "6 gold");
  assert.equal(applyLayout(state, q), "");
  assert.equal(s.coins, 1994);
  s.coins += 5;
  assert.equal(historyEdit(state), "");
  assert.equal(s.coins, 2005);
  assert.equal(historyEdit(state, true), "");
  assert.equal(s.coins, 1999);
  const plant = quote(s, fieldSteps(s, i, i + 102, 1));
  assert.equal(applyLayout(state, plant), "");
  assert.equal(s.seeds[1], 2);
  assert.equal(historyEdit(state), "");
  assert.equal(s.seeds[1], 8);
  setPlot(s, i, { id: 1, planted: now });
  assert.match(historyEdit(state), /changed/);
  assert.ok(valid(s));
});
test("blueprints are free until confirmation, reject overlaps and changed tiles", () => {
  const state = init(),
    s = state.game;
  const steps = [
    { i, id: 0 },
    { i: i + 1, id: 3 },
  ];
  const q = quote(s, steps);
  assert.ok(quote(s, [steps[0], steps[0]]).error);
  assert.deepEqual(s.materials, [100, 100]);
  setPlot(s, i + 1, {});
  assert.ok(applyLayout(state, q));
  assert.equal(s.plots[i], null);
  setPlot(s, i + 1, null);
  assert.equal(applyLayout(state, q), "");
  assert.deepEqual(s.materials, [96, 97]);
  assert.equal(historyEdit(state), "");
  assert.deepEqual(s.materials, [100, 100]);
  assert.equal(historyEdit(state, true), "");
  assert.ok(valid(s));
});
test("move overlapping homes together, keep assignments, copy as fresh construction", () => {
  const state = init(),
    s = state.game;
  setPlot(s, i, { building: 27 });
  setPlot(s, i + 1, { building: 4 });
  setPlot(s, i + 2, { building: 1, gate: "closed" });
  hire(s, 0, i);
  s.animals[0].home = i + 1;
  const selected = selectLayout(s, i, i + 2, false);
  const q = quote(s, layoutSteps(s, selected, i + 1).steps);
  assert.equal(applyLayout(state, q), "");
  assert.equal(s.valley.workers[0].home, i + 1);
  assert.equal(s.animals[0].home, i + 2);
  assert.ok(valid(s));
  assert.equal(historyEdit(state), "");
  assert.equal(s.valley.workers[0].home, i);
  assert.equal(s.animals[0].home, i + 1);
  assert.ok(valid(s));
  const copy = selectLayout(s, i, i + 2, true);
  // A compact old layout would now overlap. Space out the new copies.
  assert.ok(applyLayout(state, quote(s, layoutSteps(s, copy, i + 100).steps)));
  const steps = layoutSteps(s, copy, i + 100).steps;
  steps[1].i++;
  steps[2].i += 2;
  assert.equal(applyLayout(state, quote(s, steps)), "");
  assert.ok(s.plots[i + 100].until);
  assert.equal(s.plots[i + 104].gate, "closed");
  assert.equal(s.valley.workers[0].home, i);
  assert.ok(valid(s));
});
test("undo a mass dismantle only with enough refunded materials", () => {
  const state = init(),
    s = state.game;
  setPlot(s, i, { building: 0 });
  const q = demolitionPlan(s, i, i);
  tracked(state, q.remove, () => applyDemolition(s, q));
  s.materials[1] = 0;
  assert.ok(historyEdit(state));
  s.materials[1] = 1;
  assert.equal(historyEdit(state), "");
  assert.equal(s.materials[1], 0);
  assert.ok(valid(s));
});
test("cart atomicity, reserve, daily book and sale revalidation", () => {
  const { game: s } = init();
  watchMoney(s);
  const cart = { "seeds-0": 3, "materials-0": 2, "items-0": 1 };
  assert.equal(cartQuote(s, cart).cost, 34);
  assert.ok(checkout(s, { ...cart, "seeds-5": 1 }));
  assert.equal(s.coins, 2000);
  assert.equal(checkout(s, cart), "");
  assert.equal(today(s).spent, 34);
  s.valley.goldFloor = 1955;
  s.valley.minimum = { 0: 30 };
  assert.equal(restock(s), 8);
  assert.equal(s.coins, 1958);
  s.produce[1] = 55;
  const limits = { "produce-1": 50 };
  const q = surplus(s, limits);
  s.produce[1]--;
  assert.equal(sellSurplus(s, limits, q), false);
  assert.equal(sellSurplus(s, limits, surplus(s, limits)), true);
  assert.equal(s.produce[1], 50);
  assert.equal(today(s).income, today(s).sold[1].revenue);
  assert.equal(unpack(partsOf(s, [], now)).game.valley.minimum[0], 30);
});
test("workers finish travel before spending and respect paused orders, priorities and floor", () => {
  const { game: s } = init();
  hire(s, 0);
  const w = s.valley.workers[0];
  w.cell = i;
  command(s, 0, "Plow", i + 1);
  command(s, 0, "Plow", i);
  setPriority(w, 1, 2);
  assert.equal(w.queue[0].i, i);
  s.valley.paused = true;
  const people = {};
  stepWorkers(s, people, [], 0.1, now);
  assert.equal(w.queue[0].actAt, undefined);
  s.valley.paused = false;
  s.valley.goldFloor = s.coins;
  for (let j = 1; j <= 5; j++) stepWorkers(s, people, [], 0.1, now + 1000 * j);
  assert.equal(s.plots[i], null);
  assert.match(w.note, /reserve/);
  s.valley.goldFloor = 0;
  for (let j = 6; j < 12; j++) stepWorkers(s, people, [], 0.1, now + 1000 * j);
  assert.ok(s.plots[i]);
  assert.ok(valid(s));
});
test("secondary fields, idle help and non-duplicate reservations", () => {
  const { game: s } = init();
  hire(s, 0);
  hire(s, 5);
  const first = createZone(s, 0, i, i, 1),
    next = createZone(s, 0, i + 1, i + 2, 0);
  setPlot(s, i, { id: 0, planted: now });
  assignZone(s, 0, first);
  const w = s.valley.workers[0];
  w.extraZones = [next.id];
  s.valley.assist = true;
  assert.ok(planWork(s, 0, w, [], now));
  assert.equal(w.queue[0].zoneId, next.id);
  const other = s.valley.workers[5];
  assert.ok(planWork(s, 5, other, [], now));
  assert.notEqual(w.queue[0].i, other.queue[0].i);
  assert.ok(valid(s));
});
test("station refills require a rancher in range", () => {
  const { game: s } = init();
  hire(s, 3);
  const w = s.valley.workers[3];
  w.cell = i - 1;
  setPlot(s, i, { building: 6 });
  s.valley.refill = true;
  s.produce[1] = 4;
  assignZone(s, 3, createZone(s, 3, i, i));
  const actors = {};
  stepWorkers(s, actors, [], 0.1, now);
  assert.equal(w.queue[0].action, "Refill");
  assert.ok(valid(s));
  assert.ok(!s.plots[i].feed);
  stepWorkers(s, actors, [], 0.1, now + 5000);
  assert.equal(s.plots[i].feed, 3);
  assert.equal(s.produce[1], 1);
});
test("group move checks whole group, capacity, gaps and compatibility", () => {
  const state = init(),
    s = state.game,
    home = i - 101;
  assert.equal(startProject(s, { id: 4, i, yard: true }, now), "");
  updateValley(s, now + 50000);
  for (const a of s.animals) delete a.home;
  assert.ok(penStats(s, home).space >= 2);
  assert.ok(moveGroup(state, [0, 2], home));
  assert.equal(s.animals[0].home, undefined);
  assert.equal(moveGroup(state, [0, 1], home), "");
  assert.equal(s.animals[0].home, home);
  setPlot(s, i - 2, null);
  invalidateYards(s);
  assert.ok(gaps(s, home).includes(i - 2));
  assert.ok(report(s).issues.length);
});

test("invalid saved targets and unreachable wings are rejected safely", () => {
  const { game: s } = init();
  s.valley.minimum = { 0: 10 };
  s.valley.views = { 1: { x: 0, y: 10, z: 1 } };
  assert.ok(valid(s));
  s.valley.views[1].z = 0;
  assert.ok(!valid(s));
  delete s.valley.views;
  s.valley.minimum[0] = "3";
  assert.ok(!valid(s));
  const original = { building: 3, wings: [-1] };
  setPlot(s, i, original);
  setPlot(s, i - 1, { wing: i });
  const q = quote(s, [{ source: i, i: 0, original, move: true }]);
  assert.match(q.error, /outside/i);
  assert.ok(!q.targets);
});
test("additional farmers can work across scheduled fields", () => {
  const { game: s } = init();
  hire(s, 4);
  const w = s.valley.workers[4];
  const a = createZone(s, 0, i, i),
    b = createZone(s, 0, i + 1, i + 2);
  assignZone(s, 4, a);
  w.extraZones = [b.id];
  s.plots[i] = { building: 1 };
  assert.equal(planWork(s, 4, w, [], now), true);
  assert.equal(w.queue[0].zoneId, b.id);
});
test("direct commands use selected priority, without interrupting paid work", () => {
  const { game: s } = init();
  hire(s, 0);
  const w = s.valley.workers[0];
  command(s, 0, "Plow", i);
  w.queue[0].done = now + 2000;
  w.newPriority = 0;
  command(s, 0, "Plow", i + 1);
  w.newPriority = 2;
  command(s, 0, "Plow", i + 2);
  assert.deepEqual(
    w.queue.map((job) => job.i),
    [i, i + 2, i + 1],
  );
  assert.ok(valid(s));
});
test("undo cannot restore a starter coop after that kit has been reused", () => {
  const state = init(),
    s = state.game;
  setPlot(s, i, { building: 4, starter: true });
  invalidateYards(s, true);
  tracked(state, [i], () => setPlot(s, i, null));
  setPlot(s, i + 1, { building: 4, starter: true });
  invalidateYards(s, true);
  assert.match(historyEdit(state), /starter/i);
  assert.equal(s.plots[i], null);
});
