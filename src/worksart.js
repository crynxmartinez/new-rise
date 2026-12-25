import { props } from "./shapes.js";
import { model, oval } from "./models.js";
import { offset } from "./world.js";
import {
  STONECUTTER,
  CARPENTER,
  SMELTER,
  GLASSWORKS,
  MACHINE_SHOP,
  JUICE_PRESS,
  SMOKEHOUSE,
  CANDLE_MAKER,
  RESTAURANT,
  STATION,
  LAB,
  TRACTOR_SHED,
  SHED,
} from "./sites.js";

const brick = ["#e0906c", "#b9573f", "#7f3a33"],
  timber = ["#ffdf9f", "#e8b36a", "#b47a43"],
  oak = ["#d29154", "#996139", "#73402e"],
  steel = ["#eef5f4", "#b9c9cf", "#74899a"],
  dark = ["#51434a", "#3b3038", "#2a222b"],
  ashlar = ["#e6ebec", "#b4bfc6", "#7f8c97"];

const furnace = (p, x, y, r, h) => {
  p.cylinder(x, y, 0.12, r, h, brick);
  p.cap(x, y, 0.12 + h, r, r, "#e2936c", "#96483a", true);
  p.box(x - 0.09, y - r - 0.05, 0.12, 0.2, 0.2, h + 1.1, brick);
  p.box(x - 0.12, y - r - 0.08, h + 1.2, 0.26, 0.26, 0.09, ashlar);
  p.dot(x, y + r, 0.3, 10, 9, "#4e2523");
  p.dot(x, y + r, 0.28, 7, 6.4, "#ff8b2e");
  p.dot(x, y + r, 0.25, 4, 3.6, "#ffe07a");
};
// What stands outside each workshop, so its trade shows at a glance.
const scenes = {
  [STONECUTTER](p, { right, front, back }) {
    for (let n = 0; n < 3; n++)
      for (let k = 0; k < 3 - n; k++)
        p.box(
          right - 0.38,
          back + 0.22 + k * 0.34 + n * 0.17,
          0.12 + n * 0.2,
          0.32,
          0.32,
          0.19,
          ashlar,
        );
    p.box(0.06, front - 0.32, 0.12, 0.44, 0.28, 0.24, ashlar);
    p.line([0.28, front - 0.1, 0.36], [0.44, front - 0.1, 0.66], 3, "#8a5230");
    p.box(0.36, front - 0.16, 0.6, 0.18, 0.1, 0.09, steel);
  },
  [CARPENTER](p, { right, front, back }) {
    for (let n = 0; n < 3; n++)
      p.box(
        right - 0.38,
        back + 0.22,
        0.12 + n * 0.14,
        0.34 - n * 0.05,
        1.05,
        0.13,
        timber,
      );
    for (const x of [0.1, right - 0.24])
      p.box(x, front - 0.3, 0.12, 0.08, 0.24, 0.2, oak);
    p.box(0.02, front - 0.26, 0.32, right - 0.06, 0.15, 0.12, timber);
    p.line([0.3, front - 0.1, 0.5], [0.62, front - 0.1, 0.46], 4, "#d3dde0");
    p.dot(0.26, front - 0.1, 0.52, 4, 4, "#c0432f");
  },
  [SMELTER](p, { right, front, back }) {
    furnace(p, right - 0.34, back + 0.72, 0.3, 0.62);
    for (let n = 0; n < 3; n++)
      p.box(
        0.1 + (n % 2) * 0.3,
        front - 0.28,
        0.12 + (n > 1 ? 0.1 : 0),
        0.26,
        0.14,
        0.1,
        ["#ffb876", "#dc7a40", "#96452c"],
      );
    p.dot(right - 0.2, front - 0.22, 0.2, 9, 6, "#8f5a48");
    p.dot(right - 0.2, front - 0.22, 0.28, 5, 4, "#bf7a5a");
  },
  [GLASSWORKS](p, { right, front, back }) {
    furnace(p, right - 0.34, back + 0.72, 0.27, 0.42);
    for (let n = 0; n < 3; n++)
      p.face(
        n % 2 ? "#8fdbe6dd" : "#c5f4f8dd",
        [0.1 + n * 0.17, front - 0.1, 0.12],
        [0.46 + n * 0.17, front - 0.1, 0.12],
        [0.46 + n * 0.17, front - 0.22, 0.62],
        [0.1 + n * 0.17, front - 0.22, 0.62],
      );
    p.line([0.1, front - 0.08, 0.13], [0.84, front - 0.08, 0.13], 3, "#7b4a30");
  },
  [MACHINE_SHOP](p, { right, front, back }) {
    p.box(right - 0.4, back + 0.3, 0.12, 0.34, 0.5, 0.4, steel);
    p.box(right - 0.34, back + 0.4, 0.52, 0.2, 0.2, 0.3, [
      "#6fc3b8",
      "#3f9297",
      "#27626d",
    ]);
    gear(p, 0.3, front - 0.1, 0.3, 14);
    gear(p, 0.62, front - 0.06, 0.24, 9);
    p.barrel(right - 0.18, front - 0.5);
  },
  [JUICE_PRESS](p, { right, front, back }) {
    const x = right - 0.28,
      y = back + 0.62;
    p.cylinder(x, y, 0.12, 0.25, 0.42, ["#e4574a", "#c98a4d", "#7b4a30"]);
    for (const z of [0.24, 0.42]) p.hoop(x, y, z, 0.25, "#4d4a50");
    for (const v of [-0.26, 0.2]) p.box(x, y + v, 0.12, 0.06, 0.06, 0.92, oak);
    p.box(x - 0.02, y - 0.28, 1.02, 0.1, 0.56, 0.09, oak);
    p.line([x + 0.02, y, 1.02], [x + 0.02, y, 0.62], 4, "#aebdc4");
    p.crate(0.08, front - 0.32, 0.12, "#f08a2c");
    p.crate(0.46, front - 0.32, 0.12, "#e4413a");
    p.barrel(right - 0.18, front - 0.16);
  },
  [SMOKEHOUSE](p, { right, front, back }) {
    p.box(right - 0.32, back + 0.3, 0.12, 0.26, 0.26, 1.9, brick);
    p.box(right - 0.35, back + 0.27, 2.0, 0.32, 0.32, 0.09, dark);
    for (const x of [0.08, right - 0.12])
      p.box(x, front - 0.16, 0.12, 0.05, 0.05, 0.78, oak);
    p.line(
      [0.1, front - 0.14, 0.88],
      [right - 0.1, front - 0.14, 0.88],
      2.4,
      "#73402e",
    );
    for (let x = 0.24; x < right - 0.16; x += 0.17) {
      p.dot(x, front - 0.12, 0.66, 3.4, 8, "#d9885a");
      p.dot(x - 0.015, front - 0.12, 0.68, 1.4, 5, "#f7bd8a");
      p.dot(x, front - 0.12, 0.48, 3.6, 2, "#a85c40");
    }
  },
  [CANDLE_MAKER](p, { right, front, back }) {
    p.box(0.06, front - 0.3, 0.12, right - 0.1, 0.24, 0.22, oak);
    for (let x = 0.17; x < right - 0.08; x += 0.16) {
      p.cylinder(x, front - 0.16, 0.34, 0.045, 0.24, [
        "#fffbe2",
        "#fff0b8",
        "#d9a94f",
      ]);
      p.dot(x, front - 0.16, 0.66, 2.4, 4, "#ff9a36");
      p.dot(x, front - 0.16, 0.65, 1.2, 2.2, "#fff3a8");
    }
    p.cylinder(right - 0.24, back + 0.6, 0.12, 0.2, 0.34, [
      "#ffcf5c",
      "#7d8a94",
      "#414b57",
    ]);
  },
  [RESTAURANT](p, { right, front, back }) {
    for (const [x, y] of [
      [0.42, front - 0.18],
      [right - 0.24, back + 0.62],
    ]) {
      p.cylinder(x, y, 0.12, 0.035, 0.98, dark);
      p.cylinder(x, y, 0.32, 0.17, 0.04, ["#fff6da", "#e2c796", "#a87e55"]);
      p.cap(x, y, 0.9, 0.31, 0.24, "#f0675a", "#b03a3c");
      p.cap(x, y, 1.0, 0.18, 0.16, "#fff3d6", "#dcb98a");
    }
  },
  [STATION](p, { left, right, front }) {
    p.box(left, front - 0.36, 0.12, right - left, 0.34, 0.03, [
      "#a89a8a",
      "#85786c",
      "#5f554e",
    ]);
    for (let x = left + 0.06; x < right - 0.1; x += 0.22)
      p.box(x, front - 0.36, 0.15, 0.09, 0.34, 0.03, oak);
    for (const y of [front - 0.3, front - 0.1])
      p.box(left, y, 0.18, right - left, 0.035, 0.04, steel);
    engine(p, right - 0.9, front - 0.33);
  },
  [LAB](p, { right, front, back }) {
    const x = right - 0.32,
      y = back + 0.66;
    p.cylinder(x, y, 0.12, 0.28, 0.5, ["#fff", "#f3f1e4", "#a9b3bd"]);
    p.cap(x, y, 0.62, 0.3, 0.32, "#bdeef2", "#3f8ea3", true);
    p.line([x, y + 0.06, 0.8], [x + 0.2, y + 0.24, 1.22], 7, "#e7b34a");
    p.line([x + 0.16, y + 0.2, 1.14], [x + 0.21, y + 0.25, 1.25], 9, "#4a5b6e");
    p.box(0.08, front - 0.28, 0.12, 0.7, 0.2, 0.2, oak);
    for (const [n, color] of ["#e4574a", "#4fb2ad", "#ffcf4d"].entries()) {
      const u = 0.2 + n * 0.23;
      p.cap(u, front - 0.16, 0.32, 0.075, 0.18, color, "#54616e");
      p.cylinder(u, front - 0.16, 0.44, 0.025, 0.1, steel);
    }
  },
  // A flower tub, a lantern and crates of decorations by the door.
  [SHED](p, { right, front, back }) {
    p.box(right - 0.4, back + 0.3, 0.12, 0.32, 0.32, 0.28, timber);
    p.box(right - 0.36, back + 0.34, 0.4, 0.24, 0.24, 0.2, oak);
    p.cylinder(right - 0.24, front - 0.36, 0.12, 0.14, 0.18, brick);
    for (const [u, v, color] of [
      [-0.07, 0, "#ffcf4d"],
      [0.06, 0.03, "#e4574a"],
      [0, -0.07, "#f29ab4"],
    ])
      p.dot(right - 0.24 + u, front - 0.36 + v, 0.38, 4, 4, color);
    p.line(
      [0.12, front - 0.14, 0.12],
      [0.12, front - 0.14, 0.74],
      3,
      "#51434a",
    );
    p.box(0.05, front - 0.21, 0.7, 0.14, 0.14, 0.18, [
      "#fff1a0",
      "#ffd060",
      "#b67028",
    ]);
  },
  [TRACTOR_SHED](p, { right, front, back }) {
    for (let n = 0; n < 2; n++)
      p.cylinder(right - 0.2, back + 0.45 + n * 0.42, 0.12, 0.13, 0.36, [
        "#ff8a5c",
        "#d6492f",
        "#87301f",
      ]);
    for (const [x, z] of [
      [0.2, 0.12],
      [0.2, 0.22],
      [0.55, 0.12],
    ]) {
      p.cylinder(x, front - 0.18, z, 0.15, 0.1, dark);
      p.dot(x, front - 0.18, z + 0.1, 4, 2.6, "#c9b28a");
    }
  },
};
function gear({ dot }, x, y, z, r) {
  for (let n = 0; n < 8; n++) {
    const a = (n * Math.PI) / 4;
    dot(
      x + (Math.cos(a) * r) / 62,
      y,
      z + (Math.sin(a) * r) / 60 + (Math.cos(a) * r) / 130,
      r * 0.26,
      r * 0.26,
      "#8798a4",
    );
  }
  dot(x, y, z, r * 0.9, r, "#a9bac3");
  dot(x, y, z, r * 0.62, r * 0.7, "#dbe5e8");
  dot(x, y, z, r * 0.24, r * 0.28, "#4a5561");
}
function engine(p, x, y) {
  const red = ["#f0705a", "#c93f35", "#7f2630"];
  p.box(x, y + 0.02, 0.24, 0.78, 0.24, 0.1, dark);
  p.box(x, y, 0.34, 0.28, 0.28, 0.42, red);
  p.box(x - 0.04, y - 0.03, 0.76, 0.36, 0.34, 0.05, dark);
  p.box(x + 0.05, y + 0.285, 0.5, 0.17, 0.01, 0.17, [
    "#bdeef2",
    "#bdeef2",
    "#7fb8c4",
  ]);
  p.box(x + 0.28, y + 0.03, 0.34, 0.46, 0.22, 0.24, [
    "#5fb0a6",
    "#35827f",
    "#215660",
  ]);
  p.cylinder(x + 0.62, y + 0.14, 0.58, 0.055, 0.22, dark);
  p.cylinder(x + 0.42, y + 0.14, 0.58, 0.05, 0.08, [
    "#ffe08a",
    "#e7b34a",
    "#9c6a28",
  ]);
  for (const u of [0.1, 0.4, 0.64]) {
    p.dot(x + u, y + 0.28, 0.25, 6, 6.4, "#33292f");
    p.dot(x + u, y + 0.28, 0.25, 2.6, 2.8, "#e7b34a");
  }
}
export const worksYards = Object.keys(scenes).map(Number);
export function drawWorksYard(g, id, { w, d }) {
  scenes[id]?.(props(g), {
    left: -w / 2 + 0.05,
    right: w / 2 - 0.05,
    front: d / 2 - 0.05,
    back: -d / 2,
  });
}

