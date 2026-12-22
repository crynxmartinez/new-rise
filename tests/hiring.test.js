import test from "node:test";
import assert from "node:assert/strict";
import { fresh, valid, migrateSave, construct } from "../src/farm.js";
import {
  hireRole,
  changeRole,
  command,
  startProject,
  updateValley,
  stepWorkers,
} from "../src/valley.js";
import { professions, workerType } from "../src/catalog.js";
import { createZone, assignZone, planWork } from "../src/routines.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { initVillage } from "../src/village.js";
const t = Date.now();
function setup() {
  const s = fresh(t);
  s.level = 8;
  s.coins = 5000;
  s.materials = [200, 200];
  for (let i = 4000; i < 6000; i++) s.regrowth[i] = t + 999999;
  initVillage(s, t);
  return s;
}
test("all ten hires may be farmers, share field reservations, and persist by ID", () => {
  const s = setup(),
    ids = [],
    people = {};
  const z = createZone(s, 0, 5352, 5657);
  for (let n = 0; n < 10; n++) {
    const id = hireRole(s, 0);
    assert.notEqual(id, null);
    ids.push(id);
    assert.ok(assignZone(s, id, z));
  }
  assert.equal(new Set(ids).size, 10);
  assert.equal(hireRole(s, 1), null);
  assert.equal(s.coins, 4250);
  stepWorkers(s, people, [], 0.05, t + 50);
  const workers = Object.values(s.valley.workers);
  assert.equal(new Set(workers.map((w) => w.queue[0]?.i)).size, 10);
  assert.ok(workers.every((w) => w.queue[0]?.action === "Plow"));
  assert.ok(Object.values(people).every((a) => a.k === 0));
  const back = unpack(partsOf(s, [], t)).game;
  for (const id of ids)
    assert.equal(workerType(id, back.valley.workers[id]), 0);
  assert.ok(valid(back));
});
test("changing jobs keeps the cottage and progression and never interrupts work", () => {
  const s = setup();
  const home = 5352;
  assert.equal(construct(s, home, 27), "");
  const id = hireRole(s, 2, home),
    w = s.valley.workers[id];
  w.xp = 13;
  w.tools = 2;
  assert.ok(assignZone(s, id, createZone(s, 2, 5451, 5455)));
  assert.ok(command(s, id, "Mine", 5453));
  assert.ok(!changeRole(s, id, 0));
  w.queue = [];
  assert.ok(changeRole(s, id, 0));
  assert.equal(w.home, home);
  assert.equal(w.tools, 2);
  assert.equal(w.xp, 13);
  assert.equal(w.zone, undefined);
  assert.equal(w.on, false);
  assert.ok(!command(s, id, "Mine", 5453));
  assert.ok(command(s, id, "Plow", 5453));
  assert.ok(valid(s));
});
test("old builder IDs become farmers and keep homes and paid construction across both save formats", () => {
  const s = setup(),
    home = 5352;
  assert.equal(construct(s, home, 27), "");
  assert.equal(startProject(s, { i: 5452, id: 11 }, t), "");
  s.valley.zones = [
    { id: 7, a: 5352, b: 5656, kind: 4, crop: 0 },
    { id: 9, a: 5352, b: 5656, kind: 5, crop: 0 },
  ];
  s.valley.workers[4] = {
    home,
    cell: 5351,
    tools: 2,
    xp: 18,
    zone: 7,
    plans: [{ i: 5354, id: 11 }],
    note: "Building",
    queue: [
      { action: "Build", i: 5452, choice: 11, done: s.plots[5452].until },
      { action: "Upgrade", i: 5452, choice: 0 },
    ],
  };
  const gold = s.coins;
  for (const loaded of [
    migrateSave(structuredClone(s)),
    unpack(partsOf(s, [], t)).game,
  ]) {
    const w = loaded.valley.workers[4];
    assert.equal(w.role, 0);
    assert.equal(w.home, home);
    assert.equal(w.tools, 2);
    assert.equal(w.xp, 18);
    assert.equal(w.queue.length, 0);
    assert.equal(w.plans, undefined);
    assert.deepEqual(
      loaded.valley.zones.map((z) => z.id),
      [9],
    );
    updateValley(loaded, t + 60000);
    assert.equal(loaded.plots[5452].until, undefined);
    assert.equal(loaded.plots[5452].building, 11);
    assert.equal(loaded.coins, gold);
    assert.ok(valid(loaded));
  }
});
test("all ranchers reserve different animals even when animals move between steps", () => {
  const s = setup(),
    z = createZone(s, 3, 5352, 5357);
  s.animals.forEach((a, n) => {
    a.ready = t;
    a.lastCell = 5352 + n;
  });
  for (let n = 0; n < 4; n++) {
    const id = hireRole(s, 3),
      w = s.valley.workers[id];
    assert.ok(assignZone(s, id, z));
    assert.ok(planWork(s, id, w, [], t));
    assert.equal(w.queue[0].choice, n);
    s.animals[n].lastCell = 5357;
  }
});
test("bad roles, missing gold and occupied beds never cost money", () => {
  const s = setup();
  assert.equal(professions[4].name, "Hauler");
  assert.equal(hireRole(s, 5), null);
  assert.equal(construct(s, 5352, 27), "");
  const id = hireRole(s, 1, 5352);
  assert.equal(hireRole(s, 0, 5352), null);
  assert.equal(s.coins, 4940);
  s.coins = 20;
  assert.equal(hireRole(s, 3), null);
  assert.equal(s.coins, 20);
  s.valley.workers[id].role = 5;
  assert.equal(valid(s), false);
});
