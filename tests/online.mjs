import { chromium } from "playwright-core";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
import { once } from "node:events";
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
    await page.waitForSelector("main:not([hidden])");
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
