import test from "node:test";
import assert from "node:assert/strict";
import { fresh, valid } from "../src/farm.js";
import { DAY } from "../src/seasons.js";
import { partsOf, unpack } from "../src/snapshots.js";
import {
  festivals,
  festivalAt,
  enterFestival,
  claimPrize,
  validFestival,
} from "../src/festival.js";
import {
  albums,
  albumProgress,
  recordAlbum,
  claimAlbum,
  validAlbum,
} from "../src/collection.js";
import { unlockedTools } from "../src/unlocks.js";

const start = 1_000_000_000_000;
const farm = () => {
  const s = fresh(start);
  s.merchant.start = start;
  s.coins = 0;
  return s;
};
const day = (n) => start + n * DAY + 1000;

test("festivals follow the three-day seasons", () => {
  const s = farm();
  assert.deepEqual(
    [0, 1, 2, 3].map((n) => festivalAt(s, day(n)).phase),
    ["announced", "open", "today", "announced"],
  );
  assert.equal(festivalAt(s, day(0)).name, festivals[0].name);
  assert.equal(festivalAt(s, day(3)).name, festivals[1].name);
  assert.equal(festivalAt(s, day(12)).name, festivals[0].name);
});

test("every festival has an entry a level 1 farm can make", () => {
  for (const f of festivals) assert.equal(f.entries[0].level, 1);
});

test("an entry costs its goods once and pays one prize on festival day", () => {
  const s = farm();
  s.produce[0] = 30;
  assert.match(enterFestival(s, 0, day(0)), /tomorrow/i);
  assert.equal(enterFestival(s, 0, day(1)), "");
  assert.equal(s.produce[0], 30 - festivals[0].entries[0].needs[0][2]);
  assert.match(enterFestival(s, 0, day(1)), /already/i);
  assert.equal(claimPrize(s, day(1)), 0);
  assert.equal(claimPrize(s, day(2)), festivals[0].entries[0].prize);
  assert.equal(s.coins, festivals[0].entries[0].prize);
  assert.equal(claimPrize(s, day(2)), 0);
  assert.match(enterFestival(s, 0, day(2)), /already/i);
  assert.equal(s.valley.festival.ribbons[0][0], 1);
  assert.ok(valid(s));
});

test("a prize waits through later seasons and reloads without doubling", () => {
  let s = farm();
  s.produce[0] = 30;
  enterFestival(s, 0, day(2));
  s = unpack(partsOf(s, [], day(5))).game ?? s;
  assert.match(enterFestival(s, 0, day(5)), /collect/i);
  assert.equal(claimPrize(s, day(8)), festivals[0].entries[0].prize);
  assert.equal(claimPrize(s, day(8)), 0);
});

test("missing goods or barn level change nothing", () => {
  const s = farm();
  const before = JSON.stringify(s);
  assert.match(enterFestival(s, 0, day(1)), /need/i);
  assert.match(enterFestival(s, 2, day(1)), /barn level/i);
  assert.ok(enterFestival(s, 9, day(1)));
  assert.equal(JSON.stringify(s), before);
});

test("damaged festival and album records are rejected", () => {
  assert.ok(validFestival(undefined));
  assert.ok(!validFestival({ cycle: -1, ribbons: [] }));
  assert.ok(!validFestival({ cycle: 1, entry: 7, ribbons: [] }));
  assert.ok(validAlbum(undefined));
  assert.ok(!validAlbum({ seen: ["<b>"], claimed: [] }));
  assert.ok(!validAlbum({ seen: [], claimed: ["nothing"] }));
  const s = farm();
  s.valley.festival = { cycle: "1" };
  assert.ok(!valid(s));
});

test("the album credits what the farm can show and pays each page once", () => {
  const s = farm();
  recordAlbum(s);
  const animals = albumProgress(s).find((a) => a.id === "animals");
  assert.equal(animals.found, new Set(s.animals.map((a) => a.kind)).size);
  assert.equal(claimAlbum(s, "animals"), 0);
  const album = albums().find((a) => a.id === "crops");
  s.produce.fill(1);
  assert.equal(recordAlbum(s), true);
  assert.equal(recordAlbum(s), false);
  s.produce.fill(0);
  assert.equal(claimAlbum(s, "crops"), album.reward);
  assert.equal(claimAlbum(s, "crops"), 0);
  assert.equal(claimAlbum(s, "unknown"), 0);
  assert.ok(valid(s));
});

test("new farms start with few buttons and nothing stays hidden in use", () => {
  const s = farm();
  assert.deepEqual(unlockedTools(s), {
    utilities: false,
    manager: false,
    crew: false,
    social: false,
    demolish: false,
  });
  s.plots[4000] = { building: 2 };
  assert.equal(unlockedTools(s).demolish, true);
  s.level = 2;
  assert.equal(unlockedTools(s).utilities, true);
  assert.equal(unlockedTools(s).crew, false);
  s.valley.workers[0] = {};
  assert.equal(unlockedTools(s).crew, true);
  s.level = 4;
  assert.ok(Object.values(unlockedTools(s)).every(Boolean));
});
