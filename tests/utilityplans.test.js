import test from "node:test";
import assert from "node:assert/strict";
import { fresh, owned, valid, setPlot } from "../src/farm.js";
import { power, updatePower, gridStats } from "../src/grid.js";
import {
  smartRoute,
  impact,
  traceRoute,
  runtime,
} from "../src/utilityplans.js";
import {
  quoteLine,
  lines,
  install,
  districtQuote,
  zoneOf,
  large,
  closed,
  noSource,
} from "../src/lines.js";
import { utilityFarm } from "../src/tour.js";
import { updateValley } from "../src/valley.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { retrofit, recordUsage } from "../src/utilitytech.js";
import {
  gridPage,
  gridAction,
  buildingPower,
  serviceStatus,
} from "../src/gridview.js";
import { DAY } from "../src/seasons.js";
const now = Date.now();
function farm(...entries) {
  const s = fresh(now);
  s.level = 9;
  s.coins = 5000;
  for (const [i, building, attrs] of entries)
    setPlot(s, i, { building, ...attrs });
  return s;
}
function lay(s, tool, a, b = a, zone = 0) {
  assert.equal(
    install(s, quoteLine(s, tool, a, b, owned, false, zone), owned),
    "",
  );
}
test("smart connections reuse wiring and include only the main upgrades necessary for pressure", () => {
  const s = farm([4300, 52], [4306, 3], [4400, 8], [4411, 10]);
  lay(s, "cable", 4300, 4303);
  const before = s.coins;
  const g = power(s),
    q = smartRoute(s, g, "c", 4306);
  assert.equal(q.cost, 3);
  assert.equal(impact(s, g, q).served, true);
  assert.equal(s.coins, before);
  assert.equal(install(s, q, owned), "");
  assert.equal(traceRoute(s, power(s), "c", 4306).length, 7);
  assert.ok(install(s, q, owned));
  const water = smartRoute(s, power(s), "w", 4411);
  assert.equal(water.cost, 15);
  assert.equal(water.mains.size, 3);
  assert.ok(impact(s, power(s), water).served);
  assert.equal(install(s, water, owned), "");
  assert.equal(power(s).dist[4411], 8);
  assert.equal(traceRoute(s, power(s), "w", 4411).length, 12);
  assert.equal(s.coins, before - 18);
});
test("districts isolate adjacent lines, preserve fittings, and survive save and import", () => {
  const s = farm([4300, 52], [4303, 3], [4400, 8], [4403, 10]);
  lay(s, "cable", 4300, 4301, 1);
  lay(s, "cable", 4302, 4303, 3);
  lay(s, "main", 4400, 4401, 2);
  lay(s, "pipe", 4402, 4403, 3);
  assert.equal(power(s).lit.has(4303), false);
  assert.equal(power(s).dist[4403], noSource);
  assert.equal(traceRoute(s, power(s), "w", 4403).length, 0);
  assert.match(quoteLine(s, "pipe", 4400, 4403, owned).error, /district/);
  assert.equal(install(s, districtQuote(s, "c", 4303, 1), owned), "");
  assert.equal(install(s, districtQuote(s, "w", 4403, 2), owned), "");
  assert.ok(power(s).lit.has(4303));
  assert.ok(power(s).water.lit.has(4403));
  lay(s, "valve", 4401);
  lay(s, "valve", 4401);
  assert.ok(large(lines(s).w[4401]) && closed(lines(s).w[4401]));
  assert.equal(power(s).water.lit.has(4403), false);
  const restored = unpack(partsOf(s, [], now)).game;
  assert.equal(zoneOf(lines(restored).w[4401]), 2);
  lay(restored, "valve", 4401);
  assert.ok(power(restored).water.lit.has(4403));
});
test("switch and demolition forecasts include downstream irrigation and do not consume resources", () => {
  const s = utilityFarm(now);
  lay(s, "cable", 4359, 4759);
  lay(s, "main", 4759, 4756);
  lay(s, "switch", 4559);
  const g = power(s),
    stats = gridStats(s),
    saved = JSON.stringify(s);
  for (const tool of ["switch", "cutCable", "cutPipe"]) {
    const i = tool === "cutPipe" ? 4758 : 4559;
    const q = quoteLine(s, tool, i, i, owned);
    const result = impact(s, g, q);
    assert.equal(impact(s, g, q), result);
    assert.deepEqual(
      result.lost.map((x) => x.i).sort(),
      tool === "cutPipe" ? [4756] : [4756, 4759],
    );
  }
  assert.equal(JSON.stringify(s), saved);
  assert.deepEqual(stats, gridStats(s));
});
test("smart irrigation wakes for crops and fruit and sleeps in rain or off hours", () => {
  const s = utilityFarm(now);
  lay(s, "cable", 4359, 4759);
  lay(s, "main", 4759, 4756);
  s.plots[4756].hours = 4;
  updateValley(s, now);
  assert.ok(s.plots[4954].watered);
  assert.equal(updatePower(s, now + 2000).water.used, 0);
  setPlot(s, 4856, { building: 33, fruit: now + DAY });
  updateValley(s, now + 4000);
  assert.ok(s.plots[4856].watered);
  s.plots[4856].watered = false;
  assert.match(updatePower(s, now + DAY / 3).paused.get(4756), /Rain/);
  s.plots[4756].hours = 6;
  assert.match(updatePower(s, now + DAY).paused.get(4756), /hours/);
  assert.ok(valid(s));
});
test("upgrades are gated, saved once and improve existing pumps, generators and pipe pressure", () => {
  const s = utilityFarm(now);
  const m = {};
  const state = { game: s },
    ui = { say() {} };
  assert.match(retrofit(s, 0), /Barn/);
  s.level = 5;
  lay(s, "cable", 4359, 4759);
  lay(s, "pipe", 4759, 4750);
  const cost = s.coins;
  assert.equal(power(s).limit, 8);
  for (let k = 0; k < 3; k++) {
    assert.ok(gridAction(state, m, ui, "retrofit:" + k));
    assert.equal(gridAction(state, m, ui, "retrofit:" + k), false);
  }
  assert.equal(s.coins, cost - 600);
  const restored = unpack(partsOf(s, [], now)).game;
  const grid = power(restored);
  assert.equal(grid.limit, 12);
  assert.equal(grid.water.generated, 60);
  assert.equal(grid.generated, 13);
  assert.match(gridPage(restored, { lineTool: "pipe" }), /12 tiles/);
  restored.valley.utilityTech = 8;
  assert.equal(valid(restored), false);
});
test("history is bounded, stores actual usage only and countdown respects reserve", () => {
  const s = farm(
    [4400, 59, { volume: 6000 }],
    [4401, 10],
    [4500, 54, { charge: 900 }],
    [4501, 3],
  );
  lay(s, "main", 4400, 4401);
  lay(s, "cable", 4500, 4501);
  const g = updatePower(s, now);
  assert.equal(runtime(g.water.nets.get(g.w[4401])), "10m 0s left");
  assert.equal(runtime(g.nets.get(g.c[4501])), "5m 0s left");
  updatePower(s, now + 2000);
  assert.deepEqual(s.valley.usage, [{ day: 0, c: 6, w: 8 }]);
  for (let day = 1; day < 15; day++) recordUsage(s, { ...g, sky: { day } }, 2);
  assert.equal(s.valley.usage.length, 7);
  assert.equal(unpack(partsOf(s, [], now)).game.valley.usage[0].day, 8);
  assert.match(gridPage(s, { history: true }), /Day 15/);
  s.valley.usage[0].c = -1;
  assert.equal(valid(s), false);
});

