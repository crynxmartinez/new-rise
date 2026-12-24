import { checkpoint, url } from "./saved.js";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { fresh, index, center, barn } from "../src/farm.js";

import { hire } from "../src/valley.js";
import { createZone, assignZone } from "../src/routines.js";
import { limits } from "../src/world.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 40000,
});
try {
  let s = fresh();

  const now = Date.now();
  s.level = 6;
  s.coins = 5000;
  s.valley.workerTime = now;
  const trees = [33, 34, 35, 36, 37, 38];
  trees.forEach(
    (building, k) =>
      (s.plots[index(46 + k, 53)] = { building, fruit: now - 1000 }),
  );
  for (let k = 0; k < 12; k++)
    s.plots[index(52 + (k % 4), 47 + Math.floor(k / 4))] = {
      id: 11 + k,
      planted: now - 250000,
    };
  s.plots[index(47, 52)] = { item: 2 };
  s.plots[index(46, 51)] = {};
  s.plots[index(53, 52)] = { building: 33, fruit: now };
  hire(s, 0);

  assignZone(s, 0, createZone(s, 5, index(53, 52), index(53, 52)));
  const key = "new-rise.homestead.6";
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  page.setDefaultTimeout(12000);
  await page.addInitScript(
    ([s, k]) => {
      if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(s));
    },
    [s, key],
  );
  await page.goto(url);
  const read = () => checkpoint(page, key),
    click = (id) => page.locator("#" + id).click(),
    cmd = (v) =>
      page
        .locator('[data-do="' + v + '"]')
        .first()
        .click();
  const screen = (i) => {
    let p = center(i),
      z = limits(1280, 800).start;
    return [640 + (p.x - barn.x - 35) * z, 400 + (p.y - barn.y + 32) * z];
  };
  const tile = (i) => page.mouse.click(...screen(i));
  const snap = async (name) => {
    await page.waitForTimeout(400);
    await page.screenshot({ path: "tests/" + name + ".png" });
  };

  await click("plant");
  await cmd("saplings");
  await snap("saplings");
  const beforeTrees = (await read()).coins;
  await cmd("sapling:34");
  await tile(index(46, 52));
  assert.equal((await read()).plots[index(46, 52)].building, 34);
  await tile(index(46, 52)); // An occupied tile must not incur a second charge.
  await tile(index(48, 52));
  const orchard = await read();
  assert.equal(orchard.plots[index(48, 52)].building, 34);
  assert.equal(orchard.coins, beforeTrees - 190);
  await page.keyboard.press("Escape");
  await page.mouse.move(1030, 580);
  await page.waitForTimeout(2300);
  await snap("orchard");
  await tile(index(46, 52));
  await cmd("shift");
  await tile(index(45, 52));
  assert.equal((await read()).plots[index(45, 52)].building, 34);
  await page.keyboard.press("Escape");
  await tile(index(46, 53));
  await cmd("pickFruit");
  await click("close");

  for (let j = 0; j < 30 && (await read()).valley.stock[5] < 2; j++)
    await page.waitForTimeout(300);
  assert.equal((await read()).valley.stock[5], 2);
  assert.ok((await read()).valley.workers[0].xp >= 1);
  await click("harvest");
  await page.mouse.move(...screen(index(47, 53)));
  await page.mouse.down();
  await page.mouse.move(...screen(index(51, 53)), { steps: 16 });
  await page.mouse.up();
  assert.deepEqual((await read()).valley.stock.slice(13, 18), [1, 1, 1, 1, 1]);
  // Use the tile-grid modifier to select this exact 4 × 3 field.
  await page.keyboard.down("Control");
  await page.keyboard.down("Alt");
  await page.mouse.move(...screen(index(52, 47)));
  await page.mouse.down();
  await page.mouse.move(...screen(index(55, 49)), { steps: 5 });
  await page.mouse.up();
  await page.keyboard.up("Alt");
  await page.keyboard.up("Control");
  assert.deepEqual((await read()).produce.slice(11, 23), Array(12).fill(1));
  await page.keyboard.press("Escape");
  await click("plant");
  await cmd("seeds");
  await cmd("trade:13:1");
  await click("close");
  await click("plant");
  await cmd("sow:13");
  await tile(index(46, 51));
  assert.equal((await read()).plots[index(46, 51)].id, 13);
  await page.reload();
  await click("sell");
  await cmd("product:13:1");
  assert.equal((await read()).valley.stock[13], 0);
  const frames = await page.evaluate(async () => {
    const { drawBuilding, drawField } = await import("/src/sprites.js");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 180;
    const g = canvas.getContext("2d");
    g.translate(90, 100);
    const unique = (draw) =>
      new Set(
        [0, 30000, 70000, 95000, 120000, 120500].map((now) => {
          g.clearRect(-90, -100, 180, 180);
          draw(now);
          return canvas.toDataURL();
        }),
      ).size;
    return [
      unique((n) =>
        drawBuilding(
          g,
          { game: {} },
          { building: 33, fruit: 600000 },
          2,
          (n * 5) / 1000,
          n * 5,
        ),
      ),
      unique((n) => drawField(g, { id: 18, planted: 0 }, 0, 0, 1, n / 1000, n)),
    ];
  });
  assert.deepEqual(frames, [6, 6]);
  assert.deepEqual(errors, []);
  console.log(
    "Opera GX sapling placement, move, pick, drag, seed shop, planting, reload, sale and animation frames passed",
  );
} finally {
  await browser.close();
}
