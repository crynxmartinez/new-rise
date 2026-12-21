import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { url, checkpoint } from "./saved.js";
import { limits } from "../src/world.js";
import { fresh, setPlot, index, barn, valid } from "../src/farm.js";
import { adopt } from "../src/valley.js";
import { buildYard } from "../src/yard.js";
import { cartPosition, ARRIVE } from "../src/merchant.js";
import { roadEntrance } from "../src/navigation.js";

const t = Date.now(),
  s = fresh(t);
s.valley.workerTime = t;
s.coins = 50000;
s.seeds[0] = 0;
for (let i = 4000; i < 6000; i++) s.regrowth[i] = t + 999999;
assert.equal(buildYard(s, 4, index(52, 44)).error, "");
while (s.animals.length < 12) assert.ok(adopt(s, 0, false, t));
for (let x = 40; x <= 45; x++) setPlot(s, index(x, 53), { building: 0 });
setPlot(s, index(45, 52), { building: 0 });
for (let x = 45; x <= 50; x++) setPlot(s, index(x, 51), { building: 0 });
assert.ok(valid(s));
const route = roadEntrance(s, index(49, 51), t, true);
assert.equal(route.at(-1), index(49, 51));
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 40000,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (err) => {
    errors.push(err.message);
    console.error(err.message);
  });
  page.setDefaultTimeout(15000);
  await page.addInitScript((s) => {
    const key = "new-rise.homestead.6";
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify(s));
  }, s);
  await page.clock.setFixedTime(t);
  await page.goto(url);
  const action = (id) => page.locator('[data-do="' + id + '"]').first();
  await page.click("#animals");
  await action("adopt").click();
  assert.match(await page.textContent("#herdSize"), /12 \/ 16/);
  for (let k = 0; k < 4; k++) await action("adoptPet:0").click();
  assert.match(await page.textContent("#herdSize"), /16 \/ 16/);
  assert.ok(await action("adoptPet:1").isDisabled());
  await page.screenshot({ path: "tests/herd-limit.png" });
  await page.click("#close");
  const save = await checkpoint(page);
  assert.equal(save.animals.length, 16);
  await page.reload();
  await page.click("#plant");
  assert.equal(await page.locator("#body .goods").count(), 23);
  await action("buySeed:0:1").click();
  const restored = await checkpoint(page);
  assert.equal(restored.animals.length, 16);
  assert.equal(restored.seeds[0], 1);
  assert.equal(restored.coins, save.coins - 4);
  await page.click("#close");
  await page.clock.setFixedTime(t + 16000);
  await page.waitForTimeout(1100);
  const pos = cartPosition(ARRIVE, 0, route),
    z = limits(1280, 800).start;
  await page.screenshot({ path: "tests/road-cart.png" });
  await page.mouse.click(
    640 + (pos.x - barn.x - 35) * z,
    400 + (pos.y - 55 - barn.y + 32) * z,
  );
  await page.locator("dialog[open]").waitFor();
  assert.equal(await page.textContent("#title"), "Milo’s traveling shop");
  await page.click("#close");
  await page.mouse.click(
    640 + (pos.lead.x - barn.x - 35) * z,
    400 + (pos.lead.y - barn.y + 32) * z,
  );
  await page.locator("dialog[open]").waitFor();
  assert.equal(await page.textContent("#title"), "Milo’s traveling shop");
  await page.click("#close");
  for (const [ms, label] of [
    [194200, "outbound"],
    [196800, "corner"],
  ]) {
    await page.clock.setFixedTime(t + ms);
    await page.waitForTimeout(600);
    await page.screenshot({ path: "tests/cart-" + label + ".png" });
  }
  assert.deepEqual(errors, []);
  console.log(
    "16 animals saved and reloaded, carrot purchase from zero, parked road cart opened.",
  );
} finally {
  await browser.close();
}
