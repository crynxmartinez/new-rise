import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { center } from "../src/farm.js";
import { url, checkpoint } from "./saved.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1440, height: 900 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e.stack);
    errors.push(e.message);
  });
  page.setDefaultTimeout(6800);
  const act = (cmd) =>
    page
      .locator('[data-do="' + cmd + '"]')
      .first()
      .click();
  const save = () => checkpoint(page, "new-rise.buildings.1");
  await page.goto(url + "?buildings");
  await page.waitForTimeout(1350);
  await page.screenshot({ path: "tests/buildings.png" });
  await page.click("#construct");
  await act("directory");
  await act("manageSite:4538");
  await act("previewUpgrade");
  await act("direction:1");
  await page.waitForTimeout(400);
  await page.screenshot({ path: "tests/growth-preview.png" });
  assert.match(await page.locator("#siteHint").innerText(), /2 × 2 → 3 × 2/);
  await act("confirmUpgrade");
  let saved = await save();
  assert.equal(saved.plots[4538].wings.length, 5);
  await page.evaluate(async (end) => {
    const clock = await import("/src/clock.js");
    clock.freezeClock(end + 100);
    clock.resumeClock();
  }, saved.plots[4538].until);
  await page.waitForTimeout(1500);
  assert.equal((await save()).plots[4538].rank, 10);
  await page.reload();
  await page.waitForTimeout(800);
  assert.equal((await save()).plots[4540].wing, 4538);
  const point = (site) => {
    const p = center(site),
      c = center(4245),
      z = 900 / 960;
    return [720 + (p.x - c.x) * z, 450 + (p.y - c.y + 35) * z];
  };
  await page.mouse.click(...point(4540));
  await page.locator("dialog[open]").waitFor();
  assert.match(await page.locator("dialog[open]").innerText(), /Bakery/);
  await page.click("#close");
  await page.click("#construct");
  await act("facilities");
  await act("design:27");
  await page.keyboard.press("r");
  await page.mouse.move(...point(4042));
  await page.waitForTimeout(180);
  await page.mouse.click(...point(4042));
  saved = await save();
  assert.deepEqual(saved.plots[4042]?.wings, [100]);
  assert.equal(saved.plots[4142].wing, 4042);
  assert.deepEqual(errors, []);
  console.log(
    "Milestone upgrade, footprint selection, save and reload passed.",
  );
} finally {
  await browser.close();
}
