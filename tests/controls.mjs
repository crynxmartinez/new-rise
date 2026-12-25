import { fresh } from "../src/farm.js";
import { hire } from "../src/valley.js";
import { DAY } from "../src/seasons.js";
import { checkpoint, url } from "./saved.js";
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
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });

  const start = Date.now(),
    s = fresh(start);
  s.level = 6;
  s.coins = 3000;
  s.materials = [90, 80];
  s.valley.workerTime = start;
  s.merchant.start = start - DAY / 2 - 218000;
  const house = index(52, 51);
  s.plots[house] = { building: 27 };
  hire(s, 4, house);
  s.valley.workers[4].cell = house + 1;
  s.coins = 190;
  s.animals[0].ready = start - 1;
  for (let x = 42; x <= 46; x++)
    for (let y = 46; y <= 50; y++) {
      const i = index(x, y);
      s.regrowth[i] = start + DAY;
      if (x === 42 || x === 46 || y === 46 || y === 50)
        s.plots[i] = { building: 1 };
    }
  s.plots[index(43, 47)] = { building: 4 };
  await page.addInitScript((s) => {
    const key = "new-rise.homestead.6";
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify(s));
  }, s);
  await page.goto(url);
  const snap = async (name) => {
    await page.waitForTimeout(350);
    await page.screenshot({ path: "tests/" + name + ".png" });
  };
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

  await click("crew");
  await action("worker:4");
  await snap("farmer-controls");
  await page.locator('[data-do="pickTask:farm"]').waitFor();
  await page.locator("details.more summary").click();
  await page.locator('[data-do="order:Plow:0"]').waitFor();
  await click("close");
  assert.equal((await readSave()).valley.workers[4].cell, house);
  await page.mouse.move(950, 145);
  await snap("at-home");
  await tile(44, 50);
  await action("gate:closed");
  assert.equal((await readSave()).plots[index(44, 50)].gate, "closed");
  await click("animals");
  await action("carry:0");
  await page.mouse.move(...screen(44, 48));
  await snap("carrying");
  await page.keyboard.press("Escape");
  assert.equal((await readSave()).animals[0].home, undefined);
  await click("animals");
  await action("carry:0");
  await tile(44, 50);
  assert.equal((await readSave()).animals[0].home, undefined);
  await tile(44, 48);
  assert.equal((await readSave()).animals[0].home, index(43, 47));
  await page.waitForTimeout(4000);
  const [ax, ay] = screen(44, 48),
    zoom = limits(1280, 800).start;
  await page.mouse.move(ax, ay - 44 * zoom);
  await snap("pickup-ready");
  await page.mouse.click(ax, ay - 44 * zoom);
  await snap("pickup-badge");
  assert.equal((await readSave()).goods[0], 1);
  await page.mouse.click(ax, ay - 16 * zoom);
  await page.locator('article.chosen [data-do="carry:0"]').waitFor();
  await click("close");
  await click("construct");
  await action("landCare");
  await action("protect");
  await swipe([46, 52], [49, 53]);
  assert.equal(Object.keys((await readSave()).kept).length, 8);
  await page.keyboard.press("Escape");
  await click("sell");
  await action("saplings");
  await action("sapling:34");
  await tile(46, 52);
  assert.equal((await readSave()).coins, 95);
  await tile(46, 52);
  assert.equal((await readSave()).coins, 95);
  await tile(47, 52);
  const saved = await readSave();
  assert.equal(saved.coins, 0);
  assert.equal(saved.plots[5246].building, 34);
  assert.equal(saved.plots[5247].building, 34);
  assert.ok(await page.locator("#mode").isHidden());
  await page.reload();
  await click("crew");
  await action("worker:4");
  await page.setViewportSize({ width: 390, height: 844 });
  await snap("farmer-mobile");
  assert.ok(
    await page
      .locator("#body")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  assert.deepEqual((await readSave()).kept, saved.kept);
  assert.deepEqual(errors, []);
  console.log(
    "Cottage entry, farmer tabs, people gate, pickup, cancel, fenced drop, land care, repeat planting through last coin and reload passed",
  );
} finally {
  await browser.close();
}
