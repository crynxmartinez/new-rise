import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { fresh, center, barn, index } from "../src/farm.js";
import { hire, startProject, updateValley } from "../src/valley.js";
import { createZone } from "../src/routines.js";
import { limits } from "../src/world.js";
import { url, checkpoint } from "./saved.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 40000,
});
try {
  const start = Date.now(),
    s = fresh(start);
  s.level = 8;
  s.materials = [100, 100];
  s.coins = 5000;
  s.produce[1] = 14;
  for (let i = 4000; i < 6000; i++) s.regrowth[i] = start + 500000;
  hire(s, 0);
  hire(s, 3);
  s.valley.paused = true;
  createZone(s, 0, index(42, 48), index(43, 49), 1);
  createZone(s, 0, index(43, 46), index(44, 47), 0);
  const pen = index(54, 52);
  assert.equal(
    startProject(s, { i: pen, id: 4, yard: true }, start - 50000),
    "",
  );
  updateValley(s, start);
  for (const a of s.animals) delete a.home;
  const page = await browser.newPage({
    viewport: { width: 1280, height: 850 },
  });
  page.setDefaultTimeout(6500);
  const errors = [];
  page.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  await page.addInitScript((s) => {
    const key = "new-rise.homestead.6";
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify(s));
  }, s);
  await page.clock.setFixedTime(new Date(start));
  await page.goto(url);
  const click = (id) => page.locator("#" + id).click(),
    act = (id) =>
      page
        .locator('dialog[open] [data-do="' + id + '"]')
        .first()
        .click();
  const screen = (i) => {
    const p = center(i),
      z = limits(1280, 850).start;
    return [640 + (p.x - barn.x - 35) * z, 425 + (p.y - barn.y + 32) * z];
  };
  const drag = async (a, b) => {
    await page.mouse.move(...screen(a));
    await page.mouse.down();
    await page.mouse.move(...screen(b), { steps: 6 });
    await page.mouse.up();
  };
  const snap = async (name) => {
    await page.mouse.move(5, 5);
    await page.screenshot({ path: "tests/quality-" + name + ".png" });
  };
  const farm = () => checkpoint(page);
  await click("quests");
  await act("farmTools");
  await snap("farmTools");
  await act("automation");
  await act("toggleHelp");
  await act("toggleRefill");
  await page.fill("#goldFloor", "100");
  await act("setFloor");
  await act("schedule:0");
  await act("attach:1");
  await act("attach:2");
  await act("earlier:2");
  await act("jobDefault:2");
  assert.equal((await farm()).valley.workers[0].zone, 2);
  await act("automation");
  await act("farmTools");
  await act("shopping");
  await page.fill('[data-key="seeds-0"]', "3");
  await act("favorite:seeds-0");
  await act("category:materials");
  await page.fill('[data-key="materials-1"]', "2");
  await snap("cart");
  const before = await farm();
  await act("checkout");
  assert.equal((await farm()).coins, before.coins - 32);
  await act("minimum");
  await page.fill('[data-key="1"]', "8");
  assert.equal((await farm()).valley.minimum, undefined);
  await act("saveMinimum");
  assert.equal((await farm()).valley.minimum[1], 8);
  await act("surplus");
  await page.fill('[data-key="produce-1"]', "10");
  page.once("dialog", (d) => d.accept());
  await act("sellExtra");
  assert.equal((await farm()).produce[1], 10);
  await act("accounts");
  await snap("profit");
  await click("close");
  console.log(
    "Schedules, priority, automation, mixed cart, reservations and sale passed",
  );
  await click("animals");
  await act("herdDesk");
  page.once("dialog", (d) => d.accept("Feathers"));
  await act("renamePet:0");
  await page.selectOption('[data-herd="species"]', "0");
  await act("markPets");
  await snap("herd");
  await act("moveGroup:" + (pen - 101));
  assert.equal((await farm()).animals[0].home, pen - 101);
  await click("close");
  await page.keyboard.press("/");
  await page.fill("#farmSearch", "Feathers");
  assert.ok(
    (await page.locator("#foundItems").innerText()).includes("Chicken"),
  );
  await click("close");
  await page.keyboard.press("h");
  assert.ok(await page.isHidden("#quests"));
  await page.keyboard.press("h");
  await page.keyboard.press("Control+1");
  assert.ok((await farm()).valley.views[1]);
  console.log("Herd move, rename, search, HUD and camera passed");
  const i = index(47, 51);
  await click("plow");
  await page.keyboard.down("Alt");
  await drag(i, i + 100);
  await page.keyboard.up("Alt");
  await snap("box");
  await act("confirmLayout");
  assert.deepEqual((await farm()).plots[i], {});
  await page.keyboard.press("Control+z");
  assert.equal((await farm()).plots[i], null);
  await page.keyboard.press("Control+y");
  assert.deepEqual((await farm()).plots[i], {});
  await click("plow");
  if (!(await page.isVisible("#fieldBox"))) await click("plow");
  await click("fieldBox");
  await drag(i + 1, i + 2);
  await act("cancelReview");
  await page.keyboard.press("Escape");
  assert.equal((await farm()).plots[i + 1], null);
  await click("quests");
  await act("farmTools");
  await act("layouts");
  await act("draftDesign:0");
  await page.mouse.click(...screen(i + 1));
  await click("reviewDraft");
  await act("confirmLayout");
  assert.equal((await farm()).plots[i + 1].building, 0);
  await page.mouse.click(...screen(i + 1), { button: "middle" });
  assert.match(await page.locator("#mode").innerText(), /Stone road/);
  await page.keyboard.press("Escape");
  await click("quests");
  await act("farmTools");
  await act("layouts");
  await act("copyArea");
  await drag(i, i + 1);
  await page.mouse.click(...screen(i - 2));
  await act("confirmLayout");
  assert.equal((await farm()).plots[i - 1].building, 0);
  await click("quests");
  await act("farmTools");
  await act("layouts");
  await act("moveArea");
  await drag(i - 2, i - 1);
  await page.mouse.click(...screen(i - 102));
  await act("confirmLayout");
  assert.equal((await farm()).plots[i - 101].building, 0);
  await page.keyboard.press("Control+z");
  assert.equal((await farm()).plots[i - 1].building, 0);
  await click("crew");
  await act("zones");
  await act("zone:2");
  await act("resizeZone");
  await drag(i, i + 1);
  assert.equal((await farm()).valley.zones[1].a, i);
  await click("close");
  await page.keyboard.press("Shift+3");
  assert.ok((await farm()).valley.views[3]);
  await click("crew");
  await page.locator("#body .follow-portrait").first().dblclick();
  assert.ok(await page.isHidden("dialog"));
  assert.match(await page.locator("#status").innerText(), /Following/);
  await page.keyboard.press("Escape");
  await page.reload();
  await click("quests");
  await act("farmTools");
  assert.equal((await farm()).animals[0].nickname, "Feathers");
  await page.setViewportSize({ width: 390, height: 844 });
  await snap("mobile");
  for (const target of [
    "farmTools",
    "automation",
    "layouts",
    "herdDesk",
    "shopping",
  ]) {
    if (target !== "farmTools") {
      await click("close");
      await click("quests");
      await act("farmTools");
      await act(target);
    }
    assert.ok(
      await page
        .locator("#body")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      target + " mobile overflow",
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "Box preview, undo/redo, blueprint, copy, eyedropper, resize, reload and mobile panels passed",
  );
} finally {
  await browser.close();
}
