import { oval, fieldPlant } from "./cropart.js";
import { tree } from "./treeart.js";
import { barnBehind, barnFront } from "./barnart.js";
export { oval, tree };
import { offset } from "./world.js";
// One local coordinate system for models, their shadows, and menu portraits.
export function polygon(g, color, vertices, edge, lineWidth = 1) {
  g.beginPath();
  for (const p of vertices) g.lineTo(p.x, p.y);
  g.closePath();
  if (color) {
    g.fillStyle = color;
    g.fill();
  }
  if (edge) {
    g.strokeStyle = edge;
    g.lineWidth = lineWidth;
    g.stroke();
  }
}
export function model(g) {
  const local = offset;
  const face = (color, ...points) =>
    polygon(
      g,
      color,
      points.map((p) => local(...p)),
    );
  function box(x, y, z, w, d, h, [top, front, right]) {
    const X = x + w,
      Y = y + d,
      H = z + h;
    face(front, [x, Y, z], [X, Y, z], [X, Y, H], [x, Y, H]);
    face(right, [X, Y, z], [X, y, z], [X, y, H], [X, Y, H]);
    face(top, [x, y, H], [X, y, H], [X, Y, H], [x, Y, H]);
  }
  function roof(x, y, z, w, d, h) {
    const a = x - w / 2,
      b = x + w / 2,
      c = y - d / 2,
      e = y + d / 2,
      r = (w - d) * 0.42;
    const L = [x - r, y, z + h],
      R = [x + r, y, z + h];
    box(a, c, z - 0.09, w, d, 0.09, ["#93442b", "#883b2e", "#64362f"]);
    face("#df6c42", [a, c, z], [b, c, z], [b, e, z], [a, e, z]);
    face("#c65838", [a, c, z], L, R, [b, c, z]);
    face("#f18a56", [a, c, z], [a, e, z], L);
    face("#ae4734", [b, c, z], [b, e, z], R);
    face("#ec7749", [a, e, z], [b, e, z], R, L);
    box(x - r - 0.07, y - 0.065, z + h - 0.03, 2 * r + 0.14, 0.13, 0.09, [
      "#ffb458",
      "#ca562b",
      "#993a2b",
    ]);
  }
  function rock(x, y, z, w, d, h, colors) {
    const base = [],
      rim = [];
    for (let i = 0; i < 7; i++) {
      const a = (i * 2 * Math.PI) / 7 + 0.18;
      const u = w * Math.cos(a),
        v = d * Math.sin(a);
      base.push([x + u, y + v, z]);
      rim.push([
        x + u * 0.73,
        y + v * 0.74,
        z + h * (0.55 + 0.24 * Math.sin(i * 4 + x)),
      ]);
    }
    const peak = [x - 0.14 * w, y - 0.08 * d, z + h];
    for (const i of [4, 5, 3, 6, 2, 0, 1]) {
      const j = (i + 1) % 7;
      face(colors[[3, 2, 1, 1, 3, 3, 3][i]], base[i], base[j], rim[j], rim[i]);
      face(colors[[2, 1, 0, 0, 1, 2, 3][i]], peak, rim[i], rim[j]);
    }
  }
  return { box, face, rock, roof };
}
const stone = ["#ded3b6", "#b29b7a", "#89735f"];
const timber = ["#e8b373", "#aa6b40", "#68462f"];

