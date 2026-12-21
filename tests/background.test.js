import { test } from "node:test";
import assert from "node:assert/strict";
import { advanceBackground } from "../src/background.js";

test("background ticks advance by elapsed time even when wake-ups are irregular", () => {
  const steps = [];
  const end = advanceBackground(1000, 1867, (now, dt) =>
    steps.push({ now, dt }),
  );
  assert.equal(end, 1867);
  assert.equal(steps.at(-1).now, end);
  assert.ok(
    steps.every(
      (step, n) =>
        step.dt > 0 && step.dt <= 0.1 && step.now > (steps[n - 1]?.now ?? 1000),
    ),
  );
  assert.ok(Math.abs(steps.reduce((t, step) => t + step.dt, 0) - 0.867) < 1e-9);
  assert.equal(
    advanceBackground(end, end, () => assert.fail()),
    end,
  );
  assert.equal(
    advanceBackground(end, end - 100, () => assert.fail()),
    end,
  );
});
test("a suspended page reaches current deadlines without replaying a long movement backlog", () => {
  const now = 3600000,
    times = [];
  const end = advanceBackground(0, now, (time) => times.push(time));
  assert.equal(end, now);
  assert.ok(times.length <= 20);
  assert.equal(times.at(-1), now);
  assert.ok(times[0] > now - 2000);
});
