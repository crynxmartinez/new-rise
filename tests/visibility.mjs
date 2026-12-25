import { checkpoint, url } from "./saved.js";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fresh, index, valid } from "../src/farm.js";
import { DAY } from "../src/seasons.js";

const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 30000,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1851, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const start = Date.now() - 3 * DAY;
  const s = fresh(start);
  s.level = 3;
  s.coins = 366;
  for (let x = 52; x <= 59; x++)
    for (let y = 43; y <= 49; y++)
      s.plots[index(x, y)] =
        y === 49 && x < 56 ? { id: 1, planted: start } : {};
  for (const [x, y, building] of [
    [49, 39, 2],
    [54, 39, 3],
  ])
    s.plots[index(x, y)] = { building };
  for (const x of [48, 50]) s.plots[index(x, 51)] = { item: 1 };
  assert.ok(valid(s));
  const key = "new-rise.homestead.6";
  await page.addInitScript(
    ([key, farm]) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(farm));
    },
    [key, s],
  );
  const setTime = (ms) => page.clock.setFixedTime(new Date(start + ms));
  const fog = 2 * DAY + (22 * 60 + 1) * 1250 + 500;
  await setTime(fog);
  await page.goto(url);
  const zoom = async () => {
    await page.locator("#minus").click();
    await page
      .locator("#world")
      .dispatchEvent("wheel", { deltaY: 120, clientX: 925, clientY: 450 });
    await page.mouse.move(925, 50);
    await page.waitForTimeout(1050);
  };
  await zoom();
  assert.match(await page.locator("#weather").textContent(), /Fog/);
  assert.match(await page.locator("#hour").textContent(), /06.01/);
  // Compare only the playfield, without the HTML interface.
  const measure = async (label) => {
    await page.waitForTimeout(450);
    await page.screenshot({ path: "tests/" + label + ".png" });
    const contrast = await page.locator("#world").evaluate((canvas) => {
      const { width, height } = canvas;
      const pixels = canvas
        .getContext("2d")
        .getImageData(
          Math.floor(width / 4),
          Math.floor(height / 4),
          Math.floor(width / 2),
          Math.floor(height / 2),
        ).data;
      let sum = 0,
        squares = 0;
      for (let i = 0; i < pixels.length; i += 4) {
        const l =
          0.2126 * pixels[i] + 0.7152 * pixels[i + 1] + 0.0722 * pixels[i + 2];
        sum += l;
        squares += l * l;
      }
      const n = pixels.length / 4;
      return Math.sqrt(squares / n - (sum / n) ** 2);
    });
    console.log(label, contrast.toFixed(1));
    return contrast;
  };
  // Compare the same season, field colors and merchant across lighting changes.
  const morning = await measure("fog-fixed");
  const toggle = async () => {
    await page.locator("#settings").click();
    await page.locator('[data-do="clearView"]').click();
    await page.locator("#close").click();
    await page.mouse.move(925, 50);
  };
  await toggle();
  const reference = await measure("fog-clear");
  assert.ok(morning > reference * 0.88);
  await page.reload();
  await zoom();
  assert.equal((await checkpoint(page, key)).valley.clearView, true);
  // A running farm ignores a clock that moves backwards, so reopen it instead.
  const reopen = async (ms) => {
    await setTime(ms);
    await page.reload();
    await zoom();
  };
  await reopen(2 * DAY + (17 * DAY) / 24);
  const bright = await measure("night-clear");
  assert.ok(bright > reference * 0.94);
  await toggle();
  const night = await measure("night-fixed");
  assert.ok(night > bright * 0.67);
  await reopen(2 * DAY + (13.5 * DAY) / 24);
  await page.waitForTimeout(650);
  assert.match(await page.locator("#weather").textContent(), /Thunder/);
  const storm = await measure("storm-fixed");
  assert.ok(storm > bright * 0.67);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
