import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  startClearing,
  finishClearing,
  valid,
  construct,
  dismantle,
  index,
  tend,
} from "../src/farm.js";
import {
  COOP,
  FENCE,
  PEN,
  starterKit,
  yards,
  setGate,
  yardGates,
  assign,
} from "../src/pastures.js";
import { buildYard, yardPlan } from "../src/yard.js";
import { stepHerd, ringBell } from "../src/herd.js";
const left = index(44, 48),
  right = index(52, 44);
const buildBoth = (s) => {
  // Prepare the two sites by clearing their obstructed foundations first.
  const treesAndRocks = [4643, 4644, 4350, 4650, 4351, 4454];
  assert.ok(startClearing(s, treesAndRocks, Date.now() - 20000));
  finishClearing(s);
  const materials = [...s.materials];
  const coop = buildYard(s, COOP, left),
    pen = buildYard(s, PEN, right);
  assert.equal(coop.error, "");
  assert.equal(pen.error, "");
  assert.deepEqual(s.materials, materials);
  return [coop.home, pen.home];
};

test("two starter yards include shelters, 32 panels, two gates and species assignments", () => {
  const s = fresh(),
    [coop, pen] = buildBoth(s);
  assert.deepEqual(
    s.animals.map((a) => a.home),
    [coop, coop, pen, pen, pen],
  );
  assert.equal(assign(s, 0, pen), false);
  assert.equal(assign(s, 3, coop), false);
  assert.equal(s.plots.filter((p) => p?.gate === "closed").length, 2);
  assert.ok(s.materials[0] > 0);
  const loaded = JSON.parse(JSON.stringify(s));
  assert.ok(valid(loaded));
  assert.deepEqual(starterKit(loaded), { 1: 0, 4: 0, 5: 0 });
  assert.equal(yards(loaded).homes.get(coop).size, 9);
  assert.equal(yards(loaded).homes.get(pen).size, 9);
  assert.ok(dismantle(loaded, coop));
  assert.equal(loaded.animals[0].home, undefined);
  assert.equal(loaded.animals[1].home, undefined);
  assert.equal(loaded.animals[2].home, pen);
  assert.equal(starterKit(loaded)[COOP], 1);
  assert.ok(valid(loaded));
  s.animals[0].home = pen;
  assert.equal(valid(s), false);
});

test("fences and homes are all-or-nothing and never overwrite fields, mailbox or barn", () => {
  const s = fresh(),
    before = structuredClone(s);
  for (const [id, i, j] of [
    [COOP, index(40, 40)],
    [PEN, index(52, 48)],
    [FENCE, index(47, 48), index(47, 51)],
    [FENCE, index(49, 43), index(49, 54)],
    [FENCE, index(40, 40), index(59, 59)],
  ]) {
    assert.ok(buildYard(s, id, i, j).error);
    assert.deepEqual(s, before);
  }
  const plan = yardPlan(s, FENCE, index(45, 41), index(40, 41));
  assert.equal(plan.rails, 6);
  assert.deepEqual(s, before);
});

test("dragged rectangles share posts and a home can be built before or after fencing", () => {
  const s = fresh(),
    home = index(42, 42);
  assert.equal(construct(s, home, COOP), "");
  assert.equal(yards(s).homes.get(home), null);
  assert.ok(
    startClearing(s, [index(44, 44), index(48, 44)], Date.now() - 20000),
  );
  finishClearing(s);
  const first = buildYard(s, FENCE, index(44, 44), index(40, 40));
  assert.equal(first.rails, 16);
  assert.equal(yards(s).homes.get(home).size, 9);
  const second = buildYard(s, FENCE, index(44, 40), index(48, 44));
  assert.equal(second.rails, 11);
  assert.equal(construct(s, index(46, 42), PEN), "");
  assert.equal(yards(s).homes.get(index(46, 42)).size, 9);
  assert.equal(starterKit(s)[FENCE], 5);
  assert.equal(tend(s, index(44, 43), "plow"), "There’s a structure here");
  assert.equal(setGate(s, index(44, 42), "open"), true);
  assert.equal(yards(s).homes.get(home).size, 19);
  assert.equal(setGate(s, index(44, 42), "rail"), true);
  assert.equal(yards(s).homes.get(home).size, 9);
});