const bar = (g, x, y, w, h, [top, light, shade], lean = 5) => {
  const shape = (color, points) => {
    g.fillStyle = color;
    g.beginPath();
    for (const [u, v] of points) g.lineTo(u, v);
    g.closePath();
    g.fill();
  };
  shape(top, [
    [x, y],
    [x + lean, y - lean],
    [x + w + lean, y - lean],
    [x + w, y],
  ]);
  shape(shade, [
    [x + w, y],
    [x + w + lean, y - lean],
    [x + w + lean, y + h - lean],
    [x + w, y + h],
  ]);
  g.fillStyle = light;
  g.fillRect(x, y, w, h);
};
const strokeLine = (g, x, y, u, v, width, color) => {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(u, v);
  g.lineCap = "round";
  g.lineWidth = width;
  g.strokeStyle = color;
  g.stroke();
};
const bottle = (g, x, color, label) => {
  g.fillStyle = color;
  g.beginPath();
  g.roundRect(x - 6, -6, 12, 20, 4);
  g.fill();
  g.fillRect(x - 2.6, -13, 5.2, 8);
  g.fillStyle = "#8a5230";
  g.fillRect(x - 3, -16, 6, 4);
  g.fillStyle = label;
  g.fillRect(x - 6, 1, 12, 7);
  g.fillStyle = "#ffffff80";
  g.fillRect(x - 4.4, -4, 2, 15);
};
// Icons follow the order of the product list, starting at blocks.
const icons = {
  18(g) {
    for (const [x, y] of [
      [-17, 4],
      [1, 4],
      [-8, -8],
    ])
      bar(g, x, y, 15, 10, ashlar);
  },
  19(g) {
    for (const [x, y] of [
      [-19, 5],
      [-17, -3],
      [-15, -11],
    ])
      bar(g, x, y, 29, 6.5, ["#eebd7e", "#c98a4d", "#80502f"]);
  },
  20(g) {
    for (let n = 0; n < 3; n++)
      for (let k = 0; k < 2; k++)
        bar(
          g,
          -17 + k * 15 + (n % 2) * 3,
          7 - n * 8,
          14,
          7,
          n % 2 ? ["#f7ead0", "#dcc49c", "#a18a68"] : ashlar,
          4,
        );
  },
  21(g) {
    for (const [x, y, r, c] of [
      [-8, 6, 10, "#74554f"],
      [8, 6, 9, "#80584b"],
      [0, -4, 11, "#8d6457"],
    ])
      oval(g, x, y, r, r * 0.8, c);
    for (const [x, y] of [
      [-10, 3],
      [6, 4],
      [-2, -7],
      [5, -3],
      [-5, 7],
    ])
      oval(g, x, y, 3, 2.2, "#e58a55");
  },
  22(g) {
    for (const [x, y] of [
      [-18, 5],
      [0, 5],
      [-9, -5],
    ])
      bar(g, x, y, 15, 8, ["#f6fbfc", "#a9bcc6", "#657a8a"]);
  },
  23(g) {
    for (const [x, c] of [
      [-13, "#79ccd9cc"],
      [-6, "#c9f4f8dd"],
    ]) {
      g.fillStyle = c;
      g.fillRect(x, -14 + (x + 13) * 0.6, 20, 24);
      g.strokeStyle = "#e9fdff";
      g.lineWidth = 1.6;
      g.strokeRect(x, -14 + (x + 13) * 0.6, 20, 24);
    }
    strokeLine(g, -2, 6, 7, -5, 2.4, "#ffffffcc");
  },
  24(g) {
    const wood = "#c98a4d";
    for (const [a, b, c, d] of [
      [-15, 12, -15, -13],
      [15, 12, 15, -13],
      [-15, -13, 15, -13],
      [-15, 12, 15, 12],
      [-14, 11, 14, -12],
    ]) {
      strokeLine(g, a, b, c, d, 6.4, "#74452b");
      strokeLine(g, a, b, c, d, 4, wood);
    }
    for (const x of [-15, 15])
      for (const y of [-13, 12]) {
        oval(g, x, y, 4.4, 4.4, "#7c8f9b");
        oval(g, x, y, 2, 2, "#eaf2f4");
      }
  },
  25(g) {
    const cog = (x, y, r, c) => {
      for (let n = 0; n < 8; n++) {
        const a = (n * Math.PI) / 4;
        oval(g, x + Math.cos(a) * r, y + Math.sin(a) * r, r / 3.4, r / 3.4, c);
      }
      oval(g, x, y, r, r, c);
      oval(g, x, y, r * 0.62, r * 0.62, "#e4edf0");
      oval(g, x, y, r * 0.26, r * 0.26, "#44505c");
    };
    cog(-5, 2, 11, "#8fa2ae");
    cog(11, -8, 6.6, "#e7a83c");
  },
  26(g) {
    bottle(g, -7, "#f08a2c", "#fff3c5");
    bottle(g, 7, "#d9434a", "#ffe7a8");
  },
  27(g) {
    oval(g, 0, 7, 19, 7, "#a5683c");
    oval(g, 0, 5, 17, 5.6, "#d99a5a");
    oval(g, -1, -1, 14, 7, "#b9623f", -0.12);
    oval(g, -1, -3, 12, 4.6, "#e8955c", -0.12);
    oval(g, 14, -5, 5, 7, "#b9623f", 0.5);
    oval(g, -10, -2, 1.7, 1.7, "#33211e");
    for (const x of [-4, 1, 6]) strokeLine(g, x, -6, x - 2, 1, 1.6, "#9c4b31");
  },
  28(g) {
    oval(g, 0, 6, 20, 9, "#a9bcc8");
    oval(g, 0, 4, 19, 8, "#fffdf2");
    oval(g, -6, 1, 8, 5.4, "#d28a45");
    oval(g, -7, -1, 6, 3.6, "#f3bd72");
    bar(g, 2, 0, 9, 5, ["#ffe684", "#ffc93d", "#d8932a"], 3);
    bottle(g, 13, "#e4574a", "#fff3c5");
  },
  29(g) {
    for (const [x, h] of [
      [-10, 17],
      [0, 23],
      [10, 14],
    ]) {
      g.fillStyle = "#ffe9a6";
      g.fillRect(x - 4, 12 - h, 8, h);
      g.fillStyle = "#e4b95a";
      g.fillRect(x + 1.6, 12 - h, 2.4, h);
      oval(g, x, 12 - h, 4, 1.7, "#fffbe6");
      oval(g, x, 6 - h, 2.8, 5, "#ff9a36");
      oval(g, x, 7 - h, 1.3, 2.6, "#fff3a8");
    }
  },
  30(g) {
    g.fillStyle = "#2f7d58";
    g.beginPath();
    g.roundRect(-13, -10, 26, 25, 4);
    g.fill();
    g.fillStyle = "#52b37a";
    g.fillRect(-11, -8, 15, 21);
    strokeLine(g, -7, -14, 6, -14, 4, "#246045");
    strokeLine(g, 10, -10, 16, -16, 5, "#ffcf4d");
    oval(g, -3, 4, 5, 6.4, "#e8f8c8");
    strokeLine(g, -5, 7, 0, 0, 1.6, "#2f7d58");
  },
  31(g) {
    bar(g, -15, -4, 24, 15, ["#ffe78f", "#f8bd3d", "#c07f22"], 7);
    for (const [x, y] of [
      [-9, 1],
      [-2, 1],
      [5, 1],
      [-5.5, 7],
      [1.5, 7],
    ])
      oval(g, x, y, 2.7, 2.5, "#d9932a");
  },
};
export function materialIcon(g, id) {
  if (!icons[id]) return false;
  oval(g, 0, 14, 19, 5, "#152d3744");
  icons[id](g);
  return true;
}

