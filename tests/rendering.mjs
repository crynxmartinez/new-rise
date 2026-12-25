import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { initVillage } from "../src/village.js";
import { invite } from "../src/social.js";
import { busyFarm } from "./bigfarm.js";
import { url, checkpoint } from "./saved.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 40000,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.setDefaultTimeout(16000);
  const key = "new-rise.homestead.6";
  const farm = busyFarm(Date.now());
  initVillage(farm, farm.valley.workerTime);
  invite(farm, farm.valley.workerTime);
  await page.addInitScript(
    ([key, farm]) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(farm));
    },
    [key, farm],
  );
  await page.goto(url);
  const click = (id) => page.locator("#" + id).click();
  const graphics = page.locator('[data-do="graphics"]');
  await click("settings");
  const stats = page.locator("#graphicsStats");
  await stats.filter({ hasText: "FPS" }).waitFor();
  console.log("Opening", await stats.innerText());
  const limit = page.locator('[data-do="frameLimit"]');
  await limit.click();
  assert.equal(await limit.getAttribute("aria-checked"), "true");
  assert.equal((await checkpoint(page)).valley.frameLimit, 60);
  await limit.click();
  assert.equal((await checkpoint(page)).valley.frameLimit, 120);
  await graphics.click();
  assert.equal(await limit.count(), 0);
  assert.match(await stats.innerText(), /^Lightweight/);
  await click("close");
  await click("map");
  await page.waitForTimeout(3000);
  await page.screenshot({ path: "tests/busy-overview.png" });
  await click("settings");
  console.log("Overview", await stats.innerText());
  await click("close");
  await click("focus");
  await page.waitForTimeout(1100);
  const saved = await checkpoint(page);
  assert.equal(saved.valley.lightweight, true);
  assert.equal(Object.keys(saved.valley.workers).length, 10);
  assert.notEqual(
    saved.valley.village.guest?.cell,
    farm.valley.village.guest.cell,
  );
  assert.ok(
    Object.entries(saved.valley.workers).some(
      ([id, w]) => w.cell !== farm.valley.workers[id].cell,
    ),
  );
  await page.reload();
  await click("settings");
  assert.match(await stats.innerText(), /^Lightweight/);
  await graphics.click();
  assert.match(await stats.innerText(), /^Auto/);
  await click("close");
  assert.equal((await checkpoint(page)).valley.lightweight, false);
  await page.goto(url + "?safe");
  await click("settings");
  assert.match(await stats.innerText(), /^Startup protection/);
  assert.deepEqual(errors, []);
  console.log(
    "Heavy startup, moving workers, map, graphics switch, reload and safe mode passed",
  );
  // Exercise the renderer without writing a test pattern to the farm.
  const checks = await page.evaluate(async () => {
    const { paint, miniMap } = await import("/src/paint.js");
    const { fresh, index, setPlot, tend } = await import("/src/farm.js");
    const { calendar } = await import("/src/seasons.js");
    const { gameNow } = await import("/src/clock.js");
    const { ground } = await import("/src/world.js");
    const ctx = (w, h) => {
      const c = document.createElement("canvas");
      c.width = w;
      c.height = h;
      return c.getContext("2d", { willReadFrequently: true });
    };
    const g = ctx(460, 320),
      mini = ctx(220, 160),
      now = gameNow(),
      game = fresh(now);
    const state = {
      game,
      people: {},
      herd: [],
      camera: { ...ground(45, 52), z: 0.33 },
      effects: [],
      hover: -1,
      w: 460,
      h: 320,
      dpr: 1,
      sky: calendar(game, now),
    };
    const draw = (t) => {
      paint(g, state, t);
      return g.canvas.toDataURL();
    };
    const snapshot = () => {
      miniMap(mini, state);
      return mini.canvas.toDataURL();
    };
    // Exercise every weather type at both detail levels using the same sky
    // renderer as the game. Frame cost must depend on screen space, not plots.
    const { ambience } = await import("/src/ambience.js");
    const weatherContext = ctx(460, 320);
    let snowFills = 0,
      rainStrokes = 0;
    for (const [key, count] of [
      ["fill", () => snowFills++],
      ["stroke", () => rainStrokes++],
    ]) {
      const draw = weatherContext[key].bind(weatherContext);
      weatherContext[key] = (...args) => {
        count();
        return draw(...args);
      };
    }
    const weatherState = {
      ...state,
      camera: { x: 0, y: 0, z: 0.25 },
      lights: [],
    };
    let weatherPasses = 0;
    for (const lowPower of [false, true])
      for (const season of [0, 1, 2, 3]) {
        for (const weather of [
          "Clear",
          "Breeze",
          "Rain",
          "Clouds",
          "Thunder",
          "Fog",
        ]) {
          const wet = ["Rain", "Thunder"].includes(weather);
          weatherState.sky = { season, weather, wet, hour: 12, night: false };
          weatherState.lowPower = lowPower;
          snowFills = rainStrokes = 0;
          ambience(weatherContext, weatherState, 1, now);
          if (snowFills === Number(season === 3) && rainStrokes === Number(wet))
            weatherPasses++;
        }
      }
    const before = snapshot();
    const tile = index(45, 52);
    setPlot(game, tile, { id: 1, planted: now });
    const after = snapshot();
    const green = draw(0);
    setPlot(game, tile, { id: 1, planted: now - 100000 });
    const ripe = draw(0);
    const stableMini = after === snapshot();
    const queued = (game.valley.workers[0] = { queue: [{ i: tile }] });
    const marked = draw(0);
    queued.queue = [];
    const unmarked = draw(0);
    setPlot(game, tile, null);
    const empty = draw(0);
    state.camera.z = 2;
    setPlot(game, tile, { id: 1, planted: now - 100000 });
    const close = draw(0);
    const animation = close !== draw(900);
    // Compare the pixels around the boots as a walker enters the back half
    // of a tile. A ground sprite drawn after the walker erases both boots.
    const origin = ground(45.5, 52.5);
    state.camera = { ...origin, z: 2 };
    const bootsVisible = (plot, dy) => {
      setPlot(game, tile, plot);
      const feet = () => {
        paint(g, state, 0);
        return g.getImageData(208, 160 + 2 * dy - 13, 44, 12).data;
      };
      const emptyGround = feet();
      state.people[0] = {
        ...origin,
        y: origin.y + dy,
        k: 0,
        walking: true,
        step: 1,
        face: 1,
      };
      const walking = feet();
      delete state.people[0];
      let changed = 0;
      for (let n = 0; n < walking.length; n += 4) {
        if (
          Math.abs(walking[n] - emptyGround[n]) > 24 ||
          Math.abs(walking[n + 1] - emptyGround[n + 1]) > 24
        )
          changed++;
      }
      return changed > 24;
    };
    // At medium zoom the scenery is shared, but crop/actor changes still draw.
    state.camera = { ...origin, z: 0.65 };
    state.sky.season = 2;
    draw(0);
    draw(10);
    const layer = state.groundLayer,
      buffer = layer.canvas;
    const autumn = buffer.toDataURL();
    draw(20);
    const reused =
      layer.valid && layer.canvas === buffer && buffer.toDataURL() === autumn;
    state.sky.season = 0;
    draw(30);
    const invalidated = !layer.valid;
    draw(40);
    const changedSeason = layer.valid && buffer.toDataURL() !== autumn;
    setPlot(game, tile, null);
    draw(50);
    const invalidatedPlot = !layer.valid;
    draw(60);
    state.camera = { ...origin, z: 0.15 };
    draw(70);
    const worldKey = layer.key;
    state.camera.x += 180;
    state.camera.z = 0.21;
    draw(80);
    const reusedWorld = worldKey === layer.key && layer.valid;
    const open = game.plots.findIndex(
      (p, i) => !p && !tend(game, i, "plow", 0, now),
    );
    draw(90);
    const plowReused = open >= 0 && layer.key === worldKey;
    setPlot(game, open, { building: 2 });
    draw(100);
    const replacedWorld = layer.key !== worldKey;
    // The boot sampling rectangle is centered on the walker at 2x.
    state.camera = { ...origin, z: 2 };
    return {
      reusedWorld,
      plowReused,
      replacedWorld,
      weatherBatches: weatherPasses === 48,
      reused,
      invalidated,
      changedSeason,
      invalidatedPlot,
      occupation: before !== after,
      stableMini,
      maturity: green !== ripe,
      order: marked !== unmarked,
      removed: empty !== unmarked,
      animation,
      walkingOnPlowedSoil: [-8, -2, 6].every((d) => bootsVisible({}, d)),
      walkingOnCrops: bootsVisible({ id: 1, planted: now - 100000 }, -4),
      walkingOnPaths: [0, 21, 22].every((building) =>
        bootsVisible({ building }, -4),
      ),
    };
  });
  for (const [name, passed] of Object.entries(checks)) assert.ok(passed, name);
  console.log(
    "Crop stage, animation, order, removal, minimap and walking over farm tiles passed.",
  );
} finally {
  await browser.close();
}
