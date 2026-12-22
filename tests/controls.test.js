import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  valid,
  index,
  maintainLand,
  startClearing,
  finishClearing,
  construct,
  tend,
  plantTree,
} from "../src/farm.js";
import { hire, command, stepWorkers, relocate } from "../src/valley.js";
import { stepHerd, moveAnimal, dropError } from "../src/herd.js";
import { setGate, invalidateYards } from "../src/pastures.js";
import { walkable } from "../src/navigation.js";
import { REGROW, resource } from "../src/land.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { DAY } from "../src/seasons.js";
import { buildQuote } from "../src/builder.js";
const t = 1700000000000;
function farm() {
  const game = fresh(t);
  game.level = 6;
  game.coins = 5000;
  game.materials = [100, 100];
  return game;
}
test("protected land honors paid clearing and remains buildable across saves", () => {
  const s = farm(),
    tree = index(44, 46),
    rock = index(45, 49);
  maintainLand(s, rock, tree, true, t);
  assert.equal(resource(s, tree, t), 0);
  assert.equal(resource(s, rock, t), 1);
  assert.ok(startClearing(s, [tree, rock], t));
  assert.equal(s.coins, 4992);
  assert.ok(valid(s));
  assert.deepEqual(finishClearing(s, t + 16000), [2, 2]);
  const now = t + REGROW * 10,
    next = unpack(partsOf(s, [], now)).game;
  assert.equal(resource(next, tree, now), -1);
  assert.equal(resource(next, rock, now), -1);
  assert.equal(maintainLand(next, tree, tree, false, now), 1);
  assert.equal(resource(next, tree, now + REGROW), 0);
  assert.equal(tend(next, rock, "plow", 0, now), "");
  assert.ok(valid(next));
});
test("a previously cleared site can be protected during its cooldown", () => {
  const s = farm(),
    i = index(44, 46);
  startClearing(s, [i], t);
  finishClearing(s, t + 11000);
  assert.equal(maintainLand(s, i, i, true, t + 12000), 1);
  assert.equal(resource(s, i, t + 10 * REGROW), -1);
  assert.equal(construct(s, i, 27, false, t + 10 * REGROW), "");
});
function yard(s, i) {
  for (let x = -2; x <= 2; x++)
    for (let y = -2; y <= 2; y++) {
      const n = i + x + y * 100;
      s.regrowth[n] = t + DAY;
      if (Math.abs(x) === 2 || Math.abs(y) === 2) s.plots[n] = { building: 1 };
    }
  setGate(s, i + 200, "closed");
}
test("animals can move into a compatible fenced home, a bare paddock or open grass", () => {
  const game = farm(),
    herd = [],
    i = index(43, 47),
    j = index(54, 54);
  yard(game, i);
  yard(game, j);
  game.plots[i - 101] = { building: 4 };
  stepHerd(game, herd, 0.05, t, 59);
  assert.equal(walkable(game, i + 200, t), true);
  assert.ok(dropError(game, herd, 2, i, 59, t));
  assert.equal(moveAnimal(game, herd, 0, i, 59, t), "");
  assert.equal(game.animals[0].home, i - 101);
  assert.ok(moveAnimal(game, herd, 1, i, 59, t));
  assert.ok(moveAnimal(game, herd, 1, i + 200, 59, t));
  assert.equal(moveAnimal(game, herd, 2, j, 59, t), "");
  assert.equal(game.animals[2].pasture, j);
  assert.ok(valid(game));
  const restored = unpack(partsOf(game, herd, t));
  const walked = new Set();
  for (let f = 1; f < 700; f++) {
    stepHerd(restored.game, restored.herd, 0.05, t + f * 50, 59, () => 0.7);
    for (const id of [0, 2]) {
      const a = restored.herd[id];
      assert.ok(a.zone.has(a.cell));
      assert.notEqual(a.cell, (id === 0 ? i : j) + 200);
      if (id === 2) walked.add(a.cell);
    }
  }
  assert.ok(walked.size > 1);
  assert.equal(
    moveAnimal(restored.game, restored.herd, 0, index(48, 52), 59, t + 36000),
    "",
  );
  assert.equal(restored.game.animals[0].home, undefined);
});
test("a held animal waits, cancellation preserves its assignment and path", () => {
  const s = farm(),
    herd = [];
  stepHerd(s, herd, 0.05, t, 59);
  const before = structuredClone(herd[0]);
  stepHerd(s, herd, 0.1, t + 100, 59, () => 0.7, 0);
  assert.deepEqual(herd[0], before);
});
test("a saved sleeper moves inside, stays inside after moving the house and walks out for work", () => {
  const s = farm(),
    home = index(46, 52),
    actors = {};
  s.merchant.start = t - DAY / 2;
  construct(s, home, 27, false, t);
  hire(s, 0, home);
  const w = s.valley.workers[0];
  w.cell = home + 1;
  w.note = "Sleeping";
  w.checkAt = t + 9000;
  for (let f = 0; f < 40; f++) stepWorkers(s, actors, [], 0.05, t + 50 * f);
  assert.equal(w.cell, home);
  assert.equal(actors[0].sleeping, true);
  assert.ok(relocate(s, home, home + 1));
  assert.equal(w.cell, home + 1);
  command(s, 0, "Plow", home + 3);
  for (let f = 0; f < 80; f++)
    stepWorkers(s, actors, [], 0.05, t + 2000 + 50 * f);
  assert.deepEqual(s.plots[home + 3], {});
  assert.ok(valid(s));
});
test("builder estimates respect starter stock and tree charges stop at the balance", () => {
  const s = farm();
  assert.equal(buildQuote(s, 1, 34).cost, "32 free · 2 timber");
  s.coins = 190;
  for (const i of [5246, 5247]) assert.equal(plantTree(s, i, 34, false, t), "");
  assert.ok(plantTree(s, 5248, 34, false, t));
  assert.equal(s.coins, 0);
  assert.equal(s.plots[5248], null);
});
