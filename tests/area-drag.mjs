import { checkpoint } from "./saved.js";
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { fresh, index, center, barn } from "../src/farm.js";
import { hire } from "../src/valley.js";
import { workBox } from "../src/workbox.js";
import { limits } from "../src/world.js";
import { mkdtemp, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { createServer } from "node:net";

const before = process.argv.includes("--baseline");
const output =
  process.env.NEW_RISE_BOX_PROOF || join(tmpdir(), "new-rise-box-proof");
await mkdir(output, { recursive: true });
const data = await mkdtemp(join(tmpdir(), "new-rise-area-drag-fixture-"));
const socket = createServer();
await new Promise((resolve) => socket.listen(0, "127.0.0.1", resolve));
const port = socket.address().port;
await new Promise((resolve) => socket.close(resolve));
const url = "http://127.0.0.1:" + port;
const server = spawn(process.execPath, ["serve.js"], {
  env: { ...process.env, NEW_RISE_PORT: String(port), NEW_RISE_DATA: data },
  stdio: ["ignore", "pipe", "inherit"],
  windowsHide: true,
});
let browser;
try {
  await new Promise((resolve, reject) => {
    const timer = setTimeout(
      () => reject(Error("Preview server did not start")),
      10000,
    );
    server.once("exit", () => {
      clearTimeout(timer);
      reject(Error("Preview exited"));
    });
    server.stdout.on("data", (d) => {
      if (d.toString().includes("New Rise running")) {
        clearTimeout(timer);
        resolve();
      }
    });
  });
  browser = await chromium.launch({
    executablePath:
      process.env.BROWSER_EXECUTABLE ||
      process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
    headless: true,
  });
  const s = fresh(),
    key = "new-rise.homestead.6";
  s.level = 4;
  s.coins = 4000;
  s.materials = [100, 100];
  for (let k = 0; k < 5; k++) hire(s, k);
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.setDefaultTimeout(10000);
  await page.route("**/*", (route) =>
    new URL(route.request().url()).origin === url
      ? route.continue()
      : route.abort(),
  );
  await page.addInitScript(
    ([game, key]) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(game));
    },
    [s, key],
  );
  await page.goto(url);
  const click = (id) => page.locator("#" + id).click();
  const cmd = (id) =>
    page
      .locator('[data-do="' + id + '"]')
      .first()
      .click();
  const mode = page.locator("#mode");
  const screen = (i) => {
    const p = center(i),
      z = limits(1280, 800).start;
    return [640 + (p.x - barn.x - 35) * z, 400 + (p.y - barn.y + 32) * z];
  };
  const startDrag = async (a, b) => {
    await page.mouse.move(...screen(a));
    await page.mouse.down();
    await page.mouse.move(...screen(b), { steps: 6 });
  };
  const frame = () =>
    page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        ),
    );
  const snap = async (name) => {
    await frame();
    await page.screenshot({ path: join(output, name + ".png") });
  };
  const mine = async () => {
    await click("crew");
    await cmd("worker:2");
    await cmd("order:Mine:0");
  };
  const a = index(44, 48),
    b = index(49, 51);
  await mine();
  await startDrag(a, b);
  await mode.filter({ hasText: before ? "Screen box" : "6 × 4" }).waitFor();
  await snap(before ? "miner-before" : "miner-after");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  if (!before) {
    const read = () => checkpoint(page, key);
    assert.equal(
      (await read()).valley.workers[2].queue.length,
      0,
      "Escape must discard a pending area",
    );
    await mine();
    const emptyA = index(47, 50),
      emptyB = index(48, 50);
    assert.equal(
      workBox(s, 2, { action: "Mine" }, emptyA, emptyB).jobs.length,
      0,
    );
    await startDrag(emptyA, emptyB);
    await mode.filter({ hasText: "Mine × 0" }).waitFor();
    await snap("miner-no-targets-after");
    await page.keyboard.press("Escape");
    await page.mouse.up();
    await mine();
    await startDrag(b, a);
    await mode.filter({ hasText: "6 × 4" }).waitFor();
    await page.mouse.up();
    const expected = workBox(
      s,
      2,
      { action: "Mine" },
      b,
      a,
      [],
      Date.now(),
    ).jobs.map((job) => job.i);
    assert.ok(expected.length > 0);
    assert.deepEqual(
      (await read()).valley.workers[2].queue.map((job) => job.i),
      expected,
      "reverse drag queues only eligible tiles",
    );
    await page.keyboard.press("Escape");
    await click("crew");
    await cmd("zones");
    await cmd("draw:2");
    await startDrag(a, b);
    await snap("quarry-routine-after");
    await page.mouse.up();
    await cmd("assignZone:2");
    const farm = await read();
    const quarry = farm.valley.zones.find((zone) => zone.kind === 2);
    assert.deepEqual([quarry.a, quarry.b], [a, b]);
    assert.equal(farm.valley.workers[2].zone, quarry.id);
    await click("close");
    const plotBefore = (await read()).plots[index(46, 52)];
    await click("plow");
    await click("fieldBox");
    await startDrag(index(46, 52), index(48, 53));
    await snap("box-plow-after");
    await page.mouse.up();
    await cmd("cancelReview");
    assert.deepEqual((await read()).plots[index(46, 52)], plotBefore);

    const phone = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    phone.on("pageerror", (error) => errors.push(error.message));
    await phone.route("**/*", (route) =>
      new URL(route.request().url()).origin === url
        ? route.continue()
        : route.abort(),
    );
    await phone.addInitScript(
      ([game, key]) => localStorage.setItem(key, JSON.stringify(game)),
      [s, key],
    );
    await phone.goto(url);
    await phone.locator("#crew").tap();
    await phone.locator('[data-do="worker:2"]').first().tap();
    await phone.locator('[data-do="order:Mine:0"]').first().tap();
    const touch = await phone.context().newCDPSession(phone);
    const position = (i) => {
      const p = center(i),
        z = limits(390, 844).start;
      return {
        x: 195 + (p.x - barn.x - 35) * z,
        y: 422 + (p.y - barn.y + 32) * z,
      };
    };
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchStart",
      touchPoints: [position(a)],
    });
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [position(b)],
    });
    await phone.locator("#toolNote").filter({ hasText: "6 × 4" }).waitFor();
    await phone.screenshot({ path: join(output, "miner-touch-after.png") });
    await touch.send("Input.dispatchTouchEvent", {
      type: "touchEnd",
      touchPoints: [],
    });
    const mobileJobs = (
      await checkpoint(phone, key)
    ).valley.workers[2].queue.map((job) => job.i);
    assert.deepEqual(
      [...mobileJobs].sort(),
      [...expected].sort(),
      "touch drag selects the same tile area",
    );
    await phone.close();
  }
  assert.deepEqual(errors, []);
  console.log(
    (before
      ? "Baseline before image captured"
      : "Miner, Quarry routine, plow and touch grid drags passed") +
      ": " +
      output,
  );
} finally {
  if (browser) await browser.close();
  server.kill();
}
