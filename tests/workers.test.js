import test from "node:test";
import assert from "node:assert/strict";
import { busyFarm } from "./bigfarm.js";
import { distance, walkable, findPath } from "../src/navigation.js";
import { hire, command, stepWorkers, updateValley } from "../src/valley.js";
import { fresh, finishClearing, index, center, valid } from "../src/farm.js";
import { createZone, assignZone } from "../src/routines.js";
import { workBox } from "../src/workbox.js";

const t = 1700000000000;
function world() {
  const s = fresh(t);
  s.level = 9;
  s.coins = 10000;
  return s;
}

test("all ten workers walk concurrently, arrive in range, and finish even outside the camera", () => {
  const s = busyFarm(t),
    actors = {},
    workers = Object.values(s.valley.workers);
  const first = workers.map((w) => w.queue[0]);
  const finished = new Set(),
    crossed = new Set(),
    animated = new Set();
  const view = { camera: { x: -20000, y: -20000, z: 1 }, w: 800, h: 600 };
  let simultaneous = 0;
  for (let frame = 0; frame < 1900 && finished.size < 10; frame++) {
    const now = t + frame * 50;
    if (frame % 10 === 0) {
      finishClearing(s, now);
      updateValley(s, now);
    }
    const before = workers.map((w) => w.cell);
    stepWorkers(
      s,
      actors,
      [],
      0.05,
      now,
      (k, j, error) => {
        if (first[k] !== j) return;
        assert.ok(!error, error);
        assert.ok(
          distance(workers[k].cell, j.i) <= (j.action === "Harvest" ? 0 : 1),
        );
        finished.add(+k);
      },
      true,
      frame < 60 ? undefined : view,
    );
    simultaneous = Math.max(
      simultaneous,
      Object.values(actors).filter((a) => a.walking).length,
    );
    for (const [k, w] of workers.entries()) {
      const a = actors[k];
      if (w.cell !== before[k]) {
        assert.equal(distance(w.cell, before[k]), 1);
        crossed.add(k);
      }
      if (frame < 60 && a.walking && a.x !== center(w.cell).x) animated.add(k);
      if (frame >= 60) assert.equal(a.swing, null);
      if (w.queue[0]?.actAt) assert.ok(distance(w.cell, w.queue[0].i) <= 1);
    }
  }
  assert.equal(simultaneous, 10);
  assert.equal(animated.size, 10);
  assert.equal(crossed.size, 10);
  assert.equal(finished.size, 10);
  assert.ok(valid(s));
});

test("four farmers and three other pairs of specialists can start their routines together without duplicate assignments", () => {
  const s = busyFarm(t),
    actors = {},
    crew = Object.values(s.valley.workers);

  const zones = Array.from({ length: 4 }, (_, kind) =>
    createZone(s, kind, 0, 9999),
  );
  for (const [k, w] of crew.entries()) {
    w.queue = [];
    w.goal = 2000;
    assert.ok(assignZone(s, k, zones[w.role]));
  }
  s.animals.forEach((animal, i) => (animal.lastCell = index(45 + i, 48)));
  for (let frame = 0; frame < 40 && crew.some((w) => !w.queue.length); frame++)
    stepWorkers(s, actors, [], 0.016, t + 16 * frame);
  assert.equal(
    new Set(crew.filter((w) => w.role === 0).map((w) => w.queue[0]?.i)).size,
    4,
  );
  for (let k = 0; k < 5; k++) {
    const a = crew[k].queue[0],
      b = crew[k + 5].queue[0];
    assert.ok(a?.auto && b?.auto);
    assert.equal(a.action, b.action);
    assert.notEqual(a.i, b.i);
    if (k === 3) assert.notEqual(a.choice, b.choice);
  }
});
test("a farmer already on site stays visible during the tool stroke", () => {
  const s = world(),
    actors = {};
  hire(s, 4);
  const w = s.valley.workers[4];
  w.cell = index(46, 52);
  command(s, 4, "Plow", w.cell);
  stepWorkers(s, actors, [], 0, t);
  stepWorkers(s, actors, [], 0.1, t + 400);
  assert.ok(actors[4].working);
  assert.ok(Number.isFinite(actors[4].x));
});
test("an interrupted walk resumes the same step, then routes around a newly placed fence", () => {
  let s = world(),
    actors = {};
  hire(s, 0);
  const target = index(46, 52);
  command(s, 0, "Plow", target);
  stepWorkers(s, actors, [], 0, t);
  stepWorkers(s, actors, [], 0.1, t + 100);
  const { x, y } = actors[0];
  s = JSON.parse(JSON.stringify(s));
  actors = {};
  stepWorkers(s, actors, [], 0, t + 100);
  assert.deepEqual([actors[0].x, actors[0].y], [x, y]);
  const w = s.valley.workers[0],
    fence = w.queue[0].next;
  s.plots[fence] = { building: 1 };
  for (let frame = 2; frame < 300 && w.queue.length; frame++) {
    stepWorkers(s, actors, [], 0.1, t + 100 * frame);
    assert.notEqual(w.cell, fence);
    if (w.cell !== target) assert.equal(s.plots[target], null);
  }
  assert.equal(w.cell, target);
  assert.equal(w.xp, 1);
});

