import { supply } from "./supplied.js";
import { services } from "./networks.js";
import test from "node:test";
import assert from "node:assert/strict";
import { fresh, valid, construct, index, dismantle } from "../src/farm.js";
import {
  createZone,
  assignZone,
  pause,
  train,
  setHome,
  contains,
} from "../src/routines.js";
import {
  command,
  hire,
  relocate,
  stepWorkers,
  updateValley,
} from "../src/valley.js";
import { capacityOf, levelOf } from "../src/catalog.js";
import { resumeWorkers } from "./simulate.js";
import { setGate } from "../src/pastures.js";
import { DAY } from "../src/seasons.js";
const t = 1700000000000,
  field = index(46, 52);
function farm() {
  const s = fresh(t);
  s.level = 9;
  s.coins = 4000;
  s.materials = [40, 40];
  s.valley.workerTime = t;
  for (let k = 0; k < 5; k++) assert.ok(hire(s, k));
  return s;
}
function run(s, ms) {
  const result = resumeWorkers(s, t + ms);
  assert.ok(valid(JSON.parse(JSON.stringify(s))));
  return result;
}
test("a field task visits the exact square before using a tool, including adjacent land", () => {
  const s = farm(),
    w = s.valley.workers[0],
    people = {};
  assert.equal(
    new Set(Object.values(s.valley.workers).map((w) => w.cell)).size,
    5,
  );
  for (const tile of [index(48, 51), field]) {
    command(s, 0, "Plow", tile);
    let arrived = false;
    for (let j = 0; j < 180 && w.queue.length; j++) {
      if (w.cell === tile && !s.plots[tile]) arrived = true;
      stepWorkers(s, people, [], 0.05, t + j * 50);
      if (w.cell !== tile) assert.equal(s.plots[tile], null);
    }
    assert.ok(arrived);
    assert.equal(w.cell, tile);
    assert.deepEqual(s.plots[tile], {});
  }
  assert.equal(w.xp, 2);
});
test("route through a gate or report a blocked field without remote work or spending gold", () => {
  const s = farm(),
    w = s.valley.workers[0];
  for (const i of [field - 100, field + 100, field - 1, field + 1])
    s.plots[i] = { building: 1 };
  const gold = s.coins;
  command(s, 0, "Plow", field);
  const result = run(s, 6000);
  assert.equal(result.skipped, 0);
  assert.ok(w.queue[0].blocked);
  assert.match(w.note, /route/);
  assert.equal(s.coins, gold);
  assert.equal(s.plots[field], null);
  assert.ok(setGate(s, field + 1, "closed"));
  run(s, 20000);
  assert.equal(w.cell, field);
  assert.ok(s.plots[field]);
});
test("a farmer re-sows only the marked field and stops on pause", () => {
  const s = farm(),
    w = s.valley.workers[0],
    z = createZone(s, 0, field + 1, field, 0);
  assert.ok(contains(z, field));
  assert.ok(!contains(z, field + 2));
  assert.ok(!assignZone(s, 1, z));
  assignZone(s, 0, z);
  run(s, 82000);
  assert.ok(s.produce[0] >= 2);
  assert.ok(s.seeds[0] < 10);
  assert.equal(s.plots[field + 2], null);
  pause(w);
  run(s, 110000);
  const seeds = s.seeds[0];
  run(s, 250000);
  assert.equal(s.seeds[0], seeds);
  assert.ok(levelOf(w) >= 2);
});
test("specialists gather within assigned regions up to stock goals", () => {
  const s = farm();
  s.materials = [0, 0];
  for (const [k, i] of [
    [1, index(44, 46)],
    [2, index(45, 49)],
  ]) {
    const w = s.valley.workers[k];
    w.goal = 2;
    assignZone(s, k, createZone(s, k, i, i));
  }
  const cost = s.coins;
  run(s, 400000);
  assert.deepEqual(s.materials, [2, 2]);
  assert.equal(cost - s.coins, 8);
});
test("a former builder slot now handles field work and refuses old building zones", () => {
  const s = farm(),
    w = s.valley.workers[4];
  assert.equal(createZone(s, 4, field, field + 1), null);
  assert.ok(assignZone(s, 4, createZone(s, 0, field, field)));
  run(s, 16000);
  assert.equal(s.plots[field].id, 0);
  assert.equal(s.plots[field + 1], null);
  assert.ok(w.xp >= 2);
});
test("rancher visits the designated animal, collects and feeds, and leaves other animals alone", () => {
  const s = farm();
  s.animals[0].lastCell = field;
  s.animals[0].ready = t;
  s.produce[1] = 1;
  assignZone(s, 3, createZone(s, 3, field, field));
  run(s, 17000);
  assert.deepEqual(s.goods, [1, ...Array(8).fill(0)]);
  assert.equal(s.produce[1], 0);
  assert.ok(s.animals[0].fed);
});
test("cottage housing, sleep, relocation, extra hires, progression and paid gear", () => {
  const s = farm(),
    w = s.valley.workers[0];
  assert.ok(hire(s, 6));
  assert.ok(s.valley.workers[6].due);
  assert.equal(construct(s, field, 27), "");
  assert.ok(setHome(s, 0, field));
  assert.ok(!hire(s, 5, field));
  assert.ok(!dismantle(s, field));
  assert.ok(relocate(s, field, field + 2));
  assert.equal(w.home, field + 2);
  assert.equal(construct(s, field, 27), "");
  assert.ok(hire(s, 5, field));
  const old = capacityOf(w);
  assert.ok(train(s, 0, "pack"));
  assert.ok(capacityOf(w) > old);
  assert.ok(!train(s, 0, "pack"));
  w.xp = 10;
  assert.ok(train(s, 0, "pack"));
  assert.ok(train(s, 0, "tools"));
  s.merchant.start = t - DAY / 2;
  run(s, 25000);
  assert.equal(w.note, "Sleeping");
  assert.equal(w.cell, w.home);
  run(s, 830000);
  assert.notEqual(w.note, "Sleeping");
});
test("mill to bakery to stall honors reserves and settles each sale once during simulation", () => {
  const s = supply(farm());
  const cash = s.coins;
  s.produce[1] = 10;
  s.goods[0] = 4;
  for (const [i, id] of [
    [field, 3],
    [field + 2, 11],
    [field + 4, 19],
  ]) {
    assert.equal(construct(s, i, id), "");
    s.plots[i].auto = { target: 4, reserve: id === 11 ? 0 : 1, product: 41 };
  }
  services(s, field, field + 2);
  run(s, 240000);
  assert.equal(s.produce[1], 1);
  assert.equal(s.goods[0], 1);
  assert.equal(s.valley.stock[1], 1);
  assert.equal(s.coins, cash + 2 * 177);
  run(s, 480000);
  assert.equal(s.coins, cash + 2 * 177);
});
test("automatic production fills the queue and stops when it is turned off", () => {
  const s = farm();
  s.produce[1] = 30;
  for (const i of [field, field + 2]) {
    assert.equal(construct(s, i, 3), "");
    s.plots[i].auto = { target: 2, reserve: 0 };
  }
  services(s, field, field + 2);
  updateValley(s, t);
  const queued = [field, field + 2].map((i) => s.plots[i].queue.length);
  assert.ok(queued.every((n) => n > 1));
  const wheat = s.produce[1];
  assert.ok(wheat < 24);
  delete s.plots[field].auto;
  delete s.plots[field + 2].auto;
  updateValley(s, t + 610000);
  assert.equal(s.valley.stock[0], queued[0] + queued[1]);
  assert.equal(s.produce[1], wheat);
});

