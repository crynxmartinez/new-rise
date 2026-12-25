import test from "node:test";
import assert from "node:assert/strict";
import { fresh, valid, index, construct } from "../src/farm.js";
import {
  giveTask,
  stopTask,
  assignment,
  taskText,
  hirePerson,
  idleWorkers,
  setCrop,
  pausedArea,
  goMining,
} from "../src/tasks.js";
import {
  addRule,
  dropRule,
  nightlySale,
  sellLimits,
  sellNow,
  setSelling,
} from "../src/autosell.js";
import { changeRecipe, fillQueue, updateValley } from "../src/valley.js";
import { workerType } from "../src/catalog.js";
import { GOLD_MINE } from "../src/sites.js";
import { DAY, calendar } from "../src/seasons.js";
import { limits } from "../src/reserves.js";
import { claimCottage } from "../src/residences.js";
import { switchUpgrades } from "../src/autopanel.js";
import { resumeWorkers } from "./simulate.js";
import { services } from "./networks.js";
import { supply } from "./supplied.js";

const t = 1700000000000;
const field = index(46, 52);
const a = index(46, 51),
  b = index(48, 53);
function farm() {
  const s = fresh(t);
  s.level = 9;
  s.coins = 4000;
  s.materials = [40, 40];
  s.valley.workerTime = t;
  return s;
}
const checked = (s) => assert.ok(valid(JSON.parse(JSON.stringify(s))));
const evening = (_, day = 0) => t + day * DAY + (15.5 / 24) * DAY;

test("a new hire has no task until one is given, then takes that trade", () => {
  const s = farm();
  assert.ok(hirePerson(s, 0));
  assert.equal(assignment(s, 0), null);
  assert.equal(taskText(assignment(s, 0)), "No task yet");
  assert.equal(idleWorkers(s), 1);
  assert.equal(giveTask(s, 0, "wood", { a, b }), "");
  const w = s.valley.workers[0];
  assert.equal(workerType(0, w), 1);
  assert.equal(taskText(assignment(s, 0)), "Cutting trees");
  assert.equal(idleWorkers(s), 0);
  checked(s);
});
test("changing a task returns carried goods and removes the unused area", () => {
  const s = farm();
  hirePerson(s, 0);
  giveTask(s, 0, "farm", { a, b, crop: 1 });
  const w = s.valley.workers[0];
  assert.equal(s.valley.zones.length, 1);
  w.cargo = s.produce.map((_, i) => (i === 1 ? 3 : 0));
  const wheat = s.produce[1];
  assert.equal(giveTask(s, 0, "stone", { a, b }), "");
  assert.equal(s.produce[1], wheat + 3);
  assert.equal(w.cargo, undefined);
  assert.deepEqual(
    s.valley.zones.map((z) => z.kind),
    [2],
  );
  checked(s);
});
test("workers can share an area, and stopping one keeps it for the other", () => {
  const s = farm();
  hirePerson(s, 0);
  hirePerson(s, 1);
  giveTask(s, 0, "farm", { a, b });
  const zone = s.valley.zones[0];
  assert.equal(giveTask(s, 1, "farm", { zoneId: zone.id }), "");
  assert.ok(stopTask(s, 0));
  assert.equal(s.valley.zones.length, 1);
  assert.equal(assignment(s, 0), null);
  assert.ok(stopTask(s, 1));
  assert.equal(s.valley.zones.length, 0);
  checked(s);
});
test("helpers without an area start at once and can be stopped", () => {
  const s = farm();
  hirePerson(s, 0);
  assert.equal(giveTask(s, 0, "haul"), "");
  assert.equal(taskText(assignment(s, 0)), "Carrying goods");
  assert.ok(stopTask(s, 0));
  assert.equal(assignment(s, 0), null);
  checked(s);
  s.level = 4;
  assert.match(giveTask(s, 0, "repair"), /barn level 7/);
});
test("a failed area leaves the old task alone", () => {
  const s = farm();
  hirePerson(s, 0);
  giveTask(s, 0, "farm", { a, b });
  assert.match(giveTask(s, 0, "wood", { a: -1, b }), /Draw/);
  assert.equal(taskText(assignment(s, 0)), "Farming · Carrot");
});
test("a farmer works the drawn field and the crop can change", () => {
  const s = farm();
  hirePerson(s, 0);
  s.seeds[0] = 50;
  giveTask(s, 0, "farm", { a, b });
  resumeWorkers(s, t + 240000);
  assert.ok(s.plots.some((p) => p?.id === 0));
  assert.ok(setCrop(s, s.valley.zones[0], 1));
  assert.equal(taskText(assignment(s, 0)), "Farming · Wheat");
  checked(s);
});
test("a lumberjack fills storage instead of stopping at ten", () => {
  const s = farm();
  hirePerson(s, 0);
  s.materials[0] = 40;
  const cells = [];
  s.plots.forEach((p, i) => p?.obstacle === 0 && cells.push(i));
  if (!cells.length) return;
  const i = cells[0];
  assert.equal(giveTask(s, 0, "wood", { a: i, b: i }), "");
  s.valley.workers[0].cell = i;
  resumeWorkers(s, t + 60000);
  assert.ok(s.materials[0] > 40);
  assert.ok(limits(s)[0] > 40);
});

