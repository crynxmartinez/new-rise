import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { busyFarm } from "./bigfarm.js";
import { fresh, index, valid, construct } from "../src/farm.js";
import { command, hire, enqueue } from "../src/valley.js";
import { unpack } from "../src/snapshots.js";
import { schedule } from "../src/merchant.js";
import { calendar } from "../src/seasons.js";

const folder = mkdtempSync(join(tmpdir(), "new-rise-test-"));
let server, browser;
const url = "http://127.0.0.1:5329/",
  key = "new-rise.homestead.6";
async function start() {
  server = spawn(process.execPath, ["serve.js"], {
    env: { ...process.env, NEW_RISE_PORT: "5329", NEW_RISE_DATA: folder },
    windowsHide: true,
  });
  server.stderr.on("data", (d) => console.error(String(d)));
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("Server did not start");
    }),
  ]);
}
async function stop() {
  if (server?.exitCode === null) {
    server.kill();
    await once(server, "exit");
  }
}
const errors = [];
async function open(context, wall) {
  const page = await context.newPage();
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.setDefaultTimeout(12000);
  await page.clock.setFixedTime(wall);
  await page.goto(url);
  return page;
}
async function data(page, slot = "current") {
  const raw = await page.evaluate(
    async ([key, slot]) => {
      const id = localStorage.getItem(key + ".sqlite");
      const r = await fetch("/farm?slot=" + slot, {
        headers: { "x-farm-id": id },
      });
      return r.json();
    },
    [key, slot],
  );
  return { ...raw, ...unpack(raw.parts) };
}
async function ready(page) {
  await page.waitForSelector("#saveFarm");
}
const t = Date.now(),
  userSave = fresh(t);
userSave.level = 5;
userSave.coins = 4000;
userSave.materials = [100, 100];
hire(userSave, 2);
command(userSave, 2, "Mine", index(45, 49));
userSave.valley.workerTime = t;
const mill = index(46, 52);
construct(userSave, mill, 3);
userSave.produce[1] = 10;
enqueue(userSave, mill, t);
const seed = async (context, s) =>
  context.addInitScript(
    ([key, s]) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(s));
    },
    [key, s],
  );
