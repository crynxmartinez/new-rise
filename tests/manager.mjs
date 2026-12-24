import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { checkpoint, url } from "./saved.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 820 } });
  const errors = [];
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  p.setDefaultTimeout(6000);
  await p.goto(url + "?tour");
  const click = (which) =>
    p
      .locator('[data-manage="' + which + '"]')
      .first()
      .click();
  const set = (which, value) =>
    p.locator('[data-setting="' + which + '"]').selectOption(value);
  const snap = (name) =>
    p.screenshot({ path: "tests/manager-" + name + ".png" });
  await p.locator("#manager").click();
  for (const layer of [
    "water",
    "crops",
    "animals",
    "production",
    "market",
    "projects",
    "access",
    "traffic",
    "workers",
  ]) {
    await set("layer", layer);
    await p.waitForTimeout(120);
  }
  await snap("map");
  await click("tab:areas");
  await p.waitForTimeout(860);
  await snap("zones");
  assert.ok((await p.locator("#mgChecks .mgRow").count()) >= 3);
  await set("local", "no");
  await click("tab:team");
  await set("shift:0", "night");
  await set("deploy:5", "1");
  await click("tab:rules");
  await p.locator('[data-setting="flag:roads"]').check();
  await p.locator('[data-setting="amount:seedFloor"]').fill("3");
  await p.locator('[data-setting="amount:seedFloor"]').press("Tab");
  await click("tab:paint");
  const drag = async () => {
    await p.mouse.move(695, 379);
    await p.mouse.down();
    await p.mouse.move(820, 423, { steps: 8 });
    await p.mouse.up();
  };
  await drag();
  await p.waitForTimeout(250);
  await snap("paint");
  await p.locator('[data-manage="undo"]').waitFor();
  await click("undo");
  await click("brush:3");
  await drag();
  await p.keyboard.press("Escape");
  assert.ok(await p.locator("#management").isHidden());
  const save = () => checkpoint(p, "new-rise.preview.6");
  const game = await save();
  assert.equal(game.valley.workers[0].shift, "night");
  assert.equal(game.valley.workers[5].zone, 1);
  assert.equal(game.valley.policy.seedFloor, 3);
  assert.equal(game.valley.policy.roads, true);
  assert.equal(game.valley.zones[0].plant, false);
  assert.ok(Object.values(game.valley.priorities).length > 1);
  assert.ok(Object.values(game.valley.priorities).every((n) => n === 3));
  await p.reload();
  await p.waitForSelector("main:not([hidden]):not([inert])");
  await p.keyboard.press("m");
  await p.locator("#management").waitFor();
  assert.deepEqual((await save()).valley.priorities, game.valley.priorities);
  await click("tab:areas");
  await p.locator("#areaType").selectOption("9");
  await click("draw");
  await drag();
  await p.waitForTimeout(300);
  assert.equal((await save()).valley.zones.at(-1).kind, 9);
  await click("edit");
  await p.locator('dialog[open][data-view="zones"]').waitFor();
  await p.locator('[data-do="inspectRequirements"]').click();
  await p.locator("#mgChecks").waitFor();
  await p.keyboard.press("Escape");
  await p.setViewportSize({ width: 390, height: 844 });
  await snap("hud");
  await p.locator("#farmMenu").click();
  await p.locator("#manager").click();
  await click("tab:team");
  await snap("mobile");
  for (const tab of ["map", "areas", "team", "paint", "rules"]) {
    await click("tab:" + tab);
    assert.ok(
      await p
        .locator(".mgBody")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      tab + " overflow",
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "Management overlays, shifts, assignments, rules, priority drag, undo, district drawing, reload and mobile passed",
  );
} finally {
  await browser.close();
}
