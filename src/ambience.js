import { drawBridge } from "./sprites.js";
import { center, barn } from "./farm.js";
import { waterAt, bridgeAt, sights, wildSite } from "./seasons.js";
import { ground, offset } from "./world.js";
import { model, oval, polygon } from "./models.js";
import { person } from "./villageart.js";
import { drawEffect } from "./effects.js";
import { festivalDay } from "./festival.js";
import { lanternLights } from "./festivalart.js";
import { innMusic } from "./innmusic.js";
// The side shed covers one barn window and brings its own.
const barnWindows = (level) => [
  offset(0, 1.3, level >= 9 ? 1.7 : 1.8),
  level >= 3 ? offset(1.7, -0.52, 0.58) : offset(1.27, -0.44, 0.93),
  offset(1.27, 0.46, 0.93),
];
const water = [],
  bridges = [];
for (let i = 0; i < 10000; i++) {
  if (!waterAt(i) && !bridgeAt(i)) continue;
  const x = i % 100,
    y = Math.floor(i / 100);
  const tile = {
    i,
    ...center(i),
    points: [
      ground(x, y),
      ground(x + 1, y),
      ground(x + 1, y + 1),
      ground(x, y + 1),
    ],
  };
  (waterAt(i) ? water : bridges).push(tile);
}
const visible = ({ x, y }, { w, h, camera: c }) =>
  Math.abs(x - c.x) < w / (2 * c.z) + 100 &&
  Math.abs(y - c.y) < h / (2 * c.z) + 100;
