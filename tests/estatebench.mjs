// Run with npm start. Only imports game modules into a temporary Opera GX profile.
// --soak exercises two hours of wall time with bounded background CPU use.
// --fast advances the same in-game duration without waiting between samples.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { url } from "./saved.js";
const soak = process.argv.includes("--soak"),
  long = soak || process.argv.includes("--fast");
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
});
try {
  const page = await browser.newPage();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "log") console.log(m.text());
  });
  await page.goto(url + "src/world.js");
  const result = await page.evaluate(
    async ({ soak, long, burst }) => {
      const { fresh, canPlace, setPlot, center, valid } =
        await import("/src/farm.js");
      const { workerNames } = await import("/src/catalog.js");
      const { stepWorkers, hire, updateValley } =
        await import("/src/valley.js");
      const { stepHerd } = await import("/src/herd.js");
      const { calendar } = await import("/src/seasons.js");
      const { freezeClock } = await import("/src/clock.js");
      const { createZone, assignZone } = await import("/src/routines.js");
      const { paint, miniMap } = await import("/src/paint.js");
      const { cacheBytes } = await import("/src/sprites.js");
      const { layerBytes } = await import("/src/layers.js");
      const { power } = await import("/src/grid.js");
      const { quoteLine, install } = await import("/src/lines.js");
      const { owned } = await import("/src/farm.js");
      const start = Date.now(),
        game = fresh(start);
      freezeClock(start);
      game.level = 9;
      game.coins = 1000000;
      game.seeds[0] = 1000000;
      game.materials = [5000, 5000];
      for (let i = 0; i < 10000; i++) game.regrowth[i] = start + 86400000;
      const free = (i) => i !== game.mailbox && canPlace(game, i, start);
      for (const [i, id] of [
        [4040, 52],
        [4042, 63],
        [4044, 8],
        [4045, 8],
      ])
        setPlot(game, i, { building: id });
      for (const [tool, a, b] of [
        ["cable", 4040, 4042],
        ["pipe", 4042, 4045],
      ]) {
        const err = install(game, quoteLine(game, tool, a, b, owned), owned);
        if (err) throw Error(err);
      }
      if (!power(game).water.lit.has(4042))
        throw Error("No industrial irrigation");
      const zone = createZone(game, 0, 0, 7499);
      let pad = 7600;
      for (let k = 0; k < 50; k++) {
        if (!workerNames[k]) workerNames[k] = "Test hand " + k;
        while (!free(pad) || !free(pad - 100)) pad++;
        setPlot(game, pad, { building: 27 });
        if (!hire(game, k, pad, 0) || !assignZone(game, k, zone))
          throw Error("Hire " + k);
        game.valley.workers[k].cell = pad - 100;
        pad++;
      }
      for (let i = 0; i < 7500; i++)
        if (free(i)) setPlot(game, i, { id: 0, planted: start - 90000 });
      // Leave grazing space between shelters. Each group starts at its own home.
      const homes = [];
      for (let n = 0; n < 50; n++) {
        const home = (80 + Math.floor(n / 10) * 4) * 100 + 4 + (n % 10) * 10;
        if (!free(home)) throw Error("Bad shelter site " + home);
        setPlot(game, home, { building: 4 });
        homes.push(home);
      }
      game.animals = Array.from({ length: 200 }, (_, i) => ({
        kind: 0,
        home: homes[Math.floor(i / 4)],
        ready: start,
        fed: false,
      }));
      if (!valid(game)) throw Error("Invalid fixture");
      const view = {
        game,
        people: {},
        herd: [],
        sky: calendar(game, start),
        camera: { ...center(5050), z: 0.1 },
        notice() {},
        w: 960,
        h: 610,
        dpr: 1,
        lowPower: true,
        effects: [],
        hover: -1,
      };
      const make = (w, h) => {
        const c = document.createElement("canvas");
        c.width = w;
        c.height = h;
        return c.getContext(
          "2d",
          burst ? { alpha: false } : { willReadFrequently: true },
        );
      };
      const g = make(view.w, view.h),
        mini = make(220, 160);
      if (burst) document.body.replaceChildren(g.canvas, mini.canvas);
      let seed = 77;
      const random = () =>
        (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
      const walked = new Set(),
        worked = new Set(),
        animalWalked = new Set();
      const reasons = {};
      let harvest = 0,
        failures = 0,
        peakActive = 0,
        draws = 0;
      const finish = (k, j, err) => {
        if (err) {
          failures++;
          const msg = j.action + " " + err;
          reasons[msg] = (reasons[msg] || 0) + 1;
          if (reasons[msg] === 1) console.log(JSON.stringify({ msg, k, j }));
        } else if (j.action === "Harvest") {
          worked.add(+k);
          harvest++;
        }
      };
      const wall = performance.now(),
        end = burst ? 16000 : long ? 7200000 : 120000,
        step = burst ? 16 : long ? 250 : 50;
      const presented = [];
      const ticks = [],
        frames = [],
        samples = [];
      let lastWorld = -Infinity,
        nextLog = 0,
        lastDraw = -Infinity;
      function stats(arr) {
        const sorted = arr.slice().sort((a, b) => a - b);
        return {
          median: sorted[Math.floor(0.5 * sorted.length)],
          p95: sorted[Math.floor(0.95 * sorted.length)],
          peak: sorted.at(-1),
        };
      }
      for (let elapsed = 0; elapsed <= end; elapsed += step) {
        const now = start + elapsed;
        freezeClock(now);
        game.valley.workerTime = now;
        view.sky = calendar(game, now);
        const time = performance.now();
        if (elapsed - lastWorld >= 500) {
          updateValley(game, now);
          lastWorld = elapsed;
        }
        stepHerd(game, view.herd, step / 1000, now, undefined, random);
        stepWorkers(
          game,
          view.people,
          view.herd,
          step / 1000,
          now,
          finish,
          true,
          view,
        );
        ticks.push(performance.now() - time);
        let busy = 0;
        for (const [k, a] of Object.entries(view.people)) {
          if (a.walking) walked.add(+k);
          if (a.walking || a.working) busy++;
        }
        for (const a of view.herd) if (a.next != null) animalWalked.add(a.id);
        peakActive = Math.max(peakActive, busy);
        if (
          elapsed - lastDraw >=
          (burst ? 16 : soak ? 500 : long ? 10000 : 500)
        ) {
          const t = performance.now();
          view.camera.z = burst
            ? 0.1
            : [0.1, 0.35, 0.82][Math.floor(elapsed / 30000) % 3];
          view.warming = draws < 18;
          paint(g, view, elapsed);
          miniMap(mini, view);
          draws++;
          lastDraw = elapsed;
          frames.push(performance.now() - t);
        }
        if (elapsed >= nextLog) {
          const row = {
            minutes: elapsed / 60000,
            harvest,
            workers: worked.size,
            animals: animalWalked.size,
            cacheMB: Math.round((cacheBytes() + layerBytes()) / 1048576),
            heapMB: Math.round(performance.memory.usedJSHeapSize / 1048576),
          };
          samples.push(row);
          console.log(JSON.stringify(row));
          nextLog += 600000;
        }
        if (burst) presented.push(await new Promise(requestAnimationFrame));
        else if (soak)
          await new Promise((r) =>
            setTimeout(
              r,
              Math.max(1, wall + elapsed + step - performance.now()),
            ),
          );
        else if (elapsed % 2000 === 0)
          await new Promise((r) => setTimeout(r, 2));
      }
      function cadence(times) {
        const intervals = times.slice(1).map((time, i) => time - times[i]);
        return {
          fps:
            Math.round((10000 * intervals.length) / (times.at(-1) - times[0])) /
            10,
          over25: intervals.filter((t) => t > 25).length,
          gapMs: stats(intervals),
        };
      }
      return {
        cadence: burst
          ? {
              full: cadence(presented),
              afterTwoSeconds: cadence(
                presented.filter((t) => t >= wall + 2000),
              ),
            }
          : undefined,
        minutes: end / 60000,
        wallSeconds: (performance.now() - wall) / 1000,
        walked: walked.size,
        worked: worked.size,
        animals: animalWalked.size,
        peakActive,
        harvest,
        reasons,
        failures,
        draws,
        tickMs: stats(ticks),
        drawMs: stats(frames),
        last: samples.at(-1),
        valid: valid(game),
      };
    },
    { soak, long, burst: process.argv.includes("--frames") },
  );
  console.log(JSON.stringify(result));
  assert.deepEqual(errors, []);
  assert.equal(result.valid, true);
  assert.equal(result.walked, 50);
  assert.equal(result.worked, 50);
  assert.equal(result.animals, 200);
  assert.equal(result.failures, 0);
  if (soak) assert.ok(result.wallSeconds >= 7200);
} finally {
  await browser.close();
}
