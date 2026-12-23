import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { once } from "node:events";
import { supply } from "./supplied.js";
import { fresh, upgrade, upgrades } from "../src/farm.js";
import { readFarm } from "../src/transfer.js";

let url = process.env.NEW_RISE_ONLINE_URL;
let server, browser;
try {
  if (!url) {
    server = createServer(async (req, res) => {
      const path = req.url === "/" ? "/index.html" : req.url;
      if (!/^\/(index\.html|src\/[a-z]+\.(css|js))$/.test(path))
        return res.writeHead(404).end();
      const type = path.endsWith(".js") ? "javascript" : path.split(".").pop();
      res.setHeader("Content-Type", "text/" + type);
      res.end(await readFile("dist" + path));
    }).listen(0, "127.0.0.1");
    await once(server, "listening");
    url = "http://127.0.0.1:" + server.address().port + "/";
  }
  browser = await chromium.launch({
    executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
    headless: true,
    timeout: 60000,
  });
  const page = await browser.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("request", (r) => {
    if (new URL(r.url()).pathname === "/farm")
      errors.push("Server save requested");
  });
  const action = (name) => page.locator('[data-do="' + name + '"]').first();
  const coins = async () => {
    await page.waitForSelector("main:not([hidden]):not([inert])");
    return page.textContent("#coins");
  };
  await page.goto(url);
  const original = await coins();
  await page.click("#journal");
  const [download] = await Promise.all([
    page.waitForEvent("download"),
    action("exportFarm").click(),
  ]);
  const buffer = await readFile(await download.path());
  readFarm(buffer.toString());
  await page.click("#close");
  await page.click("#sell");
  await action("seeds").click();
  await action("trade:0:1").click();
  await page.click("#close");
  const changed = await coins();
  assert.notEqual(original, changed);
  await page.evaluate(async () => {
    const { saveFarm } = await import("/src/main.js");
    for (let i = 0; i < 24; i++)
      if (!(await saveFarm())) throw Error("Failed checkpoint");
  });
  await page.reload();
  assert.equal(await coins(), changed);
  await page.click("#journal");
  const [chooser] = await Promise.all([
    page.waitForEvent("filechooser"),
    action("importFarm").click(),
  ]);
  page.once("dialog", (d) =>
    d.type() === "confirm" ? d.accept() : d.dismiss(),
  );
  await Promise.all([
    page.waitForEvent("load"),
    chooser.setFiles({
      name: "test.newrise",
      mimeType: "application/json",
      buffer,
    }),
  ]);
  assert.equal(await coins(), original);
  await page.reload();
  assert.equal(await coins(), original);
  // Start a second, isolated farm with an hour still on the clock.
  const barn = await browser.newPage();
  barn.setDefaultTimeout(15000);
  barn.on("pageerror", (e) => errors.push(e.message));
  const farm = fresh();
  farm.coins = 10000;
  farm.materials = [500, 500];
  supply(farm);
  assert.ok(upgrade(farm));
  await barn.addInitScript((save) => {
    const key = "new-rise.homestead.6";
    if (!localStorage.getItem(key))
      localStorage.setItem(key, JSON.stringify(save));
  }, farm);
  await barn.goto(url);
  // Move only this page's farm clock. The normal simulation finishes the work.
  const wait = (hours) =>
    barn.evaluate(
      async (ms) => {
        const clock = await import("/src/clock.js");
        clock.freezeClock(clock.gameNow() + ms);
        clock.resumeClock();
      },
      hours * 3600000 + 1000,
    );
  const checkLevel = async (level) => {
    await barn
      .locator("#level")
      .filter({ hasText: "Barn Lv. " + level + " ·" })
      .waitFor({ state: "attached" });
    assert.equal(
      await barn.textContent("#coins"),
      await barn.evaluate((n) => n.toLocaleString(), farm.coins),
    );
  };
  await barn.waitForSelector("main:not([hidden]):not([inert])");
  await barn.waitForTimeout(2000);
  assert.match(await barn.textContent("#level"), /Lv\. 1 → 2 ·/);
  await wait(upgrades[1].hours);
  await checkLevel(2);
  const build = barn.locator('[data-do="build"]');
  for (let level = 2; level < upgrades.length; level++) {
    await barn.click("#home");
    await barn.click('[data-do="upgrade"]');
    assert.match(
      await build.innerText(),
      new RegExp(upgrades[level].hours + " hour"),
    );
    await build.click();
    await barn.click("#close");
    farm.coins -= upgrades[level].coins;
    await wait(upgrades[level].hours);
    await checkLevel(level + 1);
  }
  assert.equal(await build.count(), 0);
  assert.ok(
    await barn.evaluate(async () => (await import("/src/main.js")).saveFarm()),
  );
  await barn.reload();
  await checkLevel(9);
  console.log(
    "Hosted barn waited for its timer, timed upgrades through level 9 persisted after reload.",
  );
  assert.deepEqual(errors, []);
  console.log(
    "Opera GX passed hosted purchase, 24 saves, reload, export and import",
    original,
    changed,
    await coins(),
  );
} finally {
  await browser?.close();
  server?.close();
}
