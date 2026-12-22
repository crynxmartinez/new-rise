import test from "node:test";
import assert from "node:assert/strict";
import { fresh, migrateSave, valid, owned, reserved } from "../src/farm.js";
import {
  buyAnimal,
  collect,
  feed,
  sellGoods,
  capacity,
  species,
} from "../src/livestock.js";
import { stepHerd, ringBell, animalAt } from "../src/herd.js";
import { parkingRow } from "../src/merchant.js";
import { resource } from "../src/land.js";

const now = 1900000000000;
test("upgrade adds five animals once while preserving the farm and merchant", () => {
  const old = fresh(now);
  old.version = 4;
  delete old.animals;
  delete old.goods;
  old.coins = 456;
  const game = migrateSave(old);
  assert.equal(valid(game), true);
  assert.equal(game.coins, 456);
  assert.deepEqual(game.merchant, old.merchant);
  assert.deepEqual(game.plots, old.plots);
  assert.deepEqual(
    game.animals.map((a) => a.kind),
    [0, 0, 1, 2, 2],
  );
  assert.equal(migrateSave(game), game);
  game.animals[0].ready = -1;
  assert.equal(valid(game), false);
});

test("production waits for collection and optional wheat speeds up one cycle", () => {
  const game = fresh(now);
  assert.equal(feed(game, 0, now), false);
  game.produce[1] = 2;
  assert.equal(feed(game, 0, now + 1000), true);
  assert.equal(feed(game, 0, now + 1000), false);
  assert.equal(game.produce[1], 1);
  assert.equal(collect(game, 0, now + 7999), false);
  assert.equal(collect(game, 0, now + 8000), true);
  assert.equal(game.animals[0].fed, false);
  assert.equal(game.animals[0].ready, now + 68000);
  assert.equal(collect(game, 0, now + 8000), false);
  assert.equal(feed(game, 2, now + 30000), false);
  assert.equal(collect(game, 2, now + 30000), true);
  assert.equal(collect(game, 3, now + 9000000), true);
  assert.deepEqual(game.goods, [1, 1, 1, ...Array(6).fill(0)]);
  assert.equal(sellGoods(game, 0, 2), false);
  assert.equal(sellGoods(game, 1, -1), false);
  for (let i = 0; i < 3; i++) assert.equal(sellGoods(game, i, 1), true);
  assert.deepEqual(game.goods, Array(9).fill(0));
  assert.equal(game.coins, 219);
  assert.ok(valid(JSON.parse(JSON.stringify(game))));
});

test("adoption respects gold and herd size", () => {
  const game = fresh(now);
  assert.equal(buyAnimal(game, 1, now), false);
  assert.equal(game.coins, 135);
  game.coins = 3000;
  for (let i = 5; i < capacity; i++) {
    const kind = i % 3;
    const before = game.coins;
    assert.ok(buyAnimal(game, kind, now));
    assert.equal(game.coins, before - species[kind].cost);
    assert.equal(
      game.animals[i].ready,
      now + Math.max(300, species[kind].seconds) * 1000,
    );
  }
  const balance = game.coins;
  assert.equal(buyAnimal(game, 0, now), false);
  assert.equal(game.coins, balance);
  assert.ok(valid(game));
});

test("the bell interrupts walking and brings all five animals back to the barn", () => {
  const game = fresh(now),
    herd = [],
    row = parkingRow(game);
  const step = () => stepHerd(game, herd, 0.05, now, row, () => 0.51);
  for (let i = 0; i < 16; i++) step();
  assert.notEqual(herd[0].next, null);
  ringBell(herd);
  const arrived = new Map();
  for (let i = 0; i < 140; i++) {
    step();
    for (const a of herd) if (a.action === "Happy") arrived.set(a.id, a.cell);
  }
  assert.equal(arrived.size, 5);
  assert.equal(arrived.get(0), 4946);
  for (const a of herd) {
    assert.equal(a.called, false);
    assert.equal(animalAt(herd, { x: a.x, y: a.y - 12 }, game, now), a);
  }
});

test("walking and grazing stay clear of crops, structures, resources and other animals", () => {
  const game = fresh(now),
    herd = [],
    row = parkingRow(game);
  let seed = 17;
  const rng = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const actions = game.animals.map(() => new Set());
  for (let i = 0; i < 1200; i++) {
    stepHerd(game, herd, 0.05, now + i * 50, row, rng);
    const seen = new Set();
    for (const a of herd) {
      actions[a.id].add(a.action);
      for (const tile of [a.cell, a.next]) {
        if (tile === null) continue;
        assert.ok(owned(game, tile) && !reserved(tile));
        assert.notEqual(tile, game.mailbox);
        assert.equal(game.plots[tile], null);
        assert.equal(resource(game, tile, now), -1);
        assert.ok(!seen.has(tile));
        seen.add(tile);
      }
    }
  }
  for (const a of herd) {
    assert.ok(a.distance > 100);
    assert.ok(actions[a.id].has(a.kind ? "Grazing" : "Pecking"));
  }
  const occupied = herd[0].cell;
  game.plots[occupied] = {};
  stepHerd(game, herd, 0.05, now + 60000, row, rng);
  assert.notEqual(herd[0].cell, occupied);
});
