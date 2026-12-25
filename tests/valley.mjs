import { checkpoint, url } from "./saved.js";
import { chromium } from "playwright-core";
import assert from "node:assert/strict";

const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 30000,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });

  await page.goto(url + "?tour");
  const action = (id) =>
    page
      .locator('[data-do="' + id + '"]')
      .first()
      .click();
  const click = (id) => page.locator("#" + id).click();
  const snap = async (name) => {
    await page.waitForTimeout(380);
    await page.screenshot({ path: "tests/" + name + ".png" });
  };
  const save = () => checkpoint(page, "new-rise.preview.6");
  await snap("valley");
  assert.equal((await save()).level, 9);
  await click("journal");
  await snap("journal");
  await click("close");
  await click("settings");
  await action("audio");
  assert.equal((await save()).valley.sound, true);
  await action("audio");
  assert.equal((await save()).valley.sound, false);
  assert.ok(
    await page.evaluate(
      () => localStorage.getItem("new-rise.homestead.6") === null,
    ),
  );
  await click("close");
  await click("crew");
  await action("worker:0");
  await snap("worker");
  await page.locator("details.more summary").click();
  await action("order:Plow:0");
  await page.mouse.click(625, 600);
  await page.keyboard.press("Escape");
  await click("construct");
  await action("workshops");
  await snap("workshops");
  await action("design:11");
  await page.keyboard.press("Escape");
  await click("journal");
  await action("skip:8");
  await click("close");
  await snap("valley-rain");
  assert.match(await page.locator("#weather").textContent(), /Rain/);
  await click("journal");
  await action("skip:14");
  await click("close");
  await snap("valley-night");
  await click("settings");
  await action("farmTools");
  await action("atlas");
  await action("locate:4660");
  await page.waitForTimeout(950);
  await snap("lake");
  await page.mouse.click(640, 412);
  await page.waitForTimeout(450);
  assert.ok((await save()).valley.cast);
  await click("sell");
  await snap("goods");
  await action("product:1:1");
  await click("close");
  await page.reload();
  await page.waitForTimeout(500);
  assert.equal((await save()).level, 9);
  await page.setViewportSize({ width: 390, height: 844 });
  await snap("valley-mobile");
  await click("journal");
  await snap("journal-mobile");
  assert.ok(
    await page
      .locator("#body")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  assert.deepEqual(errors, []);
  console.log("Preview, worker, buildings, weather, fishing and crafts passed");
} finally {
  await browser.close();
}