// Batch river and pond cells for the overview. Reuse the paths during
// camera movement and rebuild only when a tile is covered or exposed.
let pools;
function drawPools(g, s) {
  if (
    !pools ||
    water.some(
      (tile) => tile.covered !== (!!s.plots[tile.i] || tile.i === s.mailbox),
    )
  ) {
    pools = [new Path2D(), new Path2D()];
    for (const tile of water) {
      tile.covered = !!s.plots[tile.i] || tile.i === s.mailbox;
      if (tile.covered) continue;
      const path = pools[tile.i % 2],
        p = tile.points;
      path.moveTo(p[0].x, p[0].y);
      for (let i = 1; i < 4; i++) path.lineTo(p[i].x, p[i].y);
      path.closePath();
    }
  }
  g.strokeStyle = "#65c2ce";
  g.lineWidth = 1;
  for (let i = 0; i < 2; i++) {
    g.fillStyle = i ? "#5ab6c0" : "#64bdc9";
    g.fill(pools[i]);
    g.stroke(pools[i]);
  }
}
export function landscape(g, state) {
  const { game: s } = state;
  if (state.camera.z < 0.25) drawPools(g, s);
  else
    for (const tile of water) {
      if (!visible(tile, state) || s.plots[tile.i] || tile.i === s.mailbox)
        continue;
      polygon(g, tile.i % 2 ? "#5ab6c0" : "#64bdc9", tile.points, "#65c2ce", 1);
      if (tile.i % 7 === 0) {
        oval(g, tile.x - 12, tile.y - 6, 12, 6, "#5d9f45");
        oval(g, tile.x - 14, tile.y - 9, 4, 3, "#ffbccc");
      }
    }
  for (const tile of bridges) {
    if (!visible(tile, state) || s.plots[tile.i]) continue;
    drawBridge(g, tile.x, tile.y);
  }
}
export function landscapeMotion(g, state, t, overview) {
  const s = state.game;
  if (!overview) {
    g.beginPath();
    for (const tile of water) {
      if (!visible(tile, state) || s.plots[tile.i] || tile.i === s.mailbox)
        continue;
      const x = tile.x + 6 * Math.sin(t + tile.i);
      g.moveTo(x + 12, tile.y);
      g.ellipse(x, tile.y, 12, 1.4, 0, 0, 2 * Math.PI);
    }
    g.fillStyle = "#b9f5ef";
    g.fill();
  }
  for (const [i, label] of sights) {
    if (!wildSite(s, i) || !visible(center(i), state)) continue;
    g.save();
    const pos = center(i);
    g.translate(pos.x, pos.y);
    const { box } = model(g);
    const pine = ["#cb8a52", "#96442b", "#663928"];
    if (label.includes("pier")) {
      for (let j = 0; j < 6; j++)
        box(-0.52, -0.5 + 0.17 * j, 0, 1, 0.16, 0.16, pine);
      box(-0.42, -0.44, 0, 0.11, 0.11, 0.95, pine);
      box(-0.47, -0.49, 0.86, 0.53, 0.11, 0.33, [
        "#ffe3a0",
        "#278496",
        "#15596a",
      ]);
      oval(g, 7, -55, 9, 4, "#fff1ba");
    } else if (label.toLowerCase().includes("chest")) {
      box(-0.33, -0.23, 0, 0.66, 0.46, 0.4, pine);
      for (const z of [0.08, 0.37])
        box(-0.35, -0.25, z, 0.7, 0.5, 0.06, ["#ffc348", "#f9bc44", "#dc9639"]);
      oval(g, -8, -30 + Math.sin(3 * t) * 4, 4, 5, "#fffbd9");
    } else {
      box(-0.45, -0.43, 0, 0.9, 0.84, 0.65, ["#c9b19c", "#bc946f", "#876655"]);
      for (let k = 0; k < 3; k++)
        box(k * 0.32 - 0.47, -0.43, 0.65, 0.21, 0.25, 0.42 - k * 0.12, pine);
      box(-0.22, 0.41, 0.01, 0.32, 0.03, 0.44, pine);
    }
    g.restore();
  }
  if (s.valley.cast) {
    const p = center(s.valley.cast.i);
    oval(
      g,
      p.x,
      p.y + Math.sin(t * 4) * 3,
      18 + Math.sin(t * 2) * 4,
      5,
      "#cffbfcaa",
    );
    oval(g, p.x, p.y - 4 + Math.sin(t * 4) * 3, 5, 7, "#f95b3d");
  }
}
export function visitors(g, state, now, t) {
  const a = state.visitor;
  if (!a || a.unit.mode === "exit" || !visible(a, state)) return;
  g.save();
  g.translate(a.x, a.y - 63 + Math.sin(t * 3) * 2);
  const color = state.hover === -3 ? "#ffcf65" : "#fff5ce";
  polygon(g, color, [
    { x: -5, y: 7 },
    { x: 0, y: 16 },
    { x: 6, y: 7 },
  ]);
  g.fillStyle = color;
  g.strokeStyle = "#734529";
  g.lineWidth = 1.7;
  g.beginPath();
  g.roundRect(-19, -12, 38, 23, 10);
  g.fill();
  g.stroke();
  if (state.game.valley.village.favors.some((f) => f.id === a.guest)) {
    g.fillStyle = "#af4051";
    g.font = "bold 18px Georgia";
    g.textAlign = "center";
    g.fillText("♥", 0, 6);
  } else for (const x of [-8, 0, 8]) oval(g, x, 0, 2.7, 2.7, "#553623");
  g.restore();
}
export function campsite(g, x, y) {
  g.save();
  g.translate(x, y);
  oval(g, 0, 1, 32, 11, "#39432955");
  polygon(g, "#efb855", [
    { x: -30, y: 0 },
    { x: -11, y: -34 },
    { x: 12, y: -25 },
    { x: 29, y: 4 },
    { x: 5, y: 10 },
  ]);
  polygon(g, "#ae5434", [
    { x: -30, y: 0 },
    { x: -11, y: -34 },
    { x: 5, y: 10 },
  ]);
  polygon(g, "#493433", [
    { x: -24, y: 1 },
    { x: -11, y: -26 },
    { x: -4, y: 7 },
  ]);
  polygon(g, "#ffe39a", [
    { x: -11, y: -34 },
    { x: 12, y: -25 },
    { x: 16, y: -19 },
    { x: -10, y: -29 },
  ]);
  oval(g, 17, 6, 4, 5, "#804426");
  oval(g, 17, 5, 3, 3, "#fff5a4");
  g.restore();
}
export function personAt(g, a) {
  g.save();
  g.translate(a.x, a.y);
  g.scale(1.14, 1.14);
  person(g, a);
  g.restore();
}
// All lamps, windows and fireflies share one soft halo.
let halo;
function glow(g, x, y, r) {
  if (!halo) {
    halo = document.createElement("canvas");
    halo.width = halo.height = 112;
    const ctx = halo.getContext("2d");
    const gradient = ctx.createRadialGradient(56, 56, 2, 56, 56, 56);
    gradient.addColorStop(0, "#fff4a6ee");
    gradient.addColorStop(0.3, "#ffc74366");
    gradient.addColorStop(1, "#ffb05000");
    ctx.fillStyle = gradient;
    ctx.fillRect(0, 0, 112, 112);
  }
  g.drawImage(halo, x - r, y - r, r * 2, r * 2);
}
const nightTint = [142, 174, 246],
  goldTint = [255, 226, 172];
