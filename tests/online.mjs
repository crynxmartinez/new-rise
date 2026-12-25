import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { once } from "node:events";
import { supply } from "./supplied.js";
import { fresh, upgrade, upgrades } from "../src/farm.js";
import { readFarm } from "../src/transfer.js";

let url = process.env.NEW_RISE_ONLINE_URL;
let hosted = url;
let server, browser;
try {
  if (!url) {
    server = createServer(async (req, res) => {
      const path = req.url === "/" ? "/index.html" : req.url;
      if (
        !/^\/(index\.html|src\/(?:chunks\/)?[a-zA-Z0-9-]+\.(css|js))$/.test(
          path,
        )
      )
        return res.writeHead(404).end();
      const type = path.endsWith(".js") ? "javascript" : path.split(".").pop();
      res.setHeader("Content-Type", "text/" + type);
      res.end(await readFile("dist" + path));
    }).listen(0, "127.0.0.1");
    await once(server, "listening");
    url = "http://127.0.0.1:" + server.address().port + "/";
    // The same build under a hosted name, so hosted-only behavior is covered.
    hosted = "http://farm.test:" + server.address().port + "/";
  }
  browser = await chromium.launch({
    executablePath:
      process.env.BROWSER_EXECUTABLE ||
      process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
    headless: true,
    args: ["--host-resolver-rules=MAP farm.test 127.0.0.1"],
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
  await page.click("#settings");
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
    const { saveFarm } = await import("/src/game.js");
    for (let i = 0; i < 24; i++)
      if (!(await saveFarm())) throw Error("Failed checkpoint");
  });
  await page.reload();
  assert.equal(await coins(), changed);
  await page.click("#settings");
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
  await checkInstant();
  if (server) await checkTimed();
  assert.deepEqual(errors, []);
  console.log(
    "Browser passed hosted purchase, 24 saves, reload, export and import",
    original,
    changed,
    await coins(),
  );

  function startedFarm() {
    const farm = fresh();
    farm.coins = 10000;
    farm.materials = [500, 500];
    supply(farm);
    assert.ok(upgrade(farm));
    return farm;
  }
  async function openBarn(address, farm) {
    const barn = await browser.newPage();
    barn.setDefaultTimeout(15000);
    barn.on("pageerror", (e) => errors.push(e.message));
    await barn.addInitScript((save) => {
      const key = "new-rise.homestead.6";
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(save));
    }, farm);
    if (address === url && server) await barn.clock.install();
    await barn.goto(address);
    await barn.waitForSelector("main:not([hidden]):not([inert])");
    return barn;
  }
  // An upgrade already on the clock finishes at once, and so does the next one.
  async function checkInstant() {
    const barn = await openBarn(hosted, startedFarm());
    const level = (n) =>
      barn
        .locator("#level")
        .filter({ hasText: "Barn Lv. " + n + " ·" })
        .waitFor({ state: "attached" });
    await level(2);
    await barn.click("#home");
    await barn.click('[data-do="upgrade"]');
    const build = barn.locator('[data-do="build"]');
    assert.match(await build.innerText(), /Instant/);
    await build.click();
    await level(3);
    await barn.close();
    console.log("Hosted barn upgrades finished without a timer.");
  }
  async function checkTimed() {
    const farm = startedFarm();
    const barn = await openBarn(url, farm);
    // Move only this page's farm clock. The normal simulation finishes the work.
    const wait = (hours) => barn.clock.fastForward(hours * 3600000 + 1000);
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
      await barn.evaluate(async () =>
        (await import("/src/game.js")).saveFarm(),
      ),
    );
    await barn.reload();
    await checkLevel(9);
    console.log(
      "Local barn waited for its timer, timed upgrades through level 9 persisted after reload.",
    );
  }
} finally {
  await browser?.close();
  server?.close();
}
