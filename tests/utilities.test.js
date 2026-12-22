import { cablePreview } from "../src/cable.js";
import { waterPreview } from "../src/waterreach.js";
import { utilityTip } from "../src/gridview.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, owned, valid, setPlot } from "../src/farm.js";
import { utilityFarm } from "../src/tour.js";
import {
  quoteLine,
  install,
  runTiles,
  lines,
  components,
} from "../src/lines.js";
import {
  gridStats,
  powered,
  piped,
  power,
  updatePower,
  refreshGrid,
  automated,
  cleanWater,
} from "../src/grid.js";
import { watered } from "../src/land.js";
import { lay } from "./networks.js";
import { DAY } from "../src/seasons.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { questProgress } from "../src/quests.js";
import { updateValley } from "../src/valley.js";
const t = Date.now();
function farm(...pairs) {
  const s = fresh(t);
  s.level = 9;
  s.coins = 5000;
  for (const [id, building, attrs] of pairs)
    setPlot(s, id, { building, ...attrs });
  return s;
}
test("drag quotes use either elbow, reject unowned land, protect cash and never overwrite a surface plot", () => {
  const s = utilityFarm(t),
    before = structuredClone(s.plots);
  assert.deepEqual(runTiles(49, 151), [49, 50, 51, 151]);
  assert.deepEqual(runTiles(49, 151, true), [49, 149, 150, 151]);
  assert.deepEqual(runTiles(-1, 90), []);
  assert.ok(quoteLine(s, "main", 0, 99, owned).error);
  const q = quoteLine(s, "cable", 4359, 4759, owned);
  assert.equal(q.cost, 5);
  s.coins = 4;
  assert.ok(install(s, q, owned));
  assert.equal(s.coins, 4);
  assert.equal(lines(s).c[4359], 0);
  s.coins = 60;
  assert.equal(install(s, q, owned), "");
  assert.ok(install(s, q, owned));
  assert.equal(s.coins, 55);
  assert.equal(lay(s, "pipe", 4359, 4759), 5);
  assert.equal(lay(s, "main", 4359, 4759), 5);
  assert.equal(lay(s, "cutCable", 4559), 0);
  assert.equal(lines(s).w[4559], 2);
  assert.deepEqual(s.plots, before);
  assert.equal(lay(s, "cutPipe", 4559), 0);
  assert.equal(lines(s).c[4459], 1);
  assert.ok(valid(s));
});
test("a well waters locally and can supply one level-one sprinkler without power", () => {
  const s = farm([4040, 2], [4046, 10]);
  assert.ok(watered(s, 4141));
  assert.equal(watered(s, 4242), false);
  assert.equal(watered(s, 4243), false);
  assert.equal(watered(s, 4248), false);
  lay(s, "pipe", 4040, 4046);
  assert.ok(watered(s, 4141));
  assert.equal(watered(s, 4242), false);
  assert.ok(watered(s, 4248));
  assert.ok(watered(s, 4349));
  assert.equal(watered(s, 4350), false);
  assert.equal(power(s).water.used, 4);
  assert.equal(power(s).used, 0);
  lay(s, "cutPipe", 4043);
  assert.ok(watered(s, 4141));
  assert.equal(watered(s, 4242), false);
  assert.equal(watered(s, 4248), false);
});
test("an electric pump supplies crops, quests and channel outlets through independent switches", () => {
  let s = utilityFarm(t);
  assert.equal(powered(s, 4759), false);
  assert.equal(watered(s, 4954), false);
  lay(s, "cable", 4359, 4759);
  lay(s, "main", 4759, 4756);
  updateValley(s, t);
  assert.equal(s.plots[4954].watered, true);
  assert.equal(power(s).water.used, 4);
  assert.equal(power(s).used, 2);
  assert.ok(
    questProgress(s)
      .rows.filter((r) => ["pump", "spray"].includes(r.key))
      .every((r) => r.done),
  );
  lay(s, "switch", 4559);
  lay(s, "switch", 4559);
  assert.equal(piped(s, 4756), false);
  assert.equal(watered(s, 4954), false);
  s = unpack(partsOf(s, [], t)).game;
  assert.equal(powered(s, 4759), false);
  lay(s, "switch", 4559);
  assert.equal(watered(s, 4954), true);
  lay(s, "valve", 4757);
  lay(s, "valve", 4757);
  assert.equal(piped(s, 4756), false);
  assert.equal(powered(s, 4759), true);
  lay(s, "valve", 4757);
  assert.equal(piped(s, 4756), true);
  assert.equal(
    quoteLine(s, "switch", 4454, 4454, owned).error.length > 0,
    true,
  );
});
test("eight small pipes lose pressure at the ninth tile, upgrading the trunk fixes it", () => {
  const s = farm([4340, 8], [4348, 10], [4349, 10]);
  lay(s, "pipe", 4340, 4349);
  assert.ok(piped(s, 4348));
  assert.equal(piped(s, 4349), false);
  assert.match(power(s).faults.get(4349), /pressure/);
  lay(s, "main", 4340, 4344);
  assert.ok(piped(s, 4349));
  assert.equal(
    components(
      Uint8Array.from({ length: 10000 }, (_, i) =>
        Number(i === 99 || i === 100),
      ),
    )[100],
    2,
  );
});
test("separate circuits never pool generation. Priority and network cuts reroute load", () => {
  const s = farm(
    [4300, 52],
    [4301, 47],
    [4302, 47, { priority: 3 }],
    [4304, 52],
  );
  lay(s, "cable", 4300, 4302);
  lay(s, "cable", 4304);
  assert.ok(powered(s, 4302));
  assert.ok(!powered(s, 4301));
  assert.match(power(s).faults.get(4301), /overload/);
  lay(s, "cable", 4303);
  assert.ok(powered(s, 4301));
  lay(s, "cutCable", 4303);
  assert.ok(!powered(s, 4301));
  setPlot(s, 4302, null);
  assert.ok(powered(s, 4301));
  assert.equal(power(s).demand, 6);
});
test("time, solar, wind, automatic backup and battery discharge respect fuel and farm time", () => {
  const s = farm([4400, 53], [4401, 54], [4402, 3], [4403, 62]);
  s.materials[0] = 3;
  lay(s, "cable", 4400, 4403);
  updatePower(s, t);
  updatePower(s, t + 2000);
  assert.equal(s.plots[4401].charge, 24);
  s.valley.offset = DAY / 2;
  updatePower(s, t + 4000);
  assert.equal(power(s).generated, 0);
  assert.equal(s.plots[4401].charge, 18);
  assert.ok(powered(s, 4402));
  updatePower(s, t + 14000);
  assert.equal(s.materials[0], 2);
  assert.ok(powered(s, 4402));
  updatePower(s, t + 16000);
  assert.equal(s.materials[0], 2);
  const wind = farm([4400, 52]);
  lay(wind, "cable", 4400);
  assert.equal(updatePower(wind, t).generated, 10);
  assert.equal(updatePower(wind, t + DAY / 6).generated, 15);
});
test("collector stores rain, tower reserves keep troughs filled, scheduled sprinklers respect their hours", () => {
  const s = farm([4400, 60], [4401, 59], [4402, 7], [4403, 10, { hours: 3 }]);
  lay(s, "main", 4400, 4403);
  updatePower(s, t);
  updatePower(s, t + DAY / 3);
  assert.ok(s.plots[4400].volume > 0);
  assert.ok(piped(s, 4402));
  assert.ok(!piped(s, 4403));
  s.plots[4400].volume = 0;
  s.plots[4401].volume = 100;
  s.plots[4403].hours = 1;
  updatePower(s, t + DAY);
  assert.ok(piped(s, 4402));
  assert.ok(!piped(s, 4403));
  assert.equal(s.plots[4401].volume, 70);
  s.valley.waterReserve = 0;
  refreshGrid(s);
  assert.ok(piped(s, 4403));
  updatePower(s, t + DAY + DAY / 3);
  assert.ok(!piped(s, 4403));
});
test("water treatment and wired production respond to disconnection without spending ingredients", () => {
  const s = farm(
    [4400, 52],
    [4401, 8],
    [4402, 61],
    [4403, 11, { auto: { target: 1, reserve: 0 } }],
  );
  s.valley.stock[0] = s.goods[0] = 1;
  updateValley(s, t);
  assert.equal(s.goods[0], 1);
  lay(s, "cable", 4400, 4403);
  assert.ok(!automated(s, 4403));
  lay(s, "pipe", 4401, 4403);
  assert.ok(automated(s, 4403));
  assert.ok(cleanWater(s, 4403));
  updateValley(s, t + 1000);
  assert.equal(s.goods[0], 0);
  assert.ok(s.plots[4403].queue[0] < t + 41000);
  lay(s, "cutPipe", 4402);
  assert.ok(!automated(s, 4403));
  updateValley(s, t + 60000);
  assert.equal(s.valley.stock[1], 1);
});
test("cache survives many cursor samples and ignores unrelated farm edits", () => {
  const s = farm([4401, 52]);
  power(s);
  const before = gridStats(s);
  for (let j = 0; j < 1000; j++) quoteLine(s, "main", 0, 9999 - j, owned);
  setPlot(s, 4405, {});
  power(s);
  assert.deepEqual(gridStats(s), before);
  lay(s, "main", 0, 9999);
  power(s);
  assert.equal(gridStats(s).builds, before.builds + 1);
  for (let n = 0; n < 50; n++) updatePower(s, t + n * 2500);
  assert.equal(gridStats(s).builds, before.builds + 1);
});
test("corrupt utility records are rejected on import", () => {
  const s = utilityFarm(t);
  for (const lines of [
    { c: { 0: "1".repeat(100) } },
    { w: { 49: "9".repeat(100) } },
    { z: {} },
    { c: { 47: "1" } },
  ]) {
    s.valley.lines = lines;
    assert.ok(!valid(s));
  }
  delete s.valley.lines;
  s.valley.waterReserve = 101;
  assert.ok(!valid(s));
});

