import test from "node:test";
import assert from "node:assert/strict";
import { fresh, owned, valid, setPlot } from "../src/farm.js";
import { tourFarm } from "../src/tour.js";
import { createZone, assignZone } from "../src/routines.js";
import { stepWorkers, hire, command } from "../src/valley.js";
import { paintPriority, rule, rankAt, reconsider } from "../src/policy.js";
import { survey, layers, zoneReport } from "../src/survey.js";
import { spareWheat } from "../src/breeding.js";
import { DAY } from "../src/seasons.js";
const t = 1800000000000,
  i = 5246;
function farm() {
  const s = fresh(t);
  s.level = 9;
  s.coins = 1000;
  for (let n = i - 3; n < i + 10; n++) s.regrowth[n] = t + 200000;
  assert.ok(hire(s, 0, undefined, 0));
  const w = s.valley.workers[0];
  w.cell = i;
  const z = createZone(s, 0, i, i + 2, 0);
  assert.ok(assignZone(s, 0, z));
  return { s, w, z };
}
function mark(s, a, b, n) {
  return paintPriority(s, a, b, n, owned);
}
test("priority bands beat walking distance, exclude suspended cells and erase to normal", () => {
  const { s, w } = farm();
  assert.equal(mark(s, i + 2, i + 1, 3), 2);
  assert.equal(mark(s, i + 1, i + 1, 0), 1);
  stepWorkers(s, {}, [], 0, t);
  assert.equal(w.queue[0].i, i + 2);
  assert.equal(rankAt(s, i + 1), 0);
  assert.equal(mark(s, i + 2, i + 1, 2), 2);
  assert.equal(s.valley.priorities, undefined);
  assert.equal(mark(s, -1, i, 4), 0);
});
test("emergency borrows a qualified hand across zones then returns to the original assignment", () => {
  const { s, w, z } = farm();
  const other = createZone(s, 0, i + 5, i + 5);
  mark(s, i + 5, i + 5, 4);
  const actors = {};
  stepWorkers(s, actors, [], 0, t);
  assert.equal(w.queue[0].zoneId, other.id);
  let n = 50;
  for (; n <= 10000 && !s.plots[i + 5]; n += 50)
    stepWorkers(s, actors, [], 0.05, t + n);
  assert.ok(s.plots[i + 5]);
  assert.equal(w.zone, z.id);
  mark(s, i + 5, i + 5, 2);
  stepWorkers(s, actors, [], 0.05, t + n);
  assert.equal(w.queue[0]?.zoneId, z.id);
});
test("critical paint protects direct orders, paid work, deliveries and active tool strokes", () => {
  const { s, w } = farm();
  command(s, 0, "Plow", i);
  const manual = w.queue[0];
  for (const job of [
    manual,
    { auto: true, done: t + 800, action: "Mine", i },
    { auto: true, actAt: t + 700, action: "Plant", i },
    { action: "Deliver", i },
  ]) {
    w.queue = [job];
    reconsider(s, true);
    assert.equal(w.queue[0], job);
  }
});
test("night shift and seed reserves survive a save, and local planting overrides work", () => {
  const { s, w, z } = farm();
  w.shift = "night";
  s.valley.policy = { plant: false, seedFloor: 2 };
  setPlot(s, i, {});
  z.plant = true;
  s.seeds[0] = 3;
  stepWorkers(s, {}, [], 0, t);
  assert.equal(w.queue.length, 0);
  const loaded = JSON.parse(JSON.stringify(s));
  assert.ok(valid(loaded));
  stepWorkers(loaded, {}, [], 0, t + DAY / 2);
  assert.equal(loaded.valley.workers[0].queue[0].action, "Plant");
  s.seeds[0] = 2;
  stepWorkers(s, {}, [], 0, t + DAY / 2);
  assert.equal(w.queue.length, 0);
  assert.equal(rule(loaded, "plant"), false);
});
test("wheat reserve and watering policy control actual work", () => {
  const { s, w } = farm();
  s.produce[1] = 10;
  s.valley.policy = { wheatFloor: 4, waterFirst: false };
  assert.equal(spareWheat(s), 6);
  setPlot(s, i, { id: 0, planted: t, dry: true, cycle: true });
  setPlot(s, i + 1, { id: 0, planted: t - 100000 });
  stepWorkers(s, {}, [], 0, t);
  assert.equal(w.queue[0].action, "Harvest");
});
test("all district types validate and report missing facilities and deployment", () => {
  const s = tourFarm(t);
  for (const kind of [7, 8, 9, 10, 11, 12]) {
    const z = createZone(s, kind, i, i + 1);
    const checks = zoneReport(s, z, t);
    assert.ok(checks.some((c) => !c.ok));
  }
  assert.ok(valid(s));
  const state = { game: s, herd: [] };
  for (const key of Object.keys(layers))
    assert.ok(survey(state, key, t).marks instanceof Map);
  const invalid = structuredClone(s);
  invalid.valley.priorities = { "-2": 4 };
  assert.equal(valid(invalid), false);
  invalid.valley.priorities = { 0: 2 };
  invalid.valley.policy = { seedFloor: -1 };
  assert.equal(valid(invalid), false);
});

test("dairy and poultry routines target only residents of the right species", () => {
  for (const [kind, species] of [
    [7, 1],
    [8, 0],
  ]) {
    const s = tourFarm(t),
      w = s.valley.workers[3];
    w.queue = [];
    for (const a of s.animals) a.ready = t - 100;
    const z = createZone(s, kind, 4038, 5058);
    assert.ok(assignZone(s, 3, z));
    stepWorkers(s, {}, [], 0, t);
    assert.equal(w.queue[0]?.action, "Collect");
    assert.equal(s.animals[w.queue[0].choice].kind, species);
  }
});
test("a suspended zone leaves direct work available and a normal repaint restarts the routine", () => {
  const { s, w } = farm();
  mark(s, i, i + 2, 0);
  stepWorkers(s, {}, [], 0, t);
  assert.equal(w.queue.length, 0);
  command(s, 0, "Plow", i);
  const actors = {};
  for (let n = 0; n < 2000; n += 50) stepWorkers(s, actors, [], 0.05, t + n);
  assert.ok(s.plots[i]);
  assert.equal(w.queue.length, 0);
  mark(s, i + 2, i, 2);
  stepWorkers(s, actors, [], 0, t + 2100);
  assert.equal(w.queue[0].action, "Plant");
});
test("traffic and access overlays read only the selected data without mutating saves", () => {
  const { s } = farm(),
    before = JSON.stringify(s);
  const state = { game: s, herd: [], management: { traffic: { [i]: 8 } } };
  const next = new Uint16Array(10000);
  next[i] = 1;
  assert.equal(survey(state, "access", t, { next }).marks.get(i), 0);
  assert.equal(survey(state, "traffic", t).marks.get(i), 2);
  assert.equal(JSON.stringify(s), before);
});
