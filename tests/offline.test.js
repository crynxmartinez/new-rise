import { supply } from "./supplied.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  index,
  valid,
  tend,
  construct,
  finishClearing,
} from "../src/farm.js";
import { resumeWorkers, hasWork } from "./simulate.js";
import {
  startProject,
  improve,
  updateValley,
  hire,
  command,
  stepWorkers,
  stockStall,
} from "../src/valley.js";
import { DAY } from "../src/seasons.js";

const t = 1700000000000;
const field = index(46, 52),
  tree = index(44, 46),
  rock = index(45, 49);
const reload = (s) => JSON.parse(JSON.stringify(s));
function farm() {
  const s = fresh(t);
  s.level = 9;
  s.coins = 5000;
  s.materials = [20, 20];
  for (let k = 0; k < 5; k++) assert.ok(hire(s, k));
  s.valley.workerTime = t;
  return s;
}
test("a partial walk and a tool stroke resume across reloads without starting over", () => {
  let s = farm();
  command(s, 0, "Plow", field);
  const coins = s.coins;
  stepWorkers(s, {}, [], 0, t);
  const deadline = s.valley.workers[0].queue[0].arriveAt;
  assert.ok(deadline > t + 100);
  s = reload(s);
  resumeWorkers(s, t + 100);
  assert.equal(s.valley.workers[0].queue[0].arriveAt, deadline);
  assert.equal(s.plots[field], null);
  for (let dt = 200; dt < 5000; dt += 100) {
    s = reload(s);
    resumeWorkers(s, t + dt);
    const job = s.valley.workers[0].queue[0];
    if (job?.actAt) {
      const end = job.actAt;
      resumeWorkers(s, end - 1);
      assert.equal(s.coins, coins);
      const report = resumeWorkers(s, end);
      assert.equal(report.completed, 1);
      assert.deepEqual(s.plots[field], {});
      assert.equal(s.coins, coins - 1);
      assert.ok(valid(s));
      return;
    }
  }
  assert.fail("worker did not reach the field");
});
test("queuing plow, plant, harvest and automatic delivery survives multiple absences", () => {
  let s = farm();
  for (const a of ["Plow", "Plant", "Harvest"]) command(s, 0, a, field);
  const result = resumeWorkers(s, t + 10000);
  assert.equal(result.completed, 2);
  assert.equal(s.plots[field].id, 0);
  assert.equal(s.produce[0], 0);
  assert.equal(s.valley.workers[0].queue[0].action, "Harvest");
  assert.ok(valid(s));
  s = reload(s);
  const after = resumeWorkers(s, t + 3600000);
  assert.equal(after.completed, 2);
  assert.equal(s.produce[0], 1);
  assert.equal(s.seeds[0], 11);
  assert.ok(!hasWork(s));
  const done = reload(s);
  assert.equal(resumeWorkers(s, t + 86400000), null);
  assert.deepEqual(s, done);
});
test("paid clearing, construction and upgrade happen once, with deliveries in order", () => {
  let s = farm();
  const before = s.coins;
  command(s, 1, "Chop", tree);
  command(s, 2, "Mine", rock);
  assert.equal(startProject(s, { i: field, id: 11 }, t), "");
  resumeWorkers(s, t + 8000);
  assert.ok(valid(s));
  assert.ok(s.plots[field].until);
  assert.equal(s.coins, before - 8);
  s = reload(s);
  const report = resumeWorkers(s, t + 30000);
  assert.equal(report.completed, 2);
  updateValley(s, t + 30000);
  assert.ok(improve(s, field, t + 30000));
  s = reload(s);
  updateValley(s, t + 86400000 * 365);
  assert.equal(s.coins, before - 48);
  assert.deepEqual(s.materials, [18, 20]);
  assert.equal(s.plots[field].rank, 2);
  assert.deepEqual(finishClearing(s, t + 86400000 * 366), [0, 0]);
  assert.ok(valid(s));
});
test("direct construction uses newly gathered timber before the obstacle grows back", () => {
  const s = farm();
  s.materials = [2, 2];
  command(s, 1, "Chop", tree);
  assert.equal(startProject(s, { i: field, id: 25 }, t), "");
  resumeWorkers(s, t + 30000);
  assert.equal(startProject(s, { i: tree, id: 23 }, t + 30000), "");
  assert.equal(s.plots[tree]?.building, 23);
  assert.equal(s.materials[0], 1);
  assert.ok(valid(s));
});
test("the rancher consumes only available wheat and skips a duplicate collection", () => {
  const s = farm();
  s.produce[1] = 1;
  s.animals[0].ready = t;
  for (const a of ["Collect", "Collect", "Feed"]) command(s, 3, a, field, 0);
  const report = resumeWorkers(s, t + 80000);
  assert.equal(report.skipped, 1);
  assert.equal(report.completed, 2);
  assert.equal(s.goods[0], 1);
  assert.equal(s.produce[1], 0);
  assert.ok(s.animals[0].fed);
  assert.ok(valid(s));
});
test("stall proceeds are only available after the sale", () => {
  const s = supply(farm());
  construct(s, field, 19);
  s.produce[0] = 2;
  stockStall(s, field, 0, t);
  s.coins = 0;
  command(s, 1, "Chop", tree);
  command(s, 0, "Plow", index(46, 51));
  const report = resumeWorkers(s, t + 40000);
  assert.equal(report.skipped, 2);
  assert.equal(s.coins, 30);
  assert.ok(valid(s));
});
test("a waiting harvest finishes only after watering and growth", () => {
  const s = farm();
  s.merchant.start = t - DAY / 3 + 4000;
  tend(s, field, "plow", 0, t);
  tend(s, field, "plant", 0, t);
  command(s, 0, "Harvest", field);
  resumeWorkers(s, t + 19000);
  assert.equal(s.produce[0], 0);
  resumeWorkers(s, t + 80000);
  assert.equal(s.produce[0], 1);
  assert.ok(!hasWork(s));
});
test("no retroactive or negative work on old saves and clock rollback", () => {
  const s = farm();
  command(s, 0, "Plow", field);
  assert.equal(resumeWorkers(s, t - 50), null);
  delete s.valley.workerTime;
  assert.equal(resumeWorkers(s, t + 5000000), null);
  assert.equal(s.plots[field], null);
  assert.ok(valid(s));
  s.valley.workerTime = -2;
  assert.ok(!valid(s));
  s.valley.workerTime = t;
  s.valley.workers[0].queue[0].arriveAt = "bad";
  assert.ok(!valid(s));
});
test("a 60-job queue is processed only once even after a year", () => {
  const s = farm();
  for (let j = 0; j < 60; j++) assert.ok(command(s, 0, "Plow", field));
  assert.equal(s.valley.workers[0].queue.length, 60);
  const report = resumeWorkers(s, t + 365 * 86400000);
  assert.equal(report.completed, 1);
  assert.equal(report.skipped, 59);
  assert.ok(!hasWork(s));
  assert.ok(valid(s));
});
