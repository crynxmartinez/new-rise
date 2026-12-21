import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  valid,
  index,
  place,
  center,
  setPlot,
  construct,
  finishClearing,
} from "../src/farm.js";
import {
  initVillage,
  available,
  favorAction,
  storeDecor,
  restoreGarden,
  undoStore,
  acknowledge,
} from "../src/village.js";
import { invite } from "../src/social.js";
import { distance, walkable } from "../src/navigation.js";
import {
  hire,
  command,
  stepWorkers,
  runMachines,
  updateValley,
  relocate,
} from "../src/valley.js";
import { setHome } from "../src/routines.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { DAY } from "../src/seasons.js";
const t = 1700000000000;
function setup(level = 1) {
  const s = fresh(t);
  s.level = level;
  s.coins = 2000;
  s.materials = [100, 100];
  const c = initVillage(s, t);
  const state = {
    game: s,
    people: {},
    herd: [],
    notice() {},
    sky: { night: false },
    w: 1280,
    h: 800,
    camera: { ...center(5150), z: 1 },
  };
  const tick = (ms) =>
    stepWorkers(s, state.people, state.herd, 0.05, t + ms, null, true, state);
  return { s, c, state, tick };
}
test("a visitor arrives without stock, walks in steps, leaves and pays once by mailbox after reload", () => {
  const { s, c, state, tick } = setup();
  s.produce.fill(0);
  s.seeds.fill(0);
  s.coins = 0;
  tick(34000);
  assert.ok(!c.guest);
  tick(35000);
  const start = c.guest.cell;
  let previous = start,
    mid = false;
  for (let j = 35050; j < 54500 && c.guest.mode === "arrive"; j += 50) {
    tick(j);
    const pos = c.guest.cell;
    assert.ok(distance(pos, previous) <= 1);
    assert.ok(walkable(s, pos, t + j));
    previous = pos;
    if (state.visitor.x !== center(pos).x) mid = true;
  }
  assert.equal(c.guest.mode, "stay");
  assert.ok(mid);
  assert.notEqual(previous, start);
  favorAction(s, 0, "accept", t + 55000);
  favorAction(s, 0, "accept", t + 55001);
  assert.equal(s.seeds[0], 3);
  assert.equal(s.coins, 3);
  tick(260000);
  for (let j = 260050; j < 285000 && c.guest; j += 50) tick(j);
  assert.ok(!c.guest);
  const copy = unpack(partsOf(s, [], t + 290000)).game;
  copy.produce[0] = 3;
  favorAction(copy, 0, "deliver", t + 291000);
  favorAction(copy, 0, "deliver", t + 291001);
  assert.equal(copy.produce[0], 0);
  assert.equal(copy.coins, 48);
  assert.equal(copy.valley.village.friends[0], 1);
});
test("blocked boundary still permits a free introduction and decline never duplicates rewards", () => {
  const { s, c, tick } = setup();
  for (let i = 40; i < 60; i++)
    for (const n of [index(40, i), index(59, i), index(i, 40), index(i, 59)])
      s.plots[n] = { building: 1 };
  tick(35000);
  assert.ok(c.guest.blocked);
  favorAction(s, 0, "intro", t + 35500);
  favorAction(s, 0, "intro", t + 35600);
  assert.equal(c.friends[0], 1);
  assert.equal(s.coins, 2000);
});
test("favor reservations protect machine inputs and stall sales, with earliest request first", () => {
  const { s, c } = setup(9);
  c.favors = [4, 5].map((id) => ({ id, type: 4, end: t + DAY }));
  s.produce[1] = 3;
  assert.equal(available(s, c.favors[1]), 1);
  const mill = 5246,
    stall = 5247;
  s.plots[mill] = { building: 3, auto: { target: 5, reserve: 0 } };
  s.plots[stall] = {
    building: 19,
    auto: { target: 5, reserve: 0, product: 1 },
  };
  runMachines(s, t, [mill, stall]);
  assert.equal(s.produce[1], 3);
  favorAction(s, 4, "release", t + 1);
  runMachines(s, t + 1, [mill, stall]);
  assert.equal(s.produce[1], 2);
});
test("decoration moves, storage and undo conserve inventory including painted furniture", () => {
  const { s, c, state } = setup(9);
  const before = s.items[0];
  place(s, 5246, 0);
  assert.ok(relocate(s, 5246, 5247));
  assert.ok(storeDecor(state, 5247));
  assert.ok(!storeDecor(state, 5247));
  assert.equal(s.items[0], before);
  assert.ok(undoStore(state));
  assert.equal(s.items[0], before - 1);
  assert.ok(!undoStore(state));
  setPlot(s, 5246, { building: 23, color: 3 });
  assert.ok(storeDecor(state, 5246));
  assert.equal(c.garden.length, 1);
  const copy = unpack(partsOf(s, [], t)).game,
    p = copy.valley.village.garden[0];
  assert.ok(restoreGarden(copy, p, 5248));
  assert.equal(copy.plots[5248].color, 3);
  assert.ok(!restoreGarden(copy, p, 5246));
});
test("old hires are protected until acknowledged, then have staggered deadlines and a portable home", () => {
  const { s, c, tick } = setup(9);
  for (const k of [0, 1]) {
    hire(s, k);
    delete s.valley.workers[k].due;
  }
  initVillage(s, t);
  tick(DAY * 3);
  const [a, b] = Object.values(s.valley.workers);
  assert.equal(a.due, undefined);
  acknowledge(s, t + 3 * DAY);
  assert.equal(a.due, t + 5 * DAY);
  assert.equal(b.due, t + 6 * DAY);
  assert.equal(construct(s, 5246, 27), "");
  a.pendingHome = 5246;
  tick(DAY * 3 + 1);
  assert.equal(a.home, 5246);
  assert.equal(a.due, undefined);
  assert.ok(!setHome(s, 1, 5246));
  assert.ok(relocate(s, 5246, 5247));
  assert.equal(a.home, 5247);
  assert.ok(valid(s));
});
test("deadline preserves paid mining, returns cargo and cancels the unpaid queue, then rehiring restores XP", () => {
  const { s, c, tick } = setup(9);
  hire(s, 2);
  const w = s.valley.workers[2];
  w.cell = 4946;
  w.tools = 2;
  w.xp = 9;
  command(s, 2, "Mine", 4945);
  command(s, 2, "Mine", 4945);
  tick(0);
  tick(1000);
  const end = w.queue[0].done;
  assert.ok(end > t + 1000);
  w.cargo = s.produce.map(() => 0);
  w.cargo[0] = 2;
  w.due = t + 1100;
  tick(1200);
  assert.equal(w.queue.length, 1);
  finishClearing(s, end);
  tick(end - t);
  tick(end - t + 50);
  assert.equal(s.produce[0], 2);
  assert.equal(s.materials[1], 102);
  assert.ok(!command(s, 2, "Mine", 4945));
  for (let ms = end - t + 100; ms < 100000 && s.valley.workers[2]; ms += 100)
    tick(ms);
  assert.ok(!s.valley.workers[2]);
  assert.equal(c.departed[2].xp, 10);
  assert.ok(!hire(s, 2));
  assert.equal(construct(s, 5246, 27), "");
  assert.ok(hire(s, 2, 5246));
  const back = s.valley.workers[2];
  assert.equal(back.tools, 2);
  assert.equal(back.xp, 10);
  assert.equal(back.queue.length, 0);
});
test("idle worker visits a bench, notices storage, walks again and switches to paid work without skipping tiles", () => {
  const { s, state, tick } = setup(9);
  hire(s, 0);
  const w = s.valley.workers[0];
  setPlot(s, 5246, { building: 23 });
  tick(0);
  const a = state.people[0];
  let ms = 30000;
  for (; !a.seated && ms < 35000; ms += 50) tick(ms);
  assert.ok(a.seated);
  assert.equal(distance(w.cell, 5246), 1);
  assert.ok(storeDecor(state, 5246));
  tick(ms);
  assert.ok(!a.seated);
  for (; !a.cross && ms < 48000; ms += 50) tick(ms);
  assert.ok(a.cross);
  const to = a.cross.to;
  assert.ok(command(s, 0, "Plow", 5246));
  tick(ms);
  assert.equal(w.queue[0].next, to);
  for (; w.queue.length && ms < 65000; ms += 50) tick(ms);
  assert.equal(w.cell, 5246);
  assert.deepEqual(s.plots[5246], {});
});
test("ten idle hands roam while the visitor walks and every worker accepts the next job", async () => {
  const { busyFarm } = await import("./bigfarm.js");
  const s = busyFarm(t),
    c = initVillage(s, t);
  c.next = t;
  const crew = Object.values(s.valley.workers);
  const orders = crew.map((w) => w.queue);
  const state = {
    game: s,
    people: {},
    herd: [],
    notice() {},
    sky: { night: false },
    w: 1280,
    h: 800,
    camera: { ...center(5150), z: 1 },
  };
  const tick = (ms) =>
    stepWorkers(s, state.people, [], 0.05, t + ms, null, true, state);
  const walkers = new Set(),
    working = new Set();
  for (const w of crew) w.queue = [];
  for (let j = 0; j < 90000; j += 50) {
    tick(j);
    for (const [k, a] of Object.entries(state.people))
      if (a.walking) walkers.add(k);
  }
  assert.equal(walkers.size, 10);
  assert.equal(c.guest.mode, "stay");
  assert.ok(!c.guest.blocked);
  crew.forEach((w, k) => (w.queue = orders[k]));
  for (let j = 90000; j < 96000; j += 50) {
    tick(j);
    for (const [k, a] of Object.entries(state.people)) {
      assert.ok(!a.activity && !a.trip && !a.seated);
      if (a.walking && a.job) working.add(k);
    }
  }
  assert.equal(working.size, 10);
  assert.ok(valid(s));
});
