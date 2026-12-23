import { supply } from "./supplied.js";
import test from "node:test";
import assert from "node:assert/strict";
import { fresh, index, valid, center, construct } from "../src/farm.js";
import { command, hire, stepWorkers } from "../src/valley.js";
import { workBox, submitBox, boxLabel } from "../src/workbox.js";
import { MAX_ORDERS } from "../src/catalog.js";
import { resumeWorkers } from "./simulate.js";
import { assignZone, createZone } from "../src/routines.js";
import { resource } from "../src/land.js";
const t = 1700000000000;
function farm() {
  const s = fresh(t);
  s.coins = 50000;
  s.level = 4;
  s.materials = [100, 100];
  s.valley.workerTime = t;
  for (let k = 0; k < 5; k++) assert.ok(hire(s, k));
  return s;
}
test("a box queues only the rocks, even when dragging backwards or over a previous order", () => {
  const s = farm(),
    a = index(44, 48),
    b = index(47, 55),
    job = { action: "Mine" };
  const box = workBox(s, 2, job, b, a, [], t);
  assert.equal(boxLabel(s, box), "4 × 8 · Mine × 2 · 10 gold");
  assert.deepEqual(
    box.jobs.map((j) => j.i),
    [index(46, 54), index(45, 49)],
  );
  assert.equal(s.valley.workers[2].queue.length, 0);
  assert.equal(submitBox(s, 2, box), 2);
  assert.equal(workBox(s, 2, job, a, b, [], t).jobs.length, 0);
  const before = s.coins;
  const report = resumeWorkers(s, t + 60000);
  assert.equal(report.skipped, 0);
  assert.equal(report.completed, 2);
  assert.equal(s.coins, before - 10);
  assert.deepEqual(s.materials, [100, 104]);
  assert.equal(resource(s, index(44, 44), t + 60000), 1);
});
test("miner and lumberjack face their target and keep swinging throughout timed work after reload", () => {
  for (const [k, action, i] of [
    [2, "Mine", index(45, 49)],
    [1, "Chop", index(44, 46)],
  ]) {
    const s = farm(),
      w = s.valley.workers[k],
      actors = {};
    const box = workBox(s, k, { action }, i, i, [], t);
    assert.equal(submitBox(s, k, box), 1);
    for (let d = 0; !w.queue[0]?.done && d < 15000; d += 100)
      stepWorkers(s, actors, [], 0.1, t + d);
    const end = w.queue[0].done;
    assert.ok(end);
    const loaded = JSON.parse(JSON.stringify(s)),
      restarted = {};
    stepWorkers(loaded, restarted, [], 0.05, end - 6000);
    const a = restarted[k],
      phase = a.swing;
    assert.ok(a.working);
    assert.equal(a.x + a.face * 33, center(i).x);
    assert.equal(a.y, center(i).y + 6);
    stepWorkers(loaded, restarted, [], 0.05, end - 5500);
    assert.notEqual(a.swing, phase);
    assert.equal(loaded.valley.workers[k].queue[0].done, end);
  }
});
test("a farm box covers interior tiles, supports plow then sow then harvest and respects occupied ground", () => {
  const s = farm(),
    a = index(46, 52),
    b = index(48, 54);
  s.regrowth[index(46, 54)] = t + 200000;
  s.plots[b] = { building: 27 };
  for (const action of ["Plow", "Plant", "Water", "Harvest"]) {
    const box = workBox(s, 0, { action }, a, b, [], t);
    assert.equal(box.jobs.length, 8);
    assert.ok(box.jobs.some((j) => j.i === index(47, 53)));
    assert.ok(box.jobs.every((j) => j.i !== b));
    submitBox(s, 0, box);
  }
  assert.equal(resumeWorkers(s, t + 150000).skipped, 0);
  assert.equal(s.produce[0], 8);
});
test("large selections keep every eligible tile across serialization and respect the map-sized queue limit", () => {
  const s = farm();
  const box = workBox(s, 2, { action: "Mine" }, 0, 9999, [], t);
  assert.ok(box.jobs.length > 60);
  assert.equal(submitBox(s, 2, box), box.jobs.length);
  const save = JSON.parse(JSON.stringify(s));
  assert.ok(valid(save));
  assert.deepEqual(save.valley.workers[2].queue, box.jobs);
  const w = s.valley.workers[2];
  w.queue = Array(MAX_ORDERS).fill(box.jobs[0]);
  assert.ok(!command(s, 2, "Mine", index(45, 49)));
  w.queue.push(box.jobs[0]);
  assert.ok(!valid(s));
});
test("rancher selects animals by identity and readiness including shared cells", () => {
  const s = farm(),
    a = index(46, 52);
  const herd = s.animals.map((animal, id) => ({ cell: id < 3 ? a : a + 1 }));
  s.animals.forEach((animal, id) => {
    animal.ready = id === 2 ? t + 50000 : t;
    animal.fed = false;
  });
  const collect = workBox(s, 3, { action: "Collect" }, a, a, herd, t);
  assert.deepEqual(
    collect.jobs.map((j) => j.choice),
    [0, 1],
  );
  assert.equal(submitBox(s, 3, collect), 2);
  assert.deepEqual(
    workBox(s, 3, { action: "Feed" }, a, a, herd, t).jobs.map((j) => j.choice),
    [2],
  );
});
test("orchard pickup ignores unrelated buildings and a farmer cannot order construction", () => {
  const s = farm(),
    a = index(46, 52);
  s.level = 9;
  supply(s);
  construct(s, a, 15);
  construct(s, a + 1, 27);
  assert.deepEqual(
    workBox(s, 0, { action: "Pick" }, a, a + 2, [], t).jobs.map((j) => j.i),
    [a],
  );
  for (const action of ["Upgrade", "Build"]) {
    const box = workBox(s, 4, { action, choice: 21 }, a, a + 3, [], t);
    assert.equal(box.jobs.length, 0);
    assert.equal(submitBox(s, 4, box), 0);
  }
});
