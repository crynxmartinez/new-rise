import test from "node:test";
import assert from "node:assert/strict";
import {
  framePacer,
  activeFrameLimit,
  graphicsMonitor,
  jobTiles,
  spatialIndex,
} from "../src/view.js";
import { SpriteCache } from "../src/sprites.js";
import {
  fresh,
  center,
  barn,
  index,
  mapRevision,
  construct,
  dismantle,
  tend,
  valid,
} from "../src/farm.js";
import { partsOf, unpack } from "../src/snapshots.js";
const time = 1700000000000;
test("frame pacing maintains its target across common refresh rates and wakes immediately", () => {
  for (const hz of [60, 75, 90, 120, 144, 165]) {
    for (const target of [15, 30, 60, 120]) {
      const due = framePacer();
      let frames = 0;
      for (let i = 0; i < 10 * hz; i++)
        if (due((i * 1000) / hz, target)) frames++;
      assert.ok(
        Math.abs(frames - Math.min(hz, target) * 10) <= 1,
        hz + " Hz rendered " + frames + " frames at " + target + " FPS",
      );
    }
  }
  const due = framePacer();
  assert.ok(due(0, 15));
  assert.ok(!due(15, 15));
  assert.ok(due(18, 60));
  assert.ok(due(7200000, 60));
  assert.ok(!due(7200001, 60));
});
test("auto permits high refresh, saves the selected limit and keeps power-saving caps", () => {
  const s = fresh(time),
    graphics = graphicsMonitor(s);
  assert.equal(activeFrameLimit(s.valley, graphics), 120);
  s.valley.frameLimit = 60;
  assert.equal(activeFrameLimit(s.valley, graphics), 60);
  assert.equal(unpack(partsOf(s, [], time)).game.valley.frameLimit, 60);
  s.valley.frameLimit = 120;
  for (let n = 0; n < 82; n++) graphics.sample(25, 12);
  assert.equal(graphics.light, true);
  assert.equal(activeFrameLimit(s.valley, graphics), 60);
  assert.equal(activeFrameLimit(s.valley, graphicsMonitor(s, true)), 30);
  s.valley.lightweight = true;
  assert.equal(activeFrameLimit(s.valley, graphics), 30);
  s.valley.frameLimit = 300;
  assert.equal(valid(s), false);
});
test("chunk boundaries keep every visible tile, tall object and the correct draw order", () => {
  const cells = Array.from({ length: 10000 }, (_, i) => ({ ...center(i), i }));
  cells.push({ ...barn, i: -1 });
  const get = spatialIndex(cells),
    ordered = [...cells].sort((a, b) => a.y - b.y);
  for (const [x, y, w, h] of [
    [4690, 3900, 610, 390],
    [4992, 3840, 310, 220],
    [4700, 3890, 4700, 3890],
    [390, 190, 220, 130],
    [8000, 3200, 1200, 440],
  ]) {
    const inside = (p) =>
      Math.abs(p.x - x) <= w + 160 && p.y >= y - h - 120 && p.y <= y + h + 220;
    const result = get(x, y, w, h);
    assert.deepEqual(result.filter(inside), ordered.filter(inside));
    assert.equal(get(x, y, w, h), result);
    if (w < 700) assert.ok(result.length < 2000);
  }
});
test("job markers follow moving targets, paid work, removal and new orders", () => {
  const q = [{ i: 1 }, { i: 2 }, { i: 3 }];
  const first = jobTiles(q);
  assert.equal(first, jobTiles(q));
  q[0].i = 12;
  assert.deepEqual([...jobTiles(q)], [12, 2, 3]);
  q[0].done = time;
  assert.deepEqual([...jobTiles(q)], [2, 3]);
  q.splice(1, 1);
  assert.deepEqual([...jobTiles(q)], [3]);
  q.shift();
  q.push({ i: 7 });
  assert.deepEqual([...jobTiles(q)], [3, 7]);
});
test("minimap rebuilds on occupancy changes, not growth or collection", () => {
  const s = fresh(time),
    i = index(46, 52);
  assert.equal(tend(s, i, "plow", 0, time), "");
  assert.equal(mapRevision(s), 1);
  assert.equal(tend(s, i, "plant", 0, time), "");
  assert.equal(tend(s, i, "water", 0, time), "");
  assert.equal(tend(s, i, "harvest", 0, time + 60000), "");
  assert.equal(mapRevision(s), 1);
  const j = index(46, 51);
  s.materials = [100, 100];
  assert.equal(construct(s, j, 0, false, time), "");
  assert.equal(mapRevision(s), 2);
  assert.ok(dismantle(s, j));
  assert.equal(mapRevision(s), 3);
  assert.equal(mapRevision(unpack(partsOf(s, [], time)).game), 0);
});
test("adaptive graphics reacts to sustained pressure, avoids oscillation and respects the player's setting", () => {
  const s = fresh(time),
    monitor = graphicsMonitor(s);
  const sample = (n, ms, cost, heap) => {
    for (let i = 0; i < n; i++) monitor.sample(ms, cost, heap);
  };
  assert.equal(monitor.light, false);
  sample(20, 50, 26);
  assert.equal(monitor.light, false);
  sample(20, 50, 26);
  assert.equal(monitor.light, true);
  sample(20, 50, 45);
  assert.equal(monitor.stressed, true);
  sample(450, 20, 4);
  assert.equal(monitor.light, true);
  sample(50, 20, 4);
  assert.equal(monitor.light, false);
  assert.equal(monitor.stressed, false);
  sample(50, 20, 4, { usedJSHeapSize: 900, jsHeapSizeLimit: 1000 });
  assert.equal(monitor.light, true);
  s.valley.lightweight = true;
  sample(600, 20, 4);
  assert.equal(monitor.light, true);
  assert.equal(unpack(partsOf(s, [], time)).game.valley.lightweight, true);
  s.valley.lightweight = false;
  assert.equal(monitor.light, false);
  s.valley.lightweight = 1;
  assert.equal(valid(s), false);
});
test("boot protection covers a heavy farm and interrupted startup", () => {
  const s = fresh(time);
  const safe = graphicsMonitor(s, true);
  for (let n = 0; n < 600; n++) safe.sample(20, 5);
  assert.ok(safe.light);
  s.plots.fill({});
  assert.ok(graphicsMonitor(s).light);
  s.plots.fill(null);
  s.valley.workers = { 0: { queue: Array(1200) } };
  assert.ok(graphicsMonitor(s).light);
});
test("sprite cache detects same-frame eviction and limits the current zoom bucket", () => {
  const cache = new SpriteCache();
  cache.beginFrame(2);
  cache.entries.set("barn", { width: 100, height: 100, lastUsed: cache.frame });
  cache.bytes = 40000;
  cache.limit = 30000;
  cache.trim();
  assert.ok(cache.crowded);
  cache.beginFrame(2);
  assert.ok(cache.crowded);
  cache.beginFrame(1);
  assert.equal(cache.crowded, false);
});
test("sprite memory budget releases old backing stores first", () => {
  const cache = new SpriteCache();
  const a = { width: 100, height: 100 },
    b = { width: 200, height: 200 };
  cache.entries.set("a", a);
  cache.entries.set("b", b);
  cache.bytes = 200000;
  cache.limit = 170000;
  cache.trim();
  assert.equal(a.width, 0);
  assert.equal(cache.bytes, 160000);
  assert.equal(cache.entries.get("b"), b);
});

test("busy farms keep headroom before switching to full resolution", () => {
  const s = fresh(time);
  s.plots.fill({});
  const monitor = graphicsMonitor(s);
  for (let j = 0; j < 720; j++) monitor.sample(1000 / 60, 8);
  assert.equal(monitor.light, true);
  assert.equal(activeFrameLimit(s.valley, monitor), 60);
  for (let j = 0; j < 720; j++) monitor.sample(1000 / 60, 4);
  assert.equal(monitor.light, false);
  for (let j = 0; j < 180; j++) monitor.sample(1000 / 60, 14);
  assert.equal(monitor.light, true);
  // Clear the farm, then grow it again during the same session.
  s.plots.fill(null);
  for (let j = 0; j < 720; j++) monitor.sample(1000 / 60, 8);
  assert.equal(monitor.light, false);
  s.plots.fill({});
  for (let j = 0; j < 180; j++) monitor.sample(1000 / 60, 14);
  for (let j = 0; j < 720; j++) monitor.sample(1000 / 60, 8);
  assert.equal(monitor.light, true);
});
