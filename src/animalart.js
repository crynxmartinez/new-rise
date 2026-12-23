import { maturity } from "./livestock.js";
import { oval } from "./models.js";
const dark = "#3b2d2c",
  hoof = "#392e33",
  ivory = "#fff6d9";
const paths = new Map();
function shape(g, data, fill, edge = dark, w = 1.25) {
  if (!paths.has(data)) paths.set(data, new Path2D(data));
  const path = paths.get(data);
  if (fill) {
    g.fillStyle = fill;
    g.fill(path);
  }
  if (edge) {
    g.strokeStyle = edge;
    g.lineWidth = w;
    g.lineJoin = "round";
    g.lineCap = "round";
    g.stroke(path);
  }
}
function rod(g, x, y, u, v, color, width) {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(u, v);
  g.lineCap = "round";
  g.strokeStyle = color;
  g.lineWidth = width;
  g.stroke();
}
function eye(g, x, y, t, r = 1.9) {
  if (Math.cos(t * 2.1) > 0.988) {
    rod(g, x - r, y, x + r, y, dark, 1.3);
    return;
  }
  oval(g, x, y, r, r * 1.23, "#261c22");
  oval(g, x + 0.55, y - 0.75, r * 0.4, r * 0.4, "white");
}
// Mostly still, with a quick flick every few seconds.
const flick = (t) => Math.max(0, Math.sin(t * 0.8)) ** 10 * Math.sin(t * 17);
// Feather and hide colors for each inherited coat, then the rare gold.
const feathers = [
  null,
  ["#8d3f22", "#c9713c", "#e59a5c"],
  ["#4f5b66", "#8b9aa5", "#c3ced4"],
  ["#a98d62", "#e2c793", "#f8ebcb"],
  ["#a8701c", "#f0b63a", "#ffe08a"],
];
const patches = ["#39363b", "#8f4a2b", "#6d7c88", "#c08f55", "#e5a429"];
const fleece = [
  ["#e8cc9d", "#fff2ce", "#fffbe7"],
  ["#a8754f", "#cf9c72", "#e6bd95"],
  ["#8e979f", "#bcc5ca", "#dbe2e5"],
  ["#cdb083", "#ecd6ac", "#faebcb"],
  ["#d99a2a", "#f7c754", "#ffe391"],
];
function hen(g, id, t, phase, walking, eating, coat = 0, bathing = false) {
  const plumage = feathers[coat];
  if (bathing) {
    oval(g, 0, 0, 19, 6, "#a97b4c");
    oval(g, 0, 0, 14, 4, "#c99c66");
    for (let k = 0; k < 6; k++) {
      const p = (t * 1.3 + k / 6) % 1;
      oval(
        g,
        (k % 2 ? 1 : -1) * (6 + p * 17),
        -3 - Math.sin(p * Math.PI) * (13 + k),
        2.6 * (1 - p) + 0.8,
        2 * (1 - p) + 0.6,
        "#d9b27fb0",
      );
    }
    g.translate(Math.sin(t * 21) * 1.1, 7);
    g.rotate(Math.sin(t * 13) * 0.13);
  }
  const peck = eating * Math.max(0, Math.sin(t * 6)) ** 2;
  const swing = walking ? Math.sin(phase) : 0;
  const cream = id % 2 === 0;
  for (const sign of bathing ? [] : [-1, 1]) {
    const x = sign * 3,
      footY = walking ? -Math.max(0, sign * Math.cos(phase)) * 4 : 0;
    const foot = x + sign * swing * 4;
    rod(g, x, -9, foot, footY, "#ac4f16", 2.4);
    rod(g, foot - 1, footY, foot + 3.2, footY + 0.4, "#ff9924", 1.9);
  }
  g.save();
  g.translate(0, -13 + Math.abs(swing) * 1.6 + Math.sin(t * 3) * 0.45);
  g.rotate(0.26 * peck);
  for (let k = 0; k < 3; k++) {
    const angle = -0.84 + k * 0.4 + 0.12 * Math.sin(t * 5);
    oval(g, -10 + k, -4 - k, 3.5, 8, "#663b28", angle);
    oval(
      g,
      -10 + k,
      -4 - k,
      2.8,
      7.4,
      plumage?.[0] ?? (cream ? "#e0a660" : "#a03e1b"),
      angle,
    );
  }
  oval(g, 0, 0, 12.6, 9.6, "#783f24");
  oval(g, 0, -0.2, 11.6, 8.9, plumage?.[1] ?? (cream ? "#f6d997" : "#d66d25"));
  oval(g, -1, -2, 9.8, 6.2, plumage?.[2] ?? (cream ? "#fffbe6" : "#ef9632"));
  g.save();
  g.rotate(walking ? 0.13 * Math.sin(phase * 2) : Math.sin(t * 4) * 0.07);
  shape(
    g,
    "M4 -1 Q-2 -8 -11 -2 Q-7 6 -2 5 Q3 7 4 -1Z",
    plumage?.[1] ?? (cream ? ivory : "#f6b93e"),
    "#b3652f",
    0.85,
  );
  g.restore();
  g.translate(6 + peck * 5 + swing, -7 + peck * 10);
  g.rotate(0.69 * peck);
  for (let i = -1; i <= 1; i++)
    oval(g, i * 2.6, -7, 2.4, i === 0 ? 4.3 : 3.4, "#cf3324", 0.15 * i);
  oval(g, 4, 5, 2.6, 4, "#db3424");
  oval(g, 0, 0, 7.1, 7.6, plumage?.[2] ?? (cream ? "#fff7da" : "#ffba4d"));
  shape(g, "M5 0 L12 3 L5 5Z", "#ffb22c", "#a84f1f", 0.85);
  eye(g, 2, -1, t, 1.65);
  g.restore();
}
function cowHead(g, t, patch = patches[0]) {
  for (const d of [-1, 1]) {
    g.save();
    g.scale(d, 1);
    shape(g, "M5 -9 Q12 -10 12 -17 Q18 -8 9 -5Z", "#ffdfa3");
    oval(
      g,
      14,
      -4,
      7,
      3.8,
      patch,
      (0.12 * Math.sin(t * 2) + 0.55 * flick(t + d)) * d,
    );
    oval(g, 15, -4, 3.9, 1.6, "#e58b78");
    g.restore();
  }
  shape(g, "M-13 -6 Q-12 -15 2 -13 Q15 -12 13 0 L10 10 Q0 18 -10 10Z", ivory);
  shape(g, "M-12 -6 Q-8 -13 -3 -11 L-4 1 Q-7 6 -11 3Z", patch, null);
  oval(g, -6, 0, 3, 3.5, "#fff7da");
  eye(g, -5.5, 0, t);
  eye(g, 7, 0, t);
  oval(g, 1, 9, 11.5, 6.6, dark);
  oval(g, 1, 8.7, 10.6, 5.9, "#ed9989");
  oval(g, 1, 7.2, 9, 3.7, "#ffb8a1");
  for (const x of [-4, 6]) oval(g, x, 8, 1.5, 1.7, "#813e37");
  shape(g, "M-2 12 Q1 14 4 12", null, "#9c5249", 0.9);
}
function sheepHead(g, t) {
  for (const d of [-1, 1]) {
    oval(
      g,
      d * 10,
      -2,
      6.2,
      3.3,
      "#483637",
      d * (0.5 + 0.1 * Math.sin(t * 2) + 0.5 * flick(t + d * 2)),
    );
    oval(g, d * 11, -1.8, 3.6, 1.6, "#d47c71", d * 0.5);
  }
  oval(g, 0, 1, 9.2, 11, "#473839");
  oval(g, 1, 6, 6.3, 5.7, "#705252");
  for (const x of [-4, 4]) {
    oval(g, x, 0.2, 2.4, 3, "#fff4d2");
    eye(g, x + 0.3, 0.25, t, 1.65);
  }
  oval(g, 1, 6, 2.6, 1.55, "#251e23");
  for (let x = -6; x <= 6; x += 4)
    oval(g, x, -7 - Math.cos(x / 4) * 2, 4.6, 4.4, "#fff9df");
}
function grazer(
  g,
  t,
  phase,
  walking,
  eating,
  resting,
  sheep,
  wool,
  coat = 0,
) {
  const [shade, body, light] = fleece[coat],
    patch = patches[coat];
  const lift = walking ? Math.abs(Math.sin(phase)) * 1.7 : 0;
  const bob = lift + Math.sin(t * 2.45) * 0.6;
  const dip = eating ? 0.5 + 0.5 * Math.sin(t * 2.25) : 0;
  const lower = resting * 9;
  function leg(x, z, offset, far) {
    const stride = phase + offset,
      dx = walking ? Math.sin(stride) * 6 : 0;
    const up = walking ? Math.max(0, Math.cos(stride)) * 4.5 : 0;
    const ankle = x + dx,
      knee = x + dx * 0.36 + up * (x > 0 ? 0.7 : -0.8),
      y = z - up;
    const color = sheep
      ? far
        ? "#3b2f2a"
        : "#634941"
      : far
        ? "#ad9281"
        : "#f6e3b9";
    rod(
      g,
      x,
      z - 22 + lower + bob,
      knee,
      z - 11 - up * 0.6 + lower * 0.55,
      color,
      6.5,
    );
    rod(g, knee, z - 11 - up * 0.6 + lower * 0.55, ankle, y - 2, color, 4.8);
    rod(g, ankle - 1, y - 1, ankle + 2.5, y, hoof, 4.3);
  }
  leg(-12, -5, Math.PI, true);
  leg(18, -5, 0.45, true);
  if (!sheep) {
    oval(g, -8, -17 + bob + lower, 8, 5, "#e18983");
    for (const x of [-11, -6])
      rod(g, x, -16 + lower, x, -12 + bob + lower, "#f9ae9c", 2.6);
  }
  leg(-17, 1, 0, false);
  leg(12, 1, Math.PI + 0.45, false);
  g.save();
  g.translate(0, -29 + bob + lower);
  g.save();
  g.translate(-20, -5);
  g.rotate(0.12 * Math.sin(t * 2) + 0.95 * flick(t) + 0.3);
  if (sheep) oval(g, -3, 1, 5, 5, ivory);
  else {
    shape(g, "M0 0 Q-9 6 -5 18", null, "#815e41", 2.4);
    oval(g, -5, 18, 3.4, 6, "#3a3033", -0.12);
  }
  g.restore();
  if (sheep) {
    oval(g, -1, 0, 21, 13, "#a78363");
    oval(g, -1, -1, 20, 12, shade);
    const size = 3 + wool * 4;
    for (let i = 0; i < 15; i++) {
      const a = (i * Math.PI * 2) / 15;
      oval(
        g,
        18 * Math.cos(a),
        11 * Math.sin(a),
        size,
        size,
        a < Math.PI ? shade : light,
      );
    }
    oval(g, 0, -2, 20 + wool * 2, 11 + wool * 3, body);
    for (const x of [-12, -2, 8]) oval(g, x, -6, 6, 5, light);
  } else {
    shape(
      g,
      "M-23 -9 Q-22 -16 -10 -15 L15 -14 Q26 -12 24 4 Q20 15 3 14 L-14 12 Q-27 9 -23 -9Z",
      "#e3c39b",
    );
    shape(
      g,
      "M-22 -8 Q-19 -16 -8 -14 L15 -13 Q25 -11 22 2 Q18 12 3 11 L-15 9 Q-25 6 -22 -8Z",
      ivory,
      null,
    );
    shape(
      g,
      "M-21 -10 Q-16 -16 -7 -14 Q-2 -8 -5 -4 Q-13 -1 -11 8 L-18 8 Q-25 4 -21 -10Z",
      patch,
      null,
    );
    shape(
      g,
      "M5 -13 L17 -12 Q21 -8 15 -6 Q6 -1 9 4 Q3 10 -2 4 Q-4 1 2 -4Z",
      patch,
      null,
    );
    oval(g, -14, -10, 5, 2, "#555052");
  }
  if (eating > 0.6)
    // A tuft of grass disappears bite by bite.
    for (const k of [-1, 0, 1])
      rod(
        g,
        33 + k * 3,
        28 - bob - lower,
        33 + k * 5 + Math.sin(t * 3 + k),
        21 + dip * 4 - bob - lower,
        k ? "#5c9a37" : "#8fc34d",
        2,
      );
  const down = eating * ((sheep ? 15 : 16) + dip * 3);
  g.translate(21 + eating * 3, -3 + down);
  g.rotate(eating * 0.35 + (1 - eating) * 0.06 * Math.sin(t * 2));
  if (sheep) sheepHead(g, t);
  else {
    rod(g, -9, 9, 3, 13, "#c13923", 4);
    oval(g, -5, 15, 3.6, 4.4, "#fdb631");
    oval(g, -5, 17, 4, 1.5, "#a76223");
    cowHead(g, t, patch);
  }
  g.restore();
}
export function animalArt(g, a, t, wool = 1) {
  const walking = a.next != null,
    phase = (a.distance || 0) / (a.kind === 0 ? 3.3 : 6);
  const eating = a.dip || 0,
    coat = a.rare ? 4 : a.coat || 0;
  g.save();
  g.scale(a.face || 1, 1);
  const scale = [1.06, 1, 0.84, 1, 0.94, 0.96, 0.95, 1, 0.97][a.kind];
  g.scale(scale, scale);
  const time = t + a.id * 1.47;
  oval(g, 0, 0, a.kind === 0 ? 14 : 27, a.kind === 0 ? 5 : 8, "#34472551");
  if (a.kind >= 3) newAnimal(g, a, time, phase, walking, eating);
  else if (!a.kind)
    hen(
      g,
      a.id,
      time,
      phase,
      walking,
      eating,
      coat,
      !walking && a.action === "Dust bathing",
    );
  else
    grazer(
      g,
      time,
      phase,
      walking,
      eating,
      a.settle || 0,
      a.kind === 2,
      wool,
      coat,
    );
  g.restore();
}
export function goodArt(g, id) {
  if (id >= 3) return ranchGood(g, id);
  if (id === 0) {
    shape(
      g,
      "M-12 4 Q-11 -15 0 -18 Q11 -16 13 4 Q14 18 0 18 Q-14 17 -12 4Z",
      "#ebc492",
    );
    oval(g, -2, 0, 9, 14, "#fff1cc");
    oval(g, -5, -4, 2, 4, "#fffef0");
  } else if (id === 1) {
    shape(
      g,
      "M-6 -14 L6 -14 L6 -6 Q11 -4 11 1 L11 14 Q11 18 0 18 Q-11 18 -11 14 L-11 0 Q-11 -5 -6 -6Z",
      "#dff3e9",
    );
    g.fillStyle = "#399da6";
    g.fillRect(-10, 2, 20, 10);
    oval(g, 0, 7, 4, 4, ivory);
    rod(g, -6, -15, 6, -15, "#dc5445", 5);
    rod(g, -7, 0, -7, 12, "#ffffff", 2);
  } else {
    oval(g, 0, 0, 18, 16, "#b28e75");
    for (let i = 0; i < 9; i++)
      oval(g, 12 * Math.cos(i * 0.7), 10 * Math.sin(i * 0.7), 7, 7, ivory);
    oval(g, 0, -1, 13, 11, "#ebd6ae");
    shape(
      g,
      "M-11 4 Q-12 -10 0 -9 Q12 -9 9 2 Q6 11 -3 6 Q-8 3 -4 -2 Q0 -6 3 0",
      null,
      ivory,
      3,
    );
  }
}
export function drawAnimal(g, a, game, t, now, highlight) {
  const data = game.animals[a.id];
  const wool = Math.min(1, Math.max(0, 1 - (data.ready - now) / 120000));
  g.save();
  g.translate(a.x, a.y);
  if (highlight) oval(g, 0, 0, 29, 11, "#ffe38a94");
  g.save();
  if (data.born) {
    const size =
      0.53 + 0.47 * Math.min(1, Math.max(0, (now - data.born) / maturity));
    g.scale(size, size);
  }

  animalArt(g, a, t, wool);
  g.restore();
  if (data.rare) {
    g.save();
    g.translate(-16, -26);
    shape(
      g,
      "M0 -9 L2 -3 L8 -2 L4 2 L5 8 L0 5 L-5 8 L-4 2 L-8 -2 L-2 -3Z",
      "#ffd355",
      "#934b1d",
    );
    g.restore();
  }
  if (a.action === "Sleeping") {
    g.fillStyle = "#fff";
    g.font = "bold 15px Georgia";
    g.fillText("z Z", 12, -35 + Math.sin(t) * 3);
  }
  const top = [40, 61, 48, 43, 51, 42, 41, 46, 65][a.kind];
  g.translate(0, -top + Math.sin(t * 3 + a.id) * 2);
  if (a.reaction > 0) {
    g.translate(0, -(2 - a.reaction) * 7);
    shape(
      g,
      "M0 5 C-19 -6 -6 -15 0 -7 C6 -15 19 -6 0 5Z",
      "#f25552",
      "#fff0c5",
      1.7,
    );
  } else if (data.ready <= now) {
    oval(g, 0, -4, 12, 12, "#644129");
    oval(g, 0, -4, 10.8, 10.8, "#fff7d9");
    g.translate(0, -4);
    g.scale(0.45, 0.45);
    goodArt(g, a.kind);
  }
  g.restore();
}