const dark = ["#72432f", "#65392d", "#422f29"];
const hay = ["#ffda61", "#e7a337", "#ae612b"];
const cream = ["#fff9cd", "#fff1ce", "#e2c994"];
const slate = ["#6b8490", "#435766", "#26374b"];
const red = ["#ff9360", "#d84d32", "#a4332b"];
export function barnModel(g, level = 1, t = 0, night = false) {
  const { box, face, roof } = model(g);
  face("#42552b55", [-1, 1.3], [1.75, 1.3], [2, -1], [0.4, -1.55], [-1, -1]);
  barnBehind(g, level, night);
  box(-1.23, -1.24, 0, 2.46, 2.48, 0.18, stone);
  box(-1.17, -1.18, 0.18, 2.34, 2.36, 1.32, red);
  for (let a = -1.06; a < 1.15; a += 0.16) {
    box(a, 1.18, 0.18, 0.035, 0.015, 1.28, red);
    box(1.17, a, 0.18, 0.02, 0.035, 1.28, red);
  }
  for (const a of [-1.22, 1.08]) {
    box(a, 1.12, 0.14, 0.14, 0.12, 1.36, cream);
    box(1.12, a, 0.14, 0.14, 0.14, 1.36, cream);
  }
  for (const a of [-0.69, 0.21]) {
    box(1.18, a, 0.65, 0.07, 0.51, 0.56, cream);
    box(1.255, a + 0.04, 0.7, 0.01, 0.43, 0.46, dark);
    for (const i of [0, 0.205])
      for (const j of [0, 0.21])
        box(
          1.27,
          a + 0.07 + i,
          0.74 + j,
          0.01,
          0.17,
          0.17,
          night ? ["#fff9b3", "#ffdb60", "#ffef86"] : level > 1 ? hay : slate,
        );
  }
  box(-0.75, 1.2, 0.12, 1.5, 0.08, 1.26, cream);
  box(-0.66, 1.285, 0.12, 1.32, 0.01, 1.15, dark);
  for (const x of [-0.63, 0.02]) {
    box(x, 1.3, 0.15, 0.6, 0.03, 1.07, red);
    for (const d of [1, -1]) {
      let a = d === 1 ? 0.17 : 1.12,
        b = d === 1 ? 1.12 : 0.17;
      face(
        "#ffeabb",
        [x, 1.34, a],
        [x + 0.6, 1.34, b],
        [x + 0.6, 1.34, b + 0.083],
        [x, 1.34, a + 0.083],
      );
    }
    box(x, 1.34, 0.15, 0.6, 0.025, 0.06, cream);
  }
  for (const x of [-0.115, 0.045]) box(x, 1.35, 0.61, 0.07, 0.04, 0.1, slate);
  box(-1.23, 1.17, 1.43, 2.46, 0.1, 0.11, cream);
  face("#ba3827", [-1.22, 1.19, 1.52], [1.22, 1.19, 1.52], [0, 1.19, 2.53]);
  box(-0.26, 1.21, 1.59, 0.52, 0.06, 0.43, cream);
  box(-0.2, 1.28, 1.63, 0.4, 0.01, 0.34, night ? hay : dark);
  for (let z = 1.67; z < 1.97; z += 0.09)
    box(-0.18, 1.295, z, 0.36, 0.02, 0.03, timber);
  for (const d of [-1, 1]) {
    face(
      d === 1 ? "#415566" : "#6b8291",
      [0, -1.36, 2.64],
      [1.37 * d, -1.36, 1.54],
      [1.37 * d, 1.39, 1.54],
      [0, 1.39, 2.64],
    );
    face(
      "#fff2c8",
      [0, 1.39, 2.64],
      [1.37 * d, 1.39, 1.54],
      [1.37 * d, 1.39, 1.41],
      [0, 1.39, 2.51],
    );
  }
  for (let y = -1.35; y < 1.4; y += 0.34)
    face(
      "#637d8c",
      [0, y, 2.64],
      [1.37, y, 1.54],
      [1.37, y + 0.035, 1.54],
      [0, y + 0.035, 2.64],
    );
  box(1.31, -1.36, 1.41, 0.07, 2.75, 0.13, slate);
  box(-0.07, -1.39, 2.59, 0.14, 2.8, 0.09, level > 1 ? hay : slate);
  box(-0.29, -0.62, 2.41, 0.58, 0.58, 0.56, cream);
  box(-0.19, -0.033, 2.69, 0.38, 0.02, 0.2, dark);
  box(0.295, -0.54, 2.69, 0.02, 0.38, 0.2, dark);
  roof(0, -0.33, 3, 0.85, 0.85, 0.29);
  box(-0.023, -0.35, 3.3, 0.046, 0.046, 0.67, timber);
  if (t !== null) barnFlag(g, level, t);
  barnFront(g, level, night);
  for (let i = 0; i < Math.min(4, level); i++) {
    let y = 0.88 - (i % 2) * 0.53,
      z = 0.25 * Math.floor(i / 2);
    box(1.32, y, z, 0.4, 0.48, 0.25, hay);
    for (let a of [0.08, 0.36]) box(1.31, y + a, z, 0.42, 0.035, 0.26, timber);
  }
  if (level >= 3) box(-1.09, 1.24, 0.26, 0.28, 0.21, 0.55, hay);
}
export function barnFlag(g, level, t) {
  const { face } = model(g);
  const wave = Math.sin(t * 3) * 0.07;
  face(
    level >= 4 ? "#eb4c2f" : "#ffbc25",
    [0, -0.33, 3.98],
    [0.39, -0.33 + wave, 3.98],
    [0.7, -0.33, 3.87],
    [0.39, -0.33 + wave, 3.71],
    [0, -0.33, 3.72],
  );
}
// Thirsty soil is pale and cracked. Watered soil turns dark and damp.
const beds = {
  "": [
    ["#85442d", "#693627", "#552d22"],
    ["#ad6840", "#89472b", "#743821"],
  ],
  wet: [
    ["#623326", "#4d2820", "#3e211c"],
    ["#84503a", "#683527", "#552a20"],
  ],
  dry: [
    ["#a8713f", "#85532f", "#6c4128"],
    ["#d19a60", "#ab7142", "#905834"],
  ],
};
export function soil(g, state = "") {
  const { box } = model(g);
  const [bed, ridge] = beds[state];
  box(-0.49, -0.49, 0, 0.98, 0.98, 0.043, bed);
  for (let i = -0.45; i < 0.48; i += 0.24)
    box(i, -0.46, 0.04, 0.18, 0.92, 0.055, ridge);
  if (state === "wet")
    for (const [x, y] of [
      [-12, -7],
      [9, 2],
      [2, -14],
    ])
      oval(g, x, y, 6, 1.5, "#9ad3de55", 0.4);
}
const plants = [
  [-0.24, -0.24],
  [0.24, -0.24],
  [-0.24, 0.24],
  [0.24, 0.24],
];
// Seedlings that never got water hang their leaves.
export function wilted(g, t) {
  for (const [u, v] of plants) {
    const p = offset(u, v, 0.1);
    g.save();
    g.translate(p.x, p.y);
    const sag = 0.05 * Math.sin(t * 2 + u);
    g.beginPath();
    g.moveTo(0, 0);
    g.quadraticCurveTo(0, -11, 6, -8);
    g.lineWidth = 2.4;
    g.strokeStyle = "#6f6a22";
    g.stroke();
    oval(g, 8.4, -4.6, 3, 6, "#8a7a26", -0.35 + sag);
    oval(g, -3.4, -4, 3, 5.6, "#a8922f", 0.75 + sag);
    g.restore();
  }
}
export function sprig(g, id, t, progress = 1) {
  const sway = Math.sin(t * 2) * 0.084;
  g.rotate(sway);
  if (id >= 11) return fieldPlant(g, id, t, progress);
  for (const d of [-1, 1]) {
    oval(g, 4 * d, -9, 3, 8, d === 1 ? "#39733a" : "#599628", d * 0.73);
    oval(g, 3 * d, -10, 1, 7, "#a6d441", d * 0.73);
  }
  if (id >= 6) {
    if (id === 6) {
      for (const d of [-1, 1]) {
        oval(g, 4 * d, -13, 4, 11, "#5a9a36", d * 0.5);
        oval(g, 3 * d, -18, 3.9, 9, "#ffbd22", d * 0.25);
        for (let j = 0; j < 4; j++)
          oval(g, d * (4 - j * 0.6), -23 + j * 3, 1.6, 1, "#fff187");
      }
    } else if (id === 10) {
      for (let j = -2; j <= 2; j++)
        oval(g, 3 * j, -13, 5, 11, j % 2 ? "#48965a" : "#2d714b", j * 0.38);
    } else if (id === 7) {
      for (let j = 0; j < 4; j++)
        oval(g, j * 2 - 5, -10 - j * 3, 4, 4, "#99d94b");
    } else {
      oval(g, 0, -7, 8, 8, id === 8 ? "#ea4328" : "#fff4da");
      oval(g, 0, -13, 7, 4, id === 8 ? "#508940" : "#b164b0");
      oval(g, -3, -8, 2, 3, "#fff8ca99");
    }
    return;
  } else if (id === 5) {
    g.fillStyle = "#327639";
    g.fillRect(-1.4, -20, 2.8, 22);
    g.save();
    g.translate(0, -19);
    for (let k = 0; k < 12; k++) {
      g.rotate(Math.PI / 6);
      oval(g, 0, -6, 2.2, 4, k % 2 ? "#ffb816" : "#ffdc3f");
    }
    oval(g, 0, 0, 5, 5, "#6c371c");
    oval(g, -1, -1, 3, 3, "#985124");
    g.restore();
    return;
  }
  if (id === 1) {
    for (const d of [-1, 1, 0]) {
      g.save();
      g.rotate(0.42 * d + sway);
      g.fillStyle = "#ffcf42";
      g.fillRect(-1, -20, 2, 21);
      oval(g, 0, -18, 3, 8, "#d8881f");
      for (let j = 0; j < 3; j++)
        for (const a of [-1, 1])
          oval(
            g,
            1.9 * a,
            -13 - j * 3,
            1.8,
            3.4,
            a === 1 ? "#ffc033" : "#fff177",
            a * 0.5,
          );
      g.restore();
    }
    return;
  }
  if (id === 0) {
    oval(g, 0, -14, 2.7, 8, "#7cc535", sway);
    oval(g, 0, -3, 6, 5, "#ef6820");
    oval(g, -1, -4, 5, 3, "#ffae2d");
  } else if (id === 2) {
    for (let d of [-1, 1]) {
      oval(g, d * 4, -4, 4.5, 6, "#d8272c", d * 0.36);
      oval(g, d * 4 - 1, -6, 2, 2, "#ff8170");
      oval(g, d * 4, -10, 4, 1.8, "#96c53b");
    }
  } else if (id === 3) {
    oval(g, 0, -6, 10, 8, "#cf4b17");
    for (let x of [-4, 4, 0])
      oval(g, x, -6, 3.6, 8, x > 0 ? "#f57815" : "#ffac28", x * 0.07);
    oval(g, 1, -15, 2, 3, "#527f22", 0.45);
  } else {
    oval(g, 0, -6, 6, 10, "#673499", 0.53);
    oval(g, -1, -8, 2, 5, "#b06ad2", 0.53);
    oval(g, 4, -14, 5, 3, "#71b537");
  }
}
export function crop(g, id, progress, t) {
  for (const [u, v] of plants) {
    const p = offset(u, v, 0.1);
    g.save();
    g.translate(p.x, p.y);
    if (progress < 0.2) {
      // Just sown: a mound with a first green tip.
      oval(g, 0, 0, 6, 3, "#5d3024");
      oval(g, -1, -1, 4.6, 2, "#c08152");
      if (progress > 0.02) oval(g, 0, -3.4, 1.5, 2.8, "#b3e433", 0.2);
      g.restore();
      continue;
    }
    oval(g, 1, 1, 9, 4, "#381c2560");
    if (progress < 0.58) {
      const size = 0.42 + progress * 0.85,
        sway = 0.1 * Math.sin(t * 2 + u);
      g.scale(size, size);
      const pair = (y, long, angle) => {
        for (const d of [-1, 1])
          oval(
            g,
            4 * d,
            y,
            long * 0.42,
            long,
            d > 0 ? "#69a927" : "#b3e433",
            d * (angle + sway),
          );
      };
      pair(-6, 9, 0.78);
      if (progress >= 0.4) {
        pair(-13, 8, 0.5);
        oval(g, 0, -19, 2.4, 5, "#c9ee5b", sway);
      }
    } else if (progress < 1) {
      // Growing fruit stays small behind the leaves until it is ripe.
      const size = 0.62 + (progress - 0.58) * 0.5;
      g.scale(size, size);
      g.save();
      sprig(g, id, t + u * 5 + v, progress);
      g.restore();
      for (const d of [-1, 1]) {
        oval(g, 6 * d, -7, 4.4, 9, d > 0 ? "#5c9a2f" : "#86c23c", d * 0.62);
        oval(g, 5.4 * d, -8, 1, 7, "#c4e66a", d * 0.62);
      }
    } else sprig(g, id, t + u * 5 + v, progress);
    g.restore();
  }
  if (progress >= 1) {
    const r = 3 + 2 * Math.sin(t * 3);
    g.save();
    g.translate(2, -34);
    g.scale(r, r);
    polygon(
      g,
      "#fffab1",
      [
        [0, -1.5],
        [0.24, -0.25],
        [1, 0],
        [0.24, 0.25],
        [0, 1.5],
        [-0.24, 0.25],
        [-1, 0],
        [-0.24, -0.25],
      ].map(([x, y]) => ({ x, y })),
    );
    g.restore();
  }
}
export function ornament(g, id, t = 0) {
  const { box, roof } = model(g);
  if (id === 3) {
    box(-0.14, -0.14, 0, 0.28, 0.28, 0.19, slate);
    box(-0.043, -0.043, 0.19, 0.086, 0.086, 0.85, [
      "#7bc9a7",
      "#17615e",
      "#16434c",
    ]);
    const y = -60 + Math.sin(t * 2) * 2;
    const glow = g.createRadialGradient(0, y, 2, 0, y, 35);
    glow.addColorStop(0, "#fffd99");
    glow.addColorStop(1, "#ffca4000");
    oval(g, 0, y, 35, 35, glow);
    g.save();
    g.translate(0, y);
    g.rotate(Math.sin(t * 1.5) * 0.1);
    polygon(
      g,
      "#ffeb77",
      Array.from({ length: 10 }, (_, i) => {
        const angle = (i * Math.PI) / 5,
          r = i % 2 ? 9 : 21;
        return { x: Math.sin(angle) * r, y: -Math.cos(angle) * r };
      }),
      "#b66426",
      2,
    );
    oval(g, -1, -2, 5, 5, "#fffde1");
    g.restore();
    return;
  }
  if (id === 0) {
    box(-0.39, -0.18, 0, 0.78, 0.36, 0.23, timber);
    for (let i = -2; i <= 2; i++) {
      const { x, y } = offset(i * 0.14, 0, 0.26);
      oval(g, x, y, 7, 6, "#448531");
      oval(g, x, y - 5, 5, 5, i % 2 ? "#ff6453" : "#fffddd");
      oval(g, x, y - 6, 2, 2, "#ffbd21");
    }
  } else if (id === 1) {
    box(-0.13, -0.13, 0, 0.26, 0.26, 0.18, stone);
    box(-0.055, -0.055, 0.17, 0.11, 0.11, 0.65, timber);
    box(-0.16, -0.16, 0.8, 0.32, 0.32, 0.08, dark);
    box(-0.11, -0.11, 0.88, 0.22, 0.22, 0.34, [
      "#fffdd9",
      "#ffef80",
      "#ffba32",
    ]);
    roof(0, 0, 1.26, 0.45, 0.45, 0.15);
  } else {
    tree(g, 0);
    for (const [x, y] of [
      [-14, -45],
      [7, -49],
      [16, -34],
      [-4, -31],
      [-6, -62],
    ]) {
      oval(g, x, y, 4, 4, "#d6371e");
      oval(g, x - 1, y - 1, 2, 2, "#ff8654");
    }
  }
}