test("a pipe preview predicts connected reach, main upgrades and hover repairs without spending", () => {
  const s = farm([4340, 8], [4352, 10]);
  lay(s, "pipe", 4340, 4345);
  const before = s.coins,
    prev = power(s),
    q = quoteLine(s, "pipe", 4345, 4352, owned);
  const plan = waterPreview(prev, q);
  assert.equal(waterPreview(prev, q), plan);
  assert.equal(plan.over, 4);
  assert.equal(plan.dist[4348], 8);
  assert.equal(plan.dist[4349], 9);
  assert.equal(plan.reached, 4);
  assert.equal(s.coins, before);
  assert.equal(lines(s).w[4352], 0);
  assert.equal(install(s, q, owned), "");
  assert.deepEqual(plan.dist, power(s).dist);
  assert.match(
    utilityTip(s, 4352),
    /Low pressure.*4 tiles.*\n.*Main.*4 small pipe tiles/,
  );
  assert.match(utilityTip(s, 4348), /pressure limit/);
  assert.match(utilityTip(s, 4346), /2 tiles of small pipe left/);
  const fix = quoteLine(s, "main", 4341, 4344, owned);
  const preview = waterPreview(power(s), fix);
  assert.equal(preview.dist[4352], 8);
  assert.equal(install(s, fix, owned), "");
  assert.equal(piped(s, 4352), true);
  assert.deepEqual(preview.dist, power(s).dist);
});
test("pressure preview handles inactive pumps, valves, reverse drags and source changes", () => {
  const s = utilityFarm(t);
  const q = quoteLine(s, "pipe", 4353, 4759, owned, true);
  const off = waterPreview(power(s), q);
  assert.equal(off.reached, 0);
  assert.match(off.summary, /No water source/);
  lay(s, "cable", 4359, 4759);
  const on = waterPreview(power(s), q);
  assert.equal(on.over, 2);
  assert.equal(on.dist[4353], 10);
  assert.equal(on.dist[4759], 0);
  assert.equal(install(s, q, owned), "");
  lay(s, "valve", 4756);
  lay(s, "valve", 4756);
  assert.match(utilityTip(s, 4756), /Valve closed.*\n.*reopen/);
  assert.match(utilityTip(s, 4353), /No water source/);
  assert.ok(
    waterPreview(power(s), quoteLine(s, "main", 4759, 4753, owned)).blocked,
  );
});
test("preview finds a shorter route through another source and never wraps map edges", () => {
  const s = farm([4399, 8], [4409, 8], [4424, 8]);
  lay(s, "pipe", 4399);
  const plan = waterPreview(power(s), quoteLine(s, "pipe", 4400, 4424, owned));
  assert.equal(plan.dist[4400], 9);
  assert.equal(plan.dist[4422], 2);
  assert.equal(plan.dist[4417], 7);
  assert.equal(plan.over, 1);
});

