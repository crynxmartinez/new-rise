import { checkpoint, url } from "./saved.js";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { fresh, index, center, barn } from "../src/farm.js";
import { hire } from "../src/valley.js";
import { limits } from "../src/world.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 40000,
});
try {
  let s = fresh();
  s.level = 4;
  s.coins = 4000;
  s.materials = [100, 100];
  for (let k = 0; k < 5; k++) hire(s, k);
  s.plots[index(52, 51)] = { building: 27 };
  s.plots[index(54, 51)] = { building: 11 };
  s.goods[0] = 8;
  s.valley.stock[0] = 6;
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
  const waitFor = async (fn) => {
    for (let j = 0; j < 60; j++) {
      if (fn(await read())) return;
      await page.waitForTimeout(240);
    }
    throw Error(
      "worker timed out " + JSON.stringify((await read()).valley.workers[0]),
    );
  };
  await click("crew");
  await cmd("worker:0");
  await page.locator("details.more summary").click();
  await cmd("order:Plow:0");
  const i = index(48, 51);
  await tile(i);
  await waitFor((s) => s.plots[i] && s.valley.workers[0].cell === i);
  await tile(index(46, 52));
  await waitFor(
    (s) => s.plots[index(46, 52)] && s.valley.workers[0].cell === index(46, 52),
  );
  await page.keyboard.press("Escape");
  await tile(index(52, 51));
  await snap("cottage");
  await cmd("residence:hire");
  await cmd("resident:5");
  assert.equal((await read()).valley.workers[5].home, index(52, 51));
  await click("close");
  await tile(index(54, 51));
  await cmd("machine");
  await snap("automatic");
  assert.equal((await read()).plots[index(54, 51)].auto.reserve, 0);
  await click("close");
  await click("settings");
  await cmd("farmTools");
  await cmd("zones");
  await snap("zones");
  await cmd("draw:0");
  const a = index(50, 52),
    b = index(52, 53);
  await page.mouse.move(...screen(a));
  await page.mouse.down();
  await page.mouse.move(...screen(b), { steps: 5 });
  await page.mouse.up();
  await cmd("cropFor:0");
  await cmd("assignZone:0");
  const zone = (await read()).valley.zones[0];
  assert.equal(zone.a, a);
  assert.equal(zone.b, b);
  await snap("assigned");
  await click("close");
  await page.mouse.move(640, 40);
  await snap("working");
  await waitFor((s) => s.plots[a]?.id === 0);
  await click("crew");
  await cmd("worker:0");
  await page.locator("details.more summary").click();
  await cmd("train:tools");
  await cmd("train:pack");
  await cmd("stopTask");
  await snap("routine");
  await page.reload();
  await page.waitForTimeout(500);
  const end = await read();
  assert.equal(end.valley.workers[0].tools, 1);
  assert.equal(end.valley.workers[0].pack, 1);
  assert.equal(end.valley.workers[0].on, false);
  assert.equal(end.valley.workers[5].home, index(52, 51));
  assert.deepEqual(errors, []);
  console.log(
    "Exact tile plowing, cottage hire, automation, drag zoning, planting, training and pause/reload passed",
  );
} finally {
  await browser.close();
}
