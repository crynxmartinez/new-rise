import { oval, stem, leaf } from "./plantshapes.js";
import * as c from "./plantlist.js";

const path = (g, d, color) => {
  g.fillStyle = color;
  g.fill(new Path2D(d));
};
const ground = (g) => oval(g, 0, 15, 17, 5, "#152d3744");
function bowl(g, dark, main, fill) {
  ground(g);
  path(g, "M-18 -1 Q-16 16 -6 17 H6 Q16 16 18 -1Z", dark);
  path(g, "M-16 0 Q-14 13 -6 15 H1 Q-8 11 -9 0Z", main);
  oval(g, 0, -1, 18, 6.6, dark);
  oval(g, 0, -1.6, 16, 5.2, fill);
}
function jar(g, fill, lid) {
  ground(g);
  path(
    g,
    "M-12 -8 Q-13 -11 -9 -12 H9 Q13 -11 12 -8 V12 Q12 16 8 16 H-8 Q-12 16 -12 12Z",
    "#7f9da3",
  );
  path(g, "M-10.5 -7 H10.5 V12 Q10 14.6 8 14.6 H-8 Q-10 14.6 -10.5 12Z", fill);
  path(g, "M-11 -18 H11 V-11 H-11Z", lid);
  path(g, "M-11 -18 H11 V-16 H-11Z", "#fff6d2aa");
}
const gloss = (g) => path(g, "M-8 -6 H-5 V10 H-8Z", "#ffffff66");
function tart(g) {
  ground(g);
  oval(g, 0, 6, 19, 9.6, "#8a4d20");
  oval(g, 0, 3.4, 19, 9, "#dfa04c");
  oval(g, 0, 2, 15.4, 6.6, "#ffe9b4");
  for (let k = 0; k < 8; k++) {
    const a = (k * Math.PI) / 4;
    const x = Math.cos(a) * 10,
      y = 1.4 + Math.sin(a) * 4;
    oval(g, x, y, 3.2, 2.8, "#8f1638");
    oval(g, x - 0.5, y - 0.7, 2.3, 1.8, "#ec3f61");
  }
  oval(g, 0, 0.6, 3.6, 2.8, "#6f3a93");
  leaf(g, 3, -4, 5, 0.9, true);
}
const icons = {
  [c.OLIVE_OIL](g) {
    ground(g);
    path(
      g,
      "M-4 -20 H4 V-10 Q10 -6 10 0 V13 Q10 16 7 16 H-7 Q-10 16 -10 13 V0 Q-10 -6 -4 -10Z",
      "#5d6d24",
    );
    path(
      g,
      "M-2.6 -14 H2.6 V-9 Q8.6 -5 8.6 1 V12 Q8 14.4 6 14.4 H-6 Q-8 14.4 -8.6 12 V1 Q-8.6 -5 -2.6 -9Z",
      "#c6c13a",
    );
    path(g, "M-3.4 -23 H3.4 V-18 H-3.4Z", "#b57840");
    path(g, "M-8.6 1 H8.6 V10 H-8.6Z", "#fff0c4");
    oval(g, 0, 5.6, 2.6, 3.3, "#6f8431", 0.3);
    path(g, "M-7 -3 H-5 V0 H-7Z", "#fffbd6bb");
  },
  [c.SALAD](g) {
    bowl(g, "#9a5a2c", "#d6934d", "#3f8a3f");
    for (const [x, y, a] of [
      [-10, -4, -0.8],
      [9, -5, 0.8],
      [-2, -7, -0.1],
      [4, -2, 0.6],
    ])
      leaf(g, x, y, 7, a, x < 0);
    for (const [x, y] of [
      [-6, -2],
      [6, -7],
      [11, -1],
    ]) {
      oval(g, x, y, 3.2, 2.7, "#b3213f");
      oval(g, x - 0.4, y - 0.5, 2.2, 1.7, "#f27a76");
    }
    oval(g, 0, -1, 2.8, 2.1, "#fff3cf");
  },
  [c.SOUP](g) {
    bowl(g, "#355f86", "#6fa3cf", "#ef9a3b");
    for (const [x, y, color] of [
      [-8, -2, "#4d9444"],
      [1, -4, "#fff3d6"],
      [8, -1, "#4d9444"],
      [-1, 0.6, "#e2562b"],
    ])
      oval(g, x, y, 2.9, 1.8, color);
    for (const x of [-6, 2, 9]) {
      g.beginPath();
      g.moveTo(x, -10);
      g.bezierCurveTo(x - 4, -14, x + 4, -16, x, -21);
      g.lineWidth = 1.8;
      g.strokeStyle = "#ffffffb0";
      g.stroke();
    }
  },
  [c.TART]: tart,
  [c.ROAST](g) {
    ground(g);
    path(
      g,
      "M-13 -14 L-10 -19 H10 L13 -14 V14 Q13 16 10 16 H-10 Q-13 16 -13 14Z",
      "#6d4327",
    );
    path(g, "M-11 -13 H3 V14 H-11Z", "#a26b3d");
    path(g, "M-13 -14 L-10 -19 H10 L13 -14Z", "#d7a263");
    oval(g, 0, 2, 8, 8, "#ffeac0");
    oval(g, 0, 2, 4.2, 6, "#4d2817", 0.45);
    stem(g, -1.8, 6.4, 1.8, -2.4, 1.2, "#b57a49");
  },
  [c.SCENTED](g) {
    ground(g);
    path(g, "M-11 -4 H11 V13 Q11 16 8 16 H-8 Q-11 16 -11 13Z", "#a3455f");
    path(g, "M-9.6 -3 H2 V14.4 H-8 Q-9.6 14.4 -9.6 12Z", "#e88aa0");
    oval(g, 0, -4, 11, 3.6, "#ffd8df");
    stem(g, 0, -4, 0, -9, 1.6, "#4b3230");
    oval(g, 0, -14, 3.6, 6, "#ff9c2b");
    oval(g, 0, -12.6, 1.8, 3.6, "#fff2a0");
    oval(g, 1, 6, 4.4, 4, "#b81c43");
    oval(g, 0.4, 5.4, 2.4, 2, "#ff8ba6");
  },
  [c.PICKLES](g) {
    jar(g, "#c9d98a", "#c9473a");
    for (const [x, y, a] of [
      [-5, 2, 0.15],
      [1, 4, -0.1],
      [6, 1, 0.2],
    ]) {
      oval(g, x, y, 2.8, 9, "#2f6d38", a);
      oval(g, x - 0.7, y - 0.5, 1.2, 7.4, "#8abf48", a);
    }
    gloss(g);
  },
  [c.SMOOTHIE](g) {
    ground(g);
    stem(g, 3, 4, 9, -23, 2.6, "#e9504a");
    path(g, "M-11 -13 H11 L7.6 14 Q7 16 5 16 H-5 Q-7 16 -7.6 14Z", "#8fb1b8");
    path(g, "M-9.6 -9 H9.6 L6.6 13.6 H-6.6Z", "#ff9f48");
    path(g, "M-9.6 -9 H9.6 L9 -4 Q0 -1 -9 -4Z", "#ffd45c");
    oval(g, 0, -12, 10.6, 3, "#fff1ca");
    path(g, "M-7 -6 H-4.6 L-3.8 10 H-5.4Z", "#ffffff66");
    oval(g, -7, -15, 4, 4, "#ec3f61");
  },
  [c.DRIED](g) {
    ground(g);
    path(g, "M-19 6 H19 L15 15 H-15Z", "#9b6134");
    path(g, "M-19 6 H19 L18 9 H-18Z", "#e0a663");
    for (const [x, y, dark, main] of [
      [-10, 2, "#8a3f1b", "#e58b35"],
      [0, 3, "#3c2140", "#7b4a80"],
      [10, 2, "#8a3f1b", "#f0a040"],
      [-5, -5, "#3c2140", "#8d5a92"],
      [5, -5, "#8a3f1b", "#e58b35"],
    ]) {
      oval(g, x, y, 6.2, 5, dark);
      oval(g, x - 0.6, y - 0.8, 4.9, 3.6, main);
      oval(g, x - 1.8, y - 1.8, 1.6, 0.9, "#ffe2b388");
    }
  },
};
export function pantryIcon(g, id) {
  if (!icons[id]) return false;
  g.save();
  g.lineCap = "round";
  icons[id](g);
  g.restore();
  return true;
}
