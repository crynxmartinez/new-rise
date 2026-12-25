import { checkpoint, url } from "./saved.js";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { fresh, center, barn, place } from "../src/farm.js";
import { initVillage } from "../src/village.js";
import { hire } from "../src/valley.js";
import { limits } from "../src/world.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 45000,
});
try {
  const page = await browser.newPage({
      viewport: { width: 1280, height: 800 },
    }),
    errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.log(e.message);
  });
  page.setDefaultTimeout(13000);
  const now = Date.now(),
    s = fresh(now);
  s.level = 4;
  s.materials = [100, 100];
  s.coins = 2000;
  const c = initVillage(s, now);
  c.guest = {
    id: 0,
    mode: "stay",
    cell: 5246,
    gate: 5246,
    type: 0,
    since: now,
    end: now + 180000,
  };
  hire(s, 0);
  delete s.valley.workers[0].due;
  s.produce[0] = 3;
  place(s, 5247, 0);
  s.plots[5346] = { building: 23, color: 2 };
  await page.addInitScript((s) => {
    const key = "new-rise.homestead.6";
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify(s));
  }, s);
  await page.goto(url);
  const click = (id) => page.locator("#" + id).click(),
    cmd = (id) =>
      page
        .locator('[data-do="' + id + '"]')
        .first()
        .click();
  const tile = (i, dy = 0) => {
    const p = center(i),
      z = limits(1280, 800).start;
    return page.mouse.click(
      640 + (p.x - barn.x - 35) * z,
      400 + (p.y - barn.y + 32 + dy) * z,
    );
  };
  await page.locator("#social").filter({ hasText: "Bea" }).waitFor();
  await page.screenshot({ path: "tests/village-farm.png" });
  await tile(5246, -63);
  await page.locator('[data-do="accept:0"]').waitFor();
  await page.screenshot({ path: "tests/village-visit.png" });
  await cmd("accept:0");
  await cmd("later");
  await click("mail");
  await cmd("favors");
  await cmd("talk:0");
  await cmd("giveFavor:0");
  assert.equal((await checkpoint(page)).valley.village.friends[0], 1);
  await click("close");
  await tile(5247);
  await cmd("storeDecor");
  await cmd("undoDecor");
  await click("close");
  await tile(5247);
  await cmd("shift");
  await tile(5248);
  await page.keyboard.press("Escape");
  await tile(5346);
  await cmd("storeDecor");
  await cmd("restore:0");
  await tile(5347);
  const decorated = await checkpoint(page);
  assert.equal(decorated.plots[5248].item, 0);
  assert.equal(decorated.plots[5347].color, 2);
  await click("farmGuide");
  await page.fill("#farmSearch", "housing");
  await cmd("housing");
  await cmd("ackHousing");
  await page.screenshot({ path: "tests/village-housing.png" });
  await cmd("buildBed:0");
  await tile(5246);
  const queued = await checkpoint(page);
  assert.equal(queued.valley.workers[0].pendingHome, 5246);
  await page.reload();
  await page.locator("#crew").waitFor();
  for (let n = 0; n < 20; n++) {
    if ((await checkpoint(page)).valley.workers[0].home === 5246) break;
    await page.waitForTimeout(800);
  }
  assert.equal((await checkpoint(page)).valley.workers[0].home, 5246);
  await tile(5246);
  await cmd("residence:building");
  await cmd("porch");
  assert.equal((await checkpoint(page)).plots[5246].rank, 2);
  await click("close");
  await click("construct");
  await cmd("garden");
  for (const id of [28, 29, 30, 31, 32])
    assert.equal(
      await page.locator('[data-do="design:' + id + '"]').count(),
      1,
    );
  await page.locator('[data-do="design:32"]').scrollIntoViewIfNeeded();
  await page.screenshot({ path: "tests/village-garden.png" });
  await cmd("design:28");
  // The two-tile cottage occupies 5246 and 5247. Reuse the cleared garden plot.
  await tile(5346);
  assert.equal((await checkpoint(page)).plots[5346].building, 28);
  await page.setViewportSize({ width: 390, height: 844 });
  await click("farmMenu");
  await click("social");
  await page.screenshot({ path: "tests/village-mobile.png" });
  assert.ok(
    await page
      .locator("#body")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Visitor bubble, accepted favor, delivery, store, undo, move, housing, assignment, upgrade and reload passed.",
  );
} finally {
  await browser.close();
}
