import { oval, model } from "./models.js";

// All portraits share the toolbar's 48-unit canvas coordinate system.
function shape(g, path, color, outline = "#5c381e", weight = 1.15) {
  const d = new Path2D(path);
  g.fillStyle = color;
  g.fill(d);
  if (outline) {
    g.lineJoin = "round";
    g.lineWidth = weight;
    g.strokeStyle = outline;
    g.stroke(d);
  }
}
function leaf(g, x, y, w, h, angle) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  oval(g, 0, -h, w, h, "#225238");
  oval(g, 0, -h, w * 0.83, h * 0.92, "#68ac3b");
  oval(g, -w * 0.35, -h * 1.2, w * 0.42, h * 0.61, "#b9de56");
  g.restore();
}
function carrot(g) {
  g.rotate(0.56);
  for (let i = -1; i <= 1; i++) leaf(g, 0, -6, 3.8, 8, 0.68 * i);
  shape(
    g,
    "M-8 -4 Q-8 -11 0 -10 Q10 -10 8 -2 Q6 12 0 21 Q-6 14 -8 -4Z",
    "#eb681b",
  );
  shape(g, "M-7 -4 Q-6 -10 2 -8 Q5 -4 0 15 Q-5 10 -7 -4Z", "#ffa832", null);
  for (const [x, y] of [
    [-7, -2],
    [2, 1],
    [-5, 6],
    [-1, 12],
  ])
    oval(g, x + 1.8, y, 2.4, 0.66, "#b84422");
  oval(g, -3, -6, 2.3, 1, "#ffdf87", -0.35);
}
function wheat(g) {
  for (const a of [-0.5, 0.04, 0.55]) {
    g.save();
    g.translate(-4, 14);
    g.rotate(a);
    shape(g, "M-1 4 L-1 -27 L1 -29 L1 5 Z", "#e19a27", "#884a1d", 0.8);
    for (let i = 0; i < 4; i++)
      for (const d of [-1, 1]) {
        const y = -12 - i * 4;
        oval(g, d * 2.65, y, 2.5, 5.2, "#99481c", d * 0.6);
        oval(
          g,
          d * 2.65,
          y - 0.48,
          2.03,
          4.4,
          d > 0 ? "#ffba25" : "#ffde5a",
          d * 0.6,
        );
        oval(g, d * 2.55, y - 2, 0.9, 2, "#fff8bc", d * 0.6);
      }
    oval(g, 0, -29, 2, 5, "#ffdc5d");
    g.restore();
  }
  shape(g, "M-10 8 L3 7 L4 11 L-9 12Z", "#d6562d");
}
function strawberry(g) {
  g.rotate(0.28);
  shape(
    g,
    "M0 -11 C15 -19 21 0 4 16 Q0 20 -5 15 C-20 1 -17 -18 0 -11Z",
    "#cc2330",
    "#792629",
  );
  shape(
    g,
    "M-2 -10 C9 -15 14 -3 2 12 Q-3 17 -10 2 Q-15 -10 -2 -10Z",
    "#ff5041",
    null,
  );
  for (let row = 0; row < 4; row++)
    for (let i = 0; i < 4 - row; i++)
      oval(g, (i - (3 - row) / 2) * 5, row * 5 - 4, 1, 1.55, "#ffda82", 0.19);
  for (let i = -2; i <= 2; i++) leaf(g, 0, -10, 2.8, 6.1, i * 1.04);
  oval(g, -9, -4, 1.8, 3, "#ffafa0", 0.49);
}
function pumpkin(g) {
  shape(g, "M-4 -8 Q1 -13 -3 -20 L3 -19 Q7 -14 2 -7Z", "#81a244");
  for (const x of [-10, 10, -5, 5, 0]) {
    const h = 14 - Math.abs(x) * 0.3;
    oval(g, x, 3, 8, h, "#9d3915", x * 0.036);
    oval(g, x, 2, 7.3, h - 0.7, x > 0 ? "#f2780b" : "#ff9d19", x * 0.036);
    oval(g, x - 2, 0, 3, h * 0.78, "#ffbe32", x * 0.046);
  }
  leaf(g, 2, -11, 4, 7, 1.27);
}
function eggplant(g) {
  g.rotate(0.54);
  shape(
    g,
    "M-6 -11 C-6 -3 -15 0 -12 11 C-9 24 14 20 11 3 L6 -12Z",
    "#713498",
    "#362054",
  );
  oval(g, -3, 5, 7.7, 10, "#974aba", 0.27);
  oval(g, -6, 3, 2.4, 5.8, "#dfa3ef", 0.39);
  for (let i = -1; i <= 1; i++) leaf(g, 0, -13, 3.1, 5, i * 1.11 + Math.PI);
  leaf(g, 0, -11, 2.3, 5, 0.22);
}
const fruits = [carrot, wheat, strawberry, pumpkin, eggplant, sunflower];
const colors = [
  "#e47d23",
  "#dc9c1c",
  "#cf4040",
  "#c86522",
  "#754595",
  "#e7a22a",
];
export function produceIcon(g, id, isSeed) {
  if (isSeed) {
    g.save();
    g.rotate(-0.18);
    shape(g, "M-16 -19 H9 V16 H-16Z", "#ffebbe");
    shape(g, "M-16 -19 H9 V-13 H-16Z", colors[id]);
    shape(g, "M-16 10 H9 V16 H-16Z", "#dfa559");
    leaf(g, -10, 3, 2, 4, 0.2);
    g.restore();
    g.translate(6, 3);
    g.scale(0.77, 0.77);
  }
  fruits[id](g);
}
export function materialIcon(g, id) {
  if (id === 1) {
    const palette = ["#e9f0dc", "#bbc9bd", "#809498", "#515f72"];
    const { rock } = model(g);
    rock(0, -0.18, -0.11, 0.23, 0.19, 0.31, palette);
    rock(-0.1, 0.17, -0.16, 0.21, 0.16, 0.29, palette);
    rock(0.27, 0.06, -0.17, 0.16, 0.13, 0.19, palette);
    return;
  }
  g.rotate(-0.47);
  for (const [x, y] of [
    [2, -10],
    [-2, 1],
    [1, 11],
  ]) {
    g.save();
    g.translate(x, y);
    shape(g, "M-14 -6 H11 Q17 -6 17 0 Q17 6 11 6 H-14Z", "#9c4e2c");
    oval(g, 0, -3, 14, 1.4, "#e49a4c");
    oval(g, 4, 2, 10, 1.1, "#6f3629");
    for (const [r, c] of [
      [6.3, "#643624"],
      [5.5, "#ffd48b"],
      [3.8, "#b76a33"],
      [2.8, "#ffd595"],
      [1.2, "#c9824a"],
    ])
      oval(g, -13, 0, 0.83 * r, r, c);
    g.restore();
  }
  shape(g, "M-2 -16 H2 Q-1 3 3 17 H-1 Q-5 3 -2 -16Z", "#eab654");
}

function sunflower(g) {
  g.fillStyle = "#598331";
  g.fillRect(-1, -6, 3, 25);
  leaf(g, 0, 17, 4.5, 9, 1.1);
  leaf(g, 0, 16, 4, 8, -1.1);
  g.translate(0, -5);
  for (let i = 0; i < 14; i++) {
    g.rotate(Math.PI / 7);
    oval(g, 0, -9, 3.5, 7.7, "#c06b16");
    oval(g, 0, -9, 3, 7, i % 2 ? "#ffca17" : "#ffe451");
  }
  oval(g, 0, 0, 8, 8, "#663220");
  oval(g, -1, -1, 6, 6, "#8d4c21");
  for (let i = 0; i < 8; i++)
    oval(g, Math.cos(i * 0.79) * 4, Math.sin(i * 0.79) * 4, 1, 1, "#f6b445");
}