// Which edges of a conveyor meet another one, as bits: +x, -x, +y, -y.
export function conveyorTile(g, links = 0) {
  const { box, face } = model(g);
  const across = links & 3 || !(links & 12),
    along = links & 12;
  box(-0.5, -0.5, 0, 1, 1, 0.03, ["#9da7a4", "#79837f", "#5f6967"]);
  const belt = (flat) => {
    const at = (x, y) => (flat ? [x, y] : [y, x]);
    const slab = (x, y, z, w, d, h, c) => {
      const [a, b] = at(x, y),
        [e, f] = at(w, d);
      box(a, b, z, e, f, h, c);
    };
    slab(-0.5, -0.3, 0.03, 1, 0.6, 0.1, steel);
    slab(-0.5, -0.23, 0.13, 1, 0.46, 0.02, ["#48525c", "#38414b", "#2b323c"]);
    for (let n = 0; n < 4; n++) {
      const x = -0.42 + n * 0.25;
      face(
        "#76848f",
        [...at(x, -0.2), 0.152],
        [...at(x + 0.1, 0), 0.152],
        [...at(x + 0.15, 0), 0.152],
        [...at(x + 0.05, -0.2), 0.152],
      );
      face(
        "#76848f",
        [...at(x, 0.2), 0.152],
        [...at(x + 0.1, 0), 0.152],
        [...at(x + 0.15, 0), 0.152],
        [...at(x + 0.05, 0.2), 0.152],
      );
    }
    slab(-0.5, -0.33, 0.03, 1, 0.07, 0.17, ["#ffd76a", "#eda93c", "#a86a28"]);
    slab(-0.5, 0.26, 0.03, 1, 0.07, 0.17, ["#ffd76a", "#eda93c", "#a86a28"]);
  };
  if (across) belt(true);
  if (along) belt(false);
}
// A crate gliding over one belt tile while goods are on their way.
export function beltCrate(g, links, phase) {
  const slide = phase - 0.5,
    flat = links & 3 || !(links & 12);
  const { crate } = props(g);
  crate(
    (flat ? slide : 0) - 0.13,
    (flat ? 0 : slide) - 0.13,
    0.15,
    "#ffc94d",
    0.26,
  );
}

