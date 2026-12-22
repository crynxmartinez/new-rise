import { checkpoint, url, newProfile } from "./saved.js";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { ground, limits } from "../src/world.js";
import { barn, index } from "../src/farm.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 26000,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(8500);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await page.clock.setFixedTime(new Date());
  await page.goto(url);
  await page.waitForTimeout(650);
  await page.screenshot({ path: "tests/unbuilt.png" });
  const click = (id) => page.locator("#" + id).click();
  const action = (id) =>
    page
      .locator('[data-do="' + id + '"]')
      .first()
      .click();
  const readSave = () => checkpoint(page);
  const screen = (u, v) => {
    const p = ground(u + 0.5, v + 0.5),
      z = limits(1280, 800).start;
    return [640 + (p.x - barn.x - 35) * z, 400 + (p.y - barn.y + 32) * z];
  };
  const tile = (u, v) => page.mouse.click(...screen(u, v));
  async function swipe(...points) {
    await page.mouse.move(...screen(...points[0]));
    await page.mouse.down();
    for (const point of points.slice(1))
      await page.mouse.move(...screen(...point));
    await page.mouse.up();
  }

  let now = Date.now();
  await page.clock.setFixedTime(new Date(now));
  async function clearSite() {
    await action("startClear");
    now += 16000;
    await page.clock.setFixedTime(new Date(now));
    await page.waitForTimeout(500);
    if ((await readSave()).plots.some((p) => p?.until))
      await page.screenshot({ path: "tests/building.png" });
    now += 15000;
    await page.clock.setFixedTime(new Date(now));
    await page.waitForTimeout(700);
    assert.deepEqual((await readSave()).clearing, {});
  }
  await click("construct");
  await page.screenshot({ path: "tests/yard-menu.png" });
  await action("yard:4");
  await page.mouse.move(...screen(44, 48));
  await page.waitForTimeout(450);
  await page.screenshot({ path: "tests/yard-preview.png" });
  await tile(44, 48);
  await page.screenshot({ path: "tests/clear-site.png" });
  assert.equal((await readSave()).plots[index(43, 47)], null);
  await clearSite();
  await tile(43, 47);
  await page.screenshot({ path: "tests/coop.png" });
  assert.equal((await readSave()).animals[0].home, index(43, 47));
  const gate = (await readSave()).plots.findIndex((p) => p?.gate);
  assert.ok(gate >= 0);
  await action("house:0");
  assert.equal((await readSave()).animals[0].home, undefined);
  await action("house:0");
  await action("doors");
  assert.equal((await readSave()).plots[gate].gate, "open");
  await tile(43, 47);
  await action("doors");
  assert.equal((await readSave()).plots[gate].gate, "closed");
  await click("construct");
  await action("yard:5");
  await tile(52, 44);
  await clearSite();
  await tile(51, 43);
  await click("close");
  await page.mouse.move(35, 40);
  await page.waitForTimeout(1650);
  await page.screenshot({ path: "tests/yards.png" });
  let saved = await readSave();
  assert.equal(saved.animals[2].home, index(51, 43));
  assert.equal(saved.plots.filter((p) => p?.building === 1).length, 32);
  await tile(gate % 100, Math.floor(gate / 100));
  await action("gate:open");
  assert.equal((await readSave()).plots[gate].gate, "open");
  await tile(gate % 100, Math.floor(gate / 100));
  await action("gate:closed");
  await page.reload();
  await page.waitForTimeout(500);
  assert.equal((await readSave()).plots[gate].gate, "closed");
  await page.clock.setFixedTime(new Date(saved.merchant.start + 130000));
  await tile(51, 43);
  await action("basket");
  assert.deepEqual((await readSave()).goods, [0, 1, 2, ...Array(6).fill(0)]);
  await page.setViewportSize({ width: 390, height: 844 });
  await click("construct");
  await page.screenshot({ path: "tests/mobile-yard.png" });
  assert.ok(
    await page
      .locator("#body")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await page.setViewportSize({ width: 1280, height: 800 });
  await newProfile(page);
  await click("construct");
  await action("design:1");
  await swipe([42, 46], [46, 50]);
  now = saved.merchant.start + 130000;
  await clearSite();
  saved = await readSave();
  assert.equal(saved.plots.filter((p) => p?.building === 1).length, 16);
  assert.equal(saved.plots[gate].gate, "closed");
  assert.deepEqual(errors, []);
  console.log(
    "Starter yards, assignments, gates, collection, reloading, mobile layout and custom drag fences passed",
  );
} finally {
  await browser.close();
}
