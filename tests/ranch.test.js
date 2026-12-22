import { lay } from "./networks.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  fresh,
  valid,
  tend,
  remaining,
  plantTree,
  index,
  construct,
} from "../src/farm.js";
import { assignZone, createZone } from "../src/routines.js";
import {
  stepWorkers,
  updateValley,
  hire,
  adopt,
  startProject,
} from "../src/valley.js";
import { workBox, submitBox } from "../src/workbox.js";
import {
  breed,
  welcome,
  nursery,
  ranchTask,
  refillWheat,
} from "../src/breeding.js";
import { relatives, rehome } from "../src/family.js";
import { maturity, species, collect } from "../src/livestock.js";
import { stepHerd } from "../src/herd.js";
import { pickFruit, trees } from "../src/orchard.js";
import { unpack, partsOf } from "../src/snapshots.js";
import { yards } from "../src/pastures.js";
const t = 1800000000000;
function farm() {
  const s = fresh(t);
  s.level = 9;
  s.coins = 20000;
  s.materials = [200, 200];
  s.produce[1] = 50;
  for (let y = 38; y < 60; y++)
    for (let x = 39; x < 63; x++) s.regrowth[index(x, y)] = t + 9999999;
  return s;
}
function pen(s, id = 4) {
  assert.equal(startProject(s, { i: 5254, id, yard: true }, t - 50000), "");
  updateValley(s, t);
  assert.ok(yards(s).homes.get(5153));
  return 5153;
}
function walk(s, seconds, herd = [], actors = {}) {
  const actions = [];
  for (let step = 0; step < seconds * 10; step++) {
    const now = t + 100 * step;
    stepHerd(s, herd, 0.1, now, 56, () => 0.41);
    stepWorkers(s, actors, herd, 0.1, now, (k, j, error) =>
      actions.push([k, j.action, error, s.valley.workers[k].cell]),
    );
  }
  return actions;
}
test("Dry fields hold indefinitely. Irrigation starts the clock only once and waters trees", () => {
  const s = farm();
  assert.equal(tend(s, 4645, "plow", 0, t), "");
  assert.equal(tend(s, 4645, "plant", 0, t), "");
  assert.equal(remaining(s.plots[4645], t + 1e9), Infinity);
  assert.equal(construct(s, 4644, 10, false, t), "");
  assert.equal(plantTree(s, 4545, 33, false, t), "");
  updateValley(s, t + 20000);
  assert.ok(s.plots[4645].dry);
  assert.equal(construct(s, 4643, 8, false, t), "");
  assert.ok(s.plots[4645].dry);
  lay(s, "pipe", 4643, 4644);
  updateValley(s, t + 30000);
  assert.equal(remaining(s.plots[4645], t + 30000), 50);
  updateValley(s, t + 35000);
  assert.equal(remaining(s.plots[4645], t + 35000), 45);
  assert.ok(s.plots[4545].watered);
  assert.equal(s.plots[4545].fruit, t + 600000);
  assert.ok(pickFruit(s, 4545, t + 600000));
  assert.equal(tend(s, 4545, "water", 0, t + 601000), "");
  assert.ok(pickFruit(s, 4545, t + 900000));
  assert.equal(s.valley.stock[5], 3);
  assert.ok(trees.every((x) => x.first - x.seconds === 300));
});
test("A farmer walks to dry soil and an orchard and waters both automatically", () => {
  const s = farm();
  hire(s, 0);
  hire(s, 5);
  assert.equal(tend(s, 5146, "plow", 0, t), "");
  assert.equal(tend(s, 5146, "plant", 0, t), "");
  assert.equal(plantTree(s, 5246, 33, false, t), "");
  assignZone(s, 0, createZone(s, 0, 5146, 5146));
  assignZone(s, 5, createZone(s, 5, 5246, 5246));
  const actions = walk(s, 19);
  assert.equal(actions.filter((a) => a[1] === "Water" && !a[2]).length, 2);
  assert.ok(s.plots[5146].watered && s.plots[5246].watered);
  assert.equal(actions.find((a) => a[0] == 0)[3], 5146);
});
test("All six new species move inside their home, interact, persist and yield goods", () => {
  for (let kind = 3; kind < species.length; kind++) {
    const s = farm(),
      home = pen(s, species[kind].home),
      herd = [];
    if (kind === 7) assert.equal(plantTree(s, 5154, 33, false, t), "");
    if (kind === 8) assert.equal(construct(s, 5155, 21, false, t), "");
    assert.ok(adopt(s, kind, false, t - maturity));
    assert.equal(s.animals[5].home, home);
    const visits = new Set(),
      behaviors = new Set();
    for (let n = 0; n < 700; n++) {
      stepHerd(s, herd, 0.1, t + n * 100, 56, () => 0.35);
      const a = herd[5];
      assert.ok(Number.isFinite(a.x) && Number.isFinite(a.y));
      assert.ok(yards(s).homes.get(home).has(a.cell));
      visits.add(a.cell);
      behaviors.add(a.action);
    }
    assert.ok(visits.size > 1, species[kind].name + " " + [...behaviors]);
    assert.ok(behaviors.size > 1);
    if (kind === 7) assert.ok(s.plots[5154].pollinated);
    if (kind === 8) assert.ok(s.valley.cartUntil > t);
    assert.ok(collect(s, 5, t + 1000000));
    assert.ok(s.goods[kind]);
    assert.ok(valid(unpack(partsOf(s, herd, t + 70000)).game));
  }
});
test("Two ranchers share a home, physically reach the pair and welcome one baby at target", () => {
  const s = farm(),
    home = pen(s);
  s.plots[home].ranch = {
    target: 3,
    reserve: 47,
    welcome: true,
    select: true,
    feed: false,
    collect: false,
  };
  const pair = s.animals.slice(0, 2);
  for (const a of pair) a.breeder = true;
  pair[0].favorite = true;
  assert.ok(!ranchTask(s, home, t).action);
  pair[0].favorite = false;
  s.plots[home].ranch.reserve = 48;
  assert.ok(!ranchTask(s, home, t).action);
  s.plots[home].ranch.reserve = 47;
  const zone = createZone(s, 3, 5052, 5456);
  for (const id of [3, 8]) {
    assert.ok(hire(s, id));
    assert.ok(assignZone(s, id, zone));
  }
  const herd = [],
    people = {};
  const actions = walk(s, 40, herd, people);
  const born = actions.filter((a) => a[1] === "Breed" && !a[2]);
  assert.equal(born.length, 1, JSON.stringify(actions));
  assert.ok([5152, 5155, 5053, 5054, 5253, 5254].includes(born[0][3]));
  assert.equal(s.produce[1], 47);
  assert.ok(valid(s));
  const copy = unpack(partsOf(s, herd, t + 40000)).game;
  assert.deepEqual(copy.animals[0].nest.genes, s.animals[0].nest.genes);
  for (let n = 0; n < 400; n++)
    stepWorkers(copy, people, herd, 0.1, t + 550000 + n * 100);
  assert.equal(copy.animals.length, 6);
  assert.equal(copy.animals[5].home, home);
  assert.ok(valid(copy));
});
test("Rehoming keeps family IDs stable and preserves sibling checks and favorite protection", () => {
  const s = farm();
  pen(s);
  const state = { game: s, herd: [] };
  assert.ok(adopt(s, 1, false, t - maturity));
  assert.ok(breed(s, 0, 1, t));
  assert.ok(welcome(s, 0, t + 500000));
  assert.ok(breed(s, 0, 1, t + 900000));
  assert.ok(welcome(s, 0, t + 1500000));
  assert.ok(relatives(s, 6, 7));
  s.animals[5].favorite = true;
  assert.equal(rehome(state, 5, t + 2000000), false);
  s.animals[5].favorite = false;
  assert.ok(rehome(state, 5, t + 2000000));
  assert.ok(relatives(s, 5, 6));
  assert.equal(
    nursery(s, t + 2000000).pairs.some((p) => p.id === 5 && p.mate === 6),
    false,
  );
  assert.ok(valid(unpack(partsOf(s, [], t + 2000000)).game));
});
test("Old saves with three product slots and an in-flight breeding timer migrate safely", () => {
  const s = farm();
  pen(s);
  s.goods = [1, 2, 3];
  s.animals[0].nest = { mate: 1, due: t + 1000 };
  const copy = unpack(partsOf(s, [], t)).game;
  assert.deepEqual(copy.goods, [1, 2, 3, 0, 0, 0, 0, 0, 0]);
  assert.ok(welcome(copy, 0, t + 1000));
  assert.ok(valid(copy));
});
test("Water orders skip duplicate tiles and rain starts growth without restarting wet crops", () => {
  const s = farm(),
    i = 4645;
  hire(s, 0);
  assert.equal(tend(s, i, "plow", 0, t), "");
  assert.equal(tend(s, i, "plant", 0, t), "");
  const water = () => workBox(s, 0, { action: "Water" }, i, i, [], t);
  assert.equal(submitBox(s, 0, water()), 1);
  assert.equal(water().jobs.length, 0);
  updateValley(s, t + 601000);
  assert.ok(s.plots[i].watered);
  assert.equal(remaining(s.plots[i], t + 602000), 49);
  assert.ok(tend(s, i, "water", 0, t + 603000));
  assert.equal(remaining(s.plots[i], t + 603000), 48);
});
test("Ranchers honor wheat reserves when refilling feed stations", () => {
  const s = farm(),
    home = pen(s);
  s.plots[home].ranch = {
    target: 0,
    reserve: 50,
    welcome: false,
    select: false,
    feed: false,
    collect: false,
  };
  assert.equal(refillWheat(s), false);
  s.produce[1]++;
  assert.equal(refillWheat(s), true);
  assert.equal(construct(s, 5353, 6, false, t), "");
  s.valley.refill = true;
  for (const a of s.animals) a.treated = t + 60000;
  hire(s, 3);
  assignZone(s, 3, createZone(s, 3, 5052, 5456));
  walk(s, 35);
  assert.equal(s.produce[1], 50);
  assert.equal(s.plots[5353].feed, 1);
});
test("A split colony inherits its lineage and rare coat, with one welcome across reload", () => {
  const s = farm();
  pen(s, 43);
  assert.ok(adopt(s, 7, true, t - maturity));
  const a = s.animals[5];
  a.trait = 0;
  assert.ok(breed(s, 5, 5, t));
  assert.equal(a.nest.due, t + 18 * 60000);
  assert.equal(a.nest.genes.rare, true);
  assert.equal(a.nest.genes.coat, a.coat);
  assert.ok(valid(s));
  const copy = unpack(partsOf(s, [], t)).game;
  assert.ok(!welcome(copy, 5, a.nest.due - 1));
  assert.ok(welcome(copy, 5, a.nest.due));
  assert.ok(!welcome(copy, 5, a.nest.due));
  assert.ok(copy.animals[6].rare);
  assert.ok(valid(copy));
});

test("Pasture ranchers reach every new species and deliver its goods to the barn", () => {
  for (let kind = 3; kind < species.length; kind++) {
    const s = farm();
    pen(s, species[kind].home);
    assert.ok(adopt(s, kind, false, t - maturity));
    const animal = s.animals[5];
    animal.ready = t;
    for (const a of s.animals.slice(0, 5)) {
      a.ready = t + 100000;
      a.fed = true;
    }
    assert.ok(hire(s, 3));
    assignZone(s, 3, createZone(s, 3, 5052, 5456));
    const actions = walk(s, 65);
    const done = (name) => actions.some((a) => a[1] === name && !a[2]);
    assert.ok(
      done("Collect") && done("Deliver") && done("Feed"),
      species[kind].name + " " + JSON.stringify(actions),
    );
    assert.ok(s.goods[kind] > 0);
    assert.ok(valid(s));
  }
});
