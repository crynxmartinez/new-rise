// Run against the local server. No player data is loaded.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { url } from "./saved.js";
import { busyFarm } from "./bigfarm.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
});
try {
  const page = await browser.newPage();
  await page.goto(url + "src/world.js");
  const stats = await page.evaluate(async (game) => {
    const { overviewLayers, worldSurface, groundLayer } =
      await import("/src/layers.js");
    const { prepareSprites } = await import("/src/sprites.js");
    const { center, setPlot } = await import("/src/farm.js");
    const cells = game.plots.map((_, i) => ({ ...center(i), i }));
    const state = {
      game,
      camera: { ...center(5050), z: 0.1 },
      w: 1280,
      h: 820,
      dpr: 1,
    };
    const canvas = document.createElement("canvas");
    canvas.width = state.w;
    canvas.height = state.h;
    const ctx = canvas.getContext("2d", { willReadFrequently: true });
    ctx.translate(640, 410);
    ctx.scale(0.1, 0.1);
    ctx.translate(-state.camera.x, -state.camera.y);
    const render = overviewLayers(cells);
    let now = game.valley.workerTime;
    const { miniMap } = await import("/src/paint.js");
    const map = document.createElement("canvas");
    map.width = 224;
    map.height = 160;
    const mini = map.getContext("2d", { willReadFrequently: true });
    miniMap(mini, state);
    const orders = new Uint8Array(10000);
    const jobs = Object.values(game.valley.workers).flatMap((w) => w.queue);
    for (const job of jobs) orders[job.i] = 1;
    const draw = (fn, mask) => {
      ctx.clearRect(-2000, -2000, 14000, 12000);
      prepareSprites(state);
      const fields = fn(ctx, state, now);
      return fields + fn(ctx, state, now, mask);
    };
    const settle = (fn) => {
      const mask = orders.slice();
      const frames = [];
      let remaining;
      do {
        const start = performance.now();
        remaining = draw(fn, mask);
        frames.push(performance.now() - start);
        if (frames.length > 200) throw Error("Overlay failed to settle");
      } while (remaining);
      // Include the settled projection used on the following frame.
      draw(fn, mask);
      return {
        frames: frames.length,
        total: frames.reduce((a, b) => a + b),
        peak: Math.max(...frames),
      };
    };
    const cold = settle(render);
    const samples = [];
    for (let j = 0; j < 90; j++) {
      for (let k = 0; k < 10; k++) {
        const i = jobs[(j * 71 + k * 701) % jobs.length].i;
        orders[i] = 0;
        if (game.plots[i]?.id !== undefined)
          setPlot(
            game,
            i,
            j % 3 === 0
              ? null
              : j % 3 === 1
                ? {}
                : { id: 1, dry: true, planted: now },
          );
      }
      const start = performance.now();
      draw(render, orders.slice());
      samples.push(performance.now() - start);
      miniMap(mini, state);
    }
    const read = () => ctx.getImageData(0, 0, canvas.width, canvas.height).data;
    const catchup = settle(render);
    // Move the viewport, then reuse the settled layer. Check the
    // translated composite against a clean redraw at the same position.
    ctx.translate(137, -72);
    state.camera.x -= 137;
    state.camera.y += 72;
    settle(render);
    const updated = read();
    settle(overviewLayers(cells));
    const clean = read();
    let differences = 0,
      max = 0;
    for (let i = 0; i < clean.length; i++) {
      const d = Math.abs(updated[i] - clean[i]);
      if (d) differences++;
      max = Math.max(d, max);
    }
    const identical = !differences;
    const getMap = () => mini.getImageData(0, 0, map.width, map.height).data;
    const patched = getMap();
    delete state.miniBase;
    miniMap(mini, state);
    const rebuilt = getMap();
    let mapDelta = 0;
    for (let i = 0; i < patched.length; i++)
      mapDelta = Math.max(mapDelta, Math.abs(patched[i] - rebuilt[i]));
    // Zoomed-out dormant plots must stay dormant through a long time jump.
    // Then advance a watered batch with no further map edits.
    const { fresh, waterPlot, duration } = await import("/src/farm.js");
    const sample = fresh(now);
    sample.plots.fill(null);
    state.game = sample;
    orders.fill(0);
    for (let i = 3440; i <= 3449; i++)
      setPlot(sample, i, { id: 0, cycle: true, dry: true, planted: now });
    const snap = () => {
      settle(render);
      return canvas.toDataURL();
    };
    const dry = snap();
    now += 300000;
    if (dry !== snap()) throw Error("Dry plants grew");
    for (let i = 3440; i <= 3449; i++)
      waterPlot(sample.plots[i], now, sample, i);
    const wet = snap();
    now += duration(sample.plots[3440]);
    if (wet === dry || snap() === wet) throw Error("Missed growth stage");
    const picked = snap();
    settle(overviewLayers(cells));
    if (picked !== canvas.toDataURL())
      throw Error("Maturity did not match a fresh render");
    // A partially prepared or obsolete surface must never replace live scenery.
    state.sky = { season: 0 };
    for (const [complete, revision, expected] of [
      [true, "a", 0],
      [false, "a", 1],
      [true, "b", 1],
    ]) {
      delete state.groundLayer;
      const layer = (state.preparedGround = {});
      worldSurface(ctx, state, "a", layer);
      layer.valid = complete;
      let rebuilds = 0;
      groundLayer(
        ctx,
        state,
        () => {
          rebuilds++;
        },
        revision,
        true,
      );
      if (
        rebuilds !== expected ||
        state.preparedGround ||
        !state.groundLayer.valid
      )
        throw Error("Incorrect first-zoom terrain reuse");
    }
    samples.sort((a, b) => a - b);
    return {
      jobs: jobs.length,
      cold,
      catchup,
      p50: samples[45],
      p95: samples[85],
      peak: samples.at(-1),
      differences,
      max,
      identical,
      mapDelta,
    };
  }, busyFarm(Date.now()));
  console.log("Crop and work order overlays", stats);
  assert.ok(stats.mapDelta <= 1, "Minimap matches a clean render");
  assert.ok(stats.identical, "Edited textures match a clean render");
} finally {
  await browser.close();
}
