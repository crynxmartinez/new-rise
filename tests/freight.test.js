import { supply } from "./supplied.js";
import { lay, services } from "./networks.js";
import { test } from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  valid,
  construct,
  dismantle,
  canDismantle,
  canPlace,
} from "../src/farm.js";
import { supplyFarm } from "../src/tour.js";
import { stepWorkers, updateValley, hireRole } from "../src/valley.js";
import {
  BARN,
  capacity,
  haulPlan,
  transport,
  dropSite,
  dropCargo,
  processRoutes,
  connect,
} from "../src/freight.js";
import {
  distance,
  powered,
  power,
  tickTown,
  research,
  learned,
  festival,
  requestTrade,
  offers,
  markets,
  contractLength,
} from "../src/town.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { townEdit } from "../src/townpanel.js";
import { checkHousing } from "../src/social.js";
import { nearWater, watered } from "../src/land.js";
const t = Date.now();
function demo() {
  const s = supplyFarm(t);
  s.valley.workers = Object.fromEntries(
    Object.entries(s.valley.workers).slice(6),
  );
  return s;
}
function start() {
  const s = fresh(t);
  s.level = 9;
  s.materials = [150, 150];
  s.coins = 2000;
  for (let j = 3900; j < 6000; j++) s.regrowth[j] = t + 86400000;
  return s;
}
test("two haulers walk a grain to bread chain through a reload and a real stall sale", () => {
  let s = demo(),
    actors = {},
    reload = false;
  s.plots[4344].route.from = 4342;
  const loads = [],
    sold = [],
    steps = new Set();
  for (let n = 0; n < 3400; n++) {
    const now = t + n * 50;
    if (n % 10 === 0)
      for (const event of updateValley(s, now))
        if (event.msg.startsWith("Customer")) sold.push(event.i);
    stepWorkers(s, actors, [], 0.05, now, (id, j, error) => {
      assert.ok(!error, error);
      if (j.action === "Load" || j.action === "Unload") {
        assert.ok(distance(s.valley.workers[id].cell, j.i) <= 1);
        if (j.shipment) loads.push(j.shipment);
      }
    });
    for (const w of Object.values(s.valley.workers)) steps.add(w.cell);
    if (!reload && Object.values(s.valley.workers).some((w) => w.freight)) {
      const saved = unpack(partsOf(s, [], now)).game;
      assert.deepEqual(saved.valley.workers, s.valley.workers);
      s = saved;
      actors = {};
      reload = true;
    }
  }
  assert.ok(reload && steps.size > 12);
  for (const [from, to, key] of [
    [4142, 4342, "produce.1"],
    [4342, 4344, "stock.0"],
    [BARN, 4344, "goods.0"],
    [4344, 5354, "stock.1"],
  ])
    assert.ok(
      loads.some((l) => l.from === from && l.to === to && l.key === key),
      key,
    );
  assert.ok(sold.includes(5354));
  assert.ok(valid(s));
});
test("freight reservations protect shared stock, inaccessible targets and redirected loads", () => {
  const s = start(),
    i = 4342;
  assert.equal(construct(s, i, 45, false, t), "");
  const p = s.plots[i];
  p.route.key = "produce.1";
  p.route.reserve = 4;
  s.produce[1] = 7;
  const hands = [0, 1].map(() => s.valley.workers[hireRole(s, 4)]);
  const reach = { reachable: () => true };
  assert.equal(haulPlan(s, hands[0], t, { reachable: () => false }), undefined);
  const load = haulPlan(s, hands[0], t, reach);
  assert.equal(load.shipment.n, 3);
  hands[0].queue.push(load);
  assert.equal(haulPlan(s, hands[1], t, reach), undefined);
  assert.ok(!transport(s, hands[0], hands[0].queue.shift()).error);
  assert.equal(s.produce[1], 4);
  assert.ok(dismantle(s, i));
  for (let n = 0; n < 2; n++)
    transport(s, hands[0], haulPlan(s, hands[0], t, reach));
  assert.equal(s.produce[1], 7);
  assert.equal(hands[0].freight, undefined);
});
test("a farmer stores grain locally, preserves excess and leaves vegetables in the bag", () => {
  const s = demo(),
    w = { cargo: s.produce.map(() => 0) };
  w.cargo[1] = 24;
  w.cargo[0] = 1;
  assert.equal(dropSite(s, w), 4142);
  dropCargo(s, w, 4142);
  assert.equal(w.cargo[1], 2);
  assert.equal(w.cargo[0], 1);
  assert.equal(dropSite(s, w), BARN);
  assert.equal(canDismantle(s, 4142), false);
});
test("grid relays, batteries, night, power loss and water pump placement", () => {
  const s = supply(start());
  for (const [i, id] of [
    [4340, 53],
    [4342, 54],
    [4346, 56],
    [4349, 47],
  ])
    assert.equal(construct(s, i, id, false, t), "");
  tickTown(s, t, () => {});
  assert.ok(!powered(s, 4349));
  lay(s, "cable", 4340, 4349);
  tickTown(s, t + 2000, () => {});
  assert.ok(powered(s, 4349));
  assert.equal(capacity(s, 4349), 40);
  assert.ok(power(s).charged > 0);
  s.valley.offset = contractLength / 2;
  tickTown(s, t + 4000, () => {});
  assert.equal(power(s).generated, 0);
  assert.ok(powered(s, 4349));
  tickTown(s, t + 12000, () => {});
  assert.equal(capacity(s, 4349), 20);
  assert.ok(construct(s, 5350, 57, false, t));
  const i = s.plots.findIndex(
    (p, i) => canPlace(s, i, t) && i !== s.mailbox && nearWater(i),
  );
  assert.equal(construct(s, i, 57, false, t), "");
  assert.ok(!watered(s, i));
  assert.ok(!powered(s, i));
});
test("research unlocks, regional shipments pay once and festival uses stored bread", () => {
  const s = demo(),
    p = s.plots[5356];
  s.valley.town.loads = 1;
  assert.equal(research(s, 6, t), false);
  assert.ok(research(s, 3, t));
  assert.equal(research(s, 1, t), false);
  tickTown(s, t + 80000, () => {});
  assert.ok(learned(s, 3));
  assert.ok(research(s, 6, t + 80000));
  tickTown(s, t + 210000, () => {});
  const ids = offers(s, t + 210000);
  assert.equal(ids.length, 3);
  const id = ids.at(-1),
    [, bag, n, q, gold] = markets[id];
  assert.ok(requestTrade(s, 5356, id, t + 210000));
  const before = s.coins;
  p.bin = { [bag + "." + n]: q };
  processRoutes(s, t + 210000, () => {});
  processRoutes(s, t + 210001, () => {});
  assert.equal(s.coins, before + Math.floor(gold * 1.2));
  assert.equal(p.bin, undefined);
  assert.equal(requestTrade(s, 5356, id, t + 210001), false);
  s.valley.stock[1] = 2;
  assert.ok(festival(s, t));
  assert.equal(festival(s, t), false);
  assert.equal(s.valley.town.reputation, 3);
  assert.ok(valid(s));
});
test("scheduled meals require a walk and wheat, day hires leave without a housing penalty", () => {
  const s = start();
  assert.equal(construct(s, 4342, 50, false, t), "");
  services(s, 4342);
  const m = {};
  assert.ok(townEdit(s, m, "temp:0", null, t));
  const w = s.valley.workers[m.hand];
  w.timetable = [0, 0, 1, 0, 0, 4];
  w.hunger = 80;
  s.produce[1] = 4;
  const actors = {};
  for (let n = 0; n < 800; n++) stepWorkers(s, actors, [], 0.05, t + n * 50);
  assert.equal(s.produce[1], 3);
  assert.equal(w.hunger, 0);
  assert.ok([4342, 4343].some((i) => distance(w.cell, i) === 1));
  assert.equal(
    checkHousing(s, w, m.hand, t + 100000, () => {}),
    false,
  );
  assert.ok(checkHousing(s, w, m.hand, t + contractLength, () => {}));
  assert.ok(w.leaving);
  assert.ok(valid(s));
});
test("invalid routes, freight and schedule data are rejected before simulation", () => {
  const s = demo();
  assert.ok(valid(s));
  assert.equal(connect(s, 4342), false);
  for (const mutate of [
    (s) => (s.plots[4342].route.from = -1),
    (s) => (s.plots[4142].bin["stock.99"] = 10),
    (s) =>
      (s.valley.workers[6].freight = { from: 1, to: 2, key: "goods.0", n: -1 }),
    (s) => (s.valley.workers[6].timetable = [3]),
    (s) => (s.valley.town.project = { id: 21, end: t }),
  ]) {
    const bad = structuredClone(s);
    mutate(bad);
    assert.equal(valid(bad), false);
  }
});
