import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fresh, barn, center, valid } from "../src/farm.js";
import { hire } from "../src/valley.js";
import { createZone } from "../src/routines.js";
import { limits } from "../src/world.js";
import { checkpoint, url } from "./saved.js";
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  timeout: 50000,
});
try {
  const ctx = await browser.newContext({
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  ctx.on("page", (p) =>
    p.on("pageerror", (e) => {
      errors.push(e.message);
      console.error(e.message);
    }),
  );
  ctx.setDefaultTimeout(22000);
  const page = await ctx.newPage();
  const s = fresh();
  s.level = 5;
  s.coins = 1000;
  s.materials = [100, 100];
  for (let i = 4000; i < 6000; i++) s.regrowth[i] = Date.now() + 1e6;
  hire(s, 4, undefined, 4);
  createZone(s, 0, 5245, 5347);
  for (const i of [4752, 4753])
    s.plots[i] = { id: 0, planted: Date.now() - 200000 };
  assert.ok(valid(s));
  await page.addInitScript((s) => {
    if (!localStorage.getItem("new-rise.homestead.6"))
      localStorage.setItem("new-rise.homestead.6", JSON.stringify(s));
  }, s);
  await page.goto(url);
  await page.waitForSelector("main:not([hidden]):not([inert])");
  await page.waitForTimeout(800);
  const cmd = (id) =>
    page
      .locator('[data-do="' + id + '"]')
      .first()
      .click();
  function xy(i) {
    const pos = center(i),
      z = limits(1280, 800).start;
    return [640 + (pos.x - barn.x - 35) * z, 400 + (pos.y - barn.y + 32) * z];
  }
  async function drag(a, b) {
    await page.mouse.move(...xy(a));
    await page.mouse.down();
    await page.mouse.move(...xy(b), { steps: 7 });
    await page.mouse.up();
  }
  await page.click("#construct");
  await cmd("design:0");
  await drag(5245, 5248);
  let current = await checkpoint(page);
  assert.deepEqual(
    current.plots.slice(5245, 5249).map((p) => p?.building),
    [0, 0, 0, 0],
  );
  assert.equal(current.materials[1], 96);
  await page.keyboard.press("Escape");
  await page.click("#harvest");
  for (const i of [4752, 4753]) {
    await page.mouse.click(...xy(i));
    assert.equal(await page.isVisible("#mode"), true);
  }
  current = await checkpoint(page);
  assert.ok(current.produce[0] >= 2);
  await page.keyboard.press("Escape");
  await page.click("#crew");
  await cmd("zones");
  await cmd("zone:1");
  await cmd("resizeZone");
  await drag(5347, 5448);
  assert.equal((await checkpoint(page)).valley.zones[0].b, 5448);
  await cmd("revertZone");
  assert.equal((await checkpoint(page)).valley.zones[0].b, 5347);
  await page.click("#close");
  await page.click("#crew");
  await cmd("worker:4");
  await cmd("townSite:freight");
  await page.locator("#management").waitFor();
  await page.keyboard.press("Escape");
  console.log(
    "Road brush, repeat harvest, zone resize and undo, Freight shortcut passed",
  );
  await page.click("#sell");
  await cmd("seeds");
  await cmd("trade:0:1");
  await page.click("#close");
  await page.click("#home");
  await cmd("accounts");
  assert.match(await page.innerText("dialog[open]"), /Seeds/);
  await page.click("#close");
  const gold = await page.innerText("#coins");
  const second = await ctx.newPage();
  await second.goto(url, { waitUntil: "commit" });
  await second.click("#retryRecovery");
  await second.waitForSelector("main:not([hidden]):not([inert])");
  await page.waitForSelector("#recovery[open]");
  assert.equal(await second.innerText("#coins"), gold);
  assert.equal((await checkpoint(second)).materials[1], 96);
  await page.click("#retryRecovery");
  await page.waitForSelector("main:not([hidden]):not([inert])");
  assert.equal(await page.innerText("#coins"), gold);
  assert.deepEqual(errors, []);
  console.log("Ledger and two-way tab handoff with a saved farm passed");
} finally {
  await browser.close();
}
