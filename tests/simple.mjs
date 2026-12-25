import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fresh, index, center, barn, valid } from "../src/farm.js";
import { limits } from "../src/world.js";
import { url, checkpoint } from "./saved.js";
const now = Date.now(),
  s = fresh(now);
s.level = 5;
s.coins = 5000;
s.materials = [100, 100];
s.produce[0] = 1200;
s.seeds[1] = 20;
s.valley.workerTime = now;
const dairy = index(54, 51);
s.plots[dairy] = { building: 12 };
s.goods[1] = 8;
assert.ok(valid(s));
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 40000,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e.message);
    errors.push(e.message);
  });
  await page.addInitScript((s) => {
    const key = "new-rise.homestead.6";
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify(s));
  }, s);
  await page.goto(url);
  await page.waitForSelector("main:not([hidden]):not([inert])");
  const read = () => checkpoint(page),
    click = (id) => page.locator("#" + id).click(),
    act = (id) =>
      page
        .locator('dialog[open] [data-do="' + id + '"]')
        .first()
        .click(),
    body = () => page.locator("#body").innerText();
  const screen = (i) => {
    const p = center(i),
      z = limits(1280, 800).start;
    return [640 + (p.x - barn.x - 35) * z, 400 + (p.y - barn.y + 32) * z];
  };
  // Hire someone, choose a task, draw a box, and they start by themselves.
  await click("crew");
  await act("hireWorker");
  await page.locator('[data-do^="hirePerson:"]').first().click();
  let save = await read();
  const [k] = Object.keys(save.valley.workers);
  assert.ok(k, "nobody was hired");
  await click("close");
  await click("crew");
  assert.match(await body(), /No task yet/);
  await act("worker:" + k);
  await act("pickTask:farm");
  await page.locator('select[data-do="taskCrop"]').selectOption("1");
  await act("drawTask");
  const a = index(46, 51),
    b = index(48, 52);
  await page.mouse.move(...screen(a));
  await page.mouse.down();
  await page.mouse.move(...screen(b), { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  save = await read();
  const zone = save.valley.zones.find(
    (z) => z.id === save.valley.workers[k].zone,
  );
  assert.deepEqual([zone.a, zone.b, zone.crop], [a, b, 1]);
  assert.equal(save.valley.workers[k].on, true);
  for (let n = 0; n < 60 && !save.plots[a]; n++) {
    await page.waitForTimeout(500);
    save = await read();
  }
  assert.ok(save.plots[a], "the worker never started");
  // Give the same person another task.
  if (!(await page.isVisible("dialog[open]"))) await click("crew");
  if (await page.locator('[data-do="worker:' + k + '"]').count())
    await act("worker:" + k);
  await act("pickTask:animals");
  await page.mouse.move(...screen(a));
  await page.mouse.down();
  await page.mouse.move(...screen(b), { steps: 6 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  save = await read();
  assert.equal(save.valley.workers[k].role, 3);
  assert.deepEqual(
    save.valley.zones.map((z) => z.kind),
    [3],
  );
  console.log("Hire, task, drawn area, working and changing task passed");
  // A building makes and upgrades by itself with two switches.
  if (await page.isVisible("#close")) await click("close");
  await page.mouse.click(...screen(dairy));
  assert.doesNotMatch(await body(), /Target|Reserve/i);
  await act("machine");
  await act("autoUpgrade");
  save = await read();
  assert.ok(save.plots[dairy].auto);
  assert.ok(save.plots[dairy].grow > 1 || save.plots[dairy].finish);
  await click("close");
  // Auto sell belongs to the barn, and keeps what the rule says.
  await click("barn");
  assert.doesNotMatch(await body(), /Export|Import|contract/i);
  await act("autoSell");
  await act("sellNightly");
  await act("sellAdd");
  await act("sellNow");
  save = await read();
  assert.equal(save.valley.autoSell.on, true);
  assert.equal(save.produce[0], 1000);
  await click("close");
  // Quests are only quests, and Settings holds the backups.
  await page.setViewportSize({ width: 390, height: 844 });
  await click("quests");
  assert.equal(await page.locator("dialog[open] [role=tab]").count(), 0);
  await click("close");
  await click("farmMenu");
  await click("settings");
  assert.match(await body(), /Export farm/);
  await click("close");
  await page.setViewportSize({ width: 1280, height: 800 });
  await click("sell");
  await act("adopt");
  await act("adoptPet:0");
  assert.equal((await read()).animals.length, s.animals.length + 1);
  await page.reload();
  await page.waitForSelector("main:not([hidden]):not([inert])");
  save = await read();
  assert.equal(save.valley.autoSell.on, true);
  assert.equal(save.valley.workers[k].role, 3);
  assert.deepEqual(errors, []);
  console.log("Switches, auto sell, quests, settings and market passed");
} finally {
  await browser.close();
}
