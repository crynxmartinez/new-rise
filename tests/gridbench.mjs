import { chromium } from "playwright-core";
import { url } from "./saved.js";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
});
try {
  const p = await browser.newPage();
  await p.goto(url + "src/world.js");
  const stats = await p.evaluate(async () => {
    const { fresh, owned } = await import("/src/farm.js");
    const { quoteLine, install } = await import("/src/lines.js");
    const { power, gridStats, updatePower } = await import("/src/grid.js");
    const start = Date.now(),
      s = fresh(start);
    s.level = 9;
    s.coins = 9000000;
    // Fill both subsurface layers, with 1000 utility buildings and 9000 crop tiles above.
    s.valley.lines = { c: {}, w: {} };
    for (let r = 0; r < 100; r++) {
      s.valley.lines.c[r] = "1".repeat(100);
      s.valley.lines.w[r] = "1".repeat(100);
    }
    const ids = [52, 53, 54, 59, 8, 10, 7, 11, 47, 3];
    for (let i = 0; i < 10000; i++)
      s.plots[i] =
        i % 10 ? { id: 0, planted: start } : { building: ids[(i / 10) % 10] };
    updatePower(s, start);
    const initial = gridStats(s);
    const percentile = (a, p) =>
      a.sort((x, y) => x - y)[Math.floor((a.length - 1) * p)];
    const quote = [],
      commit = [],
      tick = [];
    for (let j = 0; j < 100; j++) {
      const t = performance.now();
      for (let n = 0; n < 50; n++)
        quoteLine(s, "cutCable", 0, 9999 - n, owned, n % 2);
      quote.push((performance.now() - t) / 50);
    }
    const same = gridStats(s);
    for (let j = 0; j < 60; j++) {
      const q = quoteLine(s, j % 2 ? "cable" : "cutCable", 0, 9999, owned);
      const t = performance.now();
      if (install(s, q, owned)) throw Error("Build failed");
      power(s);
      commit.push(performance.now() - t);
    }
    for (let j = 1; j <= 120; j++) {
      const t = performance.now();
      updatePower(s, start + 2000 * j);
      tick.push(performance.now() - t);
    }
    const { drawGrid } = await import("/src/gridart.js");
    const { center } = await import("/src/farm.js");
    const cells = Array.from({ length: 10000 }, (_, i) => ({
      ...center(i),
      i,
    }));
    const canvas = document.createElement("canvas");
    canvas.width = 1280;
    canvas.height = 820;
    const ctx = canvas.getContext("2d");
    ctx.translate(640, 410);
    ctx.scale(0.1, 0.1);
    ctx.translate(-4700, -3890);
    const state = {
      game: s,
      camera: { x: 4700, y: 3890, z: 0.1 },
      management: { tab: "power" },
      hover: -1,
    };
    const base = performance.now();
    drawGrid(ctx, state, cells, cells);
    const rasterMs = performance.now() - base;
    const draw = [];
    for (let j = 0; j < 60; j++) {
      const t = performance.now();
      state.management.preview = quoteLine(s, "cutCable", 0, 9999 - j, owned);
      drawGrid(ctx, state, cells, cells);
      draw.push(performance.now() - t);
    }
    // Change the proposed water main on a fully piped map, with no installs.
    const waterDraw = [];
    for (let j = 0; j < 60; j++) {
      const t = performance.now();
      state.management.preview = quoteLine(s, "main", 0, 9999 - j, owned);
      drawGrid(ctx, state, cells, cells);
      waterDraw.push(performance.now() - t);
    }
    // Reconnect a different part of a divided grid each time. Previews cannot spend or install.
    const cut = quoteLine(s, "cutCable", 5000, 5099, owned);
    if (install(s, cut, owned)) throw Error("Cable cut failed");
    power(s);
    const cableDraw = [],
      before = gridStats(s),
      balance = s.coins;
    for (let j = 0; j < 60; j++) {
      const t = performance.now();
      state.management.preview = quoteLine(
        s,
        "cable",
        4900 + j,
        5100 + j,
        owned,
      );
      drawGrid(ctx, state, cells, cells);
      cableDraw.push(performance.now() - t);
    }
    if (gridStats(s).solves !== before.solves || s.coins !== balance)
      throw Error("Preview changed the live grid");
    const describe = (a) => ({
      median: percentile(a, 0.5),
      p95: percentile(a, 0.95),
      peak: Math.max(...a),
    });
    return {
      rasterMs,
      dragOverlayMs: describe(draw),
      waterReachMs: describe(waterDraw),
      cableForecastMs: describe(cableDraw),
      initial,
      same,
      end: gridStats(s),
      sites: power(s).sites.size,
      previewMs: describe(quote),
      commitMs: describe(commit),
      tickMs: describe(tick),
    };
  });
  assert.deepEqual(stats.initial, stats.same);
  assert.equal(stats.sites, 1000);
  assert.equal(stats.end.builds, stats.initial.builds + 61);
  console.log(JSON.stringify(stats));
} finally {
  await browser.close();
}