// Position joints from distance traveled so a slower animal's feet stay in sync.
function newAnimal(g, a, t, phase, walking, dip) {
  const k = a.kind,
    step = walking ? Math.sin(phase) : 0;
  const bob = walking ? Math.abs(step) * 2 : Math.sin(t * 2) * 0.5;
  const coat = a.coat || 0;
  const fur = a.rare ? "#f1b239" : ["", "#a86038", "#859aa4", "#f8edd4"][coat];
  const ink = "#49312a";
  if (k === 7) {
    for (let j = 0; j < 3; j++) {
      const angle = t * 2 + j * 2.094;
      g.save();
      g.translate(
        11 * Math.cos(angle),
        -22 + 5 * Math.sin(angle) + Math.sin(t * 7 + j) * 2,
      );
      oval(g, -2, -4, 4, 2 + Math.abs(Math.sin(t * 25)) * 2, "#d9faffde", -0.8);
      oval(g, 1, -4, 4, 2, "#fffdec", 0.8);
      oval(g, 0, 0, 6, 4, ink);
      oval(g, -1, 0, 4, 3.6, "#ffbd26");
      rod(g, -2, -3, -2, 3, ink, 1.8);
      oval(g, 4, -1, 0.9, 0.9, "white");
      g.restore();
    }
    return;
  }
  if (k === 3) {
    const swim = a.action === "Swimming";
    if (swim) {
      oval(g, 0, 0, 21, 7, "#63c6d8");
      oval(g, 0, 0, 18, 5, "#b3eff0");
    } else
      for (const d of [-1, 1]) {
        rod(g, d * 4, -9, d * (4 + step * 5), -1, "#cb601d", 3);
        oval(g, d * (4 + step * 5) + 2, -1, 4, 1.8, "#ffa629");
      }
    g.translate(0, (swim ? 6 : 0) - bob);
    g.rotate(step * 0.12);
    shape(g, "M-12 -12 L-23 -18 Q-20 -8 -10 -7Z", fur || "#916341");
    oval(g, -1, -11, 16, 9, fur || "#fff4d9");
    oval(g, -4, -12, 10, 6, "#a68766", step * 0.15);
    rod(g, -9, -10, -3, -9, "#316877", 2);
    g.translate(10 + dip * 4, -23 + dip * (13 + Math.sin(t * 8) * 2));
    oval(g, 0, 0, 9, 9, "#206854");
    oval(g, 1, -3, 7, 5, "#32866b");
    oval(g, 10, 4, 7, 2.9, "#f89c21", 0.1);
    eye(g, 4, -1, t, 1.5);
    return;
  }
  const bunny = k === 5,
    pig = k === 6,
    horse = k === 8,
    goat = k === 4;
  const color =
    fur ||
    (bunny ? "#fff3df" : pig ? "#f69e99" : horse ? "#b96235" : "#e2c598");
  const radius = bunny ? 12 : horse ? 23 : 18;
  const height = bunny ? 11 : pig ? 16 : horse ? 30 : 23;
  if (goat && a.action === "Climbing") oval(g, 0, 0, 20, 6, "#928c7a");
  if (bunny && a.action === "Burrowing") oval(g, 1, 0, 16, 6, "#80523b");
  const up =
    a.action === "Climbing"
      ? 6
      : a.action === "Burrowing"
        ? -6 + 3 * Math.sin(t * 9)
        : bunny && walking
          ? Math.max(0, Math.sin(phase)) * 10
          : bob;
  const y = -height - up + (a.settle || 0) * height * 0.5;
  if (horse && a.hauling) {
    rod(g, -12, -22, -43, -14, "#704320", 3);
    g.fillStyle = "#aa602a";
    g.fillRect(-55, -21, 25, 13);
    for (let j = 0; j < 3; j++)
      oval(g, -50 + j * 7, -21, 5, 5, j === 1 ? "#f7be34" : "#bdda58");
    rod(g, -55, -17, -30, -17, "#ffbe62", 3);
    oval(g, -43, -7, 8, 8, "#653e29");
    rod(
      g,
      -43 - 6 * Math.cos(phase),
      -7 - 6 * Math.sin(phase),
      -43 + 6 * Math.cos(phase),
      -7 + 6 * Math.sin(phase),
      "#deb078",
      2,
    );
  }
  for (let j = 0; j < 4; j++) {
    const front = j % 2,
      far = j < 2;
    const x = (front ? 1 : -1) * radius * 0.6 + (far ? 3 : 0);
    const swing = step * (front === Number(far) ? -1 : 1);
    const h =
      (far ? -4 : -1) -
      (walking
        ? Math.max(0, Math.cos(phase) * (swing === step ? 1 : -1)) * 4
        : 0) -
      (bunny ? up * 0.85 : 0);
    const reach = x + swing * (horse ? 8 : 4);
    const joint = x + swing * 3 + (front ? 2 : -2);
    const c = far ? "#875b49" : color;
    rod(g, x, y + 4, joint, (y + h) * 0.5, c, 6);
    rod(g, joint, (y + h) * 0.5, reach, h - 2, c, 4);
    rod(g, reach - 1, h, reach + (bunny ? 5 : 2), h, bunny ? color : ink, 4);
  }
  g.translate(0, y);
  g.save();
  g.translate(-radius + 2, -3);
  g.rotate(Math.sin(t * 2) * 0.12 + flick(t) * 0.7);
  if (pig)
    shape(g, "M0 0 Q-12 2 -8 -5 Q-4 -9 -4 -4 Q-4 0 -10 -4", null, "#b45654", 2);
  else if (horse)
    shape(g, "M2 -4 Q-16 -3 -10 22 L-6 19 L-4 22 Q-6 8 4 3Z", "#542e2b");
  else oval(g, -3, -2, bunny ? 5 : 3, bunny ? 5 : 7, "#fff4d8", -0.6);
  g.restore();
  oval(g, 0, 0, radius + 1, bunny ? 10 : 12, ink);
  oval(g, 0, -1, radius, bunny ? 9 : 11, color);
  if (coat === 3 || goat) {
    oval(g, -8, -3, 5, 6, "#845338");
    oval(g, 2, 3, 3, 4, "#99653f");
  }
  if (horse) {
    oval(g, 2, -6, 12, 7, "#533335");
    rod(g, -7, -12, 10, -12, "#e1ac5b", 3);
  }
  g.translate(radius * 0.7, -4);
  const bend = dip * (height - 4 + Math.sin(t * 7) * 2);
  if (horse) {
    rod(g, 0, 3, 8, -12 + bend, "#602d21", 16);
    rod(g, 3, 3, 10, -12 + bend, color, 13);
  }
  g.translate(
    (horse ? 12 : 5) + dip * 4,
    (horse ? -12 : bunny ? -2 : 0) + bend,
  );
  g.rotate(dip * 0.35 + step * 0.05);
  for (const d of [-1, 1]) {
    if (bunny) {
      const angle = d * 0.22 - 0.32 + 0.15 * Math.sin(t * 5);
      oval(g, d * 4 - 3, -12, 4, 11, color, angle);
      oval(g, d * 4 - 3, -12, 2, 8, "#efb09e", angle);
    } else if (goat) {
      rod(g, d * 5, -7, d * 7 - 3, -15, "#62453a", 3);
      oval(g, d * 9, -5, 5, 2.5, color, d * 0.5);
    } else oval(g, d * 6, -8, 4, 6, pig ? "#dc7773" : color, d * 0.5);
  }
  if (goat) shape(g, "M0 4 L5 15 L9 4Z", ivory);
  oval(g, 0, 0, 11, 10, ink);
  oval(g, 0, -0.6, 10, 9, color);
  if (horse) shape(g, "M-10 -3 Q-13 -16 5 -10 L-3 -4 L-4 -7Z", "#48271e");
  oval(
    g,
    7,
    5,
    pig ? 7 : horse ? 8 : 5,
    pig ? 5 : 4,
    pig ? "#e16e77" : horse ? "#f4c288" : ivory,
  );
  if (pig) {
    oval(g, 5, 5, 1, 1.6, ink);
    oval(g, 10, 5, 1, 1.6, ink);
  } else oval(g, 10, 4, 1.6, 1.3, ink);
  eye(g, 2, -2, t, 1.6);
}

