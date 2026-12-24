import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import { createRequire } from "node:module";
import { readdir, readFile } from "node:fs/promises";
import { existsSync } from "node:fs";
import { brotliCompressSync } from "node:zlib";

const { chromium, devices, webkit } = createRequire(import.meta.url)(
  process.env.NEW_RISE_PLAYWRIGHT || "playwright-core",
);
const assets = [new Map(), new Map()];
const add = (version, path, data) =>
  assets[version].set(path, brotliCompressSync(data));
const old = (path) =>
  execFileSync("git", ["show", "3d73870:" + path], { maxBuffer: 1000000 });
add(
  0,
  "/",
  old("index.html")
    .toString()
    .replace('<html lang="en">', '<html lang="en" data-storage="browser">'),
);
for (const path of execFileSync(
  "git",
  ["ls-tree", "-r", "--name-only", "3d73870", "src"],
  { encoding: "utf8" },
)
  .trim()
  .split(/\r?\n/)) {
  if (/\.(js|css)$/.test(path)) add(0, "/" + path, old(path));
}
add(1, "/", await readFile("dist/index.html"));
for (const file of await readdir("dist/src", { recursive: true })) {
  if (/\.(js|css)$/.test(file))
    add(
      1,
      "/src/" + file.replaceAll("\\", "/"),
      await readFile("dist/src/" + file),
    );
}
let revision = 0;
const server = createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  const body = assets[revision].get(path);
  if (!body) return res.writeHead(404).end();
  res
    .writeHead(200, {
      "Content-Encoding": "br",
      "Cache-Control": "no-store",
      "Content-Type":
        path === "/"
          ? "text/html"
          : path.endsWith(".css")
            ? "text/css"
            : "text/javascript",
    })
    .end(body);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const url = "http://127.0.0.1:" + server.address().port;
