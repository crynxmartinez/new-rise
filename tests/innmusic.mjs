import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { spawn } from "node:child_process";
import { createServer } from "node:net";
import { checkpoint } from "./saved.js";

const { chromium } = createRequire(import.meta.url)(
  process.env.NEW_RISE_PLAYWRIGHT || "playwright-core",
);
const socket = createServer();
await new Promise((r) => socket.listen(0, "127.0.0.1", r));
const port = socket.address().port;
await new Promise((r) => socket.close(r));
const origin = "http://127.0.0.1:" + port,
  data = await mkdtemp(join(tmpdir(), "new-rise-lantern-test-"));
const server = spawn(process.execPath, ["serve.js"], {
  env: { ...process.env, NEW_RISE_PORT: String(port), NEW_RISE_DATA: data },
  stdio: ["ignore", "pipe", "inherit"],
  windowsHide: true,
});
let browser;
try {
  await new Promise((resolve, reject) => {
    const timeout = setTimeout(
      () => reject(Error("Local server startup timed out")),
      10000,
    );
    server.stdout.on("data", (bytes) => {
      if (bytes.toString().includes("New Rise running")) {
        clearTimeout(timeout);
        resolve();
      }
    });
    server.once("exit", () => {
      clearTimeout(timeout);
      reject(Error("Local server exited"));
    });
  });
  browser = await chromium.launch({
    headless: true,
    executablePath:
      process.env.BROWSER_EXECUTABLE ||
      process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  });
  async function page(touch = false, block = false) {
    const p = await browser.newPage({
      viewport: touch
        ? { width: 390, height: 844 }
        : { width: 1280, height: 800 },
      hasTouch: touch,
    });
    const errors = [],
      assets = [];
    p.on("pageerror", (error) => errors.push(error.message));
    p.on("response", (res) => {
      if (res.url().endsWith("/src/lanterns.flac"))
        assets.push([res.status(), res.headers()["content-type"]]);
    });
    p.setDefaultTimeout(9500);
    await p.route("**/*", (route) =>
      new URL(route.request().url()).origin === origin
        ? route.continue()
        : route.abort(),
    );
    await p.addInitScript((fail) => {
      window.audioProof = {
        created: 0,
        resumes: 0,
        failed: 0,
        starts: [],
        stops: 0,
      };
      window.proofHidden = false;
      Object.defineProperty(document, "hidden", {
        get() {
          return window.proofHidden;
        },
      });
      const Context = window.AudioContext,
        proto = AudioBufferSourceNode.prototype;
      const start = proto.start,
        stop = proto.stop;
      proto.start = function (t, offset, ...args) {
        if (this.loop)
          window.audioProof.starts.push({
            length: this.buffer.duration,
            offset: offset || 0,
          });
        return start.call(this, t, offset, ...args);
      };
      proto.stop = function (...args) {
        if (this.loop) window.audioProof.stops++;
        return stop.apply(this, args);
      };
      window.AudioContext = class extends Context {
        constructor() {
          super();
          this.forceSuspend = fail;
          window.audioProof.created++;
        }
        get state() {
          return this.forceSuspend ? "suspended" : super.state;
        }
        resume() {
          window.audioProof.resumes++;
          if (fail && !window.audioProof.failed++) {
            return Promise.reject(Error("Synthetic autoplay rejection"));
          }
          this.forceSuspend = false;
          return super.resume();
        }
      };
    }, block);
    await p.goto(origin);
    await p
      .locator("#level")
      .filter({ hasText: /Barn Lv\. 1/ })
      .waitFor({ state: "attached" });
    return { p, assets, errors };
  }
  const slider = (p) => p.getByRole("slider", { name: "Music volume" });
  const master = (p) => p.locator('[data-do="audio"]');
  const read = (p) => p.evaluate(() => window.audioProof);
  const { p, assets, errors } = await page(false, true);
  await p.locator("#settings").click();
  assert.equal(await slider(p).inputValue(), "18");
  assert.equal((await read(p)).created, 0);
  assert.deepEqual(assets, []);
  await master(p).click();
  await p.waitForFunction(() => window.audioProof.failed >= 1);
  assert.deepEqual(assets, []);
  await slider(p).press("ArrowRight");
  await p.waitForFunction(() => window.audioProof.starts.length === 1);
  const started = await read(p);
  assert.deepEqual(assets, [[200, "audio/flac"]]);
  assert.equal(started.created, 1);
  assert.ok(Math.abs(started.starts[0].length - 90.72) < 0.02);
  assert.equal(started.starts[0].offset, 0);
  assert.equal(await slider(p).getAttribute("aria-valuetext"), "19%");
  await p.waitForTimeout(180);
  await slider(p).press("Home");
  assert.equal(await slider(p).inputValue(), "0");
  await p.waitForFunction(() => window.audioProof.stops === 1);
  await p.waitForTimeout(60);
  await slider(p).press("ArrowRight");
  await p.waitForFunction(() => window.audioProof.starts.length === 2);
  assert.ok((await read(p)).starts[1].offset > 0);
  assert.equal(assets.length, 1);
  await p.evaluate(() => {
    window.proofHidden = true;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await p.waitForFunction(() => window.audioProof.stops === 2);
  await p.waitForTimeout(60);
  await p.evaluate(() => {
    window.proofHidden = false;
    document.dispatchEvent(new Event("visibilitychange"));
  });
  await p.waitForFunction(() => window.audioProof.starts.length === 3);
  assert.ok((await read(p)).starts[2].offset > 0);
  await master(p).click();
  await p.waitForFunction(() => window.audioProof.stops === 3);
  const saved = await checkpoint(p);
  assert.equal(saved.valley.musicVolume, 1);
  assert.equal(saved.valley.sound, false);
  await p.reload();
  await p.locator("#settings").click();
  assert.equal(await slider(p).inputValue(), "1");
  assert.equal(await master(p).getAttribute("aria-checked"), "false");
  assert.equal((await read(p)).created, 0);
  assert.deepEqual(errors, []);
  await p.close();

  const phone = await page(true);
  await phone.p.locator("#farmMenu").tap();
  await phone.p.locator("#settings").tap();
  assert.equal(await slider(phone.p).inputValue(), "18");
  await master(phone.p).tap();
  await phone.p.waitForFunction(() => window.audioProof.starts.length === 1);
  assert.equal((await read(phone.p)).created, 1);
  assert.deepEqual(phone.assets, [[200, "audio/flac"]]);
  const rect = await slider(phone.p).boundingBox();
  await phone.p.touchscreen.tap(
    rect.x + rect.width * 0.7,
    rect.y + rect.height / 2,
  );
  assert.notEqual(await slider(phone.p).inputValue(), "18");
  assert.deepEqual(phone.errors, []);
  console.log(
    "Actual approved 90.72s FLAC decoded/looped; legacy mute, blocked/retried autoplay, keyboard and touch, independent zero, hidden resume, one fetch, and save/reload passed.",
  );
} finally {
  if (browser) await browser.close();
  server.kill();
}
