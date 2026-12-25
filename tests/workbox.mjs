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

  const a = index(44, 48),
    b = index(47, 55);
  const draw = async () => {
    await page.keyboard.down("Control");
    await page.mouse.move(...screen(a));
    await page.mouse.down();
    await page.keyboard.up("Control");
    await page.mouse.move(...screen(b), { steps: 5 });
  };
  await click("crew");
  await cmd("worker:2");
  await page.locator("details.more summary").click();
  await cmd("order:Mine:0");
  await draw();
  await page.locator("#mode").filter({ hasText: "Mine × 2" }).waitFor();
  await page.keyboard.press("Escape");
  await page.mouse.up();
  assert.equal((await read()).valley.workers[2].queue.length, 0);
  await click("crew");
  await cmd("worker:2");
  await page.locator("details.more summary").click();
  await cmd("order:Mine:0");
  await draw();
  await page.mouse.move(...screen(index(46, 50)));
  await page.locator("#mode").filter({ hasText: "Mine × 1" }).waitFor();
  await page.mouse.move(...screen(b));
  await page.mouse.up();
  await page.keyboard.press("Escape");
  assert.deepEqual(
    (await read()).valley.workers[2].queue.map((j) => j.i),
    [index(45, 49), index(46, 54)],
  );
  await page.reload();
  for (
    let i = 0;
    i < 40 && !(await read()).valley.workers[2].queue[0]?.done;
    i++
  )
    await page.waitForTimeout(250);
  assert.ok((await read()).valley.workers[2].queue[0]?.done);
  assert.equal((await read()).valley.workers[2].queue.length, 2);
  await click("crew");
  await cmd("worker:3");
  await page.locator("details.more summary").click();
  await cmd("order:Feed:box");
  assert.match(await page.locator("#mode").textContent(), /Feed/);
  await page.keyboard.press("Escape");
  await click("crew");
  await cmd("worker:0");
  await page.locator("details.more summary").click();
  await cmd("order:Plow:0");
  await page.keyboard.down("Control");
  await page.mouse.move(...screen(index(46, 52)));
  await page.mouse.down();
  await page.keyboard.up("Control");
  await page.mouse.move(...screen(index(48, 53)), { steps: 6 });
  await page.mouse.up();
  assert.equal((await read()).valley.workers[0].queue.length, 6);
  assert.deepEqual(errors, []);
  console.log(
    "Opera GX worker box preview, cancel, resize, mining reload, rancher and plowing passed",
  );
} finally {
  await browser.close();
}