// Drawn from the side it travels toward. Wheels turn with distance.
export function drawTractor(g, { face = 1, spin = 0, moving = false }, t = 0) {
  const wheel = (x, y, r) => {
    oval(g, x, y, r, r, "#2f2a31");
    oval(g, x, y, r * 0.58, r * 0.58, "#ffd05a");
    for (let n = 0; n < 6; n++) {
      const a = spin + (n * Math.PI) / 3;
      strokeLine(
        g,
        x + Math.cos(a) * r * 0.72,
        y + Math.sin(a) * r * 0.72,
        x + Math.cos(a) * r * 0.94,
        y + Math.sin(a) * r * 0.94,
        2.2,
        "#6a626a",
      );
    }
    oval(g, x, y, r * 0.18, r * 0.18, "#8a5a20");
  };
  g.save();
  g.scale(face, 1);
  oval(g, -4, 3, 46, 12, "#1d3d3455");
  // Harvester bar behind.
  g.fillStyle = "#b34a2e";
  g.fillRect(-50, -15, 18, 9);
  g.fillStyle = "#e2793f";
  g.fillRect(-50, -18, 18, 4);
  for (let n = 0; n < 4; n++)
    strokeLine(g, -48 + n * 4.6, -7, -51 + n * 4.6, 1, 2, "#8fa2ae");
  strokeLine(g, -33, -11, -22, -11, 4, "#4d4a50");
  const bob = moving ? Math.sin(t * 22) * 0.7 : 0;
  g.translate(0, bob);
  wheel(-9, -20, 10);
  g.fillStyle = "#2f7a4c";
  g.fillRect(-2, -34, 34, 19);
  g.fillStyle = "#4fae68";
  g.fillRect(-2, -37, 32, 13);
  g.fillStyle = "#86d58c";
  g.fillRect(-2, -38, 32, 3);
  g.fillStyle = "#ffe07a";
  g.fillRect(29, -33, 4, 6);
  for (const x of [6, 11, 16]) strokeLine(g, x, -31, x, -21, 1.8, "#27633f");
  // Cab
  g.fillStyle = "#2f7a4c";
  g.fillRect(-23, -36, 23, 20);
  g.fillStyle = "#bfeef0";
  g.fillRect(-20, -55, 18, 20);
  oval(g, -11, -42, 5.4, 6, "#ffc18b");
  oval(g, -11, -47, 7.4, 3, "#ffce5c");
  strokeLine(g, -21, -56, -21, -36, 3, "#27633f");
  strokeLine(g, -1, -56, -1, -36, 3, "#27633f");
  g.fillStyle = "#e2553c";
  g.fillRect(-26, -60, 30, 5);
  strokeLine(g, 22, -38, 22, -52, 3.4, "#4d4a50");
  if (moving)
    for (let n = 0; n < 3; n++) {
      const k = (t * 0.9 + n / 3) % 1;
      oval(g, 21 - k * 14, -55 - k * 16, 2.4 + k * 4, 2 + k * 3.4, "#f4f1e066");
    }
  g.translate(0, -bob);
  wheel(-13, -12, 15);
  wheel(23, -7, 9.5);
  g.restore();
}

// New buildings rise from the slab in four visible steps.
export function buildStage(p, now) {
  const span = p.until - p.started;
  const done = span > 0 ? 1 - (p.until - now) / span : 1;
  return Math.max(0, Math.min(3, Math.floor(done * 4)));
}
export function drawSlab(g, w, d) {
  const { box } = model(g);
  box(-w / 2 + 0.03, -d / 2 + 0.03, 0, w - 0.06, d - 0.06, 0.1, ashlar);
  for (let n = 0; n < 3; n++)
    box(w / 2 - 0.62, d / 2 - 0.4, 0.1 + n * 0.07, 0.5, 0.26, 0.06, timber);
  const corner = offset(-w / 2 + 0.3, d / 2 - 0.3, 0.1);
  oval(g, corner.x, corner.y - 4, 7, 5, "#c7b797");
}