try {
  await start();
  browser = await chromium.launch({
    executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
    headless: true,
    timeout: 40000,
  });
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  await seed(context, userSave);
  let page = await open(context, t);
  await ready(page);
  const original = await data(page);
  assert.equal(original.rev, 1);
  await page.locator("#plow").click();
  await page.mouse.click(364, 494);
  await page.keyboard.press("Escape");
  assert.equal((await data(page)).rev, 1);
  await page.clock.setFixedTime(t + 8000);
  await page.waitForTimeout(400);
  await page.locator("#saveFarm").click();
  await page.waitForSelector("#saveFarm:enabled");
  const manual = await data(page);
  assert.equal(manual.rev, 2);
  assert.equal(manual.clock, t + 8000);
  assert.equal((await data(page, "previous")).clock, t);
  await page.screenshot({ path: "tests/save-control.png" });
  const duplicate = await open(context, t + 9000);
  await duplicate.locator("#recovery[open]").waitFor();
  assert.match(
    await duplicate.locator("#recoveryTitle").innerText(),
    /already open/,
  );
  await duplicate.close();
  await page.clock.setFixedTime(t + 12000);
  await page.waitForTimeout(200);
  await page.close({ runBeforeUnload: true });
  await new Promise((r) => setTimeout(r, 650));
  await stop();
  await start();
  const later = t + 90 * 86400000;
  page = await open(context, later);
  await ready(page);
  const back = await data(page);
  assert.equal(back.clock, t + 12000);
  assert.equal(back.game.plots[mill].queue[0] - back.clock, 18000);
  assert.equal(back.game.valley.stock[0], 0);
  assert.deepEqual(
    calendar(back.game, back.clock),
    calendar(userSave, t + 12000),
  );
  assert.deepEqual(
    schedule(back.game, back.clock),
    schedule(userSave, t + 12000),
  );
  assert.equal(back.game.valley.workers[2].queue[0].action, "Mine");
  assert.ok(valid(back.game));
  assert.equal(
    await page.evaluate((k) => localStorage.getItem(k), key),
    JSON.stringify(userSave),
  );
  console.log(
    "Migration, manual save, single session, normal close, server restart and 90 days frozen passed.",
  );
  await page.clock.setFixedTime(later + 5000);
  await page.waitForTimeout(15500);
  const checkpoint = await data(page);
  assert.equal(checkpoint.clock, t + 17000);
  assert.equal(checkpoint.rev, back.rev + 1);
  await page.clock.setFixedTime(later + 6200);
  await page.waitForTimeout(80);
  // Stop the server with unsaved changes. A new process must see the last commit.
  await stop();
  await start();
  assert.equal((await data(page)).clock, checkpoint.clock);
  console.log(
    "15-second autosave and process termination preserved the last committed checkpoint.",
  );
  // An unavailable server must leave a pending batch that survives closing.
  await stop();
  await page.keyboard.press("Control+s");
  await page
    .locator("#level")
    .filter({ hasText: "Save unavailable" })
    .waitFor();
  assert.ok(
    await page.evaluate(
      (k) => localStorage.getItem(k + ".sqlite.pending"),
      key,
    ),
  );
  await page.close({ runBeforeUnload: true });
  await new Promise((r) => setTimeout(r, 350));
  await start();
  page = await open(context, later + 600000);
  await ready(page);
  const retried = await data(page);
  assert.equal(retried.clock, t + 18200);
  assert.equal(
    await page.evaluate(
      (k) => localStorage.getItem(k + ".sqlite.pending"),
      key,
    ),
    null,
  );
  // Exercise the fallback using only this test profile and test database.
  const bad = await page.evaluate(async (key) => {
    const headers = {
      "x-farm-id": localStorage.getItem(key + ".sqlite"),
      "Content-Type": "application/json",
    };
    const { token } = await (await fetch("/farm", { headers })).json();
    return (
      await fetch("/farm", {
        method: "POST",
        headers,
        body: JSON.stringify({
          base: token,
          token: crypto.randomUUID(),
          changes: [["clock", "-1"]],
        }),
      })
    ).ok;
  }, key);
  assert.ok(bad);
  await page.route("**/farm?slot=current", (r) =>
    r.request().method() === "POST" ? r.abort() : r.continue(),
  );
  // Simulate an invalid checkpoint discovered by a new session with no unsaved edits.
  const id = await page.evaluate(
    (k) => localStorage.getItem(k + ".sqlite"),
    key,
  );
  await page.close();
  const other = await browser.newContext();
  await other.addInitScript(
    ([key, id]) => localStorage.setItem(key + ".sqlite", id),
    [key, id],
  );
  const recovered = await open(other, later + 700000);
  await ready(recovered);
  assert.equal((await data(recovered)).clock, retried.clock);
  assert.match(await recovered.locator("#status").innerText(), /previous/);
  console.log(
    "Unavailable server, pending save recovery and invalid latest revision fallback passed.",
  );
  await recovered.evaluate(() => document.dispatchEvent(new Event("freeze")));
  await recovered.clock.setFixedTime(later + 800000);
  await recovered.evaluate(() => document.dispatchEvent(new Event("resume")));
  await recovered.clock.setFixedTime(later + 801000);
  await recovered.keyboard.press("Control+s");
  await recovered.waitForSelector("#saveFarm:enabled");
  assert.equal((await data(recovered)).clock, retried.clock + 101000);
  // A suspension checkpoint keeps the open-session clock advancing.
  // Suspend during an outstanding save, then retry both batches on reload.
  let reached;
  const posted = new Promise((resolve) => {
    reached = resolve;
  });
  let unblock;
  const hold = new Promise((resolve) => {
    unblock = resolve;
  });
  await recovered.route("**/farm?slot=current", async (r) => {
    if (r.request().method() !== "POST") return r.continue();
    reached();
    await hold;
    await r.abort();
  });
  await recovered.clock.setFixedTime(later + 802000);
  await recovered.keyboard.press("Control+s");
  await posted;
  await recovered.clock.setFixedTime(later + 803000);
  await recovered.evaluate(() => document.dispatchEvent(new Event("freeze")));
  assert.equal(
    await recovered.evaluate(
      (k) => JSON.parse(localStorage.getItem(k + ".sqlite.pending")).length,
      key,
    ),
    2,
  );
  unblock();
  await recovered
    .locator("#level")
    .filter({ hasText: "Save unavailable" })
    .waitFor();
  await recovered.unroute("**/farm?slot=current");
  await recovered.reload();
  await ready(recovered);
  assert.equal((await data(recovered)).clock, retried.clock + 103000);
  console.log(
    "Suspension and closing during an outstanding write preserved both pending batches.",
  );
  await recovered.close();
  const big = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const farm = busyFarm(t);
  await seed(big, farm);
  const bigPage = await open(big, later);
  await ready(bigPage);
  await bigPage.reload();
  await ready(bigPage);
  const large = await data(bigPage);
  assert.equal(large.clock, t);
  assert.equal(Object.keys(large.game.valley.workers).length, 10);
  assert.ok(large.game.valley.workers[0].queue.length > 1500);
  assert.equal(large.game.coins, farm.coins);
  assert.equal(
    large.game.plots.filter(Boolean).length,
    farm.plots.filter(Boolean).length,
  );
  console.log(
    "Large reload with ten assigned workers and",
    large.game.plots.filter(Boolean).length,
    "occupied tiles passed.",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser?.close();
  await stop();
}
