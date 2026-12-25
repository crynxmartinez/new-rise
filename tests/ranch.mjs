import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fresh, barn, plantTree, tend, construct, valid } from "../src/farm.js";
import { startProject, updateValley, adopt, hire } from "../src/valley.js";
import { assignZone, createZone } from "../src/routines.js";
import { ground, limits } from "../src/world.js";
import { url, checkpoint } from "./saved.js";
import { registerAnimal } from "../src/livestock.js";
import { busyFarm } from "./bigfarm.js";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 60000,
});
const errors = [];
async function open(s) {
  const p = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  p.setDefaultTimeout(12000);
  p.on("pageerror", (e) => {
    errors.push(e.message);
    console.error(e.message);
  });
  await p.addInitScript((s) => {
    const k = "new-rise.homestead.6";
    if (!localStorage.getItem(k)) localStorage.setItem(k, JSON.stringify(s));
  }, s);
  await p.goto(url);
  await p.waitForSelector("main:not([hidden]):not([inert])");
  return p;
}
try {
  const now = Date.now(),
    s = fresh(now);
  s.level = 9;
  s.materials = [500, 500];
  s.produce[1] = 50;
  s.coins = 30000;
  for (let i = 4000; i < 6000; i++) s.regrowth[i] = now + 999999;
  assert.equal(
    startProject(s, { i: 5254, id: 4, yard: true }, now - 40000),
    "",
  );
  updateValley(s, now);
  for (let id = 3; id < 9; id++) assert.ok(adopt(s, id, false, now - 600000));
  for (const [i, id] of [
    [4542, 40],
    [4544, 41],
    [4546, 42],
    [4548, 43],
    [4550, 44],
  ])
    assert.equal(construct(s, i, id, false, now), "");
  for (let i = 5245; i < 5248; i++) {
    assert.equal(tend(s, i, "plow", 0, now), "");
    assert.equal(tend(s, i, "plant", 0, now), "");
  }
  assert.equal(plantTree(s, 5248, 33, false, now), "");
  hire(s, 3);
  assignZone(s, 3, createZone(s, 3, 5052, 5456));
  assert.ok(valid(s));
  const p = await open(s);
  const act = (id) =>
    p
      .locator('[data-do="' + id + '"]')
      .first()
      .click();
  const screen = (x, y) => {
    const pos = ground(x + 0.5, y + 0.5),
      z = limits(1280, 800).start;
    return [640 + (pos.x - barn.x - 35) * z, 400 + (pos.y - barn.y + 32) * z];
  };
  await p.waitForTimeout(800);
  await p.screenshot({ path: "tests/new-homestead.png" });
  await p.click("#water");
  await p.mouse.move(...screen(45, 52));
  await p.mouse.down();
  await p.mouse.move(...screen(48, 52), { steps: 10 });
  await p.mouse.up();
  const watered = await checkpoint(p);
  assert.ok(watered.plots.slice(5245, 5249).every((v) => v.watered));
  await p.keyboard.press("Escape");
  await p.click("#animals");
  await act("family:5");
  await act("starPet:5");
  assert.equal((await checkpoint(p)).animals[5].favorite, true);
  await p.click("#close");
  await p.click("#farmGuide");
  await act("directory");
  await act("manageSite:5153");
  await act("residence:building");
  await p.locator("details.more summary").click();
  await act("ranch:5153");
  await p.fill("#targetHerd", "3");
  await p.fill("#wheatReserve", "40");
  await p.check("#allowWelcome");
  await p.check("#selectParents");
  await p.check("#parent0");
  await p.check("#parent1");
  await p.locator("dialog[open]").screenshot({ path: "tests/ranch-care.png" });
  await act("saveRanch:5153");
  await p.click("#close");
  await p.click("#sell");
  await act("adopt");
  await p.locator('[data-do="adoptPet:8"]').scrollIntoViewIfNeeded();
  await p.locator("dialog[open]").screenshot({ path: "tests/new-species.png" });
  await act("adoptPet:8");
  await p.click("#close");
  // The rancher walks to the nest, and a queued job can finish first.
  let next = await checkpoint(p);
  for (let n = 0; n < 45 && !next.animals[0].nest; n++) {
    await p.waitForTimeout(1000);
    next = await checkpoint(p);
  }
  assert.equal(next.animals.length, 12);
  assert.ok(next.animals[0].nest, next.valley.workers[3].note);
  await p.reload();
  await p.click("#animals");
  await act("nursery");
  await p.waitForSelector("[data-end]");
  await p.setViewportSize({ width: 390, height: 844 });
  assert.ok(
    await p
      .locator("#body")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
  );
  await p.click("#close");
  await p.screenshot({ path: "tests/new-mobile.png" });
  await p.close();
  console.log(
    "Water drag, family, adopt, pasture automation, breeding after reload and phone width passed",
  );
  const game = busyFarm(Date.now());
  for (let id = 0; id < 60; id++)
    registerAnimal(game, {
      kind: id % 9,
      ready: Date.now() + 70000,
      fed: false,
    });
  assert.ok(valid(game));
  const big = await open(game);
  await big.click("#settings");
  await big.waitForTimeout(3500);
  const fps = [];
  for (let i = 0; i < 12; i++) {
    await big.waitForTimeout(1050);
    const label = await big.textContent("#graphicsStats");
    const frame = label.match(/(\d+) FPS/);
    if (frame) fps.push(Number(frame[1]));
  }
  assert.ok(fps.length > 8);
  console.log(
    "Large farm",
    game.plots.filter((p) => p?.id !== undefined).length,
    "crops",
    game.animals.length,
    "animals, 10 workers",
    fps,
    "median",
    (fps.toSorted((a, b) => a - b)[Math.floor((fps.length - 1) / 2)] +
      fps.toSorted((a, b) => a - b)[Math.floor(fps.length / 2)]) /
      2,
    await big.textContent("#graphicsStats"),
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
