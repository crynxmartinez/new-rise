import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { valid, barn } from "../src/farm.js";
import { worksFarm } from "../src/worksfarm.js";
import { ground, limits } from "../src/world.js";
import { BEAMS, JUICE } from "../src/costs.js";
import { url, checkpoint } from "./saved.js";

const SHOTS = process.env.OUT ?? "tests";
const at = (x, y) => y * 100 + x;
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 60000,
});
const errors = [];
try {
  const farm = worksFarm(Date.now());
  // Plenty for a contract, and a missing part for the barn upgrade button.
  farm.valley.stock[JUICE] = 60;
  farm.plots[at(39, 42)].wear = 60;
  assert.ok(valid(farm));
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.stack);
  });
  await p.addInitScript((s) => {
    const k = "new-rise.homestead.6";
    if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(s));
  }, farm);
  await p.goto(url);
  await p.waitForSelector("main:not([hidden]):not([inert])");
  await p.waitForTimeout(800);
  const dialog = p.locator("dialog[open]");
  const act = (id) =>
    p
      .locator('[data-do="' + id + '"]')
      .first()
      .click();
  const shot = (name) =>
    p.screenshot({ path: SHOTS + "/works-" + name + ".png" });
  const screen = (x, y) => {
    const pos = ground(x + 0.5, y + 0.5),
      z = limits(1280, 800).start;
    return [640 + (pos.x - barn.x - 35) * z, 400 + (pos.y - barn.y + 32) * z];
  };
  await shot("map");

  // Orders
  await p.click("#settings");
  await act("farmTools");
  await act("works");
  assert.match(await dialog.innerText(), /Beams · \d \/ 6/);
  await act("orderGood:20:5");
  assert.match(await dialog.innerText(), /Masonry · \d \/ 5/);
  await act("firstGood:20");
  let s = await checkpoint(p);
  assert.equal(s.valley.orders[0].n, 20);
  await act("cancelGood:20");
  await shot("orders");

  // Holdups and contracts
  await act("holdups");
  await shot("holdups");
  await act("contracts");
  await p.locator('[data-do^="takeContract:"]').first().click();
  s = await checkpoint(p);
  assert.equal(s.valley.contracts.active.length, 1);
  const contract = s.valley.contracts.active[0];
  const send = p.locator('[data-do="supplyContract:' + contract.id + '"]');
  if (await send.isEnabled()) await send.click();
  s = await checkpoint(p);
  const open = s.valley.contracts.active.length;
  if (open) {
    await act("makeContract:" + contract.id);
    await act("contracts");
  } else assert.equal(s.valley.contracts.done, 1);
  await shot("contracts");

  // Plans: mark a site on the map without its materials.
  await act("plans");
  assert.match(await dialog.innerText(), /Loom/);
  await p.fill("#growKeep", "500");
  await act("setGrowKeep");
  await act("growKind:70:2");
  s = await checkpoint(p);
  assert.equal(s.valley.growKeep, 500);
  assert.equal(s.plots[at(42, 42)].grow, 2);
  await shot("plans");
  await act("makers");
  await shot("build");
  await p.evaluate(() => {
    const b = document.querySelector('dialog [data-do^="design:69"]');
    b?.scrollIntoView();
  });
  const planButton = p.locator('[data-do^="planSite:"]');
  if (await planButton.count()) {
    const id = +(await planButton.first().getAttribute("data-do")).split(
      ":",
    )[1];
    await planButton.first().click();
    await p.mouse.move(...screen(50, 52));
    await p.mouse.click(...screen(50, 52));
    await shot("planned");
    s = await checkpoint(p);
    assert.ok(s.valley.plans.some((x) => x.id === id));
    await p.keyboard.press("Escape");
  } else assert.fail("No plan button for a building without materials");

  // Single buildings, reached the same way a player finds them.
  const manage = async (site) => {
    await p.click("#construct");
    await act("directory");
    const target = p.locator('[data-do="manageSite:' + site + '"]').first();
    await target.click();
    await dialog.waitFor();
  };
  await manage(at(57, 42));
  assert.match(await dialog.innerText(), /Waters, harvests and replants/);
  await shot("tractor");
  await act("tractorSite:" + at(57, 42));
  s = await checkpoint(p);
  assert.equal(s.plots[at(57, 42)].tractor.off, true);
  await act("tractorSite:" + at(57, 42));
  await p.click("#close");
  await manage(at(39, 42));
  await shot("machine");
  await act("autoUpgrade");
  s = await checkpoint(p);
  assert.ok(s.plots[at(39, 42)].grow > 1);
  await p.click("#close");

  // People and the album
  await p.click("#crew");
  assert.match(await dialog.innerText(), /Building/);
  await act("worker:0");
  await shot("builder");
  await act("stopTask");
  s = await checkpoint(p);
  assert.equal(s.valley.workers[0].haulOff, true);
  await p.locator('select[data-do="pickTask"]').selectOption("build");
  s = await checkpoint(p);
  assert.equal(s.valley.workers[0].haulOff, undefined);
  await p.click("#close");

  // Leave the farm to run, then reload it.
  await p.waitForTimeout(6000);
  await shot("later");
  s = await checkpoint(p);
  assert.ok(valid(s));
  assert.ok(s.valley.stock[BEAMS] >= 0);
  await p.reload();
  await p.waitForSelector("main:not([hidden]):not([inert])");
  const again = await checkpoint(p);
  assert.equal(again.valley.growKeep, 500);
  assert.equal(again.valley.contracts.active.length, open);

  // Phone layout keeps every tab reachable.
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click("#farmMenu");
  await p.click("#settings");
  await act("farmTools");
  await act("works");
  await p.waitForTimeout(300);
  await shot("phone");
  const wide = await p.evaluate(
    () =>
      document.querySelector("#body").scrollWidth -
      document.querySelector("#body").clientWidth,
  );
  assert.ok(wide <= 1, "Works window scrolls sideways by " + wide);
  assert.deepEqual(errors, []);
  console.log("works ok");
} finally {
  await browser.close();
}
