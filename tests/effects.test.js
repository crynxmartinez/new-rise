import { test } from "node:test";
import assert from "node:assert/strict";
import { drawEffect } from "../src/effects.js";

function render(kind, lowPower, dust = false) {
  const colors = [];
  let depth = 0;
  const g = {
    save() {
      depth++;
    },
    restore() {
      depth--;
    },
    translate() {},
    beginPath() {},
    ellipse() {},
    fill() {
      colors.push(this.fillStyle);
    },
  };
  drawEffect(g, { kind, dust, x: 0, y: 0, start: 0 }, 100, lowPower);
  assert.equal(depth, 0);
  assert.ok(colors.length > 0);
  for (const color of colors) assert.match(color, /^#[a-f0-9]{6}$/i);
  return colors;
}

test("every drag tool draws valid particles in both detail modes", () => {
  for (const tool of ["plow", "plant", "water", "harvest", "unplow"]) {
    const full = render(tool, false, tool === "plow");
    const reduced = render(tool, true, tool === "plow");
    assert.ok(reduced.length < full.length);
    assert.notDeepEqual(full, render("spark", false));
  }
});

test("unknown and missing effects fall back to sparks without breaking a frame", () => {
  for (const kind of [undefined, "future-tool", "constructor"])
    assert.deepEqual(render(kind, false), render("spark", false));
});
