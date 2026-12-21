import test from "node:test";
import assert from "node:assert/strict";
import { fresh, index, valid, dismantle, penStats } from "../src/farm.js";
import { stepHerd, ringBell } from "../src/herd.js";
import { herdCapacity, animalName } from "../src/livestock.js";
import { adopt, startProject, improve, updateValley } from "../src/valley.js";
import {
  homeCapacity,
  homeSpace,
  assign,
  COOP,
  PEN,
  yardGates,
  setGate,
} from "../src/pastures.js";
import { partsOf, unpack } from "../src/snapshots.js";
const t = Date.now();
function farm() {
  const s = fresh(t);
  s.coins = 50000;
  s.materials = [300, 300];
  s.level = 6;
  for (let i = 4000; i < 6000; i++) s.regrowth[i] = t + 999999;
  return s;
}
const i = index(44, 48),
  home = i - 101,
  j = index(52, 44);
test("completed homes stack and upgrades add two slots only when done", () => {
  const s = farm();
  assert.equal(startProject(s, { i, id: COOP, yard: true }, t), "");
  assert.equal(herdCapacity(s), 12);
  updateValley(s, t + 60000);
  assert.equal(herdCapacity(s), 16);
  assert.equal(homeCapacity(s.plots[home]), 4);
  assert.ok(improve(s, home, t + 61000));
  assert.equal(herdCapacity(s), 16);
  updateValley(s, t + 80000);
  assert.equal(herdCapacity(s), 18);
  assert.ok(improve(s, home, t + 82000));
  updateValley(s, t + 120000);
  assert.equal(herdCapacity(s), 20);
  assert.equal(startProject(s, { i: j, id: PEN, yard: true }, t + 121000), "");
  updateValley(s, t + 181000);
  assert.equal(herdCapacity(s), 24);
  while (s.animals.length < 24)
    assert.ok(adopt(s, s.animals.length % 3, false, t + 181000));
  assert.ok(animalName(23, s));
  const gold = s.coins;
  assert.equal(adopt(s, 0, false, t + 181000), false);
  assert.equal(s.coins, gold);
  const stats = penStats(s, home);
  assert.ok(stats.count <= stats.space);
  const herd = [];
  for (let k = 0; k < 80; k++) {
    stepHerd(s, herd, 0.1, t + 181000 + k * 100, 53, () => 0.45);
    if (k === 5) ringBell(herd);
  }
  assert.equal(herd.length, 24);
  assert.ok(herd.every((a) => Number.isFinite(a.x) && Number.isFinite(a.y)));
  assert.ok(valid(s));
  const loaded = unpack(partsOf(s, herd, t + 190000)).game;
  assert.equal(loaded.animals.length, 24);
  assert.equal(herdCapacity(loaded), 24);
  assert.ok(dismantle(loaded, home));
  assert.equal(loaded.animals.length, 24);
  assert.equal(herdCapacity(loaded), 16);
  assert.equal(adopt(loaded, 1, false, t + 191000), false);
  assert.ok(valid(loaded));
});
test("two coops stack, overflow uses the other coop and a gate never changes the farm limit", () => {
  const s = farm();
  for (const pos of [i, j])
    assert.equal(startProject(s, { i: pos, id: COOP, yard: true }, t), "");
  updateValley(s, t + 60000);
  assert.equal(herdCapacity(s), 20);
  for (let n = 0; n < 3; n++) assert.ok(adopt(s, 0, false, t + 60000));
  const full = [home, j - 101].find((h) => homeSpace(s, h) === 0);
  assert.ok(full);
  const other = s.animals.findIndex((a) => a.kind === 0 && a.home !== full);
  assert.ok(other >= 0 && s.animals[other].home !== undefined);
  assert.equal(assign(s, other, full), false);
  assert.ok(setGate(s, yardGates(s, full)[0], "open"));
  assert.equal(herdCapacity(s), 20);
});