function ranchGood(g, id) {
  if (id === 3) {
    oval(g, 0, 0, 12, 16, "#bcded7");
    oval(g, -4, -6, 4, 6, "#e2f4ec");
    return;
  }
  if (id === 4) {
    rod(g, 0, -15, 0, 12, "#e4fcff", 18);
    oval(g, 0, -15, 10, 4, "#57a869");
    oval(g, 0, 4, 7, 5, "#78b775");
    return;
  }
  if (id === 5) {
    for (let i = 0; i < 8; i++)
      oval(g, 8 * Math.sin(i), 8 * Math.cos(i), 8, 8, "#f4d8ce");
    oval(g, 0, 0, 10, 10, "#fff2e2");
    return;
  }
  if (id === 6) {
    oval(g, 0, 1, 16, 12, "#5f3b33");
    for (let i = 0; i < 8; i++)
      oval(g, 10 * Math.sin(i * 4), 7 * Math.cos(i), 3, 2, "#916750");
    return;
  }
  if (id === 7) {
    rod(g, 0, -6, 0, 9, "#ec8d18", 24);
    rod(g, -10, -14, 10, -14, "#a35a35", 6);
    oval(g, 0, 0, 10, 6, "#ffe89f");
    rod(g, 0, -4, 0, 4, "#83522b", 3);
    return;
  }
  shape(g, "M-16 -12 H16 V12 H-16 Z", "#e6b469");
  rod(g, -15, -11, 0, 2, "#a36435", 2);
  rod(g, 15, -11, 0, 2, "#a36435", 2);
  oval(g, 5, 5, 7, 7, "#ffd746");
}
