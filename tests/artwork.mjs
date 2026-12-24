// Build first. Serve only local bundle files in an isolated Opera GX profile.
import { chromium } from "playwright-core";
import { tourFarm } from "../src/tour.js";
import assert from "node:assert/strict";
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  timeout: 45000,
});
const errors = [];
async function open(s) {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    deviceScaleFactor: 2,
  });
  p.setDefaultTimeout(15000);
  p.on("pageerror", (err) => errors.push(err.message));
  await p.route("**/*", (r) => {
    const f = new URL(r.request().url()).pathname;
    if (f === "/") return r.fulfill({ path: "dist/index.html" });
    if (/^\/src\/[a-z]+\.(js|css)$/.test(f))
      return r.fulfill({ path: "dist" + f });
    return r.abort();
  });
  await p.addInitScript(
    (s) => localStorage.setItem("new-rise.homestead.6", JSON.stringify(s)),
    s,
  );
  await p.goto("http://127.0.0.1:5230/");
  await p.waitForSelector("main:not([inert])");
  return p;
}
try {
  const s = tourFarm();
  s.coins = 1234567;
  const page = await open(s);
  const stats = await page.evaluate(async () => {
    const {
      drawBuilding,
      drawFestival,
      prepareSprites,
      drawTree,
      drawBarn,
      drawField,
      cacheBytes,
    } = await import("/src/sprites.js");
    const { buildings } = await import("/src/land.js");
    const { crops, fresh, barn } = await import("/src/farm.js");
    const { drawAnimal } = await import("/src/animalart.js");
    const { person, chimneySmoke } = await import("/src/villageart.js");
    const { foundation } = await import("/src/footprints.js");
    const { ambience, soundEngine } = await import("/src/ambience.js");
    const sound = soundEngine();
    sound.enable(true);
    for (const type of [
      "water",
      "harvest",
      "gold",
      "done",
      "rooster",
      "level",
      "storm",
      "dig",
    ])
      sound.play(type);
    sound.music();
    sound.enable(false);
    const { drawCart } = await import("/src/caravan.js");
    const { drawEffect } = await import("/src/effects.js");
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = 400;
    const g = canvas.getContext("2d", { willReadFrequently: true });
    g.translate(200, 240);
    const now = Date.now();
    const game = fresh(now);
    game.level = 9;
    const state = {
      game,
      w: 400,
      h: 400,
      dpr: 1,
      lights: [5050],
      windows: [{ x: 0, y: 0, r: 30 }],
      effects: [],
      camera: { ...barn, z: 1 },
    };
    let frames = 0,
      depth = 0;
    const save = g.save.bind(g),
      restore = g.restore.bind(g);
    g.save = () => {
      depth++;
      save();
    };
    g.restore = () => {
      depth--;
      restore();
    };
    for (const lowPower of [false, true]) {
      state.lowPower = lowPower;
      for (let season = 0; season < 4; season++) {
        const day = 3 * season + 2;
        state.sky = { season, day, night: false };
        prepareSprites(state);
        for (let i = 0; i < 5; i++) drawTree(g, i, season);
        for (const weather of [
          "Clear",
          "Breeze",
          "Clouds",
          "Rain",
          "Thunder",
          "Fog",
        ])
          for (const hour of [5, 6.1, 12, 18.6, 22]) {
            const night = hour < 5.5 || hour > 19.5;
            state.sky = {
              day,
              season,
              hour,
              night,
              weather,
              wet: weather === "Rain" || weather === "Thunder",
            };
            ambience(g, state, hour, now);
            drawFestival(g, season, hour);
            frames++;
          }
        for (const [id] of buildings.entries())
          for (const rotated of [false, true]) {
            const p = {
              building: id,
              rank: rotated ? 10 : 1,
              rotated,
              fruit: now,
              finish: now + 500,
              wings: foundation(id, rotated),
            };
            g.save();
            drawBuilding(g, state, p, 4545, season + 1, now);
            g.restore();
          }
      }
      for (let level = 1; level <= 9; level++)
        for (const night of [true, false]) drawBarn(g, level, level / 2, night);
      for (const [id] of crops.entries())
        for (const age of [0, 50000, 1e6])
          drawField(g, { id, planted: now - age, dry: !age }, 0, 0, id, 1, now);
      for (const kind of [
        "plant",
        "plow",
        "unplow",
        "water",
        "harvest",
        "dust",
        "coin",
        "party",
        "spark",
      ])
        for (const elapsed of [0, 600, 1149, 2000, 2601])
          drawEffect(
            g,
            { kind, x: 0, y: 0, start: 0, text: "+1", dust: kind === "plow" },
            elapsed,
            lowPower,
          );
    }
    for (let kind = 0; kind < 9; kind++)
      for (let coat = 0; coat < 5; coat++)
        for (const action of [
          "Walking",
          "Sleeping",
          "Dust bathing",
          "Grazing",
          "Swimming",
          "Climbing",
          "Burrowing",
        ]) {
          game.animals[0] = { kind, rare: coat === 4, ready: now, coat };
          drawAnimal(
            g,
            {
              ...game.animals[0],
              id: 0,
              x: 0,
              y: 0,
              distance: 14,
              face: 1,
              next: action === "Walking" ? 1 : null,
              action,
              dip: 0.7,
              settle: 0.4,
            },
            game,
            1.5,
            now,
            false,
          );
        }
    for (let k = 0; k < 6; k++)
      for (const action of [
        "Mine",
        "Chop",
        "Plow",
        "Harvest",
        "Pick",
        "Water",
        "Breed",
        "Welcome",
        "Unload",
      ]) {
        const a = { k, step: 3, face: 1, job: { action } };
        person(g, {
          ...a,
          working: true,
          swing: ["Mine", "Chop"].includes(action) ? 0.5 : null,
        });
        person(g, { ...a, walking: true, load: 2, cargoKind: 0 });
        person(g, { ...a, working: true, swing: 0.3, job: undefined });
        person(g, { ...a, activity: "Picnic break" });
        person(g, { ...a, guest: k, chat: true });
      }
    for (const ivy of [true, false]) {
      drawCart(
        g,
        { x: 0, y: 0, distance: 15, phase: 2000, moving: true },
        3,
        ivy,
      );
      chimneySmoke(g, 2);
    }
    if (depth !== 0) throw Error("Unbalanced canvas stack " + depth);
    return {
      frames,
      buildings: buildings.length,
      crops: crops.length,
      cache: cacheBytes(),
    };
  });
  assert.equal(stats.frames, 240);
  assert.ok(stats.cache <= 14 * 1024 * 1024);
  console.log(
    "Seasonal lighting, festivals, buildings, crops, actors and effects passed",
    stats,
  );
  for (const [width, height] of [
    [320, 568],
    [360, 800],
    [430, 932],
    [568, 320],
    [667, 375],
    [844, 390],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForSelector("#farmMenu");
    const problems = await page.evaluate(() => {
      const controls = [
        ...document.querySelectorAll(
          "#phoneTop button,#phoneQuick button, #zoom button, nav>button",
        ),
      ].filter((el) => el.offsetWidth);
      return controls
        .filter((el) => {
          const box = el.getBoundingClientRect();
          const hit = document.elementFromPoint(
            box.x + box.width / 2,
            box.y + box.height / 2,
          );
          return (
            !el.contains(hit) ||
            box.left < 0 ||
            box.top < 0 ||
            box.right > innerWidth + 1 ||
            box.bottom > innerHeight + 1 ||
            controls.some((other) => {
              if (other === el) return false;
              const r = other.getBoundingClientRect();
              return (
                Math.min(r.right, box.right) - Math.max(r.left, box.left) > 1 &&
                Math.min(r.bottom, box.bottom) - Math.max(r.top, box.top) > 1
              );
            })
          );
        })
        .map((el) => el.id);
    });
    assert.deepEqual(
      problems,
      [],
      width + "px controls overlap or leave the viewport",
    );
    await page.tap("#construct");
    await page.waitForSelector("dialog[open] #body");
    const size = await page
      .locator("#body")
      .evaluate((b) => [b.clientHeight, b.scrollWidth - b.clientWidth]);
    assert.ok(size[0] > 120 && size[1] <= 2, width + "px construction " + size);
    assert.ok(
      await page
        .locator("#openGuide")
        .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
      width + "px Guide label clipped",
    );
    assert.ok(
      await page
        .locator("dialog[open]")
        .evaluate((el) => el.getBoundingClientRect().left >= 6),
      width + "px dialog outside safe area",
    );
    await page.tap("#close");
  }
  await page.tap("#farmMenu");
  await page.tap("#utilities");
  await page.waitForSelector("#management:not([hidden])");
  await page.tap('[data-manage="close"]');
  await page.tap("#harvest");
  await page.tap("#fieldBox");
  assert.equal(await page.innerText("#fieldBox"), "Use brush");
  assert.equal(await page.isVisible("#toolNote"), false);
  await page.tap("#mode");
  await page.tap("#construct");
  await page.tap('[data-do="facilities"]');
  await page.tap('[data-do="design:27"]');
  const sizeBefore = await page.innerText("#toolNote");
  await page.tap("#rotateSite");
  assert.notEqual(await page.innerText("#toolNote"), sizeBefore);
  await page.tap("#mode");
  await page.tap("#plow");
  const transform = () =>
    page.evaluate(
      () =>
        document.getElementById("world").getContext("2d").getTransform().a /
        window.devicePixelRatio,
    );
  const gold = await page.innerText("#coins");
  const start = await transform();
  const client = await page.context().newCDPSession(page);
  const send = (type, xs) =>
    client.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: xs.map((x, id) => ({ x, y: 494, id })),
    });
  await send("touchStart", [160, 230]);
  await send("touchMove", [118, 275]);
  await send("touchEnd", []);
  await page.waitForFunction(
    (z) =>
      document.getElementById("world").getContext("2d").getTransform().a /
        devicePixelRatio >
      z * 1.25,
    start,
  );
  assert.equal(await page.innerText("#coins"), gold);
  await page.tap("#mode");
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.waitForSelector("nav #utilities");
  assert.equal(await page.isVisible("#farmMenu"), false);
  assert.deepEqual(errors, []);
  console.log(
    "Mobile layout, menu, two-finger zoom with plow selected and desktop restoration passed",
  );
} finally {
  await browser.close();
}