// Use a single tint so dawn, darkness and storms cannot compound.
function drawSky(g, c, w, h, t, twilight, darkness, light) {
  const fill = (color) => {
    g.fillStyle = color;
    g.fillRect(0, 0, w, h);
  };
  const shade =
    c.weather === "Thunder"
      ? 0.11
      : c.wet
        ? 0.075
        : c.weather === "Clouds"
          ? 0.045
          : 0;
  // Multiplying keeps shadows and highlights apart where a flat veil would
  // wash them out: deep blue at night, gold around sunrise and sunset.
  const gold = twilight * (1 - darkness) * (c.wet ? 0.4 : 1);
  if (darkness || gold || shade) {
    const tint = nightTint.map((value, k) =>
      Math.round(
        255 *
          (1 - darkness * (1 - value / 255)) *
          (1 - gold * (1 - goldTint[k] / 255)) *
          (1 - shade * (1 - darkness) * [1.5, 1.2, 0.8][k]),
      ),
    );
    g.globalCompositeOperation = "multiply";
    fill("rgb(" + tint.join(",") + ")");
    g.globalCompositeOperation = "source-over";
  }
  if (c.weather === "Fog") {
    // Keep the playfield clear, with just a soft haze along the horizon.
    const mist = g.createLinearGradient(0, 0, 0, h * 0.24);
    mist.addColorStop(0, "#f5fffa1f");
    mist.addColorStop(1, "#f5fffa00");
    g.fillStyle = mist;
    g.fillRect(0, 0, w, h * 0.24);
  }
  if (c.wet) {
    g.beginPath();
    g.strokeStyle = "#e2fbff70";
    g.lineWidth = 1.1;
    for (let k = 0; k < (light ? 42 : 120); k++) {
      const x = ((k * 199 + 12000 - ((t * 92) % (w + 100))) % (w + 100)) - 40,
        y = ((k * 79 + t * 465) % (h + 40)) - 20;
      g.moveTo(x, y);
      g.lineTo(x - 4, y + 14);
    }
    g.stroke();
    if (c.weather === "Thunder" && t % 11 < 0.18) fill("#fffbe910");
  }
  if (c.season === 3 && w > 0 && h > 0) {
    // One screen-space path for the entire snowfall, even on a full map.
    g.beginPath();
    const flakes = light ? 30 : 85;
    for (let j = 0; j < flakes; j++) {
      const x = (j * 107 + Math.sin(t + j) * 18) % w,
        y = (j * 213 + t * 25) % h;
      g.moveTo(x + 2, y);
      g.arc(x, y, 2, 0, Math.PI * 2);
    }
    g.fillStyle = "#fffef4cc";
    g.fill();
  }
}
export function ambience(g, state, t, now) {
  const { sky: c, camera: cam, w, h, game: s } = state;
  if (cam.z > 0.32 && !state.lowPower) {
    for (let i = 0; i < 9; i++) {
      const x = barn.x + Math.cos(t * 0.29 + i * 1.618) * 430,
        y = barn.y + Math.sin(t * 0.47 + i * 3.4) * 255;
      if (c.night) {
        glow(g, x, y, 12);
        continue;
      }
      if (i < 6) {
        for (const d of [-1, 1])
          oval(
            g,
            x + d * 4,
            y,
            2 + 2 * Math.sin(t * 13 + i),
            4,
            ["#f19753", "#fff1ce", "#ae91fe"][i % 3],
            d * 0.55,
          );
      } else {
        const flying = (t + i * 6) % 24,
          landing = flying > 16;
        const bx =
          barn.x -
          250 +
          (i - 6) * 140 +
          (landing ? 0 : Math.sin(flying * 0.3927) * 320);
        const by =
          barn.y + 190 - (landing ? 0 : Math.sin(flying * 0.19635) * 370);
        oval(g, bx, by, 6, 4, "#404458");
        oval(g, bx + 4, by - 3, 3, 3, "#684d40");
        for (const d of [-1, 1])
          oval(
            g,
            bx + d * 4,
            by - 2,
            landing ? 4 : 9,
            2,
            "#657b90",
            landing ? 0.25 : d * Math.sin(t * 9) * 0.8,
          );
      }
    }
  }
  const twilight = Math.max(
    0,
    1 - Math.min(Math.abs(c.hour - 18.6), Math.abs(c.hour - 6)) * 0.72,
  );
  // Finish the transition to daylight by 06:00. Darken gradually from 19:00.
  const darkness = Math.min(1, Math.max(0, 6 - c.hour, c.hour - 19));
  if (!s.valley.clearView) {
    g.save();
    g.translate(cam.x, cam.y);
    g.scale(1 / cam.z, 1 / cam.z);
    g.translate(-w / 2, -h / 2);
    drawSky(g, c, w, h, t, twilight, darkness, state.lowPower);
    g.restore();
  }
  if (c.night || twilight > 0.4) {
    for (const i of state.lights) {
      const p = center(i);
      glow(g, p.x, p.y - 48, 62);
    }
    for (const { x, y } of barnWindows(s.level))
      glow(g, barn.x + x, barn.y + y, 38);
    if (c.season === 3 && festivalDay(c.day))
      for (const { x, y } of lanternLights) glow(g, barn.x + x, barn.y + y, 34);
    // Warm windows fade in with the dark.
    g.globalAlpha = Math.min(1, Math.max(0.25, darkness));
    for (const { x, y, r } of state.windows) glow(g, x, y, r);
    g.globalAlpha = 1;
  }
  const light = state.lowPower || state.effects.length > 12 || cam.z < 0.5;
  for (const fx of state.effects) {
    if (
      visible(fx, state) &&
      (cam.z >= 0.22 || fx.kind === "party" || fx.text === "Here")
    )
      drawEffect(g, fx, now, light);
  }
}
export function soundEngine(onUnavailable) {
  const lastSound = new Map();
  let voices = 0;
  let ctx,
    effects,
    enabled = false,
    visible = true,
    resuming,
    reported = false;
  const unavailable = (error) => {
    if (!enabled || reported) return;
    reported = true;
    console.warn("Farm audio paused", error);
    onUnavailable?.();
  };
  const theme = innMusic(unavailable);
  function updateEffects() {
    effects?.gain.setTargetAtTime(
      enabled && visible ? 1 : 0,
      ctx.currentTime,
      0.012,
    );
  }
  function tone(f, delay = 0.01, length = 0.24, gain = 0.04, type = "sine") {
    if (!ctx || !enabled || !visible || voices >= 32 || ctx.state !== "running")
      return;
    try {
      const osc = ctx.createOscillator(),
        vol = ctx.createGain(),
        start = ctx.currentTime + delay;
      osc.frequency.value = f;
      osc.type = type;
      vol.gain.setValueAtTime(0.0001, start);
      vol.gain.exponentialRampToValueAtTime(gain, start + 0.03);
      vol.gain.exponentialRampToValueAtTime(0.0001, start + length);
      osc.connect(vol).connect(effects);
      osc.start(start);
      osc.stop(start + length + 0.01);
      voices++;
      osc.onended = () => {
        voices--;
        osc.disconnect();
        vol.disconnect();
      };
    } catch (error) {
      unavailable(error);
    }
  }
  return {
    configure(settings) {
      enabled = settings.sound === true;
      theme.configure(settings);
      updateEffects();
    },
    foreground(on) {
      visible = on;
      theme.foreground(on);
      updateEffects();
    },
    unlock() {
      if (!enabled || !visible) return;
      try {
        if (!ctx) {
          const Context =
            globalThis.AudioContext || globalThis.webkitAudioContext;
          if (!Context) return unavailable(new Error("Web Audio unavailable"));
          ctx = new Context();
          effects = ctx.createGain();
          effects.gain.value = 1;
          effects.connect(ctx.destination);
          theme.attach(ctx);
        }
        const start = () => {
          if (ctx.state !== "running") return;
          reported = false;
          theme.unlocked();
        };
        if (ctx.state === "running") start();
        else if (!resuming)
          resuming = ctx
            .resume()
            .then(start, unavailable)
            .finally(() => {
              resuming = undefined;
            });
      } catch (error) {
        unavailable(error);
      }
    },
    play(type) {
      if (!ctx || !enabled || !visible || ctx.state !== "running") return;
      // Simultaneous deliveries or rewards should sound like one event.
      if (
        ctx.currentTime - (lastSound.get(type) ?? -Infinity) <
        (type === "level" ? 1 : 0.1)
      )
        return;
      lastSound.set(type, ctx.currentTime);
      if (type === "rooster") {
        [520, 661, 605, 781, 640].forEach((f, i) =>
          tone(f, i * 0.16, 0.28, 0.018, "triangle"),
        );
      } else if (type === "gold") {
        tone(880);
        tone(1318, 0.09);
        tone(1760, 0.17, 0.2, 0.016, "triangle");
      } else if (type === "harvest") {
        // A soft pluck and two rising notes.
        tone(196, 0.01, 0.09, 0.05, "triangle");
        tone(523, 0.05, 0.16, 0.03);
        tone(784, 0.12, 0.22, 0.028);
      } else if (type === "water") {
        [980, 820, 1100].forEach((f, i) => tone(f, i * 0.05, 0.1, 0.016));
      } else if (type === "level") {
        [392, 523, 659, 784, 1047].forEach((f, i) => {
          tone(f, i * 0.13, 0.42, 0.034, "triangle");
          tone(f / 2, i * 0.13, 0.4, 0.018);
        });
        for (const f of [523, 659, 784]) tone(f, 0.72, 1.3, 0.024);
      } else if (type === "storm") tone(56, 0.05, 1, 0.1, "triangle");
      else if (type === "dig") tone(130, 0.01, 0.18, 0.07, "triangle");
      else {
        tone(392);
        tone(588, 0.08);
      }
    },
  };
}
