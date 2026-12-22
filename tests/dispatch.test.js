import test from "node:test";
import assert from "node:assert/strict";
import {
  routeMap,
  connected,
  deliveryPath,
  routeRevision,
} from "../src/routes.js";
import { fresh, valid, setPlot } from "../src/farm.js";
import { assignZone, createZone } from "../src/routines.js";
import { hire, stepWorkers, command } from "../src/valley.js";
import { setGate } from "../src/pastures.js";

const now = 1800000000000,
  field = 5246;
function farm() {
  const s = fresh(now);
  s.level = 9;
  s.coins = 1000;
  for (const k of [0, 5]) assert.ok(hire(s, k, undefined, 0));
  for (let i = field - 4; i <= field + 6; i++) s.regrowth[i] = now + 120000;
  const near = s.valley.workers[5],
    far = s.valley.workers[0];
  near.cell = field;
  far.cell = field - 4;
  return { s, near, far };
}
function share(s, last = field + 1) {
  const zone = createZone(s, 0, field, last, 0);
  for (const k of [0, 5]) assert.ok(assignZone(s, k, zone));
}

test("one farmer claims the last seed, closest first, without spending until arrival", () => {
  const { s, near, far } = farm();
  s.seeds[0] = 1;
  setPlot(s, field, {});
  setPlot(s, field + 1, {});
  share(s);
  stepWorkers(s, {}, [], 0, now);
  assert.equal(near.queue[0].i, field);
  assert.equal(near.queue[0].action, "Plant");
  assert.equal(far.queue.length, 0);
  assert.equal(s.seeds[0], 1);
  assert.ok(valid(s));
});

test("two hands cannot commit the same gold above the reserve", () => {
  const { s, near, far } = farm();
  s.valley.goldFloor = s.coins - 1;
  share(s);
  stepWorkers(s, {}, [], 0, now);
  assert.equal(near.queue[0].action, "Plow");
  assert.equal(far.queue.length, 0);
  assert.equal(s.coins, s.valley.goldFloor + 1);
});

test("water dry seedlings before opening more land and split ready work", () => {
  const { s, near, far } = farm();
  setPlot(s, field + 1, { id: 0, planted: now, dry: true, cycle: true });
  setPlot(s, field + 2, { id: 0, planted: now - 100000 });
  share(s, field + 2);
  stepWorkers(s, {}, [], 0, now);
  assert.equal(near.queue[0].action, "Water");
  assert.equal(far.queue[0].action, "Harvest");
});

test("a growing harvest yields to independent work, preserves replant order and survives reload", () => {
  const { s, near } = farm();
  setPlot(s, field, { id: 0, planted: now, cycle: true, watered: true });
  for (const [action, i] of [
    ["Harvest", field],
    ["Plant", field],
    ["Plow", field + 1],
  ])
    assert.ok(command(s, 5, action, i));
  const run = (farm, from, to) => {
    const actors = {};
    for (let i = from; i < to; i += 100)
      stepWorkers(farm, actors, [], 0.1, now + i);
  };
  run(s, 0, 5000);
  assert.deepEqual(
    near.queue.map((j) => j.action),
    ["Harvest", "Plant"],
  );
  assert.ok(s.plots[field + 1]);
  assert.ok(near.queue[0].wait > now + 5000);
  const loaded = JSON.parse(JSON.stringify(s));
  assert.ok(valid(loaded));
  run(loaded, 5000, 75000);
  assert.equal(loaded.produce[0], 1);
  assert.equal(loaded.plots[field].id, 0);
  assert.ok(loaded.plots[field].planted > now);
  assert.ok(valid(loaded));
});

test("a closed people gate reopens a blocked job immediately while another tile stays productive", () => {
  const { s, near } = farm(),
    actors = {};
  const target = field + 2;
  for (const i of [target + 1, target - 1, target + 100, target - 100])
    setPlot(s, i, { building: 1 });
  const before = routeRevision(s);
  command(s, 5, "Plow", target);
  command(s, 5, "Plow", field);
  for (let i = 0; i < 5000; i += 20) stepWorkers(s, actors, [], 0.02, now + i);
  assert.ok(near.queue[0].blocked);
  assert.ok(s.plots[field]);
  assert.equal(s.plots[target], null);
  assert.equal(routeRevision(s), before);
  assert.ok(setGate(s, target - 1, "closed"));
  assert.ok(routeRevision(s) > before);
  for (let i = 5000; i < 10000; i += 50)
    stepWorkers(s, actors, [], 0.05, now + i);
  assert.ok(s.plots[target]);
  assert.equal(near.queue.length, 0);
});

test("route islands respect map edges and adjacent tool reach, deliveries stop one tile away", () => {
  const mask = Uint8Array.from([
    1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1, 1, 1, 0, 1,
  ]);
  const { regions, next } = routeMap(mask, 4, 0);
  assert.ok(!connected(regions, 4, 4, 3, 1));
  assert.ok(!connected(regions, 4, 4, 6, 0));
  assert.ok(connected(regions, 4, 4, 6, 1));
  assert.ok(connected(regions, 4, 6, 7, 0));
  assert.equal(deliveryPath(next, 15, 0, 4), undefined);
  const path = deliveryPath(next, 13, 0, 4);
  assert.equal(path.length, 3);
  assert.ok([1, 4].includes(path[0]));
  assert.deepEqual(deliveryPath(next, 4, 0, 4), []);
});
