import test from "node:test";
import assert from "node:assert/strict";
import { fresh, index, place, valid, tend } from "../src/farm.js";
import { crossedTiles, startStroke } from "../src/stroke.js";

test("fast strokes visit only crossed tiles, in order, even across corners", () => {
  const a = { u: 20.5, v: 20.5 },
    b = { u: 23.5, v: 23.5 };
  const ids = [20, 21, 22, 23].map((i) => index(i, i));
  assert.deepEqual([...crossedTiles(a, b)], ids);
  assert.deepEqual([...crossedTiles(b, a)], ids.reverse());
  assert.deepEqual(
    [...crossedTiles({ u: 21, v: 20.2 }, { u: 20, v: 20.2 })],
    [index(21, 20), index(20, 20)],
  );
  assert.deepEqual(
    [...crossedTiles({ u: -2, v: 4.5 }, { u: 1.5, v: 4.5 })],
    [index(0, 4), index(1, 4)],
  );
});
test("plowing across the fence skips the barn, decorations, and established crops", () => {
  const s = fresh();
  place(s, index(43, 48), 0);
  const plots = structuredClone(s.plots);
  const stroke = startStroke(s, "plow", 0, { u: 36.5, v: 48.5 });
  stroke.extend({ u: 61.5, v: 48.5 });
  assert.equal(stroke.count, 11);
  assert.equal(s.coins, 135 - 11);
  for (let u = 36; u <= 61; u++) {
    const i = index(u, 48);
    const blocked =
      u < 40 ||
      u > 59 ||
      u === 43 ||
      u === 57 ||
      (u >= 48 && u <= 50) ||
      plots[i];
    assert.deepEqual(s.plots[i], blocked ? plots[i] : {});
  }
  assert.ok(valid(s));
});
test("planting skips grass and revisited tiles and stops at the last seed", () => {
  const s = fresh();
  s.seeds[1] = 3;
  const stroke = startStroke(s, "plant", 1, { u: 56.5, v: 49.5 });
  stroke.extend({ u: 54.5, v: 49.5 });
  stroke.extend({ u: 55.5, v: 49.5 });
  stroke.extend({ u: 52.5, v: 49.5 });
  assert.equal(stroke.count, 3);
  assert.equal(s.seeds[1], 0);
  assert.ok(stroke.empty);
  assert.deepEqual(s.plots[index(52, 49)], {});
  assert.equal(s.plots[index(53, 49)].id, 1);
});

test("a harvest drag collects only ripe crops once and leaves the soil plowed", () => {
  const s = fresh();
  const start = { u: 51.5, v: 47.5 };
  s.plots[index(53, 47)] = { id: 1, planted: Date.now() };
  s.plots[index(54, 47)] = { id: 1, planted: Date.now() - 46000 };
  const stroke = startStroke(s, "harvest", 0, start);
  stroke.extend({ u: 56.5, v: 47.5 });
  stroke.extend(start);
  assert.equal(stroke.count, 3);
  assert.deepEqual(s.produce, [2, 1, ...Array(38).fill(0)]);
  assert.equal(s.plots[index(53, 47)].id, 1);
  for (const u of [52, 54, 55]) assert.deepEqual(s.plots[index(u, 47)], {});
  assert.equal(s.coins, 135);
  assert.ok(valid(s));
});
test("plowing charges only for new tiles and stops at zero gold", () => {
  const s = fresh();
  s.coins = 3;
  const first = index(40, 40);
  assert.equal(tend(s, first, "plow"), "");
  assert.ok(tend(s, first, "plow"));
  assert.equal(s.coins, 2);
  const stroke = startStroke(s, "plow", 0, { u: 40.5, v: 40.5 });
  stroke.extend({ u: 41.5, v: 40.5 });
  stroke.extend({ u: 40.5, v: 40.5 });
  stroke.extend({ u: 44.5, v: 40.5 });
  assert.equal(stroke.count, 2);
  assert.equal(s.coins, 0);
  assert.equal(s.plots[index(43, 40)], null);
  assert.match(tend(s, index(43, 40), "plow"), /gold/);
  assert.equal(s.coins, 0);
  assert.ok(valid(s));
});
