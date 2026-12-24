import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { checkpoint, url } from "./saved.js";
import { services } from "./networks.js";
import { supply } from "./supplied.js";
import { fresh, index, crops, construct, valid } from "../src/farm.js";
import * as plant from "../src/plantlist.js";

const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 40000,
});
const shot = (page, name) =>
  page.screenshot({ path: "tests/plants-" + name + ".png" });
const key = "new-rise.homestead.6";
// One ripe tile of every later crop, one ripe tree of every new kind and a
// juice press with fruit waiting.
function garden() {
  const now = Date.now(),
    s = fresh(now);
  s.level = 9;
  s.coins = 9000;
  s.materials = [100, 100];
  for (let j = 0; j < 10000; j++) s.regrowth[j] = now + 1e9;
  for (let id = plant.RADISH; id < crops.length; id++) {
    const k = id - plant.RADISH;
    s.plots[index(52 + (k % 6), 47 + Math.floor(k / 6))] = {
      id,
      planted: now - 1e6,
    };
  }
  plant.newTrees.forEach((tree, k) => {
    s.plots[index(44 + (k % 5), 53 + 2 * Math.floor(k / 5))] = {
      building: tree.building,
      planted: now,
      fruit: now - 1000,
      picked: true,
    };
  });
  supply(s, 40);
  const press = index(46, 44);
  assert.equal(construct(s, press, 75, false, now), "");
  delete s.plots[press].until;
  services(s, press);
  s.valley.stock[36] = 3;
  assert.ok(valid(s));
  return { s, press };
}
try {
  const { s, press } = garden();
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(10000);
  await page.addInitScript(
    ([key, s]) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(s));
    },
    [key, s],
  );
  await page.goto(url);
  const action = (id) => page.locator('[data-do="' + id + '"]').first();
  await page.waitForTimeout(1500);
  await shot(page, "farm");

  await page.click("#plant");
  assert.deepEqual(
    await page.locator("#body .crop-group").allTextContents(),
    plant.cropGroups,
  );
  assert.equal(await page.locator("#body .goods").count(), crops.length);
  await shot(page, "seeds");
  await action("buySeed:" + plant.WATERMELON + ":1").click();
  assert.equal((await checkpoint(page)).seeds[plant.WATERMELON], 1);
  await action("saplings").click();
  assert.equal(await page.locator("#body .goods").count(), plant.trees.length);
  await action("sapling:92").scrollIntoViewIfNeeded();
  await shot(page, "trees");
  await page.click("#close");

  await page.click("#construct");
  await action("directory").click();
  await action("manageSite:" + press).click();
  const oil = page.locator("#body", { hasText: "Olive oil" });
  await oil.waitFor();
  await shot(page, "press");
  await page.click("#close");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.click("#plant");
  await page.waitForTimeout(300);
  assert.ok(
    await page
      .locator("dialog[open]")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  );
  await shot(page, "phone");
  await page.click("#close");
  await page.reload();
  const saved = await checkpoint(page);
  assert.ok(valid(saved));
  assert.equal(saved.seeds.length, plant.MAX_CROPS);
  assert.equal(
    saved.plots.filter((p) => p?.building >= 83).length,
    plant.newTrees.length,
  );
  assert.deepEqual(errors, []);
  console.log(
    "New crops and trees shown, bought, pressed, saved and reloaded.",
  );
} finally {
  await browser.close();
}
