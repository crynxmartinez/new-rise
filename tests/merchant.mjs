import { tripInfo } from "../src/merchant.js";
import { checkpoint, url } from "./saved.js";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { ground, limits } from "../src/world.js";
import { barn, index } from "../src/farm.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 40000,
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
  // Install the test clock before starting the animation loop.
  await page.clock.setFixedTime(Date.now());
  await page.goto(url);
  await page.waitForTimeout(650);
  await page.screenshot({ path: "tests/first.png" });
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

  const visitStart = (await readSave()).merchant.start;
  async function at(phase) {
    await page.clock.setFixedTime(new Date(visitStart + phase));
    await page.waitForTimeout(360);
  }
  await at(5900);
  await page.screenshot({ path: "tests/approach.png" });
  await at(16000);
  await page.waitForTimeout(2300);
  await page.screenshot({ path: "tests/cart.png" });
  await page.mouse.click(421, 508);
  assert.equal(
    await page.locator("#title").textContent(),
    "Milo’s traveling shop",
  );
  await page.screenshot({ path: "tests/merchant.png" });
  await action("barter:0:0");
  await action("barter:1:0");
  assert.equal((await readSave()).seeds[5], 3);
  assert.equal((await readSave()).items[3], 1);
  await click("close");
  await click("harvest");
  await swipe([52, 47], [55, 47]);
  await click("trader");
  await action("barter:2:0");
  assert.equal((await readSave()).coins, 97);
  await page.reload();
  await page.waitForTimeout(380);
  await click("trader");
  assert.equal(await page.locator('[data-do="barter:0:0"]').isDisabled(), true);
  await action("watch");
  await page.waitForTimeout(300);
  await page.clock.setFixedTime(new Date(visitStart + 24500));
  await page.waitForTimeout(450);
  await page.screenshot({ path: "tests/replay.png" });
  await at(33000);
  await click("plant");
  await action("sow:5");
  await click("focus");
  await page.waitForTimeout(750);
  await tile(52, 49);
  assert.equal((await readSave()).plots[index(52, 49)].id, 5);
  await click("place");
  await action("put:3");
  await tile(52, 51);
  assert.equal((await readSave()).plots[index(52, 51)].item, 3);
  await at(194000);
  await page.screenshot({ path: "tests/departure.png" });
  await at(220000);
  await click("trader");
  assert.ok(await page.locator('[data-do="barter:0:1"]').isDisabled());
  const farm = await readSave(),
    firstTrip = tripInfo(farm, 1);
  await at(firstTrip.arrival + 15000);
  assert.ok(await page.locator('[data-do="barter:0:1"]').isEnabled());
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({ path: "tests/mobilecart.png" });
  await page.setViewportSize({ width: 1280, height: 800 });
  const special = firstTrip.ivy ? firstTrip : tripInfo(farm, 2);
  await at(special.arrival + 16000);
  assert.equal(await page.locator("#guest").textContent(), "Ivy");
  assert.equal(await page.locator("#title").textContent(), "Ivy’s caravan");
  await action("ivy:" + special.visit);
  assert.equal((await readSave()).valley.stock[8], 1);
  await click("close");
  await page.screenshot({ path: "tests/ivy.png" });
  assert.deepEqual(errors, []);
  console.log(
    "Merchant arrival, stock, replay, extras, departure and return passed",
  );
} finally {
  await browser.close();
}
