import { oval, stem, leaf } from "./plantshapes.js";
import { newTrees } from "./plantlist.js";

const [
  PLUM,
  APRICOT,
  FIG,
  BANANA,
  OLIVE,
  MANGO,
  AVOCADO,
  ALMOND,
  COCONUT,
  POMEGRANATE,
] = newTrees.map((t) => t.product);
const path = (g, d, color) => {
  g.fillStyle = color;
  g.fill(new Path2D(d));
};
const shine = (g, x, y) => oval(g, x, y, 2.6, 4.6, "#fffadb9e", 0.6);
const stalk = (g) => {
  stem(g, 0, -8, 2, -17, 2.6, "#704328");
  leaf(g, 7, -14, 8, 1.12, true);
};
// Round fruit with one crease down the side.
function stoneFruit(g, dark, main, glow) {
  stalk(g);
  oval(g, 0, 4, 13, 13, dark);
  oval(g, 0, 2.4, 12.6, 12.4, main);
  oval(g, 5, 6, 6, 7.6, glow, 0.45);
  g.beginPath();
  g.moveTo(0, -9);
  g.quadraticCurveTo(-7, 3, 0, 14);
  g.lineWidth = 1.3;
  g.strokeStyle = dark;
  g.stroke();
  shine(g, -7, -2);
}
const fruit = {
  [PLUM]: (g) => stoneFruit(g, "#3f1d5c", "#7b3fa0", "#a86bc9aa"),
  [APRICOT]: (g) => stoneFruit(g, "#a8561a", "#ffab3d", "#ff7d4fa0"),
  [FIG](g) {
    stem(g, 0, -10, 1, -18, 3, "#7f9a45");
    path(
      g,
      "M0 -14 C5 -9 14 0 11 9 Q7 17 0 17 Q-7 17 -11 9 C-14 0 -5 -9 0 -14Z",
      "#3b2147",
    );
    path(
      g,
      "M0 -11 C4 -7 11 1 9 8 Q6 14 0 14 Q-6 14 -9 8 C-11 1 -4 -7 0 -11Z",
      "#744488",
    );
    for (const x of [-5, 0, 5]) stem(g, x * 0.3, -8, x, 12, 1, "#9f70b0");
    shine(g, -5, 2);
  },
  [BANANA](g) {
    stem(g, -2, -12, 2, -18, 4.6, "#7a5a26");
    for (const [a, color, light] of [
      [0.5, "#c98d16", "#eeb82a"],
      [0.12, "#d99c1a", "#ffd23d"],
      [-0.3, "#d99c1a", "#ffe25e"],
    ]) {
      g.save();
      g.translate(0, -12);
      g.rotate(a);
      path(g, "M-3 0 Q-13 14 3 27 Q8 29 7 25 Q-2 15 4 1Z", color);
      path(g, "M-1 1 Q-9 14 3 25 Q-3 14 2 1Z", light);
      oval(g, 6, 26, 1.8, 1.4, "#5b3a1c");
      g.restore();
    }
  },
  [OLIVE](g) {
    stem(g, -12, 8, 12, -14, 1.8, "#7d6a45");
    for (const [x, y, a] of [
      [-8, 10, 0.9],
      [2, -9, -0.6],
      [11, -8, 1.3],
    ]) {
      oval(g, x, y, 2.8, 8, "#5e7d5a", a);
      oval(g, x - 0.5, y - 0.5, 1.2, 6.6, "#b7cba0", a);
    }
    for (const [x, y, dark, main] of [
      [-5, 1, "#4b5a1f", "#93a83f"],
      [6, 5, "#33243b", "#64496f"],
    ]) {
      oval(g, x, y + 0.8, 5.6, 7.2, dark, 0.2);
      oval(g, x, y, 5, 6.6, main, 0.2);
      oval(g, x - 1.8, y - 2.4, 1.2, 2, "#fff8d6a8", 0.4);
    }
  },
  [MANGO](g) {
    stalk(g);
    g.rotate(0.35);
    path(
      g,
      "M-2 -12 C10 -14 16 2 9 12 C2 20 -11 15 -12 3 C-13 -6 -9 -11 -2 -12Z",
      "#a34a1a",
    );
    path(
      g,
      "M-2 -11 C8 -12 14 2 8 11 C2 17 -9 13 -10 3 C-11 -5 -8 -10 -2 -11Z",
      "#ffae32",
    );
    oval(g, 5, -1, 5, 8, "#f0513baa", -0.25);
    oval(g, -5, 7, 4, 4.6, "#c3cf4a99");
    shine(g, -5, -3);
  },
  [AVOCADO](g) {
    path(
      g,
      "M0 -18 C7 -17 6 -7 11 1 C17 14 7 19 0 19 C-7 19 -17 14 -11 1 C-6 -7 -7 -17 0 -18Z",
      "#234a25",
    );
    path(
      g,
      "M0 -15 C5 -14 4 -6 8 2 C13 12 6 16 0 16 C-6 16 -13 12 -8 2 C-4 -6 -5 -14 0 -15Z",
      "#a9cc55",
    );
    path(
      g,
      "M0 -13 C3 -12 3 -5 6 3 C10 11 5 14 0 14 C-5 14 -10 11 -6 3 C-3 -5 -3 -12 0 -13Z",
      "#f4efa4",
    );
    oval(g, 0, 6.6, 5.8, 6, "#5f341c");
    oval(g, -0.6, 5.8, 4.8, 5, "#9a5c30");
    oval(g, -2, 4, 1.5, 1.9, "#e7b183");
  },
  [ALMOND](g) {
    for (const [x, y, a] of [
      [6, -4, 0.65],
      [-4, 4, -0.35],
    ]) {
      g.save();
      g.translate(x, y);
      g.rotate(a);
      path(
        g,
        "M0 -14 C8 -7 10 4 5 10 Q0 14 -5 10 C-10 4 -8 -7 0 -14Z",
        "#7a4520",
      );
      path(g, "M0 -12 C6 -6 8 3 4 8 Q0 12 -4 8 C-8 3 -6 -6 0 -12Z", "#c98d4f");
      for (const d of [-3, 0, 3]) stem(g, d * 0.3, -8, d, 7, 0.9, "#f0c48b");
      g.restore();
    }
  },
  [COCONUT](g) {
    oval(g, -4, 0, 12, 12.6, "#48291a");
    oval(g, -5, -1, 11, 11.4, "#855131");
    for (const [x, y] of [
      [-9, -6],
      [-4, -8],
      [-11, 1],
      [-6, 0],
    ])
      stem(g, x, y, x + 2, y + 5, 0.9, "#b98055");
    oval(g, 7, 7, 10.4, 8.2, "#4d2c1b", -0.2);
    oval(g, 7, 6, 9.2, 6.8, "#fffdf4", -0.2);
    oval(g, 7.4, 6.6, 6, 4, "#dcebe6", -0.2);
  },
  [POMEGRANATE](g) {
    path(g, "M-6 -16 L-3 -11 L0 -18 L3 -11 L6 -16 L5 -7 H-5Z", "#c2492f");
    oval(g, 0, 4, 13.6, 13, "#74142a");
    oval(g, -0.4, 3, 12.8, 12, "#d3263f");
    path(g, "M2 -3 Q14 2 8 14 Q2 12 0 6Z", "#ffe6c9");
    for (const [x, y] of [
      [5, 1],
      [8, 4],
      [4, 5],
      [8, 8.6],
      [5, 9.4],
    ])
      oval(g, x, y, 1.8, 1.8, "#e02647");
    shine(g, -6, -1);
  },
};
export function laterFruit(g, product) {
  if (!fruit[product]) return false;
  g.save();
  g.lineCap = "round";
  fruit[product](g);
  g.restore();
  return true;
}

