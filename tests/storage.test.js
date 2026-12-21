import test from "node:test";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { openDatabase } from "../database.js";
import { fresh, valid, index } from "../src/farm.js";
import { partsOf, changesSince, unpack } from "../src/snapshots.js";
import { busyFarm } from "./bigfarm.js";
import { freezeClock, resumeClock, gameNow } from "../src/clock.js";
import { schedule } from "../src/merchant.js";

test("SQLite rolls back partial writes, rejects stale tabs and keeps two recovery points across restart", () => {
  const folder = mkdtempSync(join(tmpdir(), "rise-sql-"));
  let db = openDatabase(folder);
  const id = randomUUID(),
    t = 1700000000000;
  const farm = fresh(t);
  const p = partsOf(farm, [], t);
  const put = (base, changes, now = t) =>
    db.save(id, { base, token: randomUUID(), changes }, now).token;
  const a = put(null, Object.entries(p));
  const i = index(46, 52);
  farm.plots[i] = {};
  farm.coins--;
  const next = partsOf(farm, [], t + 15000);
  const diff = changesSince(p, next);
  assert.deepEqual(diff.map(([k]) => k).sort(), ["clock", "farm", "plot:" + i]);
  const b = put(a, diff);
  assert.throws(() => put(a, diff), { status: 409 });
  assert.throws(
    () =>
      put(b, [
        ["clock", "30"],
        ["bad", "oops"],
      ]),
    { status: 400 },
  );
  assert.deepEqual(db.load(id).parts, next);
  const c = put(b, [
    ["clock", String(t + 30000)],
    ["plot:" + i, null],
  ]);
  assert.deepEqual(db.load(id, "backup").parts, p);
  assert.deepEqual(db.load(id, "previous").parts, next);
  const d = put(c, [["clock", String(t + 400000)]], t + 400000);
  const e = put(
    d,
    [
      ["farm", p.farm],
      ["plot:" + i, "{}"],
    ],
    t + 415000,
  );
  db.close();
  db = openDatabase(folder);
  assert.equal(db.load(id).token, e);
  assert.equal(db.load(id, "previous").parts.farm, next.farm);
  assert.equal(db.load(id, "backup").parts.clock, String(t + 30000));
  assert.equal(db.load(id, "backup").parts["plot:" + i], undefined);
  assert.equal(db.load(id, "backup").parts.farm, next.farm);
  assert.ok(valid(unpack(db.load(id).parts).game));
  db.close();
});
test("10 busy workers and 100x100 farm round-trip with only the changed queue chunk written", () => {
  const t = Date.now(),
    s = busyFarm(t);
  const before = partsOf(s, [], t);
  const loaded = unpack(before);
  assert.deepEqual(loaded.game, JSON.parse(JSON.stringify(s)));
  assert.equal(Object.keys(loaded.game.valley.workers).length, 10);
  assert.equal(changesSince(before, partsOf(loaded.game, [], t)).length, 0);
  loaded.game.valley.workers[0].queue.shift();
  const changed = changesSince(before, partsOf(loaded.game, [], t + 15000));
  assert.equal(changed.length, 2);
  assert.equal(changed[0][0], "clock");
  assert.match(changed[1][0], /^queue:0:/);
});
test("closed time never advances a saved merchant or the farm clock", () => {
  const wall = Date.now;
  let now = 1750000000000;
  try {
    Date.now = () => now;
    const s = fresh(now);
    freezeClock(now + 17000);
    const before = schedule(s);
    now += 86400000 * 90 + 130000;
    assert.deepEqual(schedule(s), before);
    resumeClock();
    assert.deepEqual(schedule(s), before);
    now += 1000;
    assert.equal(schedule(s).seconds, before.seconds - 1);
    assert.equal(gameNow(), s.merchant.start + 18000);
  } finally {
    Date.now = wall;
    freezeClock(wall());
    resumeClock();
  }
});
