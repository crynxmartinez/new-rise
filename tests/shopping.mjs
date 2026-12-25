import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { checkpoint, url } from "./saved.js";
import { createZone } from "../src/routines.js";
import { hire } from "../src/valley.js";
import { fresh, crops } from "../src/farm.js";

const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 40000,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 900 },
  });
  page.setDefaultTimeout(12000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const s = fresh();
  s.level = 8;
  hire(s, 0);
  s.valley.workerTime = Date.now();
  // Five regular chickens, two rare chickens, timber, decorations, seeds.
  s.coins = 5 * 80 + 2 * 160 + 2 * 8 + 2 * 18 + 2 * crops[13].cost + 4;
  createZone(s, 0, 5245, 5753, 4);
  s.coins += 27 * crops[4].cost + 2 * 117 * crops[0].cost;
  s.seeds[4] = 473;
  s.animals[0].ready = Date.now() - 1;
  s.produce[1] = 2;
  await page.addInitScript((s) => {
    const key = "new-rise.homestead.6";
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify(s));
  }, s);
  await page.goto(url);
  const view = () => page.locator("dialog[open]").getAttribute("data-view");
  const action = (id) => page.locator('[data-do="' + id + '"]').first();
  const buttons = () =>
    page.locator(".care button").evaluateAll((nodes) =>
      nodes.map((node) => {
        const r = node.getBoundingClientRect();
        return [r.x, r.y, r.width, r.height];
      }),
    );
  const noOverflow = async () =>
    assert.ok(
      await page
        .locator("#body")
        .evaluate(
          (el) =>
            el.scrollWidth <= el.clientWidth &&
            [...el.querySelectorAll(".care button")].every(
              (b) => b.scrollWidth <= b.clientWidth + 1,
            ),
        ),
    );
  async function repeat(id, tab, n = 2) {
    const b = action(id);
    await b.scrollIntoViewIfNeeded();
    const pos = await b.boundingBox();
    const top = await page.locator("#body").evaluate((el) => el.scrollTop);
    for (let k = 0; k < n; k++) {
      await page.mouse.click(pos.x + pos.width / 2, pos.y + pos.height / 2);
      assert.equal(await view(), tab);
      assert.deepEqual(await b.boundingBox(), pos);
      assert.equal(
        await page.locator("#body").evaluate((el) => el.scrollTop),
        top,
      );
    }
  }
  await page.click("#settings");
  await action("farmTools").click();
  await action("zones").click();
  await action("zone:1").click();
  await repeat("fieldSeeds:1", "zones");
  const amount = page.locator("#seedAmount"),
    buy = page.locator("#seedBuy");
  await action("seedQuantity:4").click();
  assert.equal(await amount.inputValue(), "5");
  await page.click('[data-qty="25"]');
  await page.click("#seedMore");
  assert.equal(await amount.inputValue(), "26");
  await page.click("#seedLess");
  assert.equal(await amount.inputValue(), "25");
  await buy.click();
  await page.click("#seedDone");
  assert.equal(await page.locator("#fieldCount").textContent(), "500 seeds");
  await page.mouse.move(50, 100);
  await page
    .locator("dialog[open]")
    .screenshot({ path: "tests/field-panel.png" });
  await action("cropFor:5").click();
  assert.equal(await action("fieldSeeds:1").count(), 0);
  await page.setViewportSize({ width: 390, height: 844 });
  await action("cropFor:20").click();
  assert.equal(await action("cropFor:20").getAttribute("aria-pressed"), "true");
  await noOverflow();
  await page
    .locator("dialog[open]")
    .screenshot({ path: "tests/field-mobile.png" });
  await page.click("#close");
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.click("#animals");
  const before = await buttons();
  await action("care:0").click();
  await action("pet:0").click();
  await action("care:0").click();
  assert.deepEqual(await buttons(), before);
  assert.equal(await action("care:0").textContent(), "Fed");
  await page.click("#close");
  await page.click("#sell");
  await action("adopt").click();
  await repeat("adoptPet:0", "adopt");
  await repeat("rare:0", "adopt");
  await repeat("adoptPet:0", "adopt", 3);
  assert.ok(await action("rare:0").isDisabled());
  assert.ok(await action("adoptPet:0").isDisabled());
  assert.match(await page.locator("#herdSize").textContent(), /12 \/ 12/);
  await page.click("#close");
  await page.click("#animals");
  for (const width of [1280, 636, 390, 320]) {
    await page.setViewportSize({ width, height: 900 });
    const start = await buttons();
    await page.waitForTimeout(1300);
    assert.deepEqual(await buttons(), start);
    await noOverflow();
    if (width === 1280 || width === 390)
      await page
        .locator("dialog[open]")
        .screenshot({ path: "tests/steady-animals-" + width + ".png" });
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.click("#close");
  await page.click("#plant");
  await action("seedQuantity:0").click();
  for (const value of ["", "0", "-1", "1.5", "1000000"]) {
    await amount.fill(value);
    assert.ok(await buy.isDisabled());
  }
  await amount.fill("117");
  assert.match(await page.textContent("#seedBill"), /468 gold total/);
  assert.ok(
    await page
      .locator("#seedOrder")
      .evaluate((el) => el.scrollWidth <= el.clientWidth),
  );
  await page.locator("#seedOrder").screenshot({ path: "tests/seed-order.png" });
  await buy.click();
  await buy.click();
  assert.equal(await amount.inputValue(), "117");
  await page.keyboard.press("Escape");
  assert.equal(await view(), "plant");
  await page.click("#close");
  await page.click("#sell");
  await action("materials").click();
  await repeat("trade:0:1", "materials");
  await action("items").click();
  await repeat("trade:2:1", "items");
  await action("seeds").click();
  await repeat("trade:13:1", "seeds");
  assert.ok(await action("trade:13:1").isDisabled());
  await action("seedQuantity:0").click();
  await page.click('[data-qty="max"]');
  assert.equal(await amount.inputValue(), "1");
  assert.ok(await page.isDisabled("#seedMore"));
  await buy.click();
  assert.ok(await buy.isDisabled());
  await page.click("#seedDone");
  assert.ok(await action("seedQuantity:0").isDisabled());
  assert.ok(await action("trade:0:1").isDisabled());
  assert.equal(await page.locator("#shopGold").textContent(), "0 gold");
  const saved = await checkpoint(page);
  assert.equal(saved.coins, 0);
  assert.equal(saved.seeds[0], s.seeds[0] + 235);
  assert.equal(saved.valley.zones[0].crop, 20);
  assert.equal(saved.seeds[4], 500);
  assert.equal(saved.animals.length, 12);
  assert.equal(saved.animals.filter((a) => a.rare).length, 2);
  assert.equal(saved.seeds[13], s.seeds[13] + 2);
  assert.equal(saved.materials[0], s.materials[0] + 2);
  assert.equal(saved.items[2], s.items[2] + 2);
  assert.deepEqual(errors, []);
  console.log(
    "Stable animal controls at four widths, care, repeat regular/rare animals, materials, decorations, seeds, herd and gold limits passed.",
  );
} finally {
  await browser.close();
}
