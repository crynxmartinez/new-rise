import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { checkpoint, url } from "./saved.js";
import { fresh, index, center, barn } from "../src/farm.js";
import { hire, adopt } from "../src/valley.js";
import { limits } from "../src/world.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 40000,
});
try {
  const start = Date.now(),
    s = fresh(start);
  s.level = 8;
  s.valley.showZones = true; // Old farms could save visible outlines.
  s.coins = 5000;
  s.materials = [100, 100];
  s.valley.workerTime = start;
  const pen = index(43, 48),
    home = index(52, 51);
  for (let x = 40; x <= 46; x++)
    for (let y = 45; y <= 51; y++) {
      const i = index(x, y);
      s.regrowth[i] = start + 300000;
      if (x === 40 || x === 46 || y === 45 || y === 51)
        s.plots[i] = { building: 1 };
    }
  s.plots[index(44, 51)].gate = "closed";
  s.plots[pen] = { building: 5 };
  s.plots[pen - 1] = { building: 0 };
  s.plots[home + 100] = { building: 0 };
  s.plots[home + 101] = { building: 0 };
  s.plots[home + 102] = { building: 1, gate: "closed" };
  s.plots[home + 2] = { building: 21 };
  for (let n = 0; n < 5; n++) adopt(s, 1, false, start);
  for (const a of s.animals) if (a.kind) a.home = pen;
  s.plots[home] = { building: 27 };
  s.plots[home + 1] = { building: 27 };
  hire(s, 0, home + 1);
  hire(s, 1);
  hire(s, 2);
  for (let x = 46; x <= 48; x++) s.plots[index(x, 53)] = {};
  s.plots[index(47, 53)] = { id: 1, planted: start };
  const page = await browser.newPage({
    viewport: { width: 1280, height: 850 },
  });
  page.setDefaultTimeout(17000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  await page.addInitScript((s) => {
    const drawText = CanvasRenderingContext2D.prototype.fillText;
    window.pastureLabels = 0;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...args) {
      if (this.canvas.id === "world" && text === "Pasture 1")
        window.pastureLabels++;
      return drawText.call(this, text, ...args);
    };
    const key = "new-rise.homestead.6";
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify(s));
  }, s);
  await page.clock.setFixedTime(new Date(start));
  await page.goto(url);
  const act = (id) =>
    page
      .locator('[data-do="' + id + '"]')
      .first()
      .click();
  const click = (id) => page.click("#" + id);
  const capture = async (name) => {
    await page.mouse.move(40, 80);
    await page
      .locator("dialog[open]")
      .screenshot({ path: "tests/" + name + ".png" });
  };
  const screen = (i) => {
    const p = center(i),
      z = limits(1280, 850).start;
    return [640 + (p.x - barn.x - 35) * z, 425 + (p.y - barn.y + 32) * z];
  };
  await click("animals");
  await act("directory");
  await act("manageSite:" + home);
  assert.equal(await page.locator('[data-do="moveIn:0"]').count(), 0);
  assert.equal(await page.locator('[data-do^="moveIn:"]').count(), 2);
  await capture("cottage-options");
  await act("residence:hire");
  assert.deepEqual(
    await page
      .locator('[data-do^="resident:"]')
      .evaluateAll((nodes) => nodes.map((n) => n.dataset.do)),
    ["resident:0", "resident:1", "resident:2", "resident:3", "resident:4"],
  );
  assert.match(await page.locator(".residents").innerText(), /Hauler/);
  await act("residence:residents");
  await act("moveIn:1");
  assert.equal((await checkpoint(page)).valley.workers[1].home, home);
  await capture("cottage-occupied");
  await act("residence:building");
  await act("porch");
  assert.equal((await checkpoint(page)).plots[home].rank, 2);
  await click("close");
  await click("construct");
  await act("directory");
  await act("manageSite:" + pen);
  await capture("pen-options");
  assert.equal(await page.locator(".resident").count(), 8);
  await page.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await page
      .locator("#body")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await page.setViewportSize({ width: 1280, height: 850 });
  await click("close");
  await click("animals");
  await act("directory");
  await act("manageSite:" + pen + ":building");
  await capture("pen-upgrade");
  const balance = (await checkpoint(page)).coins;
  await act("previewUpgrade");
  await page.locator('button[data-do="direction:-1"]').click();
  assert.ok(await page.locator('[data-do="confirmUpgrade"]').isDisabled());
  await act("cancelReview");
  assert.equal((await checkpoint(page)).coins, balance);
  await act("previewUpgrade");
  await page.locator('svg [data-do="direction:1"] circle').click();
  await capture("upgrade-direction");
  assert.equal((await checkpoint(page)).plots[pen].wings, undefined);
  await act("confirmUpgrade");
  let saved = await checkpoint(page);
  assert.deepEqual(saved.plots[pen].wings, [1]);
  assert.equal(saved.coins, balance - 40);
  await click("close");
  await page.clock.setFixedTime(new Date(start + 90000));
  await page.waitForTimeout(1300);
  assert.equal((await checkpoint(page)).plots[pen].rank, 2);
  await click("animals");
  await act("directory");
  await act("manageSite:" + pen + ":building");
  await act("previewUpgrade");
  assert.equal(await page.locator(".side-choices button").count(), 2);
  await page.locator('button[data-do="direction:100"]').click();
  await page.setViewportSize({ width: 390, height: 844 });
  await capture("upgrade-mobile");
  await page.setViewportSize({ width: 1280, height: 850 });
  await act("confirmUpgrade");
  saved = await checkpoint(page);
  assert.deepEqual(saved.plots[pen].wings, [1, 100, 101]);
  await click("close");
  await page.clock.setFixedTime(new Date(start + 160000));
  await page.waitForTimeout(1400);
  await page.mouse.move(...screen(pen));
  await page.screenshot({ path: "tests/pen-expanded.png" });
  assert.equal((await checkpoint(page)).plots[pen].rank, 3);
  await click("plow");
  await click("unplow");
  await page.mouse.move(...screen(index(46, 53)));
  await page.mouse.down();
  await page.mouse.move(...screen(index(48, 53)), { steps: 6 });
  await page.mouse.up();
  saved = await checkpoint(page);
  assert.equal(saved.plots[index(46, 53)], null);
  assert.equal(saved.plots[index(48, 53)], null);
  assert.equal(saved.plots[index(47, 53)].id, 1);
  await click("plow");
  await page.mouse.click(...screen(index(46, 53)));
  assert.deepEqual((await checkpoint(page)).plots[index(46, 53)], {});
  await click("demolish");
  const filter = (id, inReview = false) =>
    page.locator(
      (inReview ? "#foot" : "#demolitionTools") +
        ' [data-do="filterRemoval:' +
        id +
        '"]',
    );
  assert.equal(await filter("all").getAttribute("aria-pressed"), "true");
  await filter("roads").click();
  for (const width of [320, 390, 768, 790, 930, 1280]) {
    await page.setViewportSize({ width, height: 850 });
    const fits = await page.evaluate(() => {
      const nav = document.querySelector("nav").getBoundingClientRect();
      const map = document.querySelector("aside").getBoundingClientRect();
      const controls = document.querySelectorAll(
        "nav > button:not([hidden]), #demolitionTools button",
      );
      return (
        nav.left >= 0 &&
        nav.right <= innerWidth &&
        (map.bottom <= nav.top || map.right <= nav.left) &&
        [...controls].every(
          (b) =>
            b.scrollWidth <= b.clientWidth + 1 &&
            b.getBoundingClientRect().left >= 0 &&
            b.getBoundingClientRect().right <= innerWidth,
        )
      );
    });
    assert.ok(fits, "Toolbar at " + width);
    if (width === 390 || width === 1280)
      await page.screenshot({ path: "tests/dismantle-tool-" + width + ".png" });
  }
  async function box() {
    await page.mouse.move(...screen(home));
    await page.mouse.down();
    await page.mouse.move(...screen(home + 101), { steps: 6 });
    await page.mouse.up();
  }
  await box();
  const summary = () => page.locator(".remove-summary").innerText();
  assert.match(await summary(), /2 × Stone road/);
  await filter("fences", true).click();
  assert.equal(
    await page.locator('[data-do="confirmRemoval"]').isDisabled(),
    true,
  );
  await filter("all", true).click();
  assert.match(await summary(), /2 protected/);
  await capture("dismantle-area");
  await act("cancelReview");
  assert.equal((await checkpoint(page)).plots[home + 101].building, 0);
  await click("demolish");
  await click("construct");
  await act("demolish");
  async function mixedBox() {
    await page.mouse.move(...screen(home));
    await page.mouse.down();
    await page.mouse.move(...screen(home + 102), { steps: 6 });
    await page.mouse.up();
  }
  await mixedBox();
  await filter("fences", true).click();
  assert.match(await summary(), /1 × Rail fence/);
  assert.match(await summary(), /let animals out/);
  assert.doesNotMatch(await summary(), /Stone road/);
  await capture("dismantle-fences");
  await filter("roads", true).click();
  assert.match(await summary(), /1 × Dirt path/);
  assert.doesNotMatch(await summary(), /Rail fence|let animals out/);
  await page.setViewportSize({ width: 390, height: 844 });
  await capture("dismantle-roads-mobile");
  await page.setViewportSize({ width: 1280, height: 850 });
  await act("confirmRemoval");
  saved = await checkpoint(page);
  assert.equal(saved.plots[home + 101], null);
  assert.equal(saved.plots[home + 100], null);
  assert.equal(saved.plots[home].building, 27);
  assert.equal(saved.plots[home + 1].building, 27);
  assert.equal(saved.plots[home + 2], null);
  assert.equal(saved.plots[home + 102].gate, "closed");
  await click("demolish");
  assert.equal(await filter("roads").getAttribute("aria-pressed"), "true");
  await filter("fences").click();
  await mixedBox();
  await act("confirmRemoval");
  assert.equal((await checkpoint(page)).plots[home + 102], null);
  await page.reload();
  await click("animals");
  await act("directory");
  await act("manageSite:" + pen);
  assert.equal((await checkpoint(page)).plots[pen].wings.length, 3);
  await click("close");
  await click("crew");
  await act("zones");
  await act("draw:3");
  await page.mouse.move(...screen(index(41, 46)));
  await page.mouse.down();
  await page.mouse.move(...screen(index(45, 50)), { steps: 6 });
  await page.mouse.up();
  const expectPasture = async (visible) => {
    const drawn = await page.evaluate(async () => {
      await new Promise(requestAnimationFrame);
      window.pastureLabels = 0;
      for (let i = 0; i < 8; i++) await new Promise(requestAnimationFrame);
      return window.pastureLabels;
    });
    assert.equal(drawn > 0, visible);
  };
  await act("zoneHire:3");
  await expectPasture(true);
  await page.screenshot({ path: "tests/pasture-visible.png" });
  await click("close");
  await expectPasture(false);
  await page.screenshot({ path: "tests/pasture-hidden.png" });
  saved = await checkpoint(page);
  assert.equal(saved.valley.workers[3].on, true);
  assert.equal(saved.valley.workers[3].zone, saved.valley.zones[0].id);
  await click("crew");
  await act("zones");
  await expectPasture(true);
  await act("zone:1");
  await act("findZone");
  await expectPasture(false);
  await page.reload();
  await page.locator("#crew").waitFor({ state: "visible" });
  await expectPasture(false);
  assert.equal((await checkpoint(page)).valley.workers[3].on, true);
  assert.deepEqual(errors, []);
  console.log(
    "Building directory, occupied and vacant cottages, filter, hire tab, directional upgrades, pen residents, grass drag, crop safety, replowing, filtered dismantling, toolbar widths, reload and pasture visibility passed",
  );
} finally {
  await browser.close();
}
