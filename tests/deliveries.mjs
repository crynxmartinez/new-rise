import { checkpoint, url } from "./saved.js";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { ground, limits } from "../src/world.js";
import { barn, index } from "../src/farm.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 12000,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(4000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await page.goto(url);
  await page.waitForTimeout(650);
  await page.screenshot({ path: "tests/homestead.png" });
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

  const original = await readSave();
  assert.equal(original.mailbox, index(47, 50));
  await swipe([47, 50], [52, 47]);
  assert.equal((await readSave()).mailbox, original.mailbox);
  await swipe([47, 50], [46, 51]);
  assert.equal((await readSave()).mailbox, index(46, 51));
  await tile(46, 51);
  assert.match(await page.locator("#title").textContent(), /^Delivery orders/);
  await action("relocate");
  await tile(52, 47);
  assert.equal((await readSave()).mailbox, index(46, 51));
  await tile(48, 52);
  assert.equal((await readSave()).mailbox, index(48, 52));
  await click("harvest");
  await swipe([52, 47], [55, 47]);
  assert.equal((await readSave()).produce[0], 4);
  await page.reload();
  await page.waitForTimeout(400);
  await tile(48, 52);
  await page.screenshot({ path: "tests/orders.png" });
  await action("deliver:0:0");
  const delivered = await readSave();
  assert.equal(delivered.coins, 176);
  assert.equal(delivered.produce[0], 1);
  assert.equal(delivered.xp, 12);
  await action("skip:1:1");
  await click("close");
  const now = Date.now();
  await page.clock.setFixedTime(new Date(now));
  await tile(44, 46);
  await page.screenshot({ path: "tests/chop.png" });
  assert.equal((await readSave()).coins, 176);
  await action("startClear");
  await tile(44, 46);
  assert.equal((await readSave()).coins, 173);
  for (const [x, y] of [
    [45, 49],
    [51, 47],
  ]) {
    await tile(x, y);
    await action("startClear");
  }
  assert.equal((await readSave()).coins, 163);
  assert.deepEqual((await readSave()).materials, [0, 0]);
  await page.clock.setFixedTime(new Date(now + 6000));
  await page.reload();
  await page.mouse.move(35, 40);
  await page.waitForTimeout(550);
  assert.equal(Object.keys((await readSave()).clearing).length, 3);
  await page.screenshot({ path: "tests/clearing.png" });
  await page.clock.setFixedTime(new Date(now + 10000));
  await page.waitForTimeout(650);
  assert.deepEqual((await readSave()).materials, [2, 0]);
  await page.clock.setFixedTime(new Date(now + 15000));
  await page.waitForTimeout(650);
  assert.deepEqual((await readSave()).materials, [2, 4]);
  await click("construct");
  await page.screenshot({ path: "tests/construction.png" });
  await action("design:2");
  await tile(51, 51);
  assert.equal((await readSave()).plots[index(51, 51)].building, 2);
  await page.clock.setFixedTime(new Date(now + 28000));
  await page.waitForTimeout(600);
  await tile(51, 51);
  await action("remove");
  assert.deepEqual((await readSave()).materials, [2, 4]);
  await click("construct");
  await action("design:1");
  await page.keyboard.press("r");
  await tile(50, 53);
  assert.equal((await readSave()).plots[index(50, 53)].rotated, true);
  await page.reload();
  await page.waitForTimeout(250);
  assert.equal((await readSave()).mailbox, index(48, 52));
  assert.equal((await readSave()).delivered, 1);
  await page.setViewportSize({ width: 390, height: 844 });
  await click("mail");
  await page.screenshot({ path: "tests/mobileorders.png" });
  assert.ok(
    await page
      .locator("#body")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await click("close");
  await click("construct");
  await page.screenshot({ path: "tests/mobilebuild.png" });
  assert.deepEqual(errors, []);
  console.log("Mailbox, relocation, gathering and construction passed");
} finally {
  await browser.close();
}
