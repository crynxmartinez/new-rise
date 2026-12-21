import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fresh, index, setPlot, plantTree, valid } from "../src/farm.js";
import { createZone } from "../src/routines.js";
import { url, checkpoint } from "./saved.js";
const t = Date.now(),
  s = fresh(t);
s.level = 5;
s.coins = 50000;
s.valley.workerTime = t;
for (let i = 4000; i < 6000; i++) s.regrowth[i] = t + 999999;
for (let x = 20; x < 50; x++) setPlot(s, index(x, 51), { building: 21 });
for (let x = 40; x <= 46; x++)
  for (const y of [50, 52])
    assert.equal(plantTree(s, index(x, y), 33, false, t - 180000), "");
const z = createZone(s, 0, 5452, 5756);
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
  page.on("pageerror", (err) => {
    errors.push(err.message);
    console.error(err.message);
  });
  page.setDefaultTimeout(16000);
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
  await page.click("#crew");
  assert.equal(await page.locator('[data-do^="hire:"]').count(), 4);
  assert.doesNotMatch(await page.textContent("#body"), /Builder/);
  for (let k = 0; k < 3; k++) await action("hire:0");
  await action("hire:2");
  await page.screenshot({ path: "tests/role-hiring.png" });
  let save = await checkpoint(page);
  assert.equal(save.coins, s.coins - 290);
  const ids = Object.keys(save.valley.workers);
  const miner = ids.find((id) => save.valley.workers[id].role === 2);
  assert.ok(miner);
  await action("worker:" + miner);
  await action("workerTab:profile");
  await action("changeRole:0");
  await page.locator('[data-do="order:Plow:0"]').waitFor();
  await page.click("#close");
  await page.click("#crew");
  await action("zones");
  assert.doesNotMatch(await page.textContent("#body"), /Building site/);
  await action("zone:" + z.id);
  assert.equal(await page.locator('[data-do^="assignZone:"]').count(), 4);
  await action("zoneHire:0");
  await page.click("#close");
  save = await checkpoint(page);
  assert.equal(
    Object.values(save.valley.workers).filter((w) => w.role === 0).length,
    5,
  );
  assert.ok(
    Object.values(save.valley.workers).some((w) => w.on && w.zone === z.id),
  );
  await page.reload();
  await page.click("#crew");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "tests/role-mobile.png" });
  assert.ok(
    await page
      .locator("#body")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  assert.equal(await page.locator('[data-do^="worker:"]').count(), 5);
  await page.click("#close");
  await page.setViewportSize({ width: 1800, height: 840 });
  await page.clock.setFixedTime(t + 193000);
  await page.waitForTimeout(850);
  await page.screenshot({ path: "tests/cart-orchard.png" });
  assert.deepEqual(errors, []);
  console.log(
    "Direct role selection, repeated farmhands, retraining, field hires, mobile and reload passed",
  );
} finally {
  await browser.close();
}
