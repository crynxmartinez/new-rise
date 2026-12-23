import { fileBackup } from "../src/filebackup.js";
import { readFarm } from "../src/transfer.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, valid, penStats, setPlot, tend, trade } from "../src/farm.js";
import {
  stepWorkers,
  hire,
  skipOrders,
  startProject,
  updateValley,
} from "../src/valley.js";
import { saveRanch, ranchStatus, room } from "../src/breeding.js";
import { watchMoney } from "../src/operations.js";
import { footprintCorners, ground } from "../src/world.js";
import { workBox } from "../src/workbox.js";
import {
  historyEdit,
  resizeZone,
  fieldSteps,
  rectangle,
} from "../src/layout.js";
import { bounds, createZone } from "../src/routines.js";
import { findLot } from "../src/placement.js";
import { yardPlan } from "../src/yard.js";
import { advanceBackground } from "../src/background.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { questProgress } from "../src/quests.js";
const t = Date.now();
test("file backup round-trips in the importer and throttles automatic writes", async () => {
  const previous = globalThis.showSaveFilePicker;
  const writes = [];
  globalThis.showSaveFilePicker = async () => ({
    createWritable: async () => ({
      write: async (data) => writes.push(data),
      close: async () => {},
    }),
  });
  try {
    const game = farm();
    const backup = fileBackup({ game, herd: [] }, () => {});
    await backup.toggle();
    await backup.write();
    assert.equal(writes.length, 1);
    assert.equal(unpack(readFarm(writes[0])).game.coins, game.coins);
    game.coins--;
    await backup.write(true);
    assert.equal(unpack(readFarm(writes[1])).game.coins, game.coins);
    await backup.toggle();
    assert.equal(backup.active, false);
  } finally {
    if (previous) globalThis.showSaveFilePicker = previous;
    else delete globalThis.showSaveFilePicker;
  }
});
function farm() {
  const s = fresh(t);
  s.level = 9;
  s.coins = 2000;
  s.materials = [100, 100];
  for (let y = 38; y <= 61; y++)
    for (let x = 38; x <= 61; x++) s.regrowth[y * 100 + x] = t + 1e6;
  return s;
}
function bram(s) {
  assert.ok(hire(s, 4));
  const w = s.valley.workers[4];
  w.cell = 4242;
  w.cargo = s.produce.map((_, k) => (k === 0 ? 5 : 0));
  w.queue = [{ action: "Deliver", choice: 0, i: 5149, blocked: true, wait: t }];
  return w;
}
test("Bram tries another entrance and stranded cargo stops requeuing", () => {
  for (const sealed of [false, true]) {
    const s = farm(),
      w = bram(s),
      actors = {};
    for (const i of [
      5148,
      5150,
      5249,
      ...(sealed ? [4241, 4243, 4342, 4142] : []),
    ])
      setPlot(s, i, { building: 1 });
    const before = s.produce[0];
    for (let n = 0; n < 300; n++)
      stepWorkers(s, actors, [], 0.1, t + n * 100, undefined, false);
    assert.equal(w.queue.length, 0);
    assert.equal(w.cargo, undefined);
    assert.equal(s.produce[0], before + 5);
    if (sealed) assert.equal(w.cell, 4242);
    else assert.notEqual(w.cell, 4242);
    assert.ok(valid(s));
  }
});
test("Skip and Clear waiting settle carried loads exactly once", () => {
  for (const index of [0, undefined]) {
    const s = farm(),
      w = bram(s),
      before = s.produce[0];
    skipOrders(s, w, index);
    skipOrders(s, w, index);
    stepWorkers(s, {}, [], 0.1, t, undefined, false);
    assert.equal(w.queue.length, 0);
    assert.equal(s.produce[0], before + 5);
  }
});
function coop(s) {
  assert.equal(startProject(s, { i: 5254, id: 4, yard: true }, t - 30000), "");
  updateValley(s, t);
  s.produce[1] = 12;
  return 5153;
}
test("Ranch care explains reserve and missing assignment, dispatches and records actual cost", () => {
  const s = farm(),
    home = coop(s);
  assert.ok(hire(s, 3));
  s.valley.policy = { wheatFloor: 10 };
  const fields = {
    targetHerd: { valueAsNumber: 4 },
    wheatReserve: { valueAsNumber: 0 },
    allowWelcome: { checked: true },
    careHand: { value: "" },
  };
  const dialog = {
    querySelector: (key) => fields[key.slice(1)] ?? { checked: false },
  };
  assert.ok(saveRanch(s, home, dialog));
  assert.match(ranchStatus(s, home, t), /wheat/);
  s.produce[1] = 13;
  assert.match(ranchStatus(s, home, t), /No rancher/);
  fields.careHand.value = "3";
  assert.ok(saveRanch(s, home, dialog));
  assert.match(ranchStatus(s, home, t), /Nell/);
  assert.equal(
    questProgress(s).rows.find((g) => g.key === "nurseries").value,
    1,
  );
  const actors = {};
  for (let n = 0; n < 350; n++) stepWorkers(s, actors, [], 0.1, t + n * 100);
  assert.ok(s.animals[0].nest);
  assert.equal(s.produce[1], 10);
  const copy = unpack(partsOf(s, [], t + 35000)).game;
  assert.equal(copy.valley.breedLog.length, 1);
  assert.equal(copy.valley.breedLog[0].home, home);
});
test("walking space is independent of beds and needs new interior tiles", () => {
  const s = farm(),
    i = coop(s);
  const before = penStats(s, i, t);
  s.plots[i].rank = 5;
  assert.equal(penStats(s, i, t).space, before.space);
  for (let n = before.count; n < before.space; n++)
    s.animals.push({ kind: 0, home: i });
  assert.match(room(s, i, t), /Yard full/);
});
test("ledger includes plowing and seeds and rejects unsafe imported categories", () => {
  const s = farm();
  watchMoney(s);
  assert.equal(tend(s, 4242, "plow", 0, t), "");
  assert.ok(trade(s, "seeds", 0, 2, t));
  assert.equal(s.valley.book.entries.Plowing.gold, -1);
  assert.equal(s.valley.book.entries.Seeds.gold, -8);
  assert.ok(valid(s));
  s.valley.book.entries["<img>"] = { count: 1, gold: 3 };
  assert.equal(valid(s), false);
});
test("tile footprints use inclusive bounds for workers and field tools; zone resize supports undo", () => {
  const s = farm();
  hire(s, 0);
  const state = { game: s },
    z = createZone(s, 0, 4242, 4444);
  resizeZone(state, z, 4141, 4545);
  assert.equal(historyEdit(state), "");
  assert.equal(z.a, 4242);
  assert.equal(historyEdit(state, true), "");
  assert.equal(z.b, 4545);
  const ids = [...rectangle(4749, 4444)];
  assert.equal(ids.length, 24);
  assert.deepEqual(ids, [...rectangle(4444, 4749)]);
  assert.ok(ids.includes(4449) && ids.includes(4744));
  assert.deepEqual(footprintCorners(bounds(4749, 4444)), [
    ground(44, 44),
    ground(50, 44),
    ground(50, 48),
    ground(44, 48),
  ]);
  assert.deepEqual(footprintCorners(bounds(4444, 4444)), [
    ground(44, 44),
    ground(45, 44),
    ground(45, 45),
    ground(44, 45),
  ]);
  const field = fieldSteps(s, 4242, 4545, undefined, t);
  const jobs = workBox(s, 0, { action: "Plow" }, 4242, 4545, [], t).jobs;
  assert.ok(field.length >= 4);
  assert.deepEqual(
    field.map(({ i }) => i).sort(),
    jobs.map(({ i }) => i).sort(),
  );
});
test("find space returns a buildable yard and names a blocking tile", () => {
  const s = farm();
  setPlot(s, 4242, { building: 2 });
  assert.match(yardPlan(s, 4, 4242).error, /Water well at 43, 43/);
  const result = findLot(s, 4242, 4, false, true, t);
  assert.equal(yardPlan(s, 4, result.i).error, "");
});
test("an eight second wake-up preserves eight seconds of simulation in bounded steps", () => {
  const dt = [];
  advanceBackground(0, 8000, (time, delta) => dt.push(delta));
  assert.ok(dt.length <= 40);
  assert.ok(Math.abs(dt.reduce((a, b) => a + b, 0) - 8) < 1e-8);
});
