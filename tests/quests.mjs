import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fresh } from "../src/farm.js";
import { startProject, updateValley } from "../src/valley.js";
import { url, checkpoint, finishBarn } from "./saved.js";

const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 50000,
});
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 850 },
  });
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  const now = Date.now(),
    s = fresh(now);
  for (let i = 4000; i < 6000; i++) s.regrowth[i] = now + 500000;
  assert.equal(
    startProject(s, { i: 5254, id: 4, yard: true }, now - 50000),
    "",
  );
  updateValley(s, now);
  s.produce[1] = 8;
  s.materials = [10, 10];
  await page.addInitScript((s) => {
    const key = "new-rise.homestead.6";
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify(s));
  }, s);
  await page.goto(url + "?timedBarn");
  const act = (id) =>
    page
      .locator('[data-do="' + id + '"]')
      .first()
      .click();
  const fit = async () =>
    assert.ok(
      await page
        .locator("#body")
        .evaluate((e) => e.scrollWidth <= e.clientWidth + 1),
    );
  await page.click("#quests");
  await page.waitForSelector(".objective");
  assert.equal(await page.locator(".objective").count(), 3);
  await page
    .locator("dialog[open]")
    .screenshot({ path: "tests/quest-panel.png" });
  await act("questPlow");
  assert.ok(await page.isHidden("dialog"));
  await page.keyboard.press("Escape");
  await page.click("#animals");
  await act("nursery");
  await act("breed:0:1");
  const copy = await checkpoint(page);
  assert.equal(copy.produce[1], 5);
  assert.ok(copy.animals[0].nest);
  await page.reload();
  await page.click("#animals");
  await act("nursery");
  await page.waitForSelector("[data-end]");
  await page.setViewportSize({ width: 390, height: 844 });
  await fit();
  await page.evaluate(async () => {
    const clock = await import("/src/clock.js");
    clock.freezeClock(clock.gameNow() + 484000);
    clock.resumeClock();
  });
  await page
    .getByText("1 baby ready", { exact: true })
    .waitFor({ state: "attached" });
  await act("welcome:0");
  assert.equal((await checkpoint(page)).animals.length, 6);
  await page.click("#close");
  await page.keyboard.press("q");
  await page.waitForSelector(".objective");
  await fit();
  await page.click("#close");
  await page.click("#home");
  await act("upgrade");
  await act("build");
  await fit();
  await page.waitForSelector("[data-barn-clock]");
  await page.click("#close");
  await page.click("#quests");
  await fit();
  assert.equal(await page.locator(".objective").count(), 3);
  await finishBarn(page, await checkpoint(page));
  await page.locator(".objective").nth(3).waitFor();
  assert.equal(await page.locator(".objective").count(), 6);
  await fit();
  await page
    .locator("dialog[open]")
    .screenshot({ path: "tests/quest-mobile.png" });
  assert.deepEqual(errors, []);
  console.log(
    "Quest shortcuts, mobile UI, barn advancement, breeding, reload and welcome passed.",
  );
} finally {
  await browser.close();
}
