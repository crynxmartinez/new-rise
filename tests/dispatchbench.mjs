// Isolated Opera simulation. No player profile, DOM renderer, or disk saves.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { url } from "./saved.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
});
try {
  const p = await browser.newPage();
  await p.goto(new URL("/src/valley.js", url).href);
  for (const sealed of [false, true, "painted"]) {
    const result = await p.evaluate(async (sealed) => {
      const { fresh, canPlace, valid } = await import("/src/farm.js");
      const { prepareRoutes } = await import("/src/navigation.js");
      const { hire, stepWorkers } = await import("/src/valley.js");
      const { createZone, assignZone } = await import("/src/routines.js");
      const start = 1800000000000,
        game = fresh(start),
        actors = {};
      game.level = 9;
      game.coins = 50000;
      game.seeds[0] = 10000;
      for (let i = 0; i < 10000; i++) {
        game.regrowth[i] = start + 999999;
        if (canPlace(game, i, start) && i !== game.mailbox)
          game.plots[i] = { id: 0, planted: start - 100000 };
      }
      // The closest harvests are isolated. All other crops can be reached.
      if (sealed === "painted") {
        const { paintPriority } = await import("/src/policy.js");
        const { owned } = await import("/src/farm.js");
        for (const [a, b, n] of [
          [0, 9999, 1],
          [2020, 8080, 3],
          [4242, 5858, 4],
          [0, 999, 0],
        ])
          paintPriority(game, a, b, n, owned);
      }
      if (sealed === true)
        for (let x = 42; x <= 57; x++)
          for (let y = 52; y <= 56; y++) {
            if (x === 42 || x === 57 || y === 52 || y === 56)
              game.plots[x + y * 100] = { building: 1 };
          }
      const zone = createZone(game, 0, 0, 9999);
      for (let k = 0; k < 10; k++) {
        if (!hire(game, k, undefined, 0) || !assignZone(game, k, zone))
          throw Error("Bad fixture");
        game.valley.workers[k].cell = 5145 + k;
      }
      if (!valid(game)) throw Error("Invalid fixture");
      let failures = 0,
        harvest = 0,
        first,
        duplicate = 0;
      const samples = [],
        assigned = new Set(),
        picked = new Set();
      const finish = (k, j, error) => {
        if (sealed === "painted" && game.valley.priorities[j.i] === 0)
          throw Error("Worker entered a suspended job");
        if (error) failures++;
        else if (j.action === "Harvest") {
          if (picked.has(j.i)) duplicate++;
          picked.add(j.i);
          harvest++;
          first ??= game.valley.workerTime - start;
        }
      };
      const crew = Object.values(game.valley.workers);
      for (let f = 0; f < 2400; f++) {
        const now = start + f * 50;
        game.valley.workerTime = now;
        const t = performance.now();
        stepWorkers(game, actors, [], 0.05, now, finish);
        samples.push(performance.now() - t);
        assigned.clear();
        for (const w of crew) {
          const j = w.queue[0];
          if (j?.action !== "Harvest") continue;
          if (assigned.has(j.i)) duplicate++;
          assigned.add(j.i);
        }
        if (f % 20 === 0) await new Promise((r) => setTimeout(r, 2));
      }
      samples.sort((a, b) => a - b);
      return {
        routeMapReady: !!prepareRoutes(game, start + 120000, 5149),
        sealed,
        harvest,
        firstMs: first,
        failures,
        duplicate,
        delivered: game.produce[0],
        p99: samples[2375],
        peak: samples.at(-1),
        totalMs: Math.round(samples.reduce((a, b) => a + b)),
      };
    }, sealed);
    console.log(JSON.stringify(result));
    assert.equal(result.duplicate, 0);
    assert.equal(result.routeMapReady, true);
    assert.ok(result.harvest > 180 && result.delivered > 150);
    assert.ok(result.failures < 20);
  }
} finally {
  await browser.close();
}