export function mailbox(g, ready = false, t = 0) {
  const { box, face } = model(g);
  oval(g, 4, 0, 21, 8, "#38572448");
  box(-0.17, -0.17, 0, 0.34, 0.34, 0.13, stone);
  box(-0.072, -0.072, 0.1, 0.144, 0.144, 0.55, timber);
  box(-0.26, -0.38, 0.55, 0.52, 0.76, 0.075, dark);
  box(-0.24, -0.35, 0.62, 0.48, 0.7, 0.37, red);
  box(-0.18, -0.35, 0.99, 0.36, 0.7, 0.075, red);
  box(-0.11, -0.35, 1.065, 0.22, 0.7, 0.038, red);
  box(-0.2, 0.35, 0.64, 0.4, 0.02, 0.3, cream);
  face("#cd8051", [-0.2, 0.375, 0.93], [0, 0.375, 0.72], [0.2, 0.375, 0.93]);
  face("#fffde7", [-0.2, 0.38, 0.94], [0, 0.38, 0.78], [0.2, 0.38, 0.94]);
  box(0.247, 0.055, 0.76, 0.055, 0.064, ready ? 0.65 : 0.1, slate);
  if (ready) {
    const wave = 0.04 * Math.sin(t * 4);
    face(
      "#ffcd33",
      [0.3, 0.1, 1.41],
      [0.3, -0.34, 1.41 + wave],
      [0.3, -0.34, 1.2 + wave],
      [0.3, 0.1, 1.2],
    );
  } else box(0.25, -0.23, 0.78, 0.05, 0.3, 0.045, hay);
}
export function boulder(g) {
  const { rock } = model(g);
  const colors = ["#e4e4d6", "#b9c8bd", "#89989d", "#556776"];
  oval(g, 4, 1, 29, 11, "#36562252");
  rock(0, -0.11, 0, 0.36, 0.31, 0.52, colors);
  rock(-0.16, 0.22, 0, 0.22, 0.16, 0.26, colors);
  rock(0.3, 0.08, 0, 0.15, 0.15, 0.21, colors);
}
export function structure(g, id, rotated = false, t = 0, running = false) {
  if (id === 4 || id === 5) return animalHome(g, id === 4);
  const { box, roof } = model(g);
  if (id === 0) {
    box(-0.5, -0.5, 0, 1, 1, 0.022, stone);
    for (let a = 0; a < 3; a++)
      for (let b = 0; b < 2; b++)
        box(
          -0.49 + a / 3,
          -0.49 + b * 0.5,
          0.022,
          0.31,
          0.47,
          0.037,
          (a + b) % 2 ? stone : ["#cec5aa", "#8d8168", "#a59d87"],
        );
    return;
  }
  oval(g, 4, 1, 26, 9, "#36562252");
  if (id === 1) {
    rails(g, rotated, [false, false, false, false]);
  } else if (id === 2) {
    box(-0.36, -0.34, 0, 0.72, 0.68, 0.33, stone);
    box(-0.4, -0.38, 0.33, 0.8, 0.76, 0.085, cream);
    box(-0.29, -0.27, 0.415, 0.58, 0.54, 0.01, [
      "#3796b6",
      "#548891",
      "#246280",
    ]);
    for (const x of [-0.38, 0.28])
      box(x, -0.055, 0.42, 0.1, 0.11, 0.66, timber);
    box(-0.44, -0.05, 0.8, 0.88, 0.1, 0.08, dark);
    box(-0.05, -0.02, 0.56, 0.025, 0.03, 0.26, timber);
    box(-0.12, -0.1, 0.46, 0.21, 0.2, 0.14, slate);
    roof(0, 0, 1.1, 1, 0.88, 0.33);
  } else {
    box(-0.37, -0.36, 0, 0.74, 0.72, 0.18, stone);
    box(-0.32, -0.31, 0.18, 0.64, 0.62, 0.9, cream);
    box(0.32, -0.15, 0.2, 0.04, 0.3, 0.51, dark);
    box(-0.36, -0.35, 1, 0.72, 0.7, 0.1, timber);
    roof(0, 0, 1.17, 0.97, 0.92, 0.45);
    g.save();
    g.translate(-14, -40);
    g.rotate(0.56 + t * (running ? 2 : 0.22));
    for (let i = 0; i < 4; i++) {
      g.rotate(Math.PI / 2);
      g.fillStyle = "#693e25";
      g.fillRect(-1.5, 0, 3, 26);
      g.fillStyle = "#fff3c8";
      g.fillRect(1, 7, 6, 19);
      g.fillStyle = "#d75537";
      g.fillRect(1, 22, 6, 4);
    }
    oval(g, 0, 0, 4, 4, "#bb6935");
    oval(g, 0, 0, 2, 2, "#ffce65");
    g.restore();
  }
}

