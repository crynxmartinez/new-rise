import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fresh } from "../src/farm.js";
import { url, checkpoint } from "./saved.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 820 } });
  const errors = [];
  p.on("pageerror", (e) => {
    console.error(e.stack);
    errors.push(e.message);
  });
  p.setDefaultTimeout(15000);
  const initial = fresh();
  initial.coins = 5000;
  initial.materials = [80, 80];
  await p.addInitScript((s) => {
    if (location.search === "?instantBarn")
      localStorage.setItem("new-rise.homestead.6", JSON.stringify(s));
  }, initial);
  await p.goto(url + "?instantBarn");
  await p.click("#home");
  const click = (id) =>
    p
      .locator('[data-do="' + id + '"]')
      .first()
      .click();
  await click("upgrade");
  assert.match(await p.locator('[data-do="build"]').innerText(), /Instant/);
  await click("build");
  const upgraded = await checkpoint(p);
  assert.equal(upgraded.level, 2);
  assert.ok(!upgraded.barnUntil);
  await p.goto(url + "?supply");
  await p.click("#construct");
  await click("villageBuild");
  await p.locator('[data-do="design:45"]').waitFor();
  await p.click("#close");
  await p.click("#manager");
  await p.click("#villageSwitch");
  const set = (name, value) =>
    p.selectOption('[data-town-set="' + name + '"]', value);
  const tab = (name) => p.click('[data-manage="tab:' + name + '"]');
  const action = (name) => p.click('[data-town="' + name + '"]');
  await set("site", "4342");
  await set("target", "5");
  await p.screenshot({ path: "tests/supply-freight.png" });
  await tab("life");
  await set("hand", "6");
  await action("schedule");
  await set("block:3", "3");
  await action("train");
  await action("temp:0");
  await tab("office");
  await action("research:1");
  await tab("trade");
  await p.locator('[data-town^="order:"]').first().click();
  await tab("power");
  await p.waitForTimeout(800);
  await p.screenshot({ path: "tests/supply-power.png" });
  await p.click("#villageSwitch");
  await tab("team");
  await p.click('[data-manage="close"]');
  const game = await checkpoint(p, "new-rise.supply.1");
  assert.equal(game.plots[4342].route.target, 5);
  assert.equal(game.valley.workers[6].timetable[3], 3);
  assert.equal(game.valley.workers[6].specialty, "swift");
  assert.ok(Object.values(game.valley.workers).some((w) => w.temporary));
  assert.equal(game.valley.town.project.id, 1);
  assert.ok(game.plots[5356].order);
  await p.reload();
  await p.click("#manager");
  await p.click("#villageSwitch");
  await set("site", "4342");
  assert.equal(await p.inputValue('[data-town-set="target"]'), "5");
  await p.setViewportSize({ width: 390, height: 844 });
  for (const name of ["freight", "life", "office", "power", "trade"]) {
    await tab(name);
    assert.ok(
      await p
        .locator(".mgBody")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      name + " mobile width",
    );
  }
  assert.deepEqual(errors, []);
  console.log(
    "Instant upgrade, village buildings, routes, shifts, training, contracts, research, exports, grid and reload passed",
  );
} finally {
  await browser.close();
}
