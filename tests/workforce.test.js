import { giveTask } from "../src/tasks.js";
import test from "node:test";
import assert from "node:assert/strict";
import { fresh, construct, valid, index, setPlot, tend } from "../src/farm.js";
import {
  updateValley,
  stepWorkers,
  hireRole,
  enqueue,
  command,
  batchDuration,
  startProject,
} from "../src/valley.js";
import {
  addPlan,
  dropPlan,
  planStatus,
  setGrowth,
  growStatus,
  validPlans,
} from "../src/plans.js";
import { professions } from "../src/catalog.js";
import { initVillage } from "../src/village.js";
import * as m from "../src/machines.js";
import { BUILDER, CRAFTER, MECHANIC, performTrade } from "../src/trades.js";
import { runTractors, toggleTractor, tractorStatus } from "../src/tractor.js";
import { runBelts, beltLines } from "../src/conveyor.js";
import {
  contractOffer,
  contractOffers,
  acceptContract,
  supplyContract,
  dropContract,
  expireContracts,
  contractNeeds,
  validContracts,
} from "../src/contracts.js";
import { importOffers, buyImport } from "../src/imports.js";
import { schedule } from "../src/merchant.js";
import { partsOf, unpack } from "../src/snapshots.js";
import { connect } from "../src/freight.js";
import { updatePower } from "../src/grid.js";
import {
  learned,
  research,
  researchBlock,
  tickTown,
  MASTER_BUILDERS,
} from "../src/town.js";
import * as c from "../src/costs.js";
import { lay } from "./networks.js";
import { supply } from "./supplied.js";

const t = 1710000000000;
const at = index;
function farm(level = 9) {
  const s = supply(fresh(t), 300);
  s.level = level;
  s.coins = 9000;
  s.materials = [150, 150];
  s.merchant.start = t;
  s.regrowth = Object.fromEntries(
    Array.from({ length: 10000 }, (_, i) => [i, t + 1e10]),
  );
  return s;
}
function build(s, i, id, props = {}) {
  assert.equal(construct(s, i, id, false, t), "", "build " + id);
  Object.assign(s.plots[i], props);
  return s.plots[i];
}
function wind(s, i, to) {
  for (let k = 0; k < 4; k++) setPlot(s, i + 2 * k, { building: 52, rank: 3 });
  lay(s, "cable", i, i + 6);
  lay(s, "cable", i, to, true);
}
function live(s, seconds, now = t, actors = {}) {
  for (let n = 0; n < seconds * 5; n++) {
    now += 200;
    if (n % 2) updateValley(s, now);
    stepWorkers(s, actors, [], 0.2, now);
  }
  assert.ok(valid(s));
  return now;
}