test("cable preview accounts only for connected generation, prioritizes loads and warns about displaced buildings", () => {
  const s = farm(
    [4300, 52],
    [4301, 47],
    [4303, 18, { priority: 3 }],
    [4307, 52],
  );
  lay(s, "cable", 4300, 4301);
  lay(s, "cable", 4307);
  const g = power(s),
    q = quoteLine(s, "cable", 4301, 4303, owned);
  const before = structuredClone(s),
    stats = gridStats(s);
  const plan = cablePreview(s, g, q);
  assert.equal(plan, cablePreview(s, g, q));
  assert.equal(plan.tone, "warn");
  assert.match(plan.title, /4 kW short/);
  assert.match(plan.summary, /Workshop .*will receive power/);
  assert.match(plan.summary, /will lose power/);
  assert.deepEqual(plan.lost, [4301]);
  assert.deepEqual(s, before);
  assert.deepEqual(gridStats(s), stats);
  assert.equal(install(s, q, owned), "");
  assert.ok(powered(s, 4303));
  assert.ok(!powered(s, 4301));
  assert.match(utilityTip(s, 4302), /Overload.*4 kW short.*\n.*Add 4 kW/);
  const join = quoteLine(s, "cable", 4306, 4304, owned);
  const fix = cablePreview(s, power(s), join);
  assert.match(fix.title, /6 kW spare/);
  assert.match(fix.summary, /will receive power/);
  assert.equal(install(s, join, owned), "");
  assert.ok(powered(s, 4301));
});
test("cable reports show the target's own outcome, a disabled switch and a missing generator", () => {
  const s = farm([4400, 52], [4401, 18], [4404, 11]);
  lay(s, "cable", 4400, 4402);
  const reverse = quoteLine(s, "cable", 4404, 4402, owned);
  assert.match(
    cablePreview(s, power(s), reverse).summary,
    /Bakery .*will have no power/,
  );
  lay(s, "switch", 4402);
  lay(s, "switch", 4402);
  assert.match(utilityTip(s, 4402), /Switch off.*\nSelect Switch/);
  assert.equal(cablePreview(s, power(s), reverse).title, "Switch off");
  lay(s, "cable", 4403, 4404);
  assert.match(
    utilityTip(s, 4403),
    /No active power source.*\n.*Connect a generator/,
  );
  assert.doesNotMatch(utilityTip(s, 4402, { layerFilter: "w" }), /Switch off/);
});
test("night solar, battery support and backup previews never consume fuel or charge", () => {
  const s = farm([4400, 53], [4401, 54], [4402, 3], [4403, 62]);
  s.materials[0] = 1;
  s.valley.offset = DAY / 2;
  const q = quoteLine(s, "cable", 4400, 4402, owned),
    backup = quoteLine(s, "cable", 4400, 4403, owned);
  let g = updatePower(s, t);
  assert.match(cablePreview(s, g, q).summary, /idle at night/);
  const saved = structuredClone(s);
  const fallback = cablePreview(s, g, backup);
  assert.match(fallback.title, /Backup power/);
  assert.match(fallback.summary, /1 timber/);
  assert.deepEqual(s, saved);
  s.materials[0] = 0;
  assert.match(cablePreview(s, g, backup).summary, /Stock timber/);
  s.plots[4401].charge = 28;
  g = updatePower(s, t + 2000, true);
  assert.match(cablePreview(s, g, q).title, /Battery support/);
  assert.equal(s.plots[4401].charge, 28);
  s.valley.offset = 0;
  g = updatePower(s, t + 4000, true);
  assert.match(cablePreview(s, g, q).title, /12 kW spare/);
  assert.equal(s.plots[4401].charge, 28);
});

