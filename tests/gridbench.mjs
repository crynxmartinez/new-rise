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
  // Compare quotes with the synchronous solver, and require real worker replies.
  await p.evaluate(() => {
    const Native = window.Worker;
    window.Worker = class extends Native {
      constructor(url, opts) {
        super(url, opts);
        this.addEventListener("message", (e) =>
          window.workerReplies.push(e.data.forecast),
        );
      }
    };
    window.workerReplies = [];
  });
  const plans = await p.evaluate(async () => {
    const { power } = await import("/src/grid.js");
    const { utilityFarm } = await import("/src/tour.js");
    const { planConnection } = await import("/src/gridplanner.js");
    const { smartRoute, impact } = await import("/src/utilityplans.js");
    const game = utilityFarm(Date.now()),
      g = power(game);
    const prior = planConnection(game, g, "w", 4756);
    const cable = planConnection(game, g, "c", 4759);
    const answer = [
      await prior,
      await cable,
      await planConnection(game, g, "w", 4756),
    ];
    return {
      answer,
      expected: [
        null,
        smartRoute(game, g, "c", 4759),
        smartRoute(game, g, "w", 4756),
      ],
      replies: window.workerReplies.length,
      cached: impact(game, g, answer[1]) === window.workerReplies[1],
      original: impact(game, g, smartRoute(game, g, "c", 4759)),
      background: window.workerReplies[1],
    };
  });
  assert.deepEqual(plans.answer, plans.expected);
  assert.ok(plans.cached && plans.background);
  assert.deepEqual(plans.original, plans.background);
  assert.equal(plans.replies, 3, "planner must finish in the background");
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
    const raster = [];
    // Allow the browser to present each incremental upload, like the game loop.
    // Also measure end-to-end latency so smaller slices cannot hide a slow map.
    async function finishMap() {
      let started;
      const frames = [];
      do {
        await new Promise(requestAnimationFrame);
        const base = performance.now();
        started ??= base;
        drawGrid(ctx, state, cells, cells);
        frames.push(performance.now() - base);
        if (frames.length > 100) throw Error("Map never finished");
      } while (state.management.mini.row < 100);
      raster.push(...frames);
      return {
        frames: frames.length,
        elapsed: performance.now() - started,
        total: frames.reduce((a, b) => a + b, 0),
        peak: Math.max(...frames),
      };
    }
    const cold = await finishMap();
    const map = state.management.mini;
    const original = map.canvas
      .getContext("2d")
      .getImageData(0, 0, 800, 800).data;
    for (let row = 0; row < 100; row++) {
      for (const offset of [2, 5]) {
        if (!original[((row * 8 + offset) * 800 + 4) * 4 + 3])
          throw Error("Missing map row " + row);
      }
    }
    const matchesOriginal = () => {
      const current = map.buffer.getImageData(0, 0, 800, 800).data;
      return current.every((value, i) => value === original[i]);
    };
    state.management.layerFilter = "w";
    drawGrid(ctx, state, cells, cells);
    state.management.layerFilter = "c";
    const filtered = await finishMap();
    if (matchesOriginal()) throw Error("Stale layer");
    delete state.management.layerFilter;
    const restored = await finishMap();
    if (!matchesOriginal())
      throw Error("Incomplete map after switching layers");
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
    const { smartRoute, impact, traceRoute } =
      await import("/src/utilityplans.js");
    const { gridPage } = await import("/src/gridview.js");
    const { setPlot } = await import("/src/farm.js");
    const { refreshGrid } = await import("/src/grid.js");
    const planning = [],
      tracing = [],
      outage = [],
      dashboard = [],
      smartTick = [];
    // Run smart controls with 1,000 utility buildings on fully occupied land.
    for (const i of power(s).sites)
      if (s.plots[i].building === 10) s.plots[i].hours = 4;
    for (let i = 1; i < s.plots.length; i += 10) s.plots[i].dry = true;
    refreshGrid(s);
    for (let n = 0; n < 32; n++) {
      let t = performance.now();
      const g = updatePower(s, start + 250000 + 2000 * n);
      smartTick.push(performance.now() - t);
      t = performance.now();
      gridPage(s, { history: true, storage: true });
      dashboard.push(performance.now() - t);
      const q = quoteLine(s, "cutCable", n * 100, n * 100 + 99, owned);
      t = performance.now();
      const info = impact(s, g, q);
      if (impact(s, g, q) !== info) throw Error("Repeated impact computation");
      outage.push(performance.now() - t);
      t = performance.now();
      traceRoute(s, g, "w", n * 100 + 50);
      tracing.push(performance.now() - t);
    }
    const far = fresh(start);
    far.level = 9;
    far.coins = 10000;
    setPlot(far, 0, { building: 8 });
    setPlot(far, 9999, { building: 10 });
    const baseGrid = power(far);
    for (let n = 0; n < 18; n++) {
      const t = performance.now();
      const route = smartRoute(far, baseGrid, "w", 9999);
      if (route.error || route.cost !== 389)
        throw Error("Wrong full-map route " + route.cost);
      planning.push(performance.now() - t);
    }
    const describe = (a) => ({
      median: percentile(a, 0.5),
      p95: percentile(a, 0.95),
      peak: Math.max(...a),
    });
    return {
      cold,
      filtered,
      restored,
      rasterMs: describe(raster),
      smartTick: describe(smartTick),
      smartFullMap: describe(planning),
      trace: describe(tracing),
      outage: describe(outage),
      dashboard: describe(dashboard),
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
