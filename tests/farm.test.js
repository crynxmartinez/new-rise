import { supply } from "./supplied.js";
import test from "node:test";
import assert from "node:assert/strict";
import { updateValley } from "../src/valley.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { ground, moveCamera, project, tileAt, zoomAt } from "../src/world.js";
import {
  fresh,
  migrateSave,
  valid,
  tend,
  place,
  trade,
  estate,
  index,
  owned,
  reserved,
  upgrade,
  crops,
  recovery,
} from "../src/farm.js";
test("each of 10000 tiles round trips at each expansion. Barn blocks exactly nine", () => {
  const s = fresh();
  for (let size = 20; size <= 100; size += 10) {
    assert.equal(estate(s).size, size);
    let count = 0;
    for (let i = 0; i < 10000; i++) {
      const { u, v } = tileAt(
        ground((i % 100) + 0.5, Math.floor(i / 100) + 0.5),
      );
      assert.equal(index(Math.floor(u), Math.floor(v)), i);
      if (owned(s, i) && !reserved(i)) count++;
      else {
        assert.ok(tend(s, i, "plow"));
        assert.ok(place(s, i, 0));
      }
    }
    assert.equal(count, size * size - 9);
    s.coins = 10000;
    s.materials = [100, 100];
    supply(s);
    const started = 1_800_000_000_000;
    const level = s.level;
    assert.equal(upgrade(s, started), size !== 100);
    if (size === 100) {
      assert.equal(s.barnUntil, undefined);
      continue;
    }
    const due = started + level * 3600000;
    assert.equal(s.barnUntil, due);
    assert.equal(s.level, level);
    assert.ok(!upgrade(s, started + 1));
    updateValley(s, due - 1);
    assert.equal(s.level, level);
    updateValley(s, due);
    assert.equal(s.level, level + 1);
    assert.equal(s.barnUntil, undefined);
    updateValley(s, due + 1);
    assert.equal(s.level, level + 1);
  }
});
test("only plowed land accepts seeds. Exactly one crop is stored and sold", () => {
  const s = fresh(),
    i = index(40, 40);
  assert.ok(tend(s, i, "plant", 0));
  assert.equal(tend(s, i, "plow"), "");
  assert.ok(tend(s, i, "plant", 2));
  assert.equal(tend(s, i, "plant", 0, 100000), "");
  assert.equal(s.seeds[0], 11);
  assert.match(tend(s, i, "harvest", 0, 800000), /Water/);
  assert.equal(tend(s, i, "water", 0, 800000), "");
  assert.ok(tend(s, i, "harvest", 0, 849999));
  assert.equal(tend(s, i, "harvest", 0, 850000), "");
  assert.ok(tend(s, i, "harvest"));
  assert.deepEqual(s.produce, [1, ...Array(39).fill(0)]);
  assert.equal(trade(s, "sell", 0, 2), false);
  assert.ok(trade(s, "sell", 0, 1));
  assert.equal(s.coins, 135 - 1 + crops[0].price);
  assert.ok(valid(JSON.parse(JSON.stringify(s))));
});
test("paid barn construction survives a reload and unlocks land and crops only at completion", () => {
  const now = Date.now();
  let s = fresh(now);
  assert.ok(!trade(s, "seeds", 2, 1));
  assert.ok(!upgrade(s));
  assert.ok(trade(s, "materials", 0, 3));
  assert.ok(trade(s, "materials", 1, 2));
  assert.ok(upgrade(s, now));
  assert.ok(!trade(s, "seeds", 2, 1));
  assert.ok(!owned(s, index(35, 35)));
  assert.ok(!valid({ ...s, barnUntil: -1 }));
  assert.ok(!valid({ ...s, level: 9 }));
  const saved = unpack(partsOf(s, [], now + 1800000));
  s = saved.game;
  assert.equal(s.barnUntil - saved.clock, 1800000);
  updateValley(s, now + 3600000);
  assert.deepEqual(s.materials, [0, 0]);
  assert.equal(s.coins, 26);
  assert.ok(trade(s, "seeds", 2, 1));
  assert.equal(tend(s, index(35, 35), "plow"), "");
  assert.equal(tend(s, index(35, 35), "plant", 2), "");
  assert.ok(valid(s));
});
test("place and reclaim items, protecting planted crops and decorations", () => {
  const s = fresh(),
    i = index(41, 41);
  assert.ok(place(s, index(52, 47), 1));
  assert.equal(place(s, i, 1), "");
  assert.equal(s.items[1], 1);
  assert.ok(tend(s, i, "plow"));
  assert.ok(valid(s));
  assert.equal(place(s, i, -1), "");
  assert.equal(s.items[1], 2);
  assert.ok(!recovery(s));
  s.plots[0] = {};
  assert.ok(!valid(s));
});
test("camera keeps cursor anchored", () => {
  const c = { x: 2300, y: 1450, z: 1 };
  const p = project(c, 1200, 800, 120, 210);
  const q = zoomAt(c, 1200, 800, 120, 210, 2);
  assert.deepEqual(project(q, 1200, 800, 120, 210), p);
});

test("old saves remain intact and shift to the center of the expanded world", () => {
  const old = {
    ...fresh(),
    version: 1,
    level: 4,
    coins: 300,
    plots: Array(2500).fill(null),
  };
  old.plots[0] = { item: 2 };
  old.plots[2499] = { id: 4, planted: 10000 };
  old.plots[1150] = {};
  const before = structuredClone(old);
  const farm = migrateSave(old);
  assert.deepEqual(old, before);
  assert.ok(valid(farm));
  assert.equal(farm.plots.length, 10000);
  assert.deepEqual(farm.plots[index(25, 25)], old.plots[0]);
  assert.deepEqual(farm.plots[index(74, 74)], old.plots[2499]);
  assert.deepEqual(farm.plots[index(25, 48)], {});
  assert.deepEqual(migrateSave(farm), farm);
  assert.equal(farm.level, 4);
  assert.equal(farm.coins, 300);
});
test("WASD uses normalized screen speed and clamps at world edges", () => {
  const camera = { x: 4500, y: 3000, z: 2 };
  moveCamera(camera, new Set(["w", "a"]), 1, 1000, 800);
  assert.ok(
    Math.abs(Math.hypot(camera.x - 4500, camera.y - 3000) - 330) < 0.01,
  );
  moveCamera(camera, new Set(["s", "d"]), 1, 1000, 800);
  assert.equal(camera.x, 4500);
  assert.equal(camera.y, 3000);
  moveCamera(camera, new Set(["a"]), 1000, 1000, 800);
  assert.equal(camera.x, 250);
});
