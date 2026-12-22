import test from "node:test";
import assert from "node:assert/strict";
import { fresh, setPlot, dismantle, valid, trade } from "../src/farm.js";
import {
  hire,
  improve,
  sendMiner,
  stepWorkers,
  startProject,
  updateValley,
  relocate,
} from "../src/valley.js";
import {
  limits,
  room,
  claimResources,
  credit,
  expedition,
} from "../src/reserves.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { checkout } from "../src/operations.js";
import {
  GOLD_MINE,
  STONE_MINE,
  BANK,
  LOG_YARD,
  STONE_YARD,
} from "../src/sites.js";
const t = Date.now(),
  i = 4545;
function farm() {
  const s = fresh(t);
  s.level = 5;
  s.coins = 1000;
  s.materials = [100, 100];
  return s;
}
test("storage stacks after construction, upgrades preserve prior capacity and removal never destroys a balance", () => {
  const s = farm();
  assert.deepEqual(limits(s), [250, 250, 7000]);
  assert.equal(startProject(s, { id: BANK, i }, t), "");
  assert.equal(limits(s)[2], 7000);
  updateValley(s, t + 12000);
  assert.equal(limits(s)[2], 12000);
  assert.ok(improve(s, i, t + 13000));
  assert.equal(limits(s)[2], 12000);
  updateValley(s, t + 28000);
  setPlot(s, 4242, { building: BANK });
  setPlot(s, 4244, { building: STONE_YARD });
  setPlot(s, 4246, { building: LOG_YARD, rank: 3 });
  assert.deepEqual(limits(s), [550, 350, 22000]);
  s.coins = 22000;
  assert.ok(dismantle(s, i));
  assert.equal(limits(s)[2], 12000);
  assert.equal(room(s, 2), 0);
  assert.equal(s.coins, 22000);
  assert.ok(trade(s, "seeds", 0, 1, t));
});
test("a full bank blocks sales, material cart stays atomic and overflow survives save and claim", () => {
  const s = farm();
  s.coins = 7000;
  s.produce[0] = 8;
  assert.equal(trade(s, "sell", 0, 8, t), false);
  assert.equal(s.produce[0], 8);
  s.materials[0] = 249;
  assert.match(checkout(s, { "seeds-0": 1, "materials-0": 2 }, t), /storage/);
  assert.equal(s.coins, 7000);
  assert.equal(s.materials[0], 249);
  credit(s, 0, 4);
  credit(s, 2, 100);
  const restored = unpack(partsOf(s, [], t)).game;
  assert.deepEqual(restored.pendingResources, [3, 0, 100]);
  restored.coins -= 55;
  assert.equal(claimResources(restored), 55);
  assert.equal(restored.coins, 7000);
  assert.deepEqual(restored.pendingResources, [3, 0, 45]);
  assert.equal(claimResources(restored), 0);
});
test("stone production starts one minute after completion and never banks missed full minutes", () => {
  const s = farm();
  assert.equal(startProject(s, { id: STONE_MINE, i }, t), "");
  const start = s.materials[1];
  updateValley(s, t + 71999);
  assert.equal(s.materials[1], start);
  updateValley(s, t + 72000);
  assert.equal(s.materials[1], start + 2);
  s.materials[1] = 249;
  updateValley(s, t + 612000);
  assert.equal(s.materials[1], 250);
  assert.equal(s.pendingResources, undefined);
  const restored = unpack(partsOf(s, [], t + 612000)).game;
  restored.materials[1] -= 10;
  updateValley(restored, t + 613000);
  assert.equal(restored.materials[1], 240);
  updateValley(restored, t + 672000);
  assert.equal(restored.materials[1], 242);
});
test("only a miner can dig, bring the gold home and repeat until the bank is full", () => {
  let s = farm();
  assert.equal(startProject(s, { id: GOLD_MINE, i }, t), "");
  updateValley(s, t + 13000);
  assert.ok(hire(s, 2));
  assert.ok(hire(s, 0));
  s.coins = 6940;
  assert.equal(sendMiner(s, 0, i), false);
  assert.ok(sendMiner(s, 2, i, true));
  assert.equal(sendMiner(s, 2, i), false);
  assert.equal(dismantle(s, i), false);
  assert.equal(relocate(s, i, 4343), false);
  assert.equal(improve(s, i), false);
  const actors = {};
  let dig, back;
  for (let n = 0; n < 800; n++) {
    const now = t + 13000 + n * 100;
    stepWorkers(s, actors, [], 0.1, now, undefined, false);
    const active = expedition(s, i);
    if (!active) break;
    const { job, w } = active;
    if (!dig && job.action === "Prospect" && job.actAt) {
      dig = now;
      assert.notEqual(w.cell, 5149);
      assert.equal(job.actAt - now, 15000);
    }
    if (!back && job.action === "Return gold") {
      back = now;
      assert.ok(back - dig >= 15000);
      assert.equal(s.coins, 6940);
      assert.ok(valid(s));
      s = unpack(partsOf(s, [], now)).game;
    }
  }
  assert.ok(back);
  assert.equal(s.coins, 7000);
  assert.equal(expedition(s, i), undefined);
  assert.equal(sendMiner(s, 2, i), false);
  assert.ok(valid(s));
});