test("closing a gate or repairing a gap rounds up only assigned animals", () => {
  const s = fresh(),
    [coop, pen] = buildBoth(s);
  const [gate] = yardGates(s, coop);
  assert.ok(setGate(s, gate, "open"));
  assert.equal(yards(s).homes.get(coop), null);
  assert.deepEqual(yardGates(s, coop), [gate]);
  assert.ok(yards(s).homes.get(pen));
  assert.ok(setGate(s, gate, "closed"));
  const herd = [];
  const tick = () => stepHerd(s, herd, 0.05, Date.now(), 53, () => 0.43);
  tick();
  assert.ok(assign(s, 1, coop));
  tick();
  assert.ok(!yards(s).inside.has(herd[1].cell));
  assert.ok(assign(s, 1, coop));
  assert.ok(dismantle(s, gate));
  assert.equal(yards(s).homes.get(coop), null);
  assert.equal(buildYard(s, FENCE, gate).error, "");
  tick();
  assert.ok(yards(s).homes.get(coop).has(herd[1].cell));
});

test("animals keep walking in their own closed yards through bell calls and reloads", () => {
  const original = fresh();
  buildBoth(original);
  const s = structuredClone(original),
    herd = [];
  const seen = s.animals.map(() => new Set());
  let seed = 319;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let f = 0; f < 1100; f++) {
    if (f === 50 || f === 720) ringBell(herd);
    stepHerd(s, herd, 0.05, Date.now() + f * 50, 48, rand);
    const occupied = new Set();
    for (const a of herd) {
      const region = yards(s).homes.get(s.animals[a.id].home);
      seen[a.id].add(a.cell);
      for (const tile of [a.cell, a.next]) {
        if (tile === null) continue;
        assert.ok(region.has(tile));
        assert.equal(s.plots[tile], null);
        assert.ok(!occupied.has(tile));
        occupied.add(tile);
      }
    }
  }
  assert.ok(seen.every((cells) => cells.size > 1));
});

test("starter parts refund as parts and paid rails refund as timber", () => {
  const s = fresh();
  buildBoth(s);
  s.materials[0] = 2;
  const extra = index(40, 40);
  assert.ok(buildYard(s, FENCE, extra, index(42, 40)).error);
  assert.equal(s.materials[0], 2);
  assert.equal(buildYard(s, FENCE, extra, index(41, 40)).cost, 2);
  assert.equal(s.materials[0], 0);
  assert.ok(dismantle(s, extra));
  assert.equal(s.materials[0], 1);
  assert.ok(dismantle(s, index(44, 50)));
  assert.equal(starterKit(s)[FENCE], 1);
  assert.equal(s.materials[0], 1);
  assert.ok(valid(s));
});

test("opening the automatic gates lets animals walk through and shutting them brings them back", () => {
  const s = fresh(),
    homes = buildBoth(s),
    herd = [];
  const gates = homes.map((h) => yardGates(s, h)[0]);
  const enclosed = yards(s).inside;
  const outside = new Set();
  let seed = 173;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const start = Date.now();
  for (let f = 0; f < 1000; f++) {
    if (f === 100) for (const i of gates) setGate(s, i, "open");
    stepHerd(s, herd, 0.05, start + f * 50, 53, rng);
    for (const a of herd) {
      if (a.cell >= 0 && !enclosed.has(a.cell) && !gates.includes(a.cell))
        outside.add(a.id);
    }
  }
  assert.equal(outside.size, 5);
  for (const i of gates) setGate(s, i, "closed");
  stepHerd(s, herd, 0.05, start + 50000, 53, rng);
  assert.ok(herd.some((a) => a.returning));
  // A large shelter can send returning animals around the far end of the fence.
  for (
    let f = 1;
    f <= 1200 && herd.some((a) => !yards(s).homes.get(a.home).has(a.cell));
    f++
  )
    stepHerd(s, herd, 0.05, start + 50000 + 50 * f, 53, rng);
  for (const a of herd) assert.ok(yards(s).homes.get(a.home).has(a.cell));
});
