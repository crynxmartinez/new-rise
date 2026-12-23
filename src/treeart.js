import { oval } from "./cropart.js";
import { random } from "./land.js";

// Oak, pine, poplar, birch and maple. A tile always grows the same tree.
export const treeStyles = 5;
export function treeStyle(i) {
  const r = random(i + 230);
  return r < 0.32 ? 1 : r < 0.56 ? 0 : r < 0.7 ? 2 : r < 0.86 ? 3 : 4;
}
// Height above the ground in tiles, used to place clearing timers.
export const treeHeights = [1.55, 1.85, 1.9, 1.6, 1.45];

// [shade, body, light] for spring, summer, autumn and winter.
const palettes = [
  [
    ["#3f7a3b", "#67a845", "#a4d05c"],
    ["#356f38", "#579a3f", "#8dc24c"],
    ["#9a5324", "#d58733", "#f4bb4f"],
  ],
  [
    ["#2c6a4c", "#44905a", "#7dbb69"],
    ["#28634a", "#3d8755", "#6fae62"],
    ["#2f664b", "#4a8a55", "#7fae60"],
    ["#2f6455", "#4b8570", "#f2fbfb"],
  ],
  [
    ["#4b8238", "#7bb544", "#b7dc66"],
    ["#41782f", "#6aa63c", "#a1cc54"],
    ["#a9791f", "#e2b233", "#ffe06b"],
  ],
  [
    ["#5b9040", "#90c353", "#cbe67a"],
    ["#4d8438", "#7db449", "#b4d765"],
    ["#b27a22", "#eab63b", "#ffe47f"],
  ],
  [
    ["#c0607f", "#f09ab0", "#ffd3da"],
    ["#3b7536", "#619f41", "#97c552"],
    ["#8f2f26", "#d1523a", "#f58a4e"],
  ],
];
const canopies = [
  [
    [-17, -38, 16],
    [17, -39, 16],
    [0, -35, 17],
    [-8, -53, 16],
    [10, -55, 16],
    [0, -65, 13],
  ],
  [],
  [
    [0, -34, 12],
    [-3, -48, 13],
    [3, -61, 13],
    [0, -75, 11],
    [1, -87, 7],
  ],
  [
    [-12, -44, 13],
    [12, -42, 13],
    [0, -53, 14],
    [-6, -65, 11],
    [8, -64, 10],
  ],
  [
    [-19, -36, 15],
    [19, -36, 15],
    [0, -33, 16],
    [-11, -48, 16],
    [12, -48, 15],
    [0, -58, 14],
  ],
];
function branch(g, x, y, u, v, width, color) {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(u, v);
  g.lineWidth = width;
  g.lineCap = "round";
  g.strokeStyle = color;
  g.stroke();
}
function trunk(g, style, height) {
  const birch = style === 3;
  const thick = style === 2 ? 6 : 8;
  branch(g, 0, -1, 0, -height, thick, birch ? "#b9b09f" : "#6a412b");
  branch(
    g,
    -1.6,
    -2,
    -1.6,
    -height,
    thick * 0.45,
    birch ? "#fffbee" : "#a26a42",
  );
  if (birch)
    for (let n = 0; n < 4; n++)
      branch(
        g,
        -2 + (n % 2) * 3,
        -7 - n * 8,
        1 + (n % 2) * 3,
        -7.5 - n * 8,
        1.6,
        "#554b46",
      );
}
function blob(g, x, y, r, [shade, body, light]) {
  oval(g, x + 1, y + 2, r, r * 0.92, shade);
  oval(g, x - r * 0.1, y - r * 0.12, r * 0.88, r * 0.78, body);
  oval(g, x - r * 0.26, y - r * 0.36, r * 0.52, r * 0.4, light);
}
function leaves(g, x, y, r, [, body, light], n) {
  for (let k = 0; k < 4; k++) {
    const a = k * 1.7 + n;
    oval(
      g,
      x + Math.cos(a) * r * 0.62,
      y + Math.sin(a) * r * 0.5,
      2.6,
      1.5,
      k % 2 ? light : body,
      a,
    );
  }
}
function pine(g, [shade, body, light], snow) {
  trunk(g, 1, 20);
  for (const [y, w, h] of [
    [-10, 24, 34],
    [-29, 20, 32],
    [-48, 15, 29],
    [-65, 10, 27],
  ]) {
    const skirt = (from, to, color) => {
      g.beginPath();
      g.moveTo(0, y - h);
      g.quadraticCurveTo(from * 0.45, y - h * 0.4, from, y);
      const steps = 3;
      for (let n = 1; n <= steps; n++) {
        const u = from + ((to - from) * n) / steps,
          m = from + ((to - from) * (n - 0.5)) / steps;
        const drop = 7 * (1 - (u / w) ** 2) + y;
        g.quadraticCurveTo(m, drop + 5, u, drop);
      }
      g.closePath();
      g.fillStyle = color;
      g.fill();
    };
    skirt(-w, w, shade);
    skirt(-w, w * 0.25, body);
    oval(g, -w * 0.34, y - h * 0.36, w * 0.16, h * 0.23, light, 0.42);
    if (snow) {
      oval(g, -w * 0.45, y - h * 0.16, w * 0.4, 3.2, "#f7fdff", -0.55);
      oval(g, w * 0.4, y - h * 0.14, w * 0.34, 2.8, "#dcebf2", 0.5);
    }
  }
  if (snow) oval(g, 0, -90, 3, 4, "#f7fdff");
}
function bare(g, style) {
  const tall = style === 2 ? 74 : 52,
    bark = style === 3 ? "#d8d0bf" : "#74513c";
  trunk(g, style, tall * 0.62);
  for (const [y, u, v] of [
    [-22, -17, -42],
    [-24, 18, -45],
    [-32, -9, -tall + 4],
    [-32, 9, -tall],
    [-38, -15, -tall + 12],
    [-36, 16, -tall + 13],
  ]) {
    const x = style === 2 ? u * 0.55 : u;
    branch(g, 0, y, x, v, 3, bark);
    branch(g, x * 0.6, y + (v - y) * 0.6, x * 1.25, v + 8, 1.7, bark);
    oval(g, x, v + 1, 6.5, 3, "#f7fdff", x > 0 ? 0.3 : -0.3);
    oval(g, x * 1.2, v + 8, 4, 2, "#e6f2f7");
  }
}
export function tree(g, style, season = 0) {
  g.save();
  g.lineJoin = "round";
  const reach = [31, 27, 19, 26, 32][style];
  oval(g, reach * 0.62, -3, reach, reach * 0.32, "#2b4a2645", -0.2);
  if (season === 3) oval(g, 0, 0, 14, 6, "#f4fbfd");
  if (style === 1) pine(g, palettes[1][season], season === 3);
  else if (season === 3) bare(g, style);
  else {
    const colors = palettes[style][season];
    trunk(g, style, 36);
    if (style !== 2) {
      branch(g, 0, -20, -12, -36, 4, style === 3 ? "#d8d0bf" : "#6a412b");
      branch(g, 0, -20, 12, -36, 4, style === 3 ? "#b9b09f" : "#5b3726");
    }
    for (const [x, y, r] of canopies[style]) blob(g, x, y, r, colors);
    for (const [n, [x, y, r]] of canopies[style].entries())
      leaves(g, x, y, r, colors, n);
    if (season === 0 && style === 4)
      for (const [x, y] of [
        [-16, -3],
        [9, 3],
        [20, -1],
        [-7, 5],
      ])
        oval(g, x, y, 2.3, 1.3, "#ffc4d0", x);
  }
  g.restore();
}
