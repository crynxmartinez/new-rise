import { checkpoint, url } from "./saved.js";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { ground, limits } from "../src/world.js";
import { barn } from "../src/farm.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 12000,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await page.goto(url);
  await page.waitForTimeout(650);
  await page.screenshot({ path: "tests/pasture.png" });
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
  const s = await readSave();
  assert.equal(s.animals.length, 5);
  const start = s.merchant.start;
  await page.clock.setFixedTime(new Date(start + 28000));
  await page.waitForTimeout(1200);
  await click("plow");
  await page.screenshot({ path: "tests/milo-plow.png" });
  await click("plow");
  await click("animals");
  await page.screenshot({ path: "tests/animals.png" });
  await action("care:0");
  assert.equal((await readSave()).goods[0], 1);
  await action("bell");
  await page.waitForTimeout(4000);
  await page.screenshot({ path: "tests/bell.png" });
  await click("harvest");
  await tile(52, 48);
  await click("harvest");
  await click("animals");
  await action("care:2");
  assert.equal((await readSave()).animals[2].fed, true);
  await click("close");
  await click("sell");
  await action("adopt");
  await action("adoptPet:0");
  assert.equal((await readSave()).animals.length, 6);
  await click("close");
  await page.clock.setFixedTime(new Date(start + 55000));
  await page.waitForTimeout(300);
  await click("animals");
  await action("care:2");
  await action("care:3");
  assert.deepEqual((await readSave()).goods, [1, 1, 1, ...Array(6).fill(0)]);
  await action("find:2");
  await page.waitForTimeout(800);
  await page.screenshot({ path: "tests/cow.png" });
  await click("sell");
  await page.screenshot({ path: "tests/animalmarket.png" });
  await action("goods:0:1");
  await action("goods:1:1");
  await action("goods:2:1");
  assert.equal((await readSave()).coins, 139);
  await page.reload();
  await page.waitForTimeout(500);
  assert.equal((await readSave()).animals.length, 6);
  await page.setViewportSize({ width: 390, height: 844 });
  await click("animals");
  await page.screenshot({ path: "tests/herd-mobile.png" });
  assert.ok(
    await page
      .locator("#body")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Animal panel, bell, market, feeding, buying, collection and persistence passed",
  );
} finally {
  await browser.close();
}