test("a builder carries materials and finishes a planned building", () => {
  const s = farm();
  s.valley.stock[c.PLANKS] = 0;
  assert.equal(addPlan(s, { id: 72, i: at(52, 54) }, t), "");
  assert.match(addPlan(s, { id: 72, i: at(53, 54) }, t), /plan/i);
  assert.match(planStatus(s, s.valley.plans[0], t), /4 planks/);
  const id = hireRole(s, BUILDER);
  const w = s.valley.workers[id];
  let now = live(s, 20);
  assert.equal(w.queue.length, 0);
  assert.equal(s.plots[at(52, 54)], null);
  s.valley.stock[c.PLANKS] = 4;
  now = live(s, 40, now);
  assert.equal(s.plots[at(52, 54)]?.building, 72);
  assert.equal(s.plots[at(52, 54)].until, undefined);
  assert.equal(s.valley.plans, undefined);
  assert.equal(s.valley.stock[c.PLANKS], 0);
  assert.ok(valid(unpack(partsOf(s, [], now)).game));
});
test("builders shorten work already under way", () => {
  const time = (crew) => {
    const s = farm();
    if (crew) hireRole(s, BUILDER);
    assert.equal(startProject(s, { id: 69, i: at(52, 53) }, t), "");
    let now = t;
    while (s.plots[at(52, 53)].until && now < t + 60000) {
      now += 200;
      updateValley(s, now);
      stepWorkers(s, (s.actors ??= {}), [], 0.2, now);
    }
    return now - t;
  };
  assert.ok(time(true) < time(false));
});
test("plans refuse locked, blocked and repeated sites", () => {
  const s = farm(4);
  assert.match(addPlan(s, { id: 72, i: at(52, 54) }, t), /barn/);
  assert.notEqual(addPlan(s, { id: 69, i: at(49, 49) }, t), "");
  assert.equal(addPlan(s, { id: 69, i: at(52, 54) }, t), "");
  s.plots[at(52, 54)] = {};
  assert.match(planStatus(s, s.valley.plans[0], t), /Blocked/);
  assert.ok(dropPlan(s, at(52, 54)));
  assert.ok(!dropPlan(s, at(52, 54)));
  assert.ok(!validPlans([{ id: 500, i: 1, rotated: false }]));
  assert.ok(!validPlans([{ id: 3, i: -1, rotated: false }]));
});
test("a crafter shortens workshop batches", () => {
  const s = farm();
  build(s, at(40, 53), 17);
  wind(s, at(38, 51), at(40, 53));
  s.plots[at(40, 53)].rank = 4;
  hireRole(s, CRAFTER);
  for (let k = 0; k < 4; k++) assert.ok(enqueue(s, at(40, 53), t));
  const due = s.plots[at(40, 53)].queue.at(-1);
  let now = t;
  const actors = {};
  while (s.plots[at(40, 53)].queue.length && now < due) {
    now += 200;
    updateValley(s, now);
    stepWorkers(s, actors, [], 0.2, now);
  }
  assert.ok(now < due - 5000, "crafter saved time");
  assert.equal(s.valley.stock[c.PLANKS], 300 - 5 + 4 + 5);
});
test("machines wear slowly, never stop and a mechanic restores them", () => {
  const s = farm();
  const p = build(s, at(40, 53), 17);
  const normal = batchDuration(s, at(40, 53));
  m.wearDown(s, p, 500);
  assert.equal(p.wear, m.WORN_BATCHES);
  assert.ok(batchDuration(s, at(40, 53)) > normal);
  assert.ok(batchDuration(s, at(40, 53)) < normal * 1.25);
  assert.ok(enqueue(s, at(40, 53), t));
  hireRole(s, MECHANIC);
  live(s, 40);
  assert.ok(p.wear < m.TUNED_BATCHES);
  assert.ok(batchDuration(s, at(40, 53)) < normal);
  const small = farm(6);
  m.wearDown(small, p, 5);
  assert.ok(!m.tune(small, at(40, 53)));
  p.wear = 40;
  const gold = s.coins;
  assert.ok(m.payTuning(s, at(40, 53)));
  assert.equal(s.coins, gold - m.TUNE_COST);
});
test("new jobs unlock with the barn and take no direct orders", () => {
  const s = farm(4);
  assert.equal(hireRole(s, CRAFTER), null);
  const id = hireRole(s, BUILDER);
  assert.notEqual(id, null);
  assert.notEqual(giveTask(s, id, "repair"), "");
  assert.ok(!command(s, id, "Build", at(40, 53)));
  assert.ok(valid(s));
});
test("marked buildings upgrade themselves and respect the gold limit", () => {
  const s = farm();
  build(s, at(40, 53), 17);
  assert.ok(setGrowth(s, at(40, 53), 3));
  assert.ok(!setGrowth(s, at(40, 53), 31));
  s.valley.growKeep = 8980;
  updateValley(s, t);
  assert.equal(growStatus(s, at(40, 53), t), "Waiting for gold");
  s.valley.growKeep = 100;
  for (let n = 1; n < 80; n++) updateValley(s, t + n * 1000);
  assert.equal(s.plots[at(40, 53)].rank, 3);
  assert.equal(s.plots[at(40, 53)].grow, undefined);
  assert.equal(s.coins, 9000 - 40 - 80);
  assert.ok(valid(s));
});
test("an automatic workshop stops for its upgrade once it is affordable", () => {
  const s = farm();
  const p = build(s, at(40, 53), 17);
  wind(s, at(38, 51), at(40, 53));
  p.auto = { target: 99, reserve: 0, product: 41 };
  s.valley.stock[c.PLANKS] = 0;
  updateValley(s, t);
  assert.equal(p.queue.length, 2);
  setGrowth(s, at(40, 53), 2);
  for (let n = 1; n < 150; n++) updateValley(s, t + n * 1000);
  assert.equal(p.rank, 2);
  assert.ok(p.queue.length, "work continues after the upgrade");
});
test("a tractor harvests and replants its fields on power or fuel", () => {
  const s = farm();
  const shed = at(40, 56);
  build(s, shed, 81);
  const field = [];
  for (let x = 38; x < 44; x++)
    for (let y = 52; y < 54; y++) field.push(at(x, y));
  s.seeds[0] = 200;
  for (const i of field) {
    assert.equal(tend(s, i, "plow", 0, t), "");
    assert.equal(tend(s, i, "plant", 0, t), "");
    s.plots[i].planted = t - 1e6;
    delete s.plots[i].dry;
  }
  assert.match(tractorStatus(s, shed, t), /power or biofuel/);
  runTractors(s, t, () => {});
  assert.equal(s.produce[0], 0);
  s.valley.stock[c.FUEL] = 2;
  for (let n = 0; n < 60; n++) runTractors(s, t + n * 1000, () => {});
  assert.ok(s.produce[0] >= field.length);
  assert.ok(field.every((i) => s.plots[i].id === 0));
  assert.ok(s.valley.stock[c.FUEL] >= 0 && s.valley.stock[c.FUEL] < 2);
  assert.ok(valid(s));
  assert.ok(toggleTractor(s, shed));
  assert.equal(tractorStatus(s, shed, t), "Parked");
});
test("a conveyor supplies linked workshops without a hauler", () => {
  const s = farm();
  const mill = at(42, 57),
    carpenter = at(47, 57);
  build(s, mill, 17);
  build(s, carpenter, 70);
  wind(s, at(38, 50), carpenter);
  assert.ok(connect(s, mill));
  assert.ok(connect(s, carpenter));
  const left = carpenter + Math.min(0, ...s.plots[carpenter].wings);
  const right =
    mill + 1 + Math.max(0, ...(s.plots[mill].wings ?? []).map((d) => d % 100));
  for (let i = right; i < left; i++) build(s, i, 82);
  assert.deepEqual(
    [...beltLines(s)[0].serves].sort(),
    [mill, carpenter].sort(),
  );
  s.plots[mill].bin = { "stock.7": 6 };
  updatePower(s, t, true);
  for (let n = 0; n < 40; n++) updateValley(s, t + n * 1000);
  assert.ok(
    s.plots[carpenter].bin?.["stock.19"] > 0 ||
      s.plots[carpenter].queue?.length,
    "beams started",
  );
  assert.ok(valid(s));
  assert.ok(!runBelts(farm(), t));
});
test("contracts take part deliveries, pay once and return late goods", () => {
  const s = farm();
  const [offer] = contractOffers(s, t);
  assert.ok(offer.goods.length === 2 && offer.gold > 0);
  assert.equal(acceptContract(s, offer.slot, t), "");
  assert.notEqual(acceptContract(s, offer.slot, t), "");
  const id = s.valley.contracts.active[0].id;
  s.valley.stock.fill(0);
  assert.ok(supplyContract(s, id).error);
  const [[n, q]] = offer.goods;
  s.valley.stock[n] = q + 1;
  assert.equal(supplyContract(s, id).sent, q);
  assert.equal(s.valley.stock[n], 1);
  assert.equal(contractNeeds(s.valley.contracts.active[0]).length, 1);
  assert.ok(valid(s));
  const late = structuredClone(s);
  assert.ok(expireContracts(late, t + 1e9, () => {}));
  assert.equal(late.valley.stock[n], q + 1);
  const [m2, q2] = offer.goods[1];
  s.coins = 100;
  s.valley.stock[m2] += q2;
  const gold = s.coins;
  const done = supplyContract(s, id);
  assert.equal(done.paid, offer.gold);
  assert.equal(s.coins, gold + offer.gold);
  assert.ok(supplyContract(s, id).error);
  assert.ok(!dropContract(s, id));
  assert.ok(!validContracts({ active: [{ id: 1 }], done: 0 }));
});
test("a train station adds larger contracts and more room for them", () => {
  const s = farm();
  assert.equal(contractOffers(s, t).length, 3);
  setPlot(s, at(40, 40), { building: 79 });
  const offers = contractOffers(s, t);
  assert.equal(offers.length, 5);
  assert.ok(offers.at(-1).rail && offers.at(-1).goods.length === 3);
  assert.equal(contractOffers(farm(3), t).length, 0);
});
test("the merchant always carries the newest parts, once per visit", () => {
  const s = farm(7);
  for (const visit of [0, 1, 2, 3]) {
    const goods = importOffers(s, visit).map((o) => o.n);
    assert.equal(new Set(goods).size, 4);
    assert.deepEqual(goods.slice(2), [c.FRAMES, c.PARTS]);
  }
  assert.equal(importOffers(farm(2), 0).length, 0);
  assert.deepEqual(
    importOffers(farm(3), 0).map((o) => o.n),
    [c.PLANKS, c.BLOCKS],
  );
  let now = t;
  while (schedule(s, now).status !== "parked") now += 5000;
  const { visit } = schedule(s, now);
  const before = s.valley.stock[c.FRAMES];
  assert.ok(buyImport(s, visit, c.FRAMES, now));
  assert.ok(!buyImport(s, visit, c.FRAMES, now));
  assert.equal(s.valley.stock[c.FRAMES], before + 1);
  assert.ok(valid(s));
});
test("the research lab opens its own studies", () => {
  const s = farm();
  assert.match(researchBlock(s, MASTER_BUILDERS), /research lab/);
  setPlot(s, at(40, 40), { building: 80 });
  assert.equal(researchBlock(s, MASTER_BUILDERS), "");
  assert.ok(research(s, MASTER_BUILDERS, t));
  tickTown(s, t + 1e6, () => {});
  assert.ok(learned(s, MASTER_BUILDERS));
  assert.ok(valid(s));
});

