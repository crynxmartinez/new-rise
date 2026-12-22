import test from "node:test";
import assert from "node:assert/strict";
import { fresh, valid, tend, upgrade } from "../src/farm.js";
import { startProject, updateValley } from "../src/valley.js";
import { breed, welcome, nursery } from "../src/breeding.js";
import { claimChapter, chapters, questProgress } from "../src/quests.js";
import { buildings } from "../src/land.js";
import { feed, maturity } from "../src/livestock.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { invalidateYards } from "../src/pastures.js";

const now = Date.now();
function coop() {
  const s = fresh(now);
  for (let i = 4000; i < 6000; i++) s.regrowth[i] = now + 500000;
  assert.equal(
    startProject(s, { i: 5254, id: 4, yard: true }, now - 50000),
    "",
  );
  updateValley(s, now);
  return s;
}
test("Chapters grow at every level, use unlocked buildings and end at barn 9", () => {
  const s = fresh(now);
  for (s.level = 1; s.level <= 9; s.level++) {
    const q = questProgress(s);
    assert.equal(q.rows.length, s.level + (s.level === 1 ? 2 : 4));
    assert.equal(new Set(q.rows.map((g) => g.key)).size, q.rows.length);
    for (const g of q.rows) {
      if (g.key.startsWith("site"))
        assert.ok((buildings[+g.key.slice(4)].level || 1) <= s.level);
    }
    assert.equal(q.title, chapters[s.level][0]);
    assert.ok(valid(s));
  }
});
test("Starter kit, new fields and harvests finish a chapter once and survive export", () => {
  const s = coop();
  assert.equal(claimChapter(s), 0);
  assert.equal(questProgress(s).completed, 1);
  for (const i of [4242, 4243, 4244, 4245])
    assert.equal(tend(s, i, "plow", 0, now), "");
  for (const i of s.plots.flatMap((p, i) => (p?.id === 0 ? [i] : [])))
    assert.equal(tend(s, i, "harvest", 0, now + 100000), "");
  assert.equal(questProgress(s).completed, 3);
  assert.equal(tend(s, 4242, "unplow", 0, now), "");
  const gold = s.coins;
  assert.equal(claimChapter(s), 25);
  const copy = unpack(partsOf(s, [], now)).game;
  assert.equal(copy.coins, gold + 25);
  assert.equal(claimChapter(copy), 0);
  copy.materials = [100, 100];
  assert.ok(upgrade(copy, now));
  assert.ok(questProgress(copy).claimed);
  updateValley(copy, now + 3600000);
  assert.equal(copy.coins, gold + 25 - 65);
  assert.equal(questProgress(copy).claimed, false);
  assert.equal(questProgress(copy).completed, 0);
});
test("A chapter finished during construction pays once when the barn opens", () => {
  const s = coop();
  s.materials = [10, 10];
  assert.ok(upgrade(s, now));
  for (const i of [4242, 4243, 4244, 4245])
    assert.equal(tend(s, i, "plow", 0, now), "");
  for (const i of s.plots.flatMap((p, i) => (p?.id === 0 ? [i] : [])))
    assert.equal(tend(s, i, "harvest", 0, now + 100000), "");
  const balance = s.coins;
  updateValley(s, now + 3600000);
  updateValley(s, now + 3600001);
  assert.equal(s.coins, balance + 25);
  assert.equal(s.level, 2);
});

test("Breeding spends wheat once, waits through full homes and survives a frozen save", () => {
  const s = coop();
  assert.equal(breed(s, 0, 1, now), false);
  s.produce[1] = 8;
  assert.equal(breed(s, 0, 2, now), false);
  assert.ok(breed(s, 0, 1, now));
  assert.equal(breed(s, 0, 1, now), false);
  assert.equal(s.produce[1], 5);
  const copy = unpack(partsOf(s, [], now)).game;
  assert.equal(nursery(copy, now).pending.length, 1);
  const due = now + 480000;
  assert.equal(welcome(copy, 0, due - 1), false);
  const home = copy.animals[0].home;
  for (let i = 0; i < 2; i++)
    copy.animals.push({ kind: 0, home, ready: now, fed: false });
  assert.equal(welcome(copy, 0, due), false);
  delete copy.animals.at(-1).home;
  assert.ok(welcome(copy, 0, due));
  assert.equal(welcome(copy, 0, due), false);
  const baby = copy.animals.at(-1);
  assert.equal(baby.home, home);
  assert.deepEqual(baby.parents, [0, 1]);
  assert.ok(feed(copy, copy.animals.length - 1, due));
  assert.ok(baby.ready >= due + maturity);
  assert.ok(valid(copy));
  assert.equal(nursery(copy, due).pairs.length, 0);
  assert.ok(
    nursery(copy, due + maturity).pairs.some((p) => p.id === 0 && p.mate === 1),
  );
  copy.level = 3;
  assert.ok(questProgress(copy).rows.find((g) => g.key === "young").done);
  baby.parents = [0, 0];
  assert.equal(valid(copy), false);
});
test("Open fences block pairing. Sheep and cattle inherit rare coats from two rare parents", () => {
  for (const kind of [1, 2]) {
    const s = coop();
    s.level = 8;
    const home = s.animals[0].home;
    s.plots[home].building = 5;
    for (const a of s.animals.slice(0, 2)) {
      a.kind = kind;
      a.rare = true;
    }
    s.produce[1] = 10;
    const fence = s.plots.find((p) => p?.gate);
    fence.gate = "open";
    invalidateYards(s);
    assert.equal(breed(s, 0, 1, now), false);
    fence.gate = "closed";
    invalidateYards(s);
    assert.ok(breed(s, 0, 1, now));
    assert.ok(welcome(s, 0, now + 900000));
    assert.equal(s.animals.at(-1).rare, true);
    assert.equal(s.animals.at(-1).kind, kind);
  }
});
