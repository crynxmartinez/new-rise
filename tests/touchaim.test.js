import test from "node:test";
import assert from "node:assert/strict";
import { fresh, index, crops } from "../src/farm.js";
import { aim, touchStroke, useful } from "../src/touchaim.js";
import { startStroke } from "../src/stroke.js";
import { touchWords } from "../src/touchbar.js";

const now = Date.now();
const ripe = { id: 0, planted: now - 9e8 };
function farm(cells) {
  const s = fresh(now);
  for (const [u, v, plot] of cells) s.plots[index(u, v)] = { ...plot };
  return s;
}

test("a tap just above a ripe crop finds that crop", () => {
  const s = farm([[52, 45, ripe]]);
  assert.equal(aim(s, "harvest", { u: 51.7, v: 44.7 }, now), index(52, 45));
});

test("the touched tile wins over its neighbours when it is ripe", () => {
  const s = farm([
    [52, 45, ripe],
    [53, 46, ripe],
  ]);
  assert.equal(aim(s, "harvest", { u: 52.9, v: 45.9 }, now), index(52, 45));
});

test("a tap with nothing useful nearby keeps the exact tile", () => {
  const s = farm([]);
  assert.equal(aim(s, "harvest", { u: 52.5, v: 45.5 }, now), index(52, 45));
  assert.equal(aim(s, "harvest", { u: -3, v: 200 }, now), -1);
});

test("each tool only aims at plots it can work on", () => {
  const s = farm([
    [52, 45, ripe],
    [53, 45, { id: 0, planted: now, dry: true, cycle: true }],
    [54, 45, {}],
  ]);
  const works = (tool) =>
    [52, 53, 54].filter((u) => useful(s, tool, index(u, 45), now));
  assert.deepEqual(works("harvest"), [52]);
  assert.deepEqual(works("water"), [53]);
  assert.deepEqual(works("plant"), [54]);
  assert.deepEqual(works("unplow"), [54]);
});

test("a finger harvests the rows it covers while a mouse stays exact", () => {
  const cells = [44, 45, 46].flatMap((v) =>
    [52, 53, 54].map((u) => [u, v, ripe]),
  );
  const finger = farm(cells),
    mouse = farm(cells);
  const from = { u: 52.5, v: 45.5 },
    to = { u: 54.5, v: 45.5 };
  const wide = touchStroke(finger, "harvest", 0, from, now);
  wide.extend(to);
  assert.equal(wide.count, 9);
  const exact = startStroke(mouse, "harvest", 0, from);
  exact.extend(to);
  assert.equal(exact.count, 3);
});

test("a drag from open ground leaves the tool alone so the map can move", () => {
  const s = farm([[52, 45, ripe]]);
  assert.equal(touchStroke(s, "harvest", 0, { u: 58, v: 58 }, now), null);
  assert.equal(touchStroke(s, "plant", 0, { u: 58, v: 58 }, now), null);
  assert.ok(touchStroke(s, "plow", 0, { u: 58, v: 58 }, now));
});

test("planting by finger never spreads past the tiles under it", () => {
  const s = farm([
    [52, 45, {}],
    [53, 45, {}],
    [53, 46, {}],
  ]);
  s.seeds[0] = 9;
  const stroke = touchStroke(s, "plant", 0, { u: 52.5, v: 45.5 }, now);
  stroke.extend({ u: 53.5, v: 45.5 });
  assert.equal(stroke.count, 2);
  assert.equal(s.plots[index(53, 46)].id, undefined);
  assert.equal(crops[0].name, "Carrot");
});

test("phone wording drops keyboard and mouse instructions", () => {
  assert.equal(
    touchWords("Carrying Clover · Click grass to put down · Esc to cancel"),
    "Carrying Clover · Tap grass to put down",
  );
  assert.equal(
    touchWords("Harvested 3 tiles · Stored in barn"),
    "Harvested 3 tiles",
  );
  assert.equal(
    touchWords(
      '<b>Edit · Ctrl+Z to undo</b><button data-do="x">Go · Now</button>',
    ),
    '<b>Edit</b><button data-do="x">Go · Now</button>',
  );
});
