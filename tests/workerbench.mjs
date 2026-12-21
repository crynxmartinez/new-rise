// Run with the local server up. This tab imports modules only and never loads a player save.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { busyFarm } from "./bigfarm.js";
import { url } from "./saved.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 40000,
});
try {
  const page = await browser.newPage();
  const response = await page.goto(new URL("/src/valley.js", url).href);
  assert.ok(response.ok());
  const farm = busyFarm(Date.now());
  const report = await page.evaluate(async (game) => {
    const { stepWorkers } = await import("/src/valley.js");
    const actors = {},
      herd = [],
      now = game.valley.workerTime;
    const { initVillage } = await import("/src/village.js");
    const { invite } = await import("/src/social.js");
    const { center } = await import("/src/farm.js");
    const c = initVillage(game, now);
    invite(game, now);
    const origin = c.guest.cell;
    const view = {
      game,
      people: actors,
      herd,
      sky: { night: false },
      w: 1280,
      h: 800,
      camera: { ...center(5150), z: 1 },
      notice() {},
    };
    const times = [],
      started = new Set(),
      completed = new Set(),
      failures = [];
    let overlap = 0,
      allWalkingAt;
    const workers = Object.values(game.valley.workers);
    const orders = workers.reduce((sum, w) => sum + w.queue.length, 0);
    const first = workers.map((w) => w.queue[0]);
    function record(k, j, error) {
      if (first[k] !== j) return;
      if (error) failures.push([k, error]);
      else completed.add(k);
    }
    for (let frame = 0; frame < 1900; frame++) {
      const start = performance.now();
      stepWorkers(
        game,
        actors,
        herd,
        0.05,
        now + frame * 50,
        record,
        true,
        view,
      );
      times.push(performance.now() - start);
      let walking = 0;
      for (const [key, a] of Object.entries(actors)) {
        if (a.walking) {
          started.add(key);
          walking++;
        }
      }
      overlap = Math.max(overlap, walking);
      if (started.size === workers.length) allWalkingAt ??= frame + 1;
      if (frame % 50 === 0)
        await new Promise((resolve) => setTimeout(resolve, 1));
    }
    const routing = times.slice(0, allWalkingAt);
    times.sort((a, b) => a - b);
    return {
      orders,
      guestWalked: c.guest?.cell !== origin,
      guestReached: c.guest?.mode === "stay" && !c.guest.blocked,
      overlap,
      completed: completed.size,
      failures,
      updates: times.length,
      updatesToStartAll: allWalkingAt,
      peakDuringRoutingMs: Math.max(...routing),
      p99Ms: times[Math.ceil(0.99 * times.length) - 1],
      peakMs: times.at(-1),
    };
  }, farm);
  console.log("Workers and visitor simulation, no rendering", report);
  assert.deepEqual(report.failures, []);
  assert.equal(report.guestWalked, true);
  assert.equal(report.guestReached, true);
  assert.equal(report.overlap, 10);
  assert.equal(report.completed, 10);
} finally {
  await browser.close();
}