let browser, safari;
try {
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.BROWSER_EXECUTABLE,
  });
  async function profile(phone, slow, legacy = false) {
    const context = await browser.newContext(
      phone
        ? {
            ...devices[legacy ? "iPhone SE" : "Pixel 7"],
            serviceWorkers: "block",
          }
        : { serviceWorkers: "block" },
    );
    const page = await context.newPage(),
      errors = [],
      failed = [],
      spotify = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("response", (r) => {
      if (r.status() >= 400) failed.push(r.url() + ":" + r.status());
    });
    await context.route("**/lanterns.flac", (r) => {
      spotify.push(r.request().url());
      return r.abort();
    });
    await page.addInitScript((legacy) => {
      if (legacy) {
        for (const [prototype, names] of [
          [Array.prototype, ["at", "flat", "flatMap"]],
          [String.prototype, ["at", "replaceAll"]],
          [Object, ["hasOwn", "fromEntries"]],
          [CanvasRenderingContext2D.prototype, ["roundRect"]],
          [Crypto.prototype, ["randomUUID"]],
          [HTMLElement.prototype, ["animate"]],
          [window, ["PointerEvent", "ResizeObserver", "structuredClone"]],
        ])
          for (const name of names)
            Object.defineProperty(prototype, name, {
              value: undefined,
              writable: true,
              configurable: true,
            });
        for (const name of ["showModal", "show", "close"])
          Object.defineProperty(HTMLDialogElement.prototype, name, {
            value: undefined,
            configurable: true,
          });
        Object.defineProperty(window, "HTMLDialogElement", {
          value: undefined,
          configurable: true,
        });
        Object.defineProperty(MediaQueryList.prototype, "addEventListener", {
          value: undefined,
          configurable: true,
        });
      }
      window.openingProof = {};
      new PerformanceObserver((l) =>
        l.getEntries().forEach((e) => (openingProof[e.name] = e.startTime)),
      ).observe({ type: "paint", buffered: true });
      new MutationObserver(() => {
        if (
          document.querySelector("main:not([inert])") &&
          !document.getElementById("openingFarm") &&
          !openingProof.ready
        )
          openingProof.ready = performance.now();
      }).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
        attributeFilter: ["inert"],
      });
    }, legacy);
    if (slow) {
      const session = await context.newCDPSession(page);
      await session.send("Network.enable");
      await session.send("Network.emulateNetworkConditions", {
        offline: false,
        latency: 180,
        downloadThroughput: 200000,
        uploadThroughput: 93750,
      });
      await session.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    }
    return { context, page, errors, failed, spotify, phone };
  }
  async function run(p, search = "") {
    await p.page.goto(url + search, { waitUntil: "commit" });
    await p.page.waitForFunction(
      () => window.openingProof.ready,
      {},
      { timeout: 25000 },
    );
    const before = await p.page.evaluate(() => {
      const world = document.getElementById("world"),
        data = world
          .getContext("2d")
          .getImageData(world.width / 2, world.height / 2, 1, 1).data;
      const critical = performance
        .getEntriesByType("resource")
        .filter((r) => r.responseEnd && r.responseEnd <= openingProof.ready);
      return {
        paint: Math.round(openingProof["first-contentful-paint"]),
        ready: Math.round(openingProof.ready),
        requests: critical.length + 1,
        bytes: critical.reduce(
          (n, r) => n + r.encodedBodySize,
          performance.getEntriesByType("navigation")[0].encodedBodySize,
        ),
        demo: critical.some((r) => /\/(tour|worksfarm)-/.test(r.name)),
        width: world.width,
        height: world.height,
        pixel: [...data],
        id: localStorage.getItem("new-rise.homestead.6.browser"),
      };
    });
    assert.ok(
      before.width > 100 && before.height > 100 && before.pixel[3] === 255,
    );
    const button = p.page.locator("#home");
    if (p.phone) await button.tap();
    else await button.click();
    await p.page
      .locator("dialog[data-view][open]")
      .waitFor({ state: "visible", timeout: 4000 });
    before.interaction = await p.page.evaluate(() =>
      Math.round(performance.now()),
    );
    assert.deepEqual(p.errors, []);
    assert.deepEqual(p.failed, []);
    assert.deepEqual(p.spotify, []);
    return before;
  }
  for (const phone of process.env.MOBILE_BOOT_CHECK_ONLY ? [] : [true, false]) {
    for (const version of [0, 1]) {
      revision = version;
      for (let trial = 1; trial <= 2; trial++) {
        const p = await profile(phone, phone);
        const { id, ...result } = await run(p);
        assert.equal(result.demo, false);
        console.log(JSON.stringify({ phone, version, trial, ...result }));
        await p.context.close();
      }
    }
  }
  revision = 0;
  const shared = await profile(false, false);
  const before = await run(shared);
  revision = 1;
  const after = await run(shared);
  assert.equal(after.id, before.id);
  await shared.context.close();
  const legacy = await profile(true, false, true);
  const { id, ...legacyResult } = await run(legacy);
  assert.match(
    id,
    /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/,
  );
  await legacy.page.locator("#close").tap();
  const cameraMarker = () =>
    legacy.page.locator("#barn").evaluate((node) => node.style.left);
  const initialPosition = await cameraMarker();
  const input = await legacy.context.newCDPSession(legacy.page);
  const sendTouch = (type, points) =>
    input.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map(([x, y, id]) => ({ x, y, id })),
    });
  await sendTouch("touchStart", [[130, 275, 1]]);
  for (let x = 144; x <= 214; x += 14)
    await sendTouch("touchMove", [[x, 275, 1]]);
  await sendTouch("touchEnd", []);
  await legacy.page.waitForFunction(
    (x) => document.getElementById("barn").style.left !== x,
    initialPosition,
  );
  const draggedPosition = await cameraMarker();
  await sendTouch("touchStart", [[100, 270, 1]]);
  await sendTouch("touchStart", [
    [100, 270, 1],
    [220, 270, 2],
  ]);
  await sendTouch("touchMove", [
    [85, 260, 1],
    [235, 280, 2],
  ]);
  await sendTouch("touchCancel", []);
  await sendTouch("touchStart", [[90, 280, 3]]);
  for (let x = 108; x <= 180; x += 18)
    await sendTouch("touchMove", [[x, 280, 3]]);
  await sendTouch("touchEnd", []);
  await legacy.page.waitForFunction(
    (x) => document.getElementById("barn").style.left !== x,
    draggedPosition,
  );
  assert.deepEqual(legacy.errors, []);
  console.log(
    "Legacy canvas drag pans the camera and resumes after pinch cancellation.",
  );
  console.log(JSON.stringify({ legacyAPIEmulation: true, ...legacyResult }));
  await legacy.context.close();
  const demo = await profile(true, false);
  assert.equal((await run(demo, "/?tour")).demo, true);
  await demo.context.close();
  const retry = await profile(true, false);
  await retry.page.route("**/src/game.js", (r) => r.abort());
  await retry.page.goto(url);
  await retry.page.getByText(/Could not open the farm/).waitFor();
  await retry.page.unroute("**/src/game.js");
  await retry.page.getByRole("button", { name: "Open in Safe Mode" }).tap();
  await retry.page.waitForFunction(() => window.openingProof.ready);
  assert.match(retry.page.url(), /\?safe=1$/);
  console.log(
    "Same browser farm ID survives old-to-new launch; demo deferred; bundle failure and Safe Mode reload passed.",
  );
  if (existsSync(webkit.executablePath())) {
    safari = await webkit.launch();
    const context = await safari.newContext({
      ...devices["iPhone SE"],
      serviceWorkers: "block",
    });
    const page = await context.newPage();
    const errors = [],
      failed = [],
      spotify = [];
    page.on("pageerror", (error) => errors.push(error.message));
    page.on("response", (r) => {
      if (r.status() >= 400) failed.push(r.url());
    });
    await context.route("**/lanterns.flac", (r) => {
      spotify.push(r.request().url());
      return r.abort();
    });
    await page.addInitScript(() => {
      window.openingProof = {};
      new MutationObserver(() => {
        if (
          document.querySelector("main:not([inert])") &&
          !document.getElementById("openingFarm") &&
          !openingProof.ready
        )
          openingProof.ready = performance.now();
      }).observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
      });
    });
    const { id, ...webkitProof } = await run({
      context,
      page,
      errors,
      failed,
      spotify,
      phone: true,
    });
    console.log(
      JSON.stringify({ modernWebKit: safari.version(), ...webkitProof }),
    );
    await context.close();
  } else
    console.log(
      "WebKit binary unavailable; the removed API test uses Chromium, not Safari.",
    );
} finally {
  await safari?.close();
  await browser?.close();
  server.close();
}
