import {
  GOLD_MINE,
  STONE_MINE,
  IRON_MINE,
  BANK,
  STONE_YARD,
  LOG_YARD,
} from "./sites.js";
import { animalArt } from "./animalart.js";
import { model, oval } from "./models.js";
import { offset } from "./world.js";
import { boundsOf, stageOf } from "./footprints.js";
import { productIcon } from "./villageart.js";
import { recipes } from "./catalog.js";
import {
  yardInset,
  drawBehind,
  drawYard,
  drawTower,
  towerHub,
} from "./workshopart.js";

const stone = ["#dfd5ba", "#ac9e87", "#7c746b"],
  oak = ["#d29154", "#996139", "#73402e"],
  cream = ["#fff7d5", "#fce6b9", "#dbc29a"],
  brass = ["#fff1a0", "#edac43", "#b67028"];
const roofs = [
  ["#da7550", "#a04234", "#742d2e"],
  ["#579e9b", "#30666b", "#234552"],
  ["#7390af", "#425b7a", "#2e4059"],
  ["#bc7e9b", "#8d4861", "#6c354c"],
  ["#a0d6c9", "#6fafa6", "#407f81"],
];
const colors = {
  3: 0,
  4: 0,
  5: 1,
  11: 3,
  12: 2,
  13: 1,
  14: 3,
  16: 3,
  17: 0,
  18: 2,
  19: 0,
  20: 4,
  27: 1,
  39: 1,
  40: 2,
  41: 3,
  42: 0,
  43: 1,
  44: 2,
  45: 0,
  46: 2,
  47: 1,
  48: 0,
  49: 2,
  50: 0,
  51: 1,
  55: 0,
  58: 1,
  [BANK]: 2,
  69: 2,
  70: 1,
  72: 0,
  73: 4,
  74: 2,
  75: 3,
  76: 0,
  77: 3,
  78: 0,
  79: 1,
  80: 4,
  81: 0,
  93: 3,
};
export function buildingOrigin(parts) {
  const { left, right, top, bottom } = boundsOf(parts);
  return offset((left + right) / 2, (top + bottom) / 2);
}
export function dimensions(p) {
  const { width: w, height: d } = boundsOf(p.wings);
  const tier = stageOf(p.rank || 1);
  return {
    w,
    d,
    tier,
    wall: 0.84 + Math.min(w + d - 2, 2) * 0.13 + tier * 0.19,
    peak: 0.39 + d * 0.1 + tier * 0.06,
  };
}
// The whole structure shares a single foundation, continuous walls and one ridge.
export function drawEstate(g, id, shape) {
  const { w, d, tier, wall, peak } = shape;
  const { box, face, roof } = model(g);
  const glass = id === 20,
    stable = [4, 5, 40, 41, 42, 43, 44].includes(id),
    depot = id >= 45 && id <= 48;
  const color = roofs[colors[id] ?? 1],
    trim = tier >= 2 ? brass : cream;
  const inset = yardInset(id, w, d),
    half = (w - inset) / 2 - 0.14,
    side = (d - inset) / 2 - 0.15,
    e = wall + 0.15;
  const plaster = glass
    ? ["#a7e2e4", "#609b9b", "#477c86"]
    : stable
      ? ["#f6b36a", "#be6844", "#95452e"]
      : depot
        ? ["#f1c18a", "#bf875a", "#96613f"]
        : ["#ffe3af", "#ebb880", "#c18c60"];
  face(
    "#31282740",
    [-w / 2, -d / 2, 0],
    [w / 2, -d / 2, 0],
    [w / 2 + 0.34, d / 2 - 0.02, 0],
    [-w / 2 + 0.3, d / 2 + 0.08, 0],
  );
  box(-w / 2 + 0.025, -d / 2 + 0.025, 0, w - 0.05, d - 0.05, 0.12, stone);
  if ([GOLD_MINE, STONE_MINE, IRON_MINE].includes(id)) {
    const ore =
      id === GOLD_MINE
        ? brass
        : id === IRON_MINE
          ? ["#f0a070", "#c4623f", "#86402f"]
          : cream;
    const rock = ["#939299", "#706e7a", "#504f5c"];
    const portal = side - 0.63;
    // Sloped rock faces behind a braced tunnel and short haul track.
    for (let n = 0; n < w * 2; n++) {
      const x = -half + (n * half) / w,
        span = half / w,
        z = wall + 0.54 - Math.abs(x + span / 2) * 0.52 + (n % 2) * 0.14;
      const y = portal + (n === 0 || n === w * 2 - 1 ? 0.25 : 0);
      box(x, -side, 0.12, span, y + side, 0.5, rock);
      face(
        rock[0],
        [x, -side, 0.62],
        [x + span, -side, 0.62],
        [x + span - 0.05, y - 0.33, z],
        [x + 0.05, y - 0.33, z + 0.12],
      );
      face(
        rock[1],
        [x, y, 0.62],
        [x + span, y, 0.62],
        [x + span - 0.05, y - 0.33, z],
        [x + 0.05, y - 0.33, z + 0.12],
      );
      face(
        rock[2],
        [x + span, y, 0.62],
        [x + span, -side, 0.62],
        [x + span - 0.05, y - 0.33, z],
      );
      box(x + 0.07, y - 0.29, z - 0.18, 0.14, 0.14, 0.12, ore);
    }
    box(-0.44, portal, 0.12, 0.88, 0.04, 0.92, [
      "#342627",
      "#251f26",
      "#453434",
    ]);
    for (const x of [-0.49, 0.36]) box(x, portal, 0.12, 0.13, 0.14, 0.97, oak);
    box(-0.58, portal - 0.03, 1.02, 1.16, 0.22, 0.15, oak);
    box(-0.19, portal + 0.19, 1.04, 0.38, 0.03, 0.13, ore);
    for (const x of [-0.2, 0.16])
      box(x, portal + 0.03, 0.12, 0.045, 0.65, 0.04, rock);
    for (const x of [-0.2, 0.13])
      box(x, portal + 0.43, 0.15, 0.1, 0.13, 0.13, rock);
    box(-0.26, portal + 0.24, 0.25, 0.52, 0.35, 0.24, oak);
    for (const x of [-0.18, -0.03, 0.1])
      box(x, portal + 0.3, 0.49, 0.13, 0.18, x === -0.03 ? 0.2 : 0.12, ore);
    return;
  }
  if (id === LOG_YARD || id === STONE_YARD) {
    const logs = id === LOG_YARD;
    for (let x = 0; x < w; x++)
      for (let y = 0; y < d; y++) {
        const u = x - w / 2 + 0.09,
          v = y - d / 2 + 0.1;
        for (let n = 0; n < 3 + tier; n++) {
          if (logs) {
            box(
              u,
              v + n * 0.055,
              0.12 + n * 0.19,
              0.84,
              0.8 - n * 0.11,
              0.18,
              oak,
            );
            for (let j = 0; j < 4 - n * 0.5; j++)
              box(
                u + 0.84,
                v + 0.03 + n * 0.055 + j * 0.18,
                0.14 + n * 0.19,
                0.015,
                0.135,
                0.135,
                cream,
              );
          } else
            for (let k = 0; k < 2; k++)
              box(
                u + k * 0.43,
                v,
                0.12 + n * 0.205,
                0.405,
                0.81,
                0.19,
                n % 2 ? stone : ["#bec5cb", "#8896a2", "#596774"],
              );
        }
      }
    for (const x of [-half, half - 0.09])
      for (const y of [-side, side])
        box(x, y, 0.12, 0.1, 0.09, 0.74 + tier * 0.19, oak);
    box(-half, side + 0.04, 0.33, 2 * half, 0.05, 0.1, oak);
    return;
  }
  if (id === 53) {
    for (let n = 0; n < w; n++)
      for (let k = 0; k < d; k++) {
        const x = n - w / 2 + 0.06,
          y = k - d / 2 + 0.06;
        box(x + 0.34, y + 0.28, 0.1, 0.18, 0.18, 0.44, stone);
        face(
          "#233e68",
          [x, y, 0.68],
          [x + 0.92, y, 0.68],
          [x + 0.92, y + 0.9, 0.27],
          [x, y + 0.9, 0.27],
        );
        for (let a = 0; a < 3; a++)
          for (let b = 0; b < 3; b++) {
            const u = x + a * 0.3 + 0.03,
              v = y + b * 0.3 + 0.025,
              z = 0.67 - b * 0.136;
            face(
              (a + b) % 2 ? "#457fa1" : "#5199b5",
              [u, v, z],
              [u + 0.27, v, z],
              [u + 0.27, v + 0.26, z - 0.118],
              [u, v + 0.26, z - 0.118],
            );
          }
      }
    return;
  }
  if (id === 58) {
    for (const x of [-half + 0.1, half - 0.2])
      for (const y of [-side + 0.1, side - 0.2])
        box(x, y, 0.12, 0.1, 0.1, 1.04, cream);
    box(-half, -side, 1.14, half * 2, side * 2, 0.09, oak);
    roof(0, 0, 1.3, w - 0.04, d - 0.04, 0.65);
    return;
  }
  if (id === 3) return drawTower(g, shape);
  drawBehind(g, id, shape);
  g.save();
  const corner = offset(-inset / 2, -inset / 2);
  g.translate(corner.x, corner.y);
  box(-half, -side, 0.12, half * 2, side * 2, wall, plaster);
  const post = glass ? cream : oak;
  for (let n = 0; n <= w; n++)
    box(
      -half - 0.035 + (n * 2 * half) / w,
      side - 0.025,
      0.12,
      0.07,
      0.065,
      wall,
      post,
    );
  for (let n = 0; n <= d; n++)
    box(
      half - 0.025,
      -side - 0.035 + (n * 2 * side) / d,
      0.12,
      0.065,
      0.07,
      wall,
      post,
    );
  box(
    -half - 0.04,
    -side - 0.04,
    wall + 0.04,
    2 * half + 0.08,
    2 * side + 0.08,
    0.09,
    post,
  );
  const pane = ["#e1faff", "#8bc7cc", "#477487"];
  const window = (u, v, right = false) => {
    const block = (x, h, length, height, material) =>
      right
        ? box(u + h * 0.003, v + x, h, 0.06, length, height, material)
        : box(u + x, v, h, length, 0.06, height, material);
    block(-0.23, 0.34, 0.46, 0.48, cream);
    block(-0.194, 0.382, 0.388, 0.396, pane);
    block(-0.018, 0.36, 0.036, 0.44, post);
    block(-0.21, 0.54, 0.42, 0.036, post);
    block(-0.27, 0.3, 0.54, 0.07, tier ? brass : oak);
  };
  const gate = stable || depot;
  const door = w % 2 === 0 ? -half / w : 0;
  for (let n = 0; n < w; n++) {
    const u = -half + ((n + 0.5) * 2 * half) / w;
    if (Math.abs(u - door) < 0.02) continue;
    window(u, side + 0.012);
    if (id === 27 || (tier && !gate && !glass)) {
      box(u - 0.25, side + 0.075, 0.24, 0.5, 0.12, 0.105, oak);
      for (let k = 0; k < 4; k++) {
        const bud = offset(u - 0.18 + k * 0.12, side + 0.14, 0.36);
        oval(g, bud.x, bud.y, 4, 3, "#527a3e");
        oval(g, bud.x, bud.y - 3, 2.3, 2.3, k % 2 ? "#ffe390" : "#ff7582");
      }
    }
  }
  for (let n = 0; n < d; n++)
    window(half + 0.012, -side + ((n + 0.5) * 2 * side) / d, true);
  const span = gate ? 0.31 : 0.23;
  box(
    door - span - 0.04,
    side + 0.018,
    0.12,
    span * 2 + 0.08,
    0.064,
    0.76,
    cream,
  );
  box(door - span, side + 0.06, 0.12, span * 2, 0.03, 0.71, gate ? oak : color);
  if (gate) {
    for (const f of [-1, 1])
      face(
        "#ffeabc",
        [door + f * span, side + 0.1, 0.14],
        [door + f * span, side + 0.1, 0.21],
        [door - f * span, side + 0.1, 0.81],
        [door - f * span, side + 0.1, 0.74],
      );
    box(door - 0.02, side + 0.09, 0.12, 0.04, 0.02, 0.71, cream);
  } else {
    box(door - 0.125, side + 0.087, 0.52, 0.25, 0.02, 0.21, pane);
    box(door + 0.12, side + 0.1, 0.39, 0.045, 0.02, 0.05, brass);
  }
  box(
    door - span - 0.06,
    side + 0.06,
    0.06,
    span * 2 + 0.12,
    0.12,
    0.09,
    stone,
  );
  if (tier >= 1 || id === 19) {
    const a = door - span - 0.12;
    for (let n = 0; n < 6; n++) {
      const length = (span + 0.12) / 3;
      box(
        a + n * length,
        side,
        0.88,
        length,
        0.29,
        0.085,
        n % 2 ? cream : color,
      );
    }
  }
  if (tier >= 2) {
    box(-half - 0.04, side + 0.02, 1.02, 2 * half + 0.08, 0.065, 0.06, oak);
    for (let n = 0; n < w; n++) {
      const u = -half + ((n + 0.5) * 2 * half) / w;
      box(u - 0.19, side + 0.01, 1.12, 0.38, 0.04, 0.26, cream);
      box(u - 0.154, side + 0.051, 1.15, 0.308, 0.025, 0.2, pane);
      box(u - 0.019, side + 0.076, 1.15, 0.038, 0.018, 0.2, trim);
    }
    for (let n = 0; n < d; n++)
      box(
        half + 0.015,
        -side + ((n + 0.5) * 2 * side) / d - 0.13,
        1.01,
        0.05,
        0.26,
        0.21,
        pane,
      );
  }
  const a = -half - 0.11,
    b = -a,
    f = side + 0.12,
    h = e + peak;
  // Gable end and individually shaded standing seams.
  face(color[2], [b, -f, e], [b, f, e], [b, 0, h]);
  face(
    glass ? "#9fe5db" : color[0],
    [a, -f, e],
    [b, -f, e],
    [b, 0, h],
    [a, 0, h],
  );
  face(
    glass ? "#96cbc2" : color[1],
    [a, f, e],
    [b, f, e],
    [b, 0, h],
    [a, 0, h],
  );
  for (let n = 0; n <= w * 4; n++) {
    const x = a + (n * (b - a - 0.025)) / (w * 4);
    face(
      glass ? "#e3ffef" : "#ffffff2e",
      [x, f, e],
      [x + 0.024, f, e],
      [x + 0.024, 0, h],
      [x, 0, h],
    );
  }
  if (tier >= 1 || glass)
    for (let n = 1; n <= d; n++) {
      const y = (n * f) / (d + 1),
        z = h - (peak * y) / f;
      face(
        glass ? "#e3ffef" : "#381b272b",
        [a, y, z],
        [b, y, z],
        [b, y + 0.024, z - 0.018],
        [a, y + 0.024, z - 0.018],
      );
    }
  box(a, f - 0.045, e - 0.07, b - a, 0.06, 0.074, trim);
  box(a, -0.045, h - 0.026, b - a, 0.09, 0.07, tier ? brass : color);
  for (const k of [-1, 1])
    face(
      trim[1],
      [b, 0, h + 0.025],
      [b, k * f, e + 0.025],
      [b, k * f, e - 0.05],
      [b, 0, h - 0.05],
    );
  if (tier === 3) {
    // A pair of dormer windows is set into the existing slope.
    for (const x of [-w * 0.27, w * 0.27]) {
      const y = f * 0.65,
        z = h - peak * 0.65;
      box(x - 0.21, y - 0.28, z - 0.07, 0.42, 0.28, 0.32, cream);
      box(x - 0.15, y, z + 0.015, 0.3, 0.03, 0.18, pane);
      box(x - 0.022, y + 0.03, z + 0.015, 0.044, 0.02, 0.18, brass);
      face(
        trim[1],
        [x - 0.28, y + 0.05, z + 0.24],
        [x + 0.28, y + 0.05, z + 0.24],
        [x, y + 0.05, z + 0.48],
      );
      face(
        color[2],
        [x + 0.28, y + 0.05, z + 0.24],
        [x + 0.28, y - 0.35, z + 0.24],
        [x, y - 0.35, z + 0.48],
        [x, y + 0.05, z + 0.48],
      );
      face(
        color[0],
        [x - 0.28, y + 0.05, z + 0.24],
        [x - 0.28, y - 0.35, z + 0.24],
        [x, y - 0.35, z + 0.48],
        [x, y + 0.05, z + 0.48],
      );
    }
  }
  if (!glass && [11, 12, 13, 14, 17, 18, 27, 50].includes(id)) {
    box(a + 0.19, -0.095, h - 0.13, 0.2, 0.2, 0.39, stone);
    box(a + 0.165, -0.12, h + 0.25, 0.25, 0.25, 0.08, oak);
  }
  if (tier >= 2) {
    box(-0.21, -0.19, h - 0.17, 0.42, 0.38, 0.59, cream);
    for (let n = 0; n < 3; n++)
      box(-0.155 + n * 0.112, 0.19, h + 0.07, 0.065, 0.022, 0.19, color);
    roof(0, 0, h + 0.46, 0.58, 0.52, 0.23);
    if (tier === 3) {
      box(-0.017, -0.017, h + 0.68, 0.035, 0.035, 0.47, brass);
      face("#fff0a3", [0, 0, h + 1.15], [0.51, 0, h + 1.03], [0, 0, h + 0.92]);
      for (const x of [a + 0.07, b - 0.12])
        box(x, -0.037, h + 0.04, 0.07, 0.074, 0.19, brass);
    }
  }
  if (id === BANK) {
    for (const x of [-half + 0.03, half - 0.17]) {
      box(x, side + 0.01, 0.12, 0.14, 0.12, wall, cream);
      for (const z of [0.13, e - 0.16])
        box(x - 0.03, side, z, 0.2, 0.16, 0.12, brass);
    }
    const badge = offset(b + 0.01, 0, e + peak * 0.36);
    g.save();
    g.translate(badge.x, badge.y);
    g.transform(0.55, -0.31, 0, 0.65, 0, 0);
    oval(g, 0, 0, 21, 21, "#493022");
    oval(g, 0, 0, 18, 18, "#ffdc64");
    oval(g, 0, 0, 13, 13, "#dd8e2e");
    g.fillStyle = "#fff3ae";
    g.fillRect(-5, -5, 10, 10);
    g.restore();
  }
  if (stable || recipes[id]) {
    const badge = offset(b + 0.005, 0, e + peak * 0.36);
    g.save();
    g.translate(badge.x, badge.y);
    g.transform(0.55, -0.31, 0, 0.65, 0, 0);
    oval(g, 0, 0, 21, 21, "#643a2c");
    oval(g, 0, 0, 18, 18, "#ffe0a0");
    if (stable) {
      const kind = { 4: 0, 5: 1, 40: 3, 41: 5, 42: 6, 43: 7, 44: 8 }[id];
      const scale = kind === 0 ? 0.81 : 0.48;
      g.translate(0, 10);
      g.scale(scale, scale);
      animalArt(g, { id: 0, kind }, 0);
    } else {
      g.scale(0.75, 0.75);
      productIcon(g, recipes[id][0]);
    }
    g.restore();
  }
  g.restore();
  drawYard(g, id, shape);
}
export function millRotor(g, shape, t) {
  const pos = towerHub(shape);
  g.save();
  g.translate(pos.x, pos.y);
  g.scale(pos.scale, pos.scale);
  g.transform(0.88, -0.46, 0, 1, 0, 0);
  g.rotate(t);
  for (let k = 0; k < 4; k++) {
    g.rotate(Math.PI / 2);
    g.fillStyle = "#683b2a";
    g.fillRect(-2, -42, 4, 44);
    g.fillStyle = "#ffedc2";
    g.fillRect(1, -41, 10, 29);
    g.fillStyle = "#b17643";
    for (let n = 0; n < 4; n++) g.fillRect(1, -40 + n * 8, 10, 1.5);
  }
  oval(g, 0, 0, 6, 6, "#7b4934");
  oval(g, 0, 0, 3.4, 3.4, "#e5b855");
  g.restore();
}