test("smart routing tries a second supplier when a nearby source would leave a workshop offline", () => {
  const s = farm([4300, 52], [4301, 18], [4303, 11], [4309, 52]);
  lay(s, "cable", 4300, 4301);
  const g = power(s);
  const q = smartRoute(s, g, "c", 4303);
  assert.equal(q.a, 4309);
  assert.ok(impact(s, g, q).served);
  assert.equal(q.cost, 7);
});
test("large outage lists are paged and only the confirmed change affects the farm", () => {
  const s = farm(
    [4300, 52, { rank: 3 }],
    ...[1, 2, 3, 4, 5, 6].map((n) => [4300 + n, 3]),
  );
  lay(s, "cable", 4300, 4306);
  const pending = quoteLine(s, "cutCable", 4300, 4300, owned);
  const first = gridPage(s, { pending });
  assert.match(first, /6 buildings lose service/);
  assert.match(first, /data-grid="loss:1"/);
  const state = { game: s },
    m = { pending };
  gridAction(state, m, {}, "loss:1");
  assert.match(gridPage(s, m), /Grain mill · 7, 44/);
  assert.ok(power(s).lit.has(4306));
  gridAction(state, m, { say() {} }, "accept");
  assert.equal(power(s).lit.has(4306), false);
});

test("power gauges distinguish battery support, isolated supply, and empty storage", () => {
  const s = farm(
    [4500, 54, { charge: 900 }],
    [4501, 3],
    [4505, 52],
    [4506, 54, { rank: 2, charge: 3600 }],
  );
  lay(s, "cable", 4500, 4501);
  lay(s, "cable", 4505, 4506);
  const g = updatePower(s, now);
  assert.equal(g.drawn, 3);
  assert.equal(g.nets.get(g.c[4500]).capacity, 1800);
  assert.equal(g.capacity, 5400);
  const page = gridPage(s, { storage: true });
  assert.match(page, /3 kW from batteries/);
  assert.match(page, /83%/);
  assert.match(page, /Supplying 3 kW · 5m 0s left/);
  assert.match(page, /Full/);
  assert.match(buildingPower(s, 4500), /50%/);
  assert.match(serviceStatus(s, 4506), /100%/);
  assert.match(gridPage(s, { site: 4505 }), /kW spare/);
  s.plots[4500].charge = 0;
  updatePower(s, now + 2000, true);
  assert.match(gridPage(s, {}), /3 kW unmet/);
  assert.match(buildingPower(s, 4500), />0%</);
  assert.doesNotMatch(buildingPower(s, 4500), /from batteries/);
});
test("battery percentage follows upgrades and charging without changing the save", () => {
  const s = farm([4500, 52], [4501, 54, { rank: 2, charge: 900 }]);
  assert.match(buildingPower(s, 4501), /25%/);
  assert.doesNotMatch(gridPage(s, {}), /batteryLink/);
  lay(s, "cable", 4500, 4501);
  updatePower(s, now, true);
  assert.match(gridPage(s, { storage: true }), /Charging/);
  assert.match(gridPage(s, { site: 4501 }), /25%/);
  assert.equal(s.plots[4501].charge, 900);
  updatePower(s, now + 10000);
  assert.ok(s.plots[4501].charge > 900);
  assert.doesNotMatch(buildingPower(s, 4501), /25%/);
});

test("pressure tracks the most distant load while each tower and farm total report actual stored litres", () => {
  const s = farm(
    [4400, 8],
    [4404, 10],
    [4500, 59, { volume: 9000 }],
    [4600, 59, { volume: 0 }],
  );
  lay(s, "pipe", 4400, 4404);
  const g = power(s);
  assert.equal(g.water.furthest, 4);
  const html = gridPage(s, {});
  assert.match(html, /Lowest pressure · 4 more tiles.*50%/);
  assert.match(html, /All towers · 150 \/ 600 L.*25%/);
  assert.match(buildingPower(s, 4500), /This tower · 150 \/ 300 L.*50%/);
  assert.match(
    gridPage(s, { site: 4402 }),
    /Pressure left · 6 more tiles.*75%/,
  );
  assert.match(gridPage(s, { site: 4600 }), /This tower · 0 \/ 300 L.*0%/);
});
