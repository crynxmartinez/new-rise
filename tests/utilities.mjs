import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { url, checkpoint } from "./saved.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 820 } });
  const errors = [];
  p.on("pageerror", (e) => {
    if (!errors.length) console.error(e.stack);
    errors.push(e.message);
  });
  p.on("response", (r) => {
    if (!r.ok()) console.log(r.url(), r.status());
  });
  p.setDefaultTimeout(8000);
  await p.goto(url + "?utilities");
  const grid = (cmd) => p.locator('[data-grid="' + cmd + '"]').click();
  const save = () => checkpoint(p, "new-rise.utilities.1");
  const tile = (i) => {
    const u = (i % 100) - 57,
      v = Math.floor(i / 100) - 46;
    return [843 + 1.45 * (48 * u - 38 * v), 410 + 1.45 * (23 * u + 29 * v)];
  };
  async function run(cmd, a, b, cost) {
    await grid(cmd);
    await p.mouse.move(...tile(a));
    await p.mouse.down();
    await p.mouse.move(...tile(b), { steps: 6 });
    if (cmd === "cable") {
      await p.locator("#tip").filter({ hasText: "8 kW spare" }).waitFor();
      assert.match(
        await p.locator("#netQuote").innerText(),
        /River pump \(2 kW\) will receive power/i,
      );
      await p.screenshot({ path: "tests/cable-preview.png" });
    }
    await p.mouse.up();
    const text = await p.locator(".quote").innerText();
    console.log(text);
    assert.ok(text.includes(cost + " gold"));
    if (cmd === "cable") assert.match(text, /2 kW needed · 10 kW generated/);
    await grid("accept");
  }
  await p.locator('[data-grid="cable"]').waitFor();
  await p.screenshot({ path: "tests/utilities-start.png" });
  const start = await save();
  await run("cable", 4359, 4759, 5);
  // A bent run from a powered, unpiped pump is two steps beyond the limit.
  await grid("pipe");
  await p.mouse.move(...tile(4759));
  await p.mouse.down();
  await p.mouse.move(...tile(4353), { steps: 12 });
  await p.locator("#tip").filter({ hasText: "2 tiles too far" }).waitFor();
  assert.match(await p.locator("#netQuote").innerText(), /8-tile limit/);
  await p.screenshot({ path: "tests/pipe-reach.png" });
  await p.mouse.up();
  assert.match(await p.locator(".quote").innerText(), /2 tiles too far/);
  await grid("accept");
  await grid("inspect");
  await p.mouse.move(...tile(4453));
  await p.locator("#tip").filter({ hasText: "Low pressure" }).waitFor();
  assert.match(
    await p.locator("#tip").innerText(),
    /Main and upgrade 1 small pipe tile/,
  );
  await p.screenshot({ path: "tests/pipe-hover.png" });
  await p.mouse.click(...tile(4453));
  assert.match(await p.locator(".pressureInfo").innerText(), /Low pressure/);
  await run("cutPipe", 4759, 4353, 0);
  await run("main", 4759, 4756, 8);
  await p.waitForTimeout(900);
  const done = await save();
  assert.equal(done.coins, start.coins - 24);
  assert.equal(done.plots[4954].watered, true);
  assert.equal(done.plots[4559].building, 0);
  assert.ok(
    done.valley.lines.c[47][59] === "1" && done.valley.lines.w[47][59] === "2",
  );
  await grid("inspect");
  await p.screenshot({ path: "tests/utilities-online.png" });
  await p.mouse.click(...tile(4756));
  const setting = (key, value) =>
    p.locator('[data-grid-set="' + key + '"]').selectOption(value);
  await setting("priority", "2");
  await setting("hours", "3");
  const schedule = await save();
  assert.equal(schedule.plots[4756].priority, 2);
  assert.equal(schedule.plots[4756].hours, 3);
  await setting("hours", "0");
  await p.keyboard.press("Escape");
  await p.click("#quests");
  assert.match(await p.locator("#body").innerText(), /Power a river pump/);
  assert.ok((await p.locator(".objective.met").count()) >= 2);
  await p.click("#close");
  await p.click("#utilities");
  await run("valve", 4758, 4758, 3);
  await run("valve", 4758, 4758, 0);
  await p.mouse.move(...tile(4758));
  await p.locator("#tip").filter({ hasText: "Valve closed" }).waitFor();
  assert.match(await p.locator("#tip").innerText(), /reopen/);
  await p.reload();
  await p.locator('[data-grid="cable"]').waitFor();
  const restored = await save();
  assert.equal(restored.valley.lines.w[47][58], "6");
  assert.equal(restored.plots[4756].priority, 2);
  await run("switch", 4559, 4559, 3);
  await run("switch", 4559, 4559, 0);
  await grid("inspect");
  await p.mouse.move(...tile(4559));
  await p.locator("#tip").filter({ hasText: "Switch off" }).waitFor();
  assert.match(await p.locator("#tip").innerText(), /Select Switch/);
  await p.screenshot({ path: "tests/cable-hover.png" });
  await p.mouse.click(...tile(4559));
  assert.match(
    await p.locator(".circuitInfo").innerText(),
    /restore the connection/,
  );
  await run("switch", 4559, 4559, 0);
  await run("cutCable", 4759, 4759, 0);
  const after = await save();
  assert.equal(after.valley.lines.w[47][59], "2");
  assert.equal(after.valley.lines.c[47], undefined);
  await grid("build");
  await p.locator('[data-do="design:57"]').waitFor();
  await p.click("#close");
  await p.setViewportSize({ width: 390, height: 844 });
  await p.click("#utilities");
  await p.screenshot({ path: "tests/utilities-mobile.png" });
  assert.ok(
    await p
      .locator(".mgBody")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  );
  assert.deepEqual(errors, []);
  console.log(
    "Utilities preview, drag, charge, irrigation, objectives, valve, reload, removal and phone width passed",
  );
} finally {
  await browser.close();
}