test("drawing to an outer building tile warns when the connection dot is still missing", () => {
  const s = farm([4300, 52], [4305, 11, { wings: [1, 100, 101] }]);
  for (const d of s.plots[4305].wings) setPlot(s, 4305 + d, { wing: 4305 });
  const q = quoteLine(s, "cable", 4300, 4405, owned, true);
  const plan = cablePreview(s, power(s), q);
  assert.equal(plan.title, "Building not connected");
  assert.match(plan.summary, /Bakery dot/);
  const connected = cablePreview(
    s,
    power(s),
    quoteLine(s, "cable", 4300, 4305, owned),
  );
  assert.equal(connected.powered, true);
  assert.match(connected.summary, /5 kW/);
});

test("industrial watering requires both networks, respects schedules and survives reload", () => {
  let s = farm([4040, 52], [4042, 63], [4044, 8], [4045, 8]);
  lay(s, "pipe", 4042, 4045);
  assert.equal(power(s).water.used, 0);
  assert.equal(watered(s, 4547), false);
  lay(s, "cable", 4040, 4042);
  assert.equal(power(s).used, 3);
  assert.equal(power(s).water.used, 10);
  assert.ok(watered(s, 4547));
  assert.equal(watered(s, 4548), false);
  assert.ok(valid(s));
  s = unpack(partsOf(s, [], t)).game;
  assert.ok(watered(s, 4547));
  s.plots[4042].hours = 3;
  refreshGrid(s);
  assert.equal(power(s).used, 0);
  assert.equal(power(s).water.used, 0);
  assert.equal(watered(s, 4547), false);
  s.plots[4042].hours = 4;
  refreshGrid(s);
  assert.ok(power(s).sleep.has(4042));
  setPlot(s, 4547, { id: 0, dry: true, planted: t });
  refreshGrid(s);
  assert.ok(watered(s, 4547));
  lay(s, "cutPipe", 4043);
  assert.equal(watered(s, 4547), false);
});
test("each upgraded waterer extends its coverage one tile on every side", () => {
  for (const [id, r] of [
    [2, 2],
    [10, 4],
    [63, 6],
  ]) {
    const s = farm([4040, 52], [4042, id, { rank: 2 }], [4044, 8], [4045, 8]);
    if (id !== 2) lay(s, "pipe", 4042, 4045);
    if (id === 63) lay(s, "cable", 4040, 4042);
    assert.ok(watered(s, 4042 + 101 * r), "edge of " + id);
    assert.equal(watered(s, 4042 + 101 * r + 1), false);
  }
});
