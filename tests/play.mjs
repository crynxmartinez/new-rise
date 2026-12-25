import { checkpoint, url, newProfile, finishBarn } from "./saved.js";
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
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await page.goto(url + "?timedBarn");
  await page.waitForTimeout(650);
  await page.screenshot({ path: "tests/farm.png" });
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
  assert.equal((await readSave()).plots.length, 10000);
  await page.mouse.move(280, 440);
  await page.waitForTimeout(100);
  const initial = await page.locator("#tip").textContent();
  await page.keyboard.down("d");
  await page.waitForTimeout(340);
  await page.keyboard.up("d");
  await page.waitForTimeout(380);
  assert.notEqual(await page.locator("#tip").textContent(), initial);
  await click("map");
  await page.waitForTimeout(800);
  await page.screenshot({ path: "tests/perimeter.png" });
  await click("plow");
  await page.mouse.click(640, 240);
  assert.match(await page.locator("#status").textContent(), /Outside/);
  await click("focus");
  await page.waitForTimeout(850);
  await click("harvest");
  await tile(52, 47);
  assert.equal((await readSave()).produce[0], 1);
  await swipe([52, 47], [55, 47], [52, 47]);
  assert.equal((await readSave()).produce[0], 4);
  assert.match(
    await page.locator("#status").textContent(),
    /Harvested 3 tiles/,
  );
  await click("sell");
  await action("trade:0:1");
  assert.equal((await readSave()).coins, 145);
  await action("seeds");
  await page.screenshot({ path: "tests/seeds.png" });
  await action("materials");
  await page.screenshot({ path: "tests/materials.png" });
  for (let i = 0; i < 3; i++) await action("trade:0:1");
  for (let i = 0; i < 2; i++) await action("trade:1:1");
  await click("close");
  await click("home");
  await action("upgrade");
  await page.screenshot({ path: "tests/barn.png" });
  assert.match(await page.locator('[data-do="build"]').innerText(), /1 hour/i);
  await action("build");
  const pending = await readSave();
  assert.equal(pending.level, 1);
  assert.equal(await page.locator('[data-do="build"]').count(), 0);
  await page.reload();
  await click("home");
  await page.waitForSelector("[data-barn-clock]");
  await action("upgrade");
  const saved = await readSave();
  assert.equal(saved.barnUntil, pending.barnUntil);
  assert.equal(saved.coins, pending.coins);
  await page
    .locator("dialog[open]")
    .screenshot({ path: "tests/barn-timer.png" });
  await finishBarn(page, saved);
  await page.waitForSelector('[data-do="build"]');
  assert.match(await page.locator('[data-do="build"]').innerText(), /2 hours/i);
  await click("close");
  await click("plow");
  const beforePlow = (await readSave()).coins;
  await tile(52, 51);
  assert.equal((await readSave()).coins, beforePlow - 1);
  assert.deepEqual((await readSave()).plots[index(52, 51)], {});
  await click("plant");
  await page.screenshot({ path: "tests/plant.png" });
  await action("sow:0");
  await tile(52, 51);
  assert.equal((await readSave()).plots[index(52, 51)].id, 0);
  await click("place");
  await action("put:1");
  await tile(50, 52);
  assert.equal((await readSave()).plots[index(50, 52)].item, 1);
  await click("place");
  await action("put:-1");
  await tile(50, 52);
  assert.equal((await readSave()).plots[index(50, 52)], null);
  await page.reload();
  await page.waitForTimeout(200);
  assert.equal((await readSave()).level, 2);
  assert.equal((await readSave()).seeds[0], 11);
  await click("plow");
  await page.keyboard.down("Shift");
  await swipe([46, 51], [51, 51]);
  await page.keyboard.up("Shift");
  assert.equal((await readSave()).plots[index(46, 51)], null);
  await click("focus");
  await page.waitForTimeout(850);
  await swipe([46, 51], [51, 51], [51, 52], [46, 52]);
  const plowed = await readSave();
  assert.equal(plowed.coins, beforePlow - 13);
  assert.equal(
    await page.locator("#coins").textContent(),
    String(plowed.coins),
  );
  for (let u = 46; u <= 51; u++)
    for (let v = 51; v <= 52; v++)
      assert.deepEqual(plowed.plots[index(u, v)], {});
  await click("plant");
  await action("sow:0");
  await swipe([46, 51], [51, 51], [46, 51], [46, 52], [51, 52]);
  const planted = await readSave();
  assert.equal(planted.seeds[0], 0);
  for (let u = 46; u <= 51; u++)
    assert.equal(planted.plots[index(u, 51)].id, 0);
  for (let u = 46; u <= 50; u++)
    assert.equal(planted.plots[index(u, 52)].id, 0);
  assert.deepEqual(planted.plots[index(51, 52)], {});
  assert.equal(
    await page.locator("#plant").getAttribute("aria-pressed"),
    "false",
  );
  await page.reload();
  await page.waitForTimeout(300);
  assert.deepEqual((await readSave()).plots, planted.plots);
  await click("barn");
  await page.screenshot({ path: "tests/storage.png" });
  await click("close");
  await click("map");
  await page.waitForTimeout(850);
  await page.screenshot({ path: "tests/world.png" });
  await click("focus");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.reload();
  await page.waitForTimeout(500);
  await page.screenshot({ path: "tests/mobile.png" });
  await click("sell");
  await action("seeds");
  await page.screenshot({ path: "tests/shop.png" });
  await action("trade:2:1");
  assert.equal((await readSave()).seeds[2], 1);
  await click("close");
  await click("plant");
  await action("sow:2");
  await click("plant");
  assert.equal(await page.locator('[data-do="sow:0"]').count(), 0);
  assert.ok(await page.locator('[data-do="buySeed:0:1"]').isVisible());
  assert.equal(await page.locator("#body .goods").count(), 40);
  const empty = await readSave();
  if (empty.coins >= 4) {
    await action("buySeed:0:1");
    assert.equal((await readSave()).seeds[0], 1);
    assert.ok(await page.locator('[data-do="sow:0"]').isVisible());
  }
  await action("sow:1");
  await page.evaluate(() => {
    const legacy = {
      version: 1,
      level: 2,
      coins: 1200,
      seeds: [12, 8, 0, 0, 0],
      produce: [1, 2, 3, 4, 5],
      materials: [50, 50],
      items: [0, 1, 2],
      plots: Array(2500).fill(null),
    };
    legacy.plots[510] = { item: 0 };
    legacy.plots[1989] = { id: 4, planted: 100000 };
    localStorage.setItem("new-rise.homestead.1", JSON.stringify(legacy));
  });
  await newProfile(page, "?timedBarn");
  const migrated = await readSave();
  assert.equal(migrated.level, 2);
  assert.deepEqual(migrated.plots[index(35, 35)], { item: 0 });
  assert.deepEqual(migrated.plots[index(64, 64)], { id: 4, planted: 100000 });
  await click("home");
  await page.screenshot({ path: "tests/inventory.png" });
  await action("upgrade");
  assert.match(await page.locator('[data-do="build"]').innerText(), /2 hours/i);
  await action("build");
  const active = await readSave();
  assert.equal(active.level, 2);
  await finishBarn(page, active);
  await click("close");
  assert.match(await page.locator("#level").textContent(), /40 × 40/);
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("new-rise.homestead.1")).level,
    ),
    2,
  );
  await click("home");
  await action("sow:0");
  assert.equal(
    await page.locator("#plant").getAttribute("aria-pressed"),
    "true",
  );
  assert.deepEqual(errors, []);
  console.log("Farm interactions passed");
} finally {
  await browser.close();
}