const green = {
  shade: "#33642f",
  mid: "#599b31",
  light: "#8dc338",
  petal: "#fffde3",
};
const blushing = { ...green, petal: "#ffe2e0", blush: "#f49ba2" };
const citrus = { ...green, shade: "#255a38", mid: "#398550", light: "#75af39" };
const looks = {
  13: citrus,
  17: citrus,
  14: blushing,
  15: blushing,
  [PLUM]: {
    shade: "#4a3350",
    mid: "#7a4d74",
    light: "#a8729a",
    petal: "#fff0fa",
    blush: "#f3c3de",
  },
  [APRICOT]: { ...green, light: "#a9cc45", petal: "#fff1ec", blush: "#ffd2c2" },
  [FIG]: {
    shade: "#2b5b3a",
    mid: "#4a8a48",
    light: "#7fb65a",
    petal: "#eef6c8",
  },
  [OLIVE]: {
    shade: "#52694f",
    mid: "#7e9874",
    light: "#b4c7a0",
    petal: "#fffbe0",
  },
  [MANGO]: {
    shade: "#1f5136",
    mid: "#2f7a45",
    light: "#63a84a",
    petal: "#ffe9ae",
  },
  [AVOCADO]: {
    shade: "#24502f",
    mid: "#3f7f3a",
    light: "#79ad42",
    petal: "#f3f7b2",
  },
  [ALMOND]: { ...green, light: "#a2c65a", petal: "#ffffff", blush: "#ffd9e6" },
  [POMEGRANATE]: {
    shade: "#2f5d2e",
    mid: "#578f34",
    light: "#93bd3f",
    petal: "#ff7a4d",
  },
};
export const foliage = (product) => looks[product] ?? green;

