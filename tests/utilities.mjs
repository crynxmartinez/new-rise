import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { utilityFarm } from "../src/tour.js";
import { setPlot, owned, valid } from "../src/farm.js";
import { install, quoteLine } from "../src/lines.js";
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
    if (!(await p.locator('[data-grid="' + cmd + '"]').count()))
      await grid("maintenance");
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
  await p.keyboard.press("Escape");
  await p.waitForTimeout(200);
  await p.screenshot({ path: "tests/utility-badges.png" });
  await p.click("#utilities");
  await p.screenshot({ path: "tests/utilities-start.png" });
  assert.equal(await p.locator(".netMeter").count(), 2);
  assert.match(await p.innerText(".netIssues"), /3 buildings need attention/);
  await grid("layer:c");
  assert.match(await p.innerText("#netQuote"), /Power only/);
  await grid("layer:w");
  assert.match(await p.innerText("#netQuote"), /Water only/);
  await grid("inspect");
  await grid("help");
  assert.match(await p.innerText(".gridGuide"), /Connect a sprinkler/);
  assert.match(await p.innerText(".gridGuide"), /without pipes or power/);
  assert.match(await p.innerText(".gridGuide"), /needs 4 L\/min/);
  assert.match(await p.innerText(".gridGuide"), /11×11/);
  await grid("help");
  await grid("storage");
  await p.locator('[data-grid-set="reserve"]').selectOption("30");
  await grid("storage");
  const start = await save();
  assert.equal(start.valley.waterReserve, 30);
  await p.mouse.click(...tile(4759));
  await grid("smart:c");
  assert.match(await p.innerText(".quote"), /5 gold/);
  await grid("cancel");
  assert.equal((await save()).coins, start.coins);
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
  await grid("trace:w");
  assert.match(await p.innerText(".utilitySite"), /River pump/);
  await p.screenshot({ path: "tests/utility-trace.png" });
  await grid("trace:w");
  const setting = (key, value) =>
    p.locator('[data-grid-set="' + key + '"]').selectOption(value);
  await setting("district:w", "2");
  assert.match(await p.innerText(".quote"), /Farming/);
  await grid("cancel");
  await setting("hours", "4");
  await p
    .locator(".utilitySite")
    .filter({ hasText: "Waiting for dry" })
    .waitFor();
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
  await grid("maintenance");
  await grid("cutCable");
  await p.mouse.click(...tile(4559));
  assert.match(await p.innerText(".netLoss"), /Sprinkler/);
  await p.screenshot({ path: "tests/utility-outage.png" });
  await grid("cancel");
  await grid("history");
  await p.locator(".utilityChart").first().waitFor();
  await p.screenshot({ path: "tests/utility-usage.png" });
  await grid("history");
  await grid("retrofits");
  assert.match(await p.innerText(".gridGuide"), /Unlock at Barn 3/);
  await grid("retrofits");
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
  await p.click("#farmMenu");
  await p.click("#utilities");
  await p.screenshot({ path: "tests/utilities-mobile.png" });
  await grid("tools");
  assert.ok(
    await p.locator('[data-grid="cable"]').evaluate((el) => {
      const rect = el.getBoundingClientRect(),
        view = el.closest(".mgBody").getBoundingClientRect();
      return rect.top >= view.top && rect.bottom <= view.bottom;
    }),
  );
  await grid("find:4759");
  assert.match(await p.innerText(".utilitySite"), /Missing cable/);
  assert.match(await p.innerText(".utilitySite"), /2 kW · Off/);
  await grid("repair:cable");
  assert.match(await p.innerText("#netQuote"), /Drag from a generator/);
  await grid("maintenance");
  assert.ok(
    await p
      .locator(".mgBody")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  );
  const sample = utilityFarm();
  sample.level = 5;
  setPlot(sample, 4556, { building: 59, volume: 9000 });
  assert.equal(
    install(sample, quoteLine(sample, "pipe", 4756, 4759, owned), owned),
    "",
  );
  setPlot(sample, 4356, { building: 54, charge: 900 });
  for (const [a, b] of [
    [4356, 4359],
    [4359, 4759],
  ]) {
    assert.equal(
      install(sample, quoteLine(sample, "cable", a, b, owned), owned),
      "",
    );
  }
  assert.ok(valid(sample));
  const charged = await browser.newPage({
    viewport: { width: 390, height: 844 },
  });
  charged.setDefaultTimeout(10000);
  charged.on("pageerror", (e) => errors.push(e.message));
  await charged.addInitScript(
    (s) => localStorage.setItem("new-rise.utilities.1", JSON.stringify(s)),
    sample,
  );
  await charged.goto(url + "?utilities");
  const battery = charged.locator(".batteryLink");
  await battery.click();
  assert.match(await charged.innerText(".powerGauge"), /kW spare/);
  assert.match(await battery.innerText(), /\d+%/);
  assert.match(await battery.innerText(), /All towers · 150 \/ 300 L/);
  assert.match(await charged.innerText(".utilityDesk"), /Lowest pressure/);
  for (const selector of [
    ".batteryLink .chargeGauge:first-child .supplyTrack",
    ".batteryLink .chargeGauge:nth-child(2) .supplyTrack",
    ".powerGauge .supplyTrack",
    ".netMeter.w .supplyTrack",
  ]) {
    assert.ok(
      await charged
        .locator(selector)
        .evaluate((el) => el.offsetWidth >= 100 && el.offsetHeight >= 7),
      selector,
    );
  }
  assert.match(await charged.innerText(".gridGuide"), /Charging/);
  assert.ok(
    await charged
      .locator(".mgBody")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  );
  await charged.screenshot({ path: "tests/charge-mobile.png" });
  await charged.click('[data-grid="find:4356"]');
  assert.match(await charged.innerText(".utilitySite"), /This battery/);
  await charged.setViewportSize({ width: 1280, height: 820 });
  await charged.screenshot({ path: "tests/charge-circuit.png" });
  await charged.click('[data-grid="detail"]');
  await charged.locator("dialog[open] .chargeGauge").waitFor();
  await charged.screenshot({ path: "tests/charge-building.png" });
  await charged.close();
  assert.deepEqual(errors, []);
  console.log(
    "Utilities preview, drag, charge, irrigation, objectives, valve, reload, removal and phone width passed",
  );
} finally {
  await browser.close();
}