test("the closest auto sell rule wins", () => {
  const s = farm();
  addRule(s, "all", 100);
  addRule(s, "crops", 50);
  addRule(s, "produce-1", 7);
  const limit = sellLimits(s);
  assert.equal(limit["produce-0"], 50);
  assert.equal(limit["produce-1"], 7);
  assert.equal(limit["goods-0"], 100);
  assert.equal(limit["stock-8"], undefined);
  dropRule(s, "crops");
  assert.equal(sellLimits(s)["produce-0"], 100);
  assert.equal(addRule(s, "nothing", 1), false);
  assert.equal(addRule(s, "crops", -1), false);
  checked(s);
});
test("auto sell runs once each evening and keeps the chosen amount", () => {
  const s = farm();
  s.produce[0] = 30;
  addRule(s, "crops", 10);
  assert.equal(nightlySale(s, evening(s)), null);
  setSelling(s, true, t);
  assert.equal(nightlySale(s, t + 1000), null);
  const at = evening(s);
  assert.ok(calendar(s, at).hour >= 23);
  const sold = nightlySale(s, at);
  assert.equal(sold.count, 20);
  assert.equal(s.produce[0], 10);
  s.produce[0] = 25;
  assert.equal(nightlySale(s, at + 1000), null);
  assert.equal(nightlySale(s, evening(s, 1)).count, 15);
  s.produce[0] = 25;
  // The evening passed while away: it is sold on return.
  assert.equal(nightlySale(s, t + 3 * DAY).count, 15);
  checked(s);
});
test("auto sell stops at full gold storage and leaves the rest", () => {
  const s = farm();
  s.coins = limits(s)[2] - 20;
  s.produce[0] = 500;
  addRule(s, "crops", 0);
  const { count } = sellNow(s, t);
  assert.ok(count > 0 && count < 500);
  assert.equal(s.produce[0], 500 - count);
  assert.ok(s.coins <= limits(s)[2]);
});

function workshop(s, id) {
  assert.equal(construct(s, field, id), "");
  services(s, field);
  return s.plots[field];
}
test("automatic production keeps going while ingredients last", () => {
  const s = supply(farm());
  s.produce[1] = 5;
  // A target saved by an older version no longer holds it back.
  workshop(s, 3).auto = { target: 1, reserve: 0, product: 41 };
  s.valley.stock[0] = 500;
  updateValley(s, t);
  const { length } = s.plots[field].queue;
  assert.ok(length > 0);
  assert.ok(s.produce[1] < 5);
});
test("changing recipe returns the waiting batches", () => {
  const s = supply(farm());
  const p = workshop(s, 13);
  s.produce = s.produce.map(() => 30);
  s.goods = s.goods.map(() => 30);
  s.valley.stock[0] = 30;
  const before = JSON.stringify([s.produce, s.valley.stock]);
  assert.ok(fillQueue(s, field, t) > 1);
  assert.ok(changeRecipe(s, field, 1));
  assert.equal(p.variant, 1);
  assert.equal(p.queue?.length ?? 0, 0);
  assert.equal(JSON.stringify([s.produce, s.valley.stock]), before);
  assert.equal(changeRecipe(s, field, 9), false);
});
test("the automatic upgrade switch keeps some gold and can be turned off", () => {
  const s = supply(farm());
  const p = workshop(s, 3);
  assert.ok(switchUpgrades(s, field));
  assert.ok(p.grow > 1);
  assert.equal(s.valley.growKeep, 500);
  checked(s);
  switchUpgrades(s, field);
  assert.equal(p.grow, undefined);
});

test("a new cottage goes to the asked worker, then to whoever is camping", () => {
  const s = farm();
  hirePerson(s, 0);
  hirePerson(s, 1);
  assert.equal(claimCottage(s, 100, 1), 1);
  assert.equal(s.valley.workers[1].pendingHome, 100);
  assert.equal(claimCottage(s, 200, 1), "0");
  assert.equal(claimCottage(s, 300), undefined);
});

test("auto sell switched on after midnight waits for the next evening", () => {
  const s = farm(),
    night = t + (18 / 24) * DAY;
  s.produce[0] = 30;
  addRule(s, "crops", 10);
  assert.equal(calendar(s, night).hour, 2);
  setSelling(s, true, night);
  assert.equal(nightlySale(s, night + 1000), null);
  assert.equal(nightlySale(s, t + DAY + 1000), null);
  assert.equal(nightlySale(s, evening(s, 1)).count, 20);
  // Off and on again in the same night never sells twice.
  s.produce[0] = 30;
  setSelling(s, false, night + DAY);
  setSelling(s, true, night + DAY);
  assert.equal(nightlySale(s, t + 2 * DAY + 1000), null);
});
test("a paused worker from an older farm keeps their area", () => {
  const s = farm();
  hirePerson(s, 0);
  giveTask(s, 0, "farm", { a, b, crop: 1 });
  s.valley.workers[0].on = false;
  assert.equal(assignment(s, 0), null);
  assert.equal(pausedArea(s, 0).crop, 1);
});
test("anyone free can be sent to the gold mine", () => {
  const s = farm();
  hirePerson(s, 0);
  hirePerson(s, 1);
  giveTask(s, 1, "farm", { a, b, crop: 1 });
  const mine = index(54, 56);
  s.plots[mine] = { building: GOLD_MINE };
  assert.equal(goMining(s, 1, mine, false), false);
  assert.equal(goMining(s, 0, mine, false), true);
  assert.equal(workerType(0, s.valley.workers[0]), 2);
  assert.equal(taskText(assignment(s, 0)), "At the gold mine");
  checked(s);
});
test("automatic production leaves an amount kept by an older farm", () => {
  const s = supply(farm());
  s.produce[1] = 9;
  workshop(s, 3).auto = { target: 5, reserve: 6, product: 41 };
  updateValley(s, t);
  assert.ok(s.produce[1] < 9 && s.produce[1] >= 6);
});
