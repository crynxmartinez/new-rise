import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fresh, valid } from "../src/farm.js";
import { SEED_DEPOT } from "../src/catalog.js";
import { startProject } from "../src/valley.js";
import { DAY } from "../src/seasons.js";
import { createZone } from "../src/routines.js";
import { url, checkpoint, moveClock } from "./saved.js";
const t = Date.now(),
  s = fresh(t);
s.level = 5;
s.coins = 5000;
s.seeds[0] = 0;
s.materials = [60, 60];
s.regrowth[5352] = t + 999999;
s.valley.workerTime = t;
assert.equal(startProject(s, { i: 5352, id: SEED_DEPOT }, t - 13000), "");
assert.ok(createZone(s, 0, 4343, 4646));
assert.ok(valid(s));
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 40000,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  page.setDefaultTimeout(8500);
  await page.addInitScript((s) => {
    const key = "new-rise.homestead.6";
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify(s));
  }, s);
  await page.clock.setFixedTime(t);
  await page.goto(url);
  const action = (id) =>
    page
      .locator('[data-do="' + id + '"]')
      .first()
      .click();
  await page.click("#construct");
  await action("facilities");
  assert.match(await page.textContent("#body"), /Seed Depot/);
  await action("directory");
  await action("manageSite:5352");
  assert.match(await page.textContent("#title"), /Seed Depot/);
  await page.screenshot({ path: "tests/depot-building.png" });
  await action("minimum");
  await page.selectOption("#seedRounds", "1");
  await page.fill("#orderReserve", "100");
  assert.match(await page.textContent("#orderQuote"), /16 seeds for 64 gold/);
  await page.screenshot({ path: "tests/seed-depot.png" });
  assert.equal((await checkpoint(page)).coins, 5000);
  await action("saveMinimum");
  await moveClock(page, t + 5000);
  await page.waitForFunction(() =>
    document.querySelector("#orderQuote")?.textContent.includes("No refill"),
  );
  const saved = await checkpoint(page);
  assert.equal(saved.seeds[0], 16);
  assert.equal(saved.coins, 4936);
  assert.equal(saved.valley.goldFloor, 100);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "tests/seed-depot-mobile.png" });
  assert.ok(
    await page
      .locator("#body")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  );
  await page.click("#close");
  await page.click("#mail");
  const prior = await page.textContent("#body");
  await moveClock(page, t + DAY + 5000);
  await page.waitForFunction(() =>
    document.querySelector("#title")?.textContent.includes("Day 2"),
  );
  assert.notEqual(await page.textContent("#body"), prior);
  const day2 = await checkpoint(page);
  assert.equal(day2.orderDay, 1);
  assert.ok(day2.orders.every((o, i) => o.number !== s.orders[i].number));
  assert.equal(day2.coins, 4936);
  await page.reload();
  await page.click("#farmMenu");
  await page.click("#settings");
  await action("farmTools");
  await action("shopping");
  await action("minimum");
  assert.equal(await page.inputValue("#seedRounds"), "1");
  assert.equal(await page.inputValue("#orderReserve"), "100");
  assert.deepEqual((await checkpoint(page)).orders, day2.orders);
  assert.deepEqual(errors, []);
  console.log(
    "Opera GX passed · depot preview, purchase, reserve, mobile panel, open mailbox rollover and reload",
  );
} finally {
  await browser.close();
}
