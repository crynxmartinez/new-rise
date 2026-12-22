// Profile the actual foreground game in a fresh Opera GX profile. npm start first.
import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { busyFarm } from "./bigfarm.js";
import { url } from "./saved.js";
import { registerAnimal } from "../src/livestock.js";
import { valid } from "../src/farm.js";

const farm = busyFarm(Date.now());
farm.valley.frameLimit = 60;
for (let id = 0; id < 60; id++)
  registerAnimal(farm, { kind: id % 9, ready: Date.now() + 70000, fed: false });
assert.ok(valid(farm));
const browser = await chromium.launch({
  headless: true,
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript((s) => {
    localStorage.setItem("new-rise.homestead.6", JSON.stringify(s));
    window.framesDrawn = [];
    window.moved = new Set();
  }, farm);
  // Measure only frames the game actually paints. Include time between
  // callbacks, which accounts for compositor stalls that JS timers miss.
  await page.route("**/src/main.js", async (route) => {
    const res = await route.fetch();
    const body = (await res.text())
      .replaceAll("\r\n", "\n")
      .replace(
        "  simulate(now, dt);\n  if (state.management)",
        "  simulate(now, dt);\n  const simStop=performance.now();\n  if (state.management)",
      )
      .replace("  paint(\n", "  const drawStart=performance.now();\n  paint(\n")
      .replace(
        "  if (++warmFrames",
        `  framesDrawn.push({time,sim:simStop-start,ui:drawStart-simStop,draw:performance.now()-drawStart,cost:performance.now()-start,z:c.z,scale:state.dpr});
    for(const [i,a] of Object.entries(state.people))if(a.walking)moved.add(i);
    if (++warmFrames`,
      );
    if (
      !body.includes("const simStop=") ||
      !body.includes("const drawStart=") ||
      !body.includes("framesDrawn.push")
    )
      throw Error("Frame probe no longer matches the game loop");
    await route.fulfill({ response: res, body });
  });
  await page.goto(url);
  await page.waitForFunction(() => framesDrawn.length >= 4);
  assert.equal(await page.locator("#openingFarm,main[inert]").count(), 0);
  console.log(
    "First farm frame finished at",
    await page.evaluate(() =>
      Math.round(framesDrawn[0].time + framesDrawn[0].cost),
    ),
    "ms after navigation",
  );
  console.log(
    "Opera",
    browser.version(),
    "Workers",
    Object.keys(farm.valley.workers).length,
    "Animals",
    farm.animals.length,
    "Crops",
    farm.plots.filter((p) => p?.id !== undefined).length,
  );
  async function report(label) {
    const rows = await page.evaluate(() => framesDrawn.splice(0));
    assert.ok(rows.length >= 2, label);
    const total = rows.at(-1).time - rows[0].time;
    const gaps = rows.slice(1).map((r, i) => r.time - rows[i].time);
    const summary = (a) => {
      a.sort((a, b) => a - b);
      return [0.5, 0.95, 0.99, 1].map(
        (q) => +a[Math.ceil(a.length * q) - 1].toFixed(1),
      );
    };
    console.log(
      label,
      JSON.stringify({
        fps: +(((rows.length - 1) * 1000) / total).toFixed(1),
        frames: rows.length,
        over25: gaps.filter((d) => d > 25).length,
        gap: summary(gaps),
        ...Object.fromEntries(
          ["cost", "sim", "ui", "draw"].map((k) => [
            k,
            summary(rows.map((r) => r[k])),
          ]),
        ),
        scale: rows.at(-1).scale,
        zoom: +rows.at(-1).z.toFixed(2),
      }),
    );
  }
  console.log("Times in ms [median, p95, p99, max]");
  await page.waitForTimeout(2000);
  await report("opening");
  await page.waitForTimeout(6000);
  await report("barn");
  await page.keyboard.down("d");
  await page.waitForTimeout(2600);
  await page.keyboard.up("d");
  await page.waitForTimeout(700);
  await report("pan");
  await page.click("#map");
  await page.waitForTimeout(2000);
  await report("zoom");
  await page.waitForTimeout(6000);
  await report("overview");
  const moved = await page.evaluate(() => window.moved.size);
  console.log("Workers walking", moved);
  assert.equal(moved, 10);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
