// Run after node build.mjs. Isolate both the game files and the farm save.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { fresh } from "../src/farm.js";
import { limits } from "../src/reserves.js";

const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
});
try {
  const page = await browser.newPage({
    viewport: { width: 360, height: 780 },
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.route("**/*", (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path === "/") return route.fulfill({ path: "dist/index.html" });
    if (/^\/src\/[a-z]+\.(js|css)$/.test(path))
      return route.fulfill({ path: "dist" + path });
    return route.abort();
  });
  const s = fresh();
  s.level = 5;
  s.produce[1] = 526;
  s.produce[0] = 2;
  s.goods[0] = s.valley.stock[0] = 1000;
  s.wax = s.fertilizer = 1000;
  const capacity = limits(s)[2];
  await page.addInitScript(
    ({ s, capacity }) => {
      s.coins = capacity - Number(location.search.slice(1));
      localStorage.setItem("new-rise.homestead.6", JSON.stringify(s));
    },
    { s, capacity },
  );
  let port = 5230;
  async function market(space) {
    // Give every scenario its own origin so an autosave cannot replace the fixture.
    await page.goto("http://127.0.0.1:" + port++ + "/?" + space);
    await page.waitForSelector("main:not([inert])");
    await page.tap("#bank");
    await page.waitForSelector('dialog[data-view="sell"][open]');
    assert.equal(await gold(), capacity - space);
  }
  const action = (id) => page.locator('#body [data-do="' + id + '"]');
  const gold = () =>
    page
      .locator("#shopGold")
      .evaluate((e) => Number(e.textContent.replace(/\D/g, "")));
  await market(6443);
  await page.screenshot({ path: "tests/market-mobile.png" });
  assert.equal(await action("trade:0:2").innerText(), "Sell all");
  assert.equal(await action("trade:1:322").count(), 1, "322 wheat fit");
  await action("trade:1:322").tap();
  assert.equal(await gold(), capacity - 3);
  const wheat = action("trade:1:1");
  assert.ok(await wheat.isDisabled());
  assert.match(
    await wheat.locator("xpath=ancestor::article").innerText(),
    /× 204/,
  );
  await market(20);
  assert.ok(await wheat.isEnabled(), await page.locator("#body").innerText());
  await wheat.tap();
  assert.equal(await gold(), capacity);
  assert.ok(await wheat.isDisabled());
  await market(6443);
  await action("trade:0:2").tap();
  assert.equal(await action("trade:0:1").count(), 0);
  assert.ok((await gold()) > capacity - 6443);
  await market(100);
  await action("trade:1:5").tap();
  assert.equal(await gold(), capacity);
  assert.ok(await wheat.isDisabled());
  for (const id of [
    "goods:0",
    "product:0",
    "byproduct:wax",
    "byproduct:fertilizer",
  ]) {
    await market(100);
    const card = action(id + ":1").locator("xpath=ancestor::article");
    const unit = Number((await card.innerText()).match(/(\d+) gold each/)[1]);
    const qty = Math.floor(100 / unit);
    await action(id + ":" + qty).tap();
    assert.equal(await gold(), capacity - 100 + unit * qty, id);
    assert.ok((await card.innerText()).includes("× " + (1000 - qty)), id);
  }
  assert.deepEqual(errors, []);
  console.log(
    "Mobile sales passed for wheat, animal goods, products, wax and fertilizer",
  );
} finally {
  await browser.close();
}