test("a rancher follows a moving animal and never collects at its old location", () => {
  const s = world(),
    actors = {},
    herd = [{ cell: index(48, 51), next: index(47, 51) }];
  hire(s, 3);
  const w = s.valley.workers[3];
  s.animals[0].ready = t;
  command(s, 3, "Collect", herd[0].cell, 0);
  stepWorkers(s, actors, herd, 0, t);
  stepWorkers(s, actors, herd, 0, t + 1000);
  assert.equal(s.goods[0], 0);
  herd[0].cell = index(46, 52);
  herd[0].next = null;
  for (let frame = 11; frame < 200 && w.queue.length; frame++) {
    stepWorkers(s, actors, herd, 0.1, t + frame * 100);
    if (distance(w.cell, herd[0].cell) > 1) assert.equal(s.goods[0], 0);
  }
  assert.equal(s.goods[0], 1);
  assert.ok(distance(w.cell, herd[0].cell) <= 1);
});

test("a whole-farm routine scans in slices, shares claims, and releases canceled orders", () => {
  const s = world(),
    actors = {};
  s.plots.fill(null);
  const home = index(48, 52);
  s.plots[home] = { building: 27 };
  hire(s, 0);
  hire(s, 5, home);
  const z = createZone(s, 0, 0, 9999);
  for (const k of [0, 5]) assignZone(s, k, z);
  const a = s.valley.workers[0],
    b = s.valley.workers[5];
  stepWorkers(s, actors, [], 0, t);
  assert.equal(a.queue.length, 0);
  assert.equal(b.queue.length, 0);
  for (let i = 1; i < 40 && !(a.queue.length && b.queue.length); i++)
    stepWorkers(s, actors, [], 0.016, t + 16 * i);
  assert.equal(a.queue[0].action, "Plow");
  assert.notEqual(a.queue[0].i, b.queue[0].i);
  const tile = b.queue[0].i;
  const box = () =>
    workBox(s, 0, { action: "Plow" }, tile, tile, [], t).jobs.length;
  assert.equal(box(), 0);
  b.queue.shift();
  assert.equal(box(), 1);
});

test("a long detour yields between frames and finds a shortest path without wrapping map edges", () => {
  const s = world();
  s.plots.fill({ building: 0 });
  const start = index(99, 0),
    job = { i: index(0, 1) },
    actor = {};
  let path = findPath(actor, s, start, job, 0, t, {
    deadline: Infinity,
    starts: 0,
  });
  assert.equal(path, undefined);
  for (let i = 0; i < 110 && path === undefined; i++)
    path = findPath(actor, s, start, job, 0, t, {
      deadline: Infinity,
      starts: 0,
    });
  assert.ok(path);
  let from = start;
  for (const cell of path.slice().reverse()) {
    assert.equal(distance(from, cell), 1);
    assert.ok(walkable(s, cell, t));
    from = cell;
  }
  assert.equal(from, job.i);
  // Compare against a simple breadth-first search on this river crossing.
  const queue = [start],
    lengths = new Map([[start, 0]]);
  for (const i of queue) {
    if (i === job.i) break;
    for (const n of [i - 1, i + 1, i - 100, i + 100]) {
      if (lengths.has(n) || distance(n, i) !== 1 || !walkable(s, n, t))
        continue;
      lengths.set(n, lengths.get(i) + 1);
      queue.push(n);
    }
  }
  assert.equal(path.length, lengths.get(job.i));
});
