// Self-contained: serves the hosted build from dist, like tests/online.mjs.
import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { once } from "node:events";
import assert from "node:assert/strict";
import { fresh } from "../src/farm.js";
import { partsOf } from "../src/snapshots.js";

const server = createServer(async (req, res) => {
  const path = req.url === "/" ? "/index.html" : req.url;
  if (!/^\/(index\.html|src\/(?:chunks\/)?[a-zA-Z0-9-]+\.(css|js))$/.test(path))
    return res.writeHead(404).end();
  const type = path.endsWith(".js") ? "javascript" : path.split(".").pop();
  res.setHeader("Content-Type", "text/" + type);
  res.end(await readFile("dist" + path));
}).listen(0, "127.0.0.1");
await once(server, "listening");
const url = "http://127.0.0.1:" + server.address().port + "/";
const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER_EXECUTABLE ||
    process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 60000,
});
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(() => {
    window.persistCalls = 0;
    const real = StorageManager.prototype.persist;
    StorageManager.prototype.persist = function () {
      window.persistCalls++;
      return real.call(this);
    };
  });
  const opened = () => page.waitForSelector("main:not([hidden]):not([inert])");
  const coins = async () => {
    await opened();
    return page.textContent("#coins");
  };
  await page.goto(url);
  const initial = await coins();
  assert.equal(await page.evaluate(() => window.persistCalls), 1);

  const frames = await page.evaluate(async () => {
    const pause = (ms) => new Promise((r) => setTimeout(r, ms));
    const proto = CanvasRenderingContext2D.prototype;
    const real = proto.setTransform;
    let thrown = false,
      calls = 0;
    proto.setTransform = function (...args) {
      if (!thrown) {
        thrown = true;
        throw Error("one bad frame");
      }
      calls++;
      return real.apply(this, args);
    };
    await pause(1000);
    calls = 0;
    await pause(1000);
    proto.setTransform = real;
    return { thrown, calls };
  });
  assert.ok(frames.thrown && frames.calls > 0, "Drawing stopped");
  assert.deepEqual(errors, ["one bad frame"]);

  // Lose the saved farm the way a browser clears site data.
  const lose = async () => {
    await page.goto(url + "src/game.css");
    await page.evaluate(async () => {
      for (const { name } of await indexedDB.databases())
        await new Promise((resolve, reject) => {
          const gone = indexedDB.deleteDatabase(name);
          gone.onsuccess = resolve;
          gone.onerror = reject;
        });
    });
    await page.goto(url);
    await page.waitForSelector("#recovery[open]");
    assert.match(
      await page.innerText("#recovery"),
      /Browser save missing[\s\S]*Import a save[\s\S]*Start a new farm/,
    );
  };
  await lose();
  const pick = async (buffer) => {
    const [chooser] = await Promise.all([
      page.waitForEvent("filechooser"),
      page.click("#importRecovery"),
    ]);
    await chooser.setFiles({
      name: "test.newrise",
      mimeType: "application/json",
      buffer: Buffer.from(buffer),
    });
  };
  await pick("{broken");
  await page
    .locator("#recovery")
    .filter({ hasText: "not a valid New Rise save" })
    .waitFor();
  const saved = fresh();
  saved.coins = 777;
  await Promise.all([
    page.waitForEvent("load"),
    pick(
      JSON.stringify({
        format: "new-rise-v1",
        parts: partsOf(saved, [], Date.now()),
      }),
    ),
  ]);
  assert.equal(await coins(), "777");

  await lose();
  page.once("dialog", (d) => d.accept());
  await Promise.all([page.waitForEvent("load"), page.click("#freshRecovery")]);
  assert.equal(await coins(), initial);
  await page.reload();
  assert.equal(await coins(), initial);

  await page.evaluate(() => {
    CanvasRenderingContext2D.prototype.setTransform = () => {
      throw Error("always bad");
    };
  });
  await page.waitForSelector("#recovery[open]");
  assert.match(await page.innerText("#recovery"), /farm view stopped/);
  assert.deepEqual(errors, ["one bad frame", "always bad"]);
  console.log(
    "Frame errors, lost storage, import and new farm recovery passed.",
  );
} finally {
  await browser.close();
  server.close();
}
