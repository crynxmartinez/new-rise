import test from "node:test";
import assert from "node:assert/strict";
import {
  destinations,
  groups,
  blueprintTab,
  connectionIssue,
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
          'data-do="guideItem:' + key + ":" + (start + id) + '"',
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
