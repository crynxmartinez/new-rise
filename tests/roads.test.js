import assert from "node:assert/strict";
import test from "node:test";
import { fresh, index, setPlot, center } from "../src/farm.js";
import { cartPosition, ARRIVE, CLOSE, LEAVE } from "../src/merchant.js";
import { roadEntrance, walkable, findPath } from "../src/navigation.js";
import { initVillage } from "../src/village.js";
import { invite, socialStep } from "../src/social.js";
const t = 1700000000000;
function paved() {
  const s = fresh(t);
  const lane = [];
  for (let x = 40; x < 46; x++) lane.push(index(x, 53));
  lane.push(index(45, 52), index(45, 51));
  for (let x = 46; x <= 50; x++) lane.push(index(x, 51));
  for (let i = 4000; i < 6000; i++) s.regrowth[i] = t + 1000000;
  lane.forEach((i, k) => setPlot(s, i, { building: [0, 21, 22][k % 3] }));
  return { s, lane };
}
test("a merchant follows a bend on mixed paving, parks and returns along the same road", () => {
  const { s, lane } = paved();
  const route = roadEntrance(s, index(49, 51), t, true);
  assert.deepEqual(route, lane.slice(0, -1));
  assert.deepEqual(
    cartPosition(ARRIVE, 0, route).lead.x,
    center(lane.at(-2)).x,
  );
  for (let ms = 0; ms < LEAVE; ms += 100) {
    const p = cartPosition(ms, 0, route);
    if (p.u >= 40)
      assert.ok(lane.includes(index(Math.floor(p.u), Math.floor(p.v))));
  }
  assert.deepEqual(
    cartPosition(ARRIVE, 0, route).x,
    cartPosition(CLOSE - 1, 0, route).x,
  );
  assert.equal(cartPosition(LEAVE, 0, route), null);
});
test("a real visitor enters at the paved edge and walks the whole lane to the barn", () => {
  const { s, lane } = paved();
  const town = initVillage(s, t);
  assert.ok(invite(s, t));
  const state = {
    game: s,
    people: {},
    herd: [],
    notice() {},
    sky: { night: false },
    w: 1000,
    h: 700,
    camera: { ...center(5150), z: 1 },
  };
  const visited = [town.guest.cell];
  for (let j = 0; j < 500 && town.guest.mode === "arrive"; j++) {
    socialStep(
      state,
      t + j * 50,
      0.05,
      { starts: 0, deadline: Infinity },
      state.notice,
    );
    if (town.guest.cell !== visited.at(-1)) visited.push(town.guest.cell);
  }
  assert.deepEqual(visited, lane);
});
test("gaps use walkable ground and blocked sections are avoided", () => {
  const { s, lane } = paved();
  setPlot(s, lane[2], null);
  const route = roadEntrance(s, 5149, t, true);
  assert.ok(route.includes(lane[2]));
  setPlot(s, lane[3], { building: 1 });
  const detour = roadEntrance(s, 5149, t, true);
  assert.ok(detour.every((i) => walkable(s, i, t)));
  assert.ok(!detour.includes(lane[3]));
  const task = { i: lane.at(-1), roads: true };
  const actor = {};
  let path;
  for (let n = 0; path === undefined && n < 10; n++)
    path = findPath(actor, s, lane[0], task, 0, t, {
      starts: 0,
      deadline: Infinity,
    });
  assert.ok(path.every((i) => walkable(s, i, t)));
  assert.equal(roadEntrance(fresh(t), 5149, t, true), null);
});

test("cart axles and harness point down the road on both legs, including uphill and around bends", () => {
  for (const route of [
    [5143, 5144, 5145, 5146, 5147, 5148, 5149],
    [4351, 4451, 4551, 4651, 4751, 4851, 4951],
    [5149, 5148, 5147, 5146, 5145, 5144, 5143],
    [4951, 4851, 4751, 4651, 4551, 4451, 4351],
    paved().lane,
  ]) {
    for (const ms of [ARRIVE, CLOSE, CLOSE + 1600, LEAVE - 20]) {
      const p = cartPosition(ms, 0, route),
        h = p.heading;
      assert.ok(Math.abs(Math.hypot(h.u, h.v) - 1) < 1e-8);
      const dx = p.lead.x - p.x,
        dy = p.lead.y - p.y;
      assert.ok(
        Math.abs((48 * h.u - 38 * h.v) * dy - (23 * h.u + 29 * h.v) * dx) <
          1e-7,
      );
      if (route.length === 7) {
        const sign = ms >= CLOSE ? -1 : 1;
        assert.equal(h.u, sign * ((route[1] % 100) - (route[0] % 100)) || 0);
        assert.equal(
          h.v,
          sign * (Math.floor(route[1] / 100) - Math.floor(route[0] / 100)) || 0,
        );
        assert.equal(p.uphill, dy < 0);
      }
    }
  }
});