test("contract names from an imported farm cannot carry markup", () => {
  const book = (name) => ({
    done: 0,
    active: [{ id: 1, name, rail: false, gold: 1, end: 1, goods: [[7, 1, 0]] }],
  });
  assert.equal(validContracts(book("<img src=x onerror=1>")), false);
  const s = farm();
  s.level = 9;
  for (let cycle = 0; cycle < 60; cycle++)
    for (let slot = 0; slot < 5; slot++)
      assert.ok(validContracts(book(contractOffer(s, cycle, slot).name)));
});
test("every kind of worker can leave without spoiling the save", () => {
  const s = farm();
  initVillage(s, t);
  for (let role = 0; role < professions.length; role++) {
    s.valley.village.departed[role] = { role, xp: 0, tools: 0, pack: 0 };
    assert.ok(valid(s), "role " + role);
  }
  s.valley.village.departed[0].role = professions.length;
  assert.ok(!valid(s));
});
test("a workshop on a delivery route still stops for its upgrade", () => {
  const s = farm(),
    i = at(45, 45);
  build(s, i, 69);
  wind(s, at(45, 43), i);
  updatePower(s, t);
  assert.ok(connect(s, i));
  let now = t;
  const feed = (minutes) => {
    for (let k = 0; k < minutes; k++) {
      now += 60000;
      s.plots[i].bin = { "materials.1": 10 };
      updateValley(s, now);
    }
  };
  feed(3);
  assert.ok(s.plots[i].queue?.length);
  setGrowth(s, i, 2);
  feed(6);
  assert.equal(s.plots[i].rank, 2);
});
test("builders finish instant plans and belts keep their pace", () => {
  const s = farm(),
    i = at(45, 45);
  assert.equal(addPlan(s, { id: 82, i, rotated: false }, t), "");
  const w = { cell: 5149, queue: [], kit: 3 };
  const done = performTrade(s, w, { action: "Build", i }, t, startProject);
  assert.equal(done.error, undefined);
  beltLines(s)[0].next = t + 9999;
  assert.equal(tend(s, at(50, 53), "plow", 0, t), "");
  assert.equal(beltLines(s)[0].next, t + 9999);
});
