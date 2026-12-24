import { missingInputs } from "../src/utilityicons.js";
import test from "node:test";
import assert from "node:assert/strict";
import {
  destinations,
  groups,
  blueprintTab,
  connectionIssue,
  serviceNeeds,
  constructionTabs,
} from "../src/guide.js";
import { buildings } from "../src/land.js";
import { trees } from "../src/orchard.js";
import { crops } from "../src/farm.js";
import { species } from "../src/livestock.js";

const search = (query, level = 1) =>
  destinations(query.toLowerCase(), level, () => "");
test("guide opens every building plan in a real construction tab, including locked plans", () => {
  const types = new Set(constructionTabs.map(([view]) => view));
  buildings.forEach((building, id) => {
    if (trees.some((t) => t.building === id)) return;
    const tab = blueprintTab(id);
    assert.ok(types.has(tab), building.name);
    assert.ok(groups[tab].includes(id));
    assert.ok(
      search(building.name).includes('data-do="guideBuild:' + id + '"'),
      building.name,
    );
  });
  assert.match(search("bread"), /Bakery.*Barn Lv. 3/);
  assert.doesNotMatch(search("bread", 3), /Barn Lv. 3/);
});
test("catalog shortcuts find named seeds, fruit trees and animals, without echoing input", () => {
  for (const [list, key, start] of [
    [trees, "saplings", 33],
    [crops, "seeds", 0],
    [species, "adopt", 5],
  ]) {
    list.forEach((item, id) =>
      assert.ok(
        search(item.name).includes(
          'data-do="guideItem:' +
            key +
            ":" +
            (item.building ?? start + id) +
            '"',
        ),
        item.name,
      ),
    );
  }
  assert.equal(search('<img src="oops">'), "");
  assert.match(search("electricity"), /data-do="utilities"/);
});
test("connection warnings distinguish a missing pair from a single missing line", () => {
  const grid = {
    faults: new Map([[5, "Missing cable"]]),
    lines: { w: new Uint8Array(12) },
  };
  assert.equal(connectionIssue(grid, 11, 5), "Missing cable and pipe");
  assert.equal(connectionIssue(grid, 3, 5), "Missing cable");
  grid.lines.w[5] = 2;
  assert.equal(connectionIssue(grid, 11, 5), "Missing cable");
});

test("utility badges show separate inputs and distinguish outlets from demand", () => {
  const grid = { sleep: new Set(), lit: new Set(), water: { lit: new Set() } };
  assert.equal(serviceNeeds(4), "");
  assert.match(serviceNeeds(11), /5 kW/);
  assert.match(serviceNeeds(11), /2 L\/min/);
  assert.equal(missingInputs(grid, 11, 4), 3);
  assert.equal(missingInputs(grid, 57, 4), 1);
  assert.match(serviceNeeds(57, grid, 4), /Outlet · Off/);
  grid.lit.add(4);
  assert.equal(missingInputs(grid, 57, 4), 0);
  assert.equal(missingInputs(grid, 11, 4), 2);
  assert.match(serviceNeeds(11, grid, 4), /5 kW · On/);
  assert.match(serviceNeeds(11, grid, 4), /2 L\/min · Off/);
  assert.equal(missingInputs(grid, 61, 4), 2);
  grid.water.lit.add(4);
  assert.equal(missingInputs(grid, 11, 4), 0);
  grid.sleep.add(5);
  assert.equal(missingInputs(grid, 10, 5), 0);
  assert.match(serviceNeeds(10, grid, 5), /Paused/);
});
