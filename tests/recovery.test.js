import test from "node:test";
import assert from "node:assert/strict";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { mkdtempSync } from "node:fs";
import { openDatabase } from "../database.js";
import { openFarm, replaceFarm, startOver } from "../src/storage.js";
import { fresh } from "../src/farm.js";
import { partsOf } from "../src/snapshots.js";
import { frameGuard } from "../src/frameguard.js";
import { instantBarnAllowed } from "../src/testing.js";

const key = "new-rise.homestead.6";
const owner = key + ".sqlite";
const journal = owner + ".pending";

// Runs the real storage client against a real database, without a browser.
function world() {
  const saved = new Map();
  const db = openDatabase(mkdtempSync(join(tmpdir(), "rise-recovery-")));
  const net = { down: false };
  Object.defineProperty(globalThis, "localStorage", {
    configurable: true,
    value: {
      getItem: (k) => saved.get(k) ?? null,
      setItem: (k, v) => saved.set(k, String(v)),
      removeItem: (k) => saved.delete(k),
    },
  });
  globalThis.fetch = async (url, { headers, body } = {}) => {
    if (net.down) throw new TypeError("Failed to fetch");
    const id = headers["X-Farm-Id"];
    try {
      const result = body
        ? db.save(id, JSON.parse(body))
        : db.load(id, url.split("slot=")[1]);
      return { ok: true, status: 200, json: async () => result };
    } catch (error) {
      return { ok: false, status: error.status || 500 };
    }
  };
  return { saved, db, net };
}

test("a farm that could not be reopened is never written over a good save", async () => {
  const { db, saved } = world();
  const farm = await openFarm(key, false);
  await farm.flush();
  const good = db.load(saved.get(owner));
  farm.game.coins = 100.5;
  await assert.rejects(farm.flush(), { code: "invalid-farm" });
  await assert.rejects(farm.flush(true), { code: "invalid-farm" });
  assert.equal(db.load(saved.get(owner)).token, good.token);
  assert.equal(saved.get(journal), undefined);
  farm.game.coins = 101;
  await farm.flush();
  assert.equal((await openFarm(key, false)).game.coins, 101);
});

test("changes waiting from a failed write still reach the database when later data is invalid", async () => {
  const { net } = world();
  const farm = await openFarm(key, false);
  await farm.flush();
  net.down = true;
  farm.game.coins = 77;
  await assert.rejects(farm.flush());
  net.down = false;
  farm.game.coins = NaN;
  await assert.rejects(farm.flush(), { code: "invalid-farm" });
  assert.equal((await openFarm(key, false)).game.coins, 77);
});

test("a stale or unreadable journal is set aside and the committed farm opens", async () => {
  const { saved } = world();
  const farm = await openFarm(key, false);
  farm.game.coins = 88;
  await farm.flush();
  const stale = JSON.stringify([
    {
      base: crypto.randomUUID(),
      token: crypto.randomUUID(),
      changes: [["clock", "5"]],
    },
  ]);
  for (const text of [stale, "{broken"]) {
    saved.set(journal, text);
    const reopened = await openFarm(key, false);
    assert.equal(reopened.game.coins, 88);
    assert.equal(reopened.dropped, true);
    assert.equal(saved.get(journal), undefined);
    assert.equal(saved.get(owner + ".rejected"), text);
  }
});

test("a journal is kept when the server is unreachable", async () => {
  const { saved, net } = world();
  const farm = await openFarm(key, false);
  await farm.flush();
  saved.set(journal, "[]");
  net.down = true;
  await assert.rejects(openFarm(key, false), (e) => !e.recoverable);
  assert.equal(saved.get(journal), "[]");
});

test("a missing database can be replaced by a new farm or an exported save", async () => {
  const { saved } = world();
  const farm = await openFarm(key, false);
  await farm.flush();
  const lose = () => {
    saved.set(owner, crypto.randomUUID());
    saved.set(
      journal,
      JSON.stringify([
        {
          base: crypto.randomUUID(),
          token: crypto.randomUUID(),
          changes: [["clock", "5"]],
        },
      ]),
    );
  };
  lose();
  const missing = saved.get(owner);
  await assert.rejects(openFarm(key, false), { recoverable: true });
  await startOver(key, false);
  assert.equal(saved.get(owner + ".previousId"), missing);
  assert.equal((await openFarm(key, false)).game.coins, fresh().coins);
  lose();
  const backup = fresh();
  backup.coins = 4892;
  await replaceFarm(key, partsOf(backup, [], 123456));
  assert.equal((await openFarm(key, false)).game.coins, 4892);
});

test("an unreadable older save offers recovery and is left untouched", async () => {
  const { saved } = world();
  saved.set(key, "{broken");
  await assert.rejects(openFarm(key, false), { recoverable: true });
  assert.equal(saved.get(key), "{broken");
});

test("one failed frame is reported and drawing continues, repeated failures stop", () => {
  const reported = [],
    stopped = [];
  const guard = frameGuard({
    limit: 3,
    onError: (e) => reported.push(e.message),
    onStop: (e) => stopped.push(e.message),
  });
  const fail = () => {
    throw Error("bad frame");
  };
  assert.equal(guard(fail), "retry");
  assert.equal(
    guard(() => true),
    "ok",
  );
  assert.equal(guard(fail), "retry");
  // Frames skipped by the pacer say nothing about whether drawing works.
  assert.equal(
    guard(() => false),
    "ok",
  );
  assert.equal(guard(fail), "retry");
  assert.equal(guard(fail), "stop");
  assert.deepEqual(reported, ["bad frame", "bad frame"]);
  assert.deepEqual(stopped, ["bad frame"]);
});

test("instant barn upgrades need an explicit local testing link", () => {
  const at = (hostname, search = "") => ({ hostname, search });
  assert.equal(instantBarnAllowed(undefined), false);
  assert.equal(instantBarnAllowed(at("new-rise.vercel.app")), false);
  assert.equal(
    instantBarnAllowed(at("new-rise.vercel.app", "?instantBarn")),
    false,
  );
  assert.equal(instantBarnAllowed(at("127.0.0.1")), false);
  assert.equal(instantBarnAllowed(at("localhost", "?instantBarn")), true);
});