function animalHome(g, coop) {
  const { box, roof, face } = model(g);
  oval(g, 3, 0, 38, 17, "#45512d40");
  if (coop) {
    for (const x of [-0.4, 0.24])
      for (const y of [-0.4, 0.12]) box(x, y, 0, 0.12, 0.12, 0.32, dark);
    box(-0.47, -0.45, 0.23, 0.92, 0.8, 0.09, cream);
    box(-0.42, -0.41, 0.32, 0.82, 0.72, 0.55, red);
    for (let k = 0; k < 5; k++)
      box(0.4, -0.39 + 0.15 * k, 0.34, 0.017, 0.025, 0.51, [
        "#ffac6f",
        "#fa7d43",
        "#c84629",
      ]);
    box(-0.36, 0.31, 0.32, 0.34, 0.04, 0.38, cream);
    box(-0.32, 0.36, 0.32, 0.26, 0.02, 0.33, ["#41281f", "#402421", "#201f21"]);
    face(
      "#c7884c",
      [-0.37, 0.38, 0.33],
      [-0.02, 0.38, 0.33],
      [-0.02, 0.84, 0],
      [-0.37, 0.84, 0],
    );
    for (let k = 0; k < 4; k++)
      box(-0.37, 0.41 + 0.12 * k, 0.31 - 0.083 * k, 0.36, 0.045, 0.04, timber);
    box(0.06, 0.32, 0.5, 0.22, 0.06, 0.22, cream);
    box(0.09, 0.38, 0.53, 0.16, 0.02, 0.16, slate);
    box(0.16, 0.4, 0.53, 0.022, 0.01, 0.16, cream);
    box(0.09, 0.4, 0.6, 0.16, 0.01, 0.02, cream);
    box(0.4, -0.3, 0.31, 0.24, 0.5, 0.19, timber);
    box(0.4, -0.3, 0.5, 0.24, 0.5, 0.04, hay);
    for (const x of [25, 30, 35])
      oval(g, x, -19 + (30 - x) * 0.5, 3.2, 4.1, cream[0]);
    roof(0, -0.06, 0.92, 1.16, 0.94, 0.39);
    box(-0.06, -0.12, 1.28, 0.12, 0.12, 0.11, cream);
    box(-0.09, -0.15, 1.39, 0.18, 0.18, 0.05, red);
  } else {
    box(-0.52, -0.41, 0, 1.04, 0.84, 0.09, stone);
    box(-0.47, -0.38, 0.09, 0.95, 0.08, 0.8, timber);
    for (const x of [-0.48, 0.38])
      for (const y of [-0.38, 0.27]) {
        box(x, y, 0.09, 0.11, 0.11, 0.87, timber);
        box(x - 0.018, y - 0.018, 0.12, 0.15, 0.15, 0.1, dark);
      }
    for (const y of [-0.22, 0.03]) {
      box(0.32, y, 0.1, 0.24, 0.24, 0.43, hay);
      box(0.31, y + 0.1, 0.1, 0.26, 0.04, 0.44, timber);
    }
    box(-0.39, -0.17, 0.1, 0.58, 0.49, 0.29, hay);
    for (const x of [-0.29, 0.04]) box(x, -0.18, 0.1, 0.05, 0.51, 0.3, timber);
    box(-0.53, 0.29, 0.78, 1.07, 0.12, 0.13, dark);
    box(-0.15, 0.42, 0.73, 0.32, 0.06, 0.2, cream);
    box(-0.08, 0.49, 0.78, 0.18, 0.03, 0.12, hay);
    box(-0.59, -0.42, 0.91, 1.18, 0.91, 0.12, slate);
    face(
      "#316569",
      [-0.63, -0.5, 1],
      [-0.63, 0.55, 1],
      [0.63, 0.55, 1],
      [0.63, -0.5, 1],
    );
    for (let k = 0; k < 8; k++) {
      const x = -0.64 + k * 0.16;
      face(
        k % 2 ? "#448488" : "#488f8c",
        [x, 0.57, 1],
        [x + 0.16, 0.57, 1],
        [x + 0.16, 0, 1.39],
        [x, 0, 1.39],
      );
      face(
        "#326368",
        [x, -0.57, 1],
        [x + 0.16, -0.57, 1],
        [x + 0.16, 0, 1.39],
        [x, 0, 1.39],
      );
    }
    face("#245057", [0.64, -0.57, 1], [0.64, 0, 1.39], [0.64, 0.57, 1]);
    box(-0.67, -0.05, 1.38, 1.34, 0.1, 0.055, [
      "#8ed3bc",
      "#529f92",
      "#397e7a",
    ]);
    box(-0.66, 0.5, 0.96, 1.32, 0.08, 0.07, cream);
    box(-0.25, 0.48, 0, 0.82, 0.24, 0.24, timber);
    box(-0.2, 0.51, 0.24, 0.72, 0.18, 0.018, ["#6ec9d8", "#3993aa", "#3a738f"]);
  }
}
export function rails(g, rotated, neighbors, gate) {
  const { box, face } = model(g);
  const [west, east, north, south] = neighbors;
  const horizontal = west || east,
    vertical = north || south;
  const turn =
    (vertical && !horizontal) || (vertical === horizontal && rotated);
  const post = (x, y) => {
    box(x - 0.062, y - 0.062, 0, 0.124, 0.124, 0.55, timber);
    box(x - 0.074, y - 0.074, 0.55, 0.148, 0.148, 0.062, gate ? hay : cream);
  };
  const bar = (r, start, len, z, paint = timber) => {
    box(
      r ? -0.04 : start,
      r ? start : -0.04,
      z,
      r ? 0.08 : len,
      r ? len : 0.08,
      0.082,
      paint,
    );
  };
  oval(g, 3, 0, 19, 6, "#36562245");
  if (gate) {
    const pt = (n, z) => (turn ? [0, n, z] : [n, 0, z]);
    for (const n of [-0.45, 0.45]) post(turn ? 0 : n, turn ? n : 0);
    const paint = ["#ffcb83", "#b64c29", "#953a26"];
    if (gate === "open") {
      for (const z of [0.15, 0.42])
        box(
          turn ? 0 : -0.48,
          turn ? -0.48 : 0,
          z,
          turn ? 0.83 : 0.08,
          turn ? 0.08 : 0.83,
          0.085,
          paint,
        );
    } else {
      for (const z of [0.12, 0.43]) bar(turn, -0.41, 0.82, z, paint);
      for (const n of [-1, 1])
        face(
          "#fff1be",
          pt(-0.38 * n, 0.12),
          pt(-0.38 * n, 0.21),
          pt(0.38 * n, 0.51),
          pt(0.38 * n, 0.42),
        );
      box(-0.07, -0.07, 0.44, 0.14, 0.14, 0.1, hay);
    }
    return;
  }
  for (const z of [0.14, 0.37]) {
    if (horizontal && vertical) {
      if (west) bar(false, -0.5, 0.5, z);
      if (east) bar(false, 0, 0.5, z);
      if (north) bar(true, -0.5, 0.5, z);
      if (south) bar(true, 0, 0.5, z);
    } else bar(turn, -0.5, 1, z);
  }
  post(0, 0);
  if (!(horizontal && vertical)) {
    if (!(turn ? north : west)) post(turn ? 0 : -0.45, turn ? -0.45 : 0);
    if (!(turn ? south : east)) post(turn ? 0 : 0.45, turn ? 0.45 : 0);
  }
}
