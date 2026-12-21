import test from "node:test";
import assert from "node:assert/strict";
import { fresh } from "../src/farm.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { readFarm } from "../src/transfer.js";

const format = "new-rise-v1";
test("portable saves preserve the farm and frozen clock", () => {
  const game = fresh();
  game.coins = 4892;
  const parts = partsOf(game, [], 123456);
  const restored = unpack(readFarm(JSON.stringify({ format, parts })));
  assert.equal(restored.game.coins, game.coins);
  assert.equal(restored.clock, 123456);
});

test("invalid saves and unexpected keys are rejected before replacing a farm", () => {
  const parts = partsOf(fresh(), [], 123456);
  assert.throws(() => readFarm(JSON.stringify({ format: "other", parts })));
  for (const patch of [
    { clock: "-1" },
    { "hand:__proto__": "{}" },
    { herd: "null" },
    { "plot:123": JSON.stringify({ name: "<img>" }) },
  ]) {
    assert.throws(() =>
      readFarm(JSON.stringify({ format, parts: { ...parts, ...patch } })),
    );
  }
});
