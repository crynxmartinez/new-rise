import { test } from "node:test";
import assert from "node:assert/strict";
import { fresh, valid } from "../src/farm.js";
import { partsOf, unpack } from "../src/snapshots.js";
import {
  DEFAULT_MUSIC_VOLUME,
  innMusic,
  musicVolume,
} from "../src/innmusic.js";

test("music volume defaults quietly, is bounded, and stays independent in a legacy muted save", () => {
  const farm = fresh();
  assert.equal(farm.valley.sound, false);
  assert.ok(valid(farm));
  assert.equal(musicVolume(farm.valley.musicVolume), DEFAULT_MUSIC_VOLUME);
  assert.equal(musicVolume(-10), 0);
  assert.equal(musicVolume(110), 100);
  farm.valley.musicVolume = 31;
  const restored = unpack(partsOf(farm, [], Date.now())).game;
  assert.equal(restored.valley.musicVolume, 31);
  assert.equal(restored.valley.sound, false);
  farm.valley.musicVolume = 101;
  assert.equal(valid(farm), false);
});

test("muted or hidden decode completion stays silent; one loop resumes its existing position", async () => {
  const nodes = [];
  const param = {
    value: 0,
    setTargetAtTime(v) {
      this.value = v;
    },
    cancelAndHoldAtTime() {},
  };
  const context = {
    state: "running",
    currentTime: 1,
    destination: {},
    createGain: () => ({ gain: param, connect() {} }),
    createBufferSource() {
      const track = {
        loop: false,
        connect() {},
        disconnect() {},
        start(t, o) {
          this.started = [t, o];
        },
        stop(t) {
          this.stopped = t;
        },
      };
      nodes.push(track);
      return track;
    },
  };
  let loadCount = 0,
    finish;
  const player = innMusic(
    () => assert.fail("unexpected audio error"),
    () => {
      loadCount++;
      return new Promise((resolve) => {
        finish = resolve;
      });
    },
  );
  player.attach(context);
  assert.equal(loadCount, 0);
  player.configure({ sound: true, musicVolume: 0 });
  await Promise.resolve();
  assert.equal(loadCount, 0);
  player.configure({ sound: true, musicVolume: 25 });
  await Promise.resolve();
  assert.equal(loadCount, 1);
  player.foreground(false);
  finish({ duration: 90.72 });
  await new Promise((resolve) => setTimeout(resolve, 0));
  assert.equal(nodes.length, 0);
  player.foreground(true);
  assert.equal(nodes.length, 1);
  assert.deepEqual(nodes[0].started, [1, 0]);
  assert.equal(nodes[0].loop, true);
  assert.equal(param.value, 0.25);
  player.configure({ sound: true, musicVolume: 85 });
  assert.equal(nodes.length, 1);
  assert.equal(param.value, 0.85);
  context.currentTime = 7;
  player.configure({ sound: true, musicVolume: 0 });
  assert.equal(param.value, 0);
  assert.ok(nodes[0].stopped);
  player.configure({ sound: true, musicVolume: 18 });
  assert.equal(
    nodes.length,
    1,
    "restarting during fade must not stack a second source",
  );
  context.currentTime = 10;
  nodes[0].onended();
  assert.deepEqual(nodes[1].started, [10, 6]);
  assert.equal(loadCount, 1);
});