const fronds = [-2.5, -0.6, -2, -1.1, -1.55];
// Bananas and coconuts grow on palms instead of a round crown. The caller has
// already placed and sized the tree.
export function palm(g, tree, f, wind, icon) {
  if (tree.product !== BANANA && tree.product !== COCONUT) return false;
  const banana = tree.product === BANANA;
  const top = banana ? -44 : -52,
    lean = banana ? 0 : 5;
  g.beginPath();
  g.moveTo(0, -1);
  g.quadraticCurveTo(lean - 6, top / 2, lean, top);
  g.lineWidth = banana ? 8 : 6;
  g.strokeStyle = banana ? "#7d8f3c" : "#7f5633";
  g.stroke();
  g.lineWidth = banana ? 3 : 2;
  g.strokeStyle = banana ? "#b9cc62" : "#c08f5b";
  g.stroke();
  g.translate(lean + wind * 1.2, top);
  for (const [k, a] of fronds.entries()) {
    const long = banana ? 24 : 27,
      x = Math.cos(a) * long,
      y = Math.sin(a) * long * 0.62 + (banana ? 2 : 6);
    for (const [w, color] of banana
      ? [
          [11, "#2f6d34"],
          [7, "#6fae3c"],
        ]
      : [
          [8, "#25603a"],
          [4.4, "#64a544"],
        ]) {
      g.beginPath();
      g.moveTo(0, 0);
      g.quadraticCurveTo(x * 0.55, y - 9, x, y + 5 + wind);
      g.lineWidth = w;
      g.strokeStyle = color;
      g.stroke();
    }
    stem(g, 0, 0, x * 0.72, y - 3, 1, k % 2 ? "#cfe07a" : "#a8cf62");
  }
  const bloom = f >= 0.5 && f < 0.72;
  if (bloom)
    for (const x of [-5, 5]) {
      oval(g, x, 6, 2.6, 4.4, banana ? "#8a2f5b" : "#f5dfa0", x * 0.05);
    }
  if (f >= 0.72) {
    const r = 0.16 + 0.28 * Math.min(1, (f - 0.72) / 0.28);
    for (const [x, y] of [
      [-6, 7],
      [6, 7],
      [0, 10],
    ]) {
      g.save();
      g.translate(x, y);
      g.scale(r, r);
      icon(g, tree);
      g.restore();
    }
  }
  if (f >= 1) {
    const a = 3 + wind * 1.5;
    oval(g, 15, -14, 1.5, a * 1.5, "#fffad3");
    oval(g, 15, -14, a, 1.6, "#fffad3");
  }
  return true;
}