test("a rancher stops following an animal that leaves its pasture", () => {
  const s = farm(),
    w = s.valley.workers[3],
    actors = {},
    herd = [{ cell: field }];
  s.animals[0].ready = t;
  assignZone(s, 3, createZone(s, 3, field, field));
  stepWorkers(s, actors, herd, 0, t);
  assert.equal(w.queue[0].action, "Collect");
  herd[0].cell++;
  stepWorkers(s, actors, herd, 0, t + 100);
  assert.equal(w.queue.length, 0);
  assert.match(w.note, /left pasture/);
  assert.equal(s.goods[0], 0);
});
test("two lumberjacks count timber already assigned toward a shared barn target", () => {
  const s = farm();
  construct(s, field, 27);
  assert.ok(hire(s, 6, field));
  const zone = createZone(s, 1, index(41, 41), index(57, 57));
  s.materials[0] = 0;
  for (const id of [1, 6]) {
    assignZone(s, id, zone);
    s.valley.workers[id].goal = 2;
  }
  stepWorkers(s, {}, [], 0, t);
  assert.equal(s.valley.workers[1].queue[0].action, "Chop");
  assert.equal(s.valley.workers[6].note, "Stock target met");
  run(s, 90000);
  assert.equal(s.materials[0], 2);
});

test("automatic watering releases an already wet target without a worker penalty", () => {
  const s = farm(),
    w = s.valley.workers[0],
    people = {};
  const xp = w.xp;
  s.plots[field] = { id: 0, dry: true, cycle: true, planted: t };
  w.queue.push({ action: "Water", i: field, choice: 0, auto: true });
  w.cell = field;
  stepWorkers(s, people, [], 0.05, t);
  assert.ok(w.queue[0].actAt);
  s.plots[field] = { id: 0, watered: true, cycle: true, planted: t + 50 };
  stepWorkers(s, people, [], 0.05, t + 50, () =>
    assert.fail("should skip satisfied orders"),
  );
  assert.equal(w.queue.length, 0);
  assert.equal(w.xp, xp);
  assert.equal(w.blocked, undefined);
  assert.equal(w.retry, undefined);
});
