import { SEED_DEPOT } from "./catalog.js";
import { materialIcon, conveyorTile } from "./worksart.js";
import { CONVEYOR } from "./sites.js";
import { neighbors } from "./village.js";
import { model, oval, polygon, ornament } from "./models.js";
import { offset } from "./world.js";
import { boundsOf } from "./footprints.js";
import { fruitIcon } from "./cropart.js";
import { pantryIcon } from "./pantryart.js";
import { treeWith } from "./plantlist.js";
import {
  shirts,
  planks,
  VISITOR,
  outfit,
  hat,
  slung,
  carried,
  gesture,
  reach,
} from "./peopleart.js";

const wood = ["#efb676", "#aa6432", "#78402a"],
  ivory = ["#fff6d8", "#ffe6ac", "#c79562"],
  slate = ["#8b9ca6", "#556572", "#39424e"],
  gold = ["#fff3a2", "#edb441", "#b2672b"];
const roofs = ["#cd5737", "#23948b", "#e5a432", "#994869"];
function line(g, x, y, u, v, w, c) {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(u, v);
  g.strokeStyle = c;
  g.lineWidth = w;
  g.lineCap = "round";
  g.stroke();
}
function wheel(g, x, y, t, wind = false) {
  g.save();
  g.translate(x, y);
  g.rotate(t);
  if (!wind) {
    oval(g, 0, 0, 12, 12, "#653b26");
    oval(g, 0, 0, 9, 9, "#c38542");
  }
  for (let k = 0; k < 4; k++) {
    g.rotate(Math.PI / 2);
    line(g, 0, 0, 0, wind ? -22 : -10, 3, "#633625");
    if (wind) {
      g.fillStyle = "#fff3cb";
      g.fillRect(1, -22, 6, 15);
    }
  }
  oval(g, 0, 0, 4, 4, "#ffe1a2");
  g.restore();
}
export function productIcon(g, id) {
  if (id > 31) return pantryIcon(g, id) || fruitIcon(g, treeWith(id));
  if (id >= 18 && materialIcon(g, id)) return;
  const dye = [
    "#eee1ba",
    "#cc742d",
    "#ffb627",
    "#a8b041",
    "#cc3441",
    "#e04d32",
    "#6da5ba",
    "#b57840",
    "#547584",
    "#4391a8",
    "#ffc844",
    "#ebe1c8",
    "#cd9c67",
  ][id];
  oval(g, 0, 12, 18, 6, "#152d3744");
  if (id === 1) {
    oval(g, 0, 0, 20, 12, "#924921", -0.45);
    oval(g, 0, -2, 19, 10, "#efa945", -0.45);
    for (let x = -9; x <= 9; x += 9)
      line(g, x - 3, -6 - 0.4 * x, x + 1, 1 - 0.4 * x, 3, "#ffe48c");
  } else if (id === 2) {
    polygon(g, dye, [
      { x: -19, y: 3 },
      { x: 7, y: -15 },
      { x: 18, y: -7 },
      { x: 18, y: 9 },
      { x: -19, y: 14 },
    ]);
    line(g, -16, 2, 15, -6, 3, "#ffe576");
    for (const x of [-8, 2, 12]) oval(g, x, 6 - x * 0.1, 3, 3, "#cf7824");
  } else if (id === 5 || id === 10 || id === 12) {
    oval(g, 0, 1, 14, 17, dye);
    oval(g, -5, -5, 4, 6, "#fff7b999", 0.5);
    if (id === 5) oval(g, 5, -15, 9, 4, "#95cc48", -0.45);
  } else if (id === 9) {
    oval(g, 0, 0, 18, 9, dye, -0.42);
    oval(g, -14, 7, 7, 9, "#e98558");
    oval(g, 11, -6, 2, 2, "#172d3a");
  } else if (id === 7 || id === 8) {
    for (let i = 0; i < 3; i++) {
      line(g, -14, 2 + i * 6, 14, -9 + i * 6, 8, "#673e2c");
      line(g, -14, i * 6, 14, -11 + i * 6, 6, dye);
    }
    line(g, -3, -6, 1, 9, 3, "#ffd391");
  } else {
    g.fillStyle = dye;
    g.beginPath();
    g.roundRect(-12, -13, 24, 29, 6);
    g.fill();
    line(g, -10, -13, 10, -13, 5, "#ac6637");
    line(g, -7, -7, -7, 8, 3, "#ffffff88");
    g.fillStyle = "#fff3c5";
    g.fillRect(-11, -4, 22, 12);
    oval(g, 0, 2, 5, 5, id === 0 ? "#d6a444" : dye);
  }
}
// Slow wind-up, quick downstroke, then chip fragments at the point of impact.
function strike(g, action, phase, lift, sleeve) {
  const mine = action === "Mine" || action === "Prospect",
    chop = action === "Chop",
    hammer = ["Build", "Craft", "Tune"].includes(action);
  const angle = -1.73 * lift + (chop ? 0.27 : mine ? -0.06 : -0.25);
  const x = 14 - 7 * lift,
    y = -20 - 10 * lift;
  const dx = Math.cos(angle),
    dy = Math.sin(angle);
  for (const side of [-1, 1]) {
    const handX = x + side * 3 * dx,
      handY = y + side * 3 * dy;
    const elbowX = handX - 6,
      elbowY = handY + 5;
    line(g, 4 + side * 4, -20, elbowX, elbowY, 6.5, sleeve);
    line(g, elbowX, elbowY, handX, handY, 5, "#eea567");
  }
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  line(g, -8, 0, 21, 0, 4.5, "#633d24");
  line(g, -7, -0.5, 21, -0.5, 2.3, "#ffbc66");
  const points = mine
    ? [
        [15, -13],
        [21, -7],
        [23, 0],
        [21, 8],
        [15, 13],
        [18, 5],
        [18, -5],
      ]
    : chop
      ? [
          [17, -5],
          [22, -5],
          [25, 8],
          [18, 11],
          [13, 10],
          [17, 3],
        ]
      : hammer
        ? [
            [16, -9],
            [23, -9],
            [23, 9],
            [16, 9],
          ]
        : [
            [18, -8],
            [24, -8],
            [24, 7],
            [17, 7],
          ];
  polygon(
    g,
    "#99b0be",
    points.map(([x, y]) => ({ x, y })),
    "#303d48",
    1.6,
  );
  line(g, 20, -4, 21, 3, 1.6, "#f8fffc");
  for (const hand of [-3, 3]) oval(g, hand, 0, 3.2, 3.3, "#ffca8f");
  g.restore();
  if (phase < 0.32) {
    const t = phase / 0.32;
    for (let j = 0; j < 6; j++) {
      const u = 31 + (j - 2.5) * 8 * t,
        v = -12 - (51 + (j % 3) * 19) * t + 85 * t * t;
      oval(
        g,
        u,
        v,
        (1 - t) * 2.8,
        (1 - t) * 1.6,
        j % 2 ? "#fff4b4" : mine ? "#8395ae" : "#d59146",
        j + t * 6,
      );
    }
  }
}
export function person(g, a) {
  const c = neighbors[a.guest]?.[4] ?? shirts[a.k] ?? shirts[0];
  const worker = a.guest === undefined,
    loaded = worker && a.load > 0 && !a.transport && !a.working,
    pose = loaded || a.transport ? null : gesture(a);
  const stride = a.walking ? Math.sin(a.step) : 0;
  g.save();
  g.scale(a.face || 1, 1);
  if (!a.seated) oval(g, 0, 0, 14, 5, "#1d3d3455");
  if (a.seated) g.translate(1, 5);
  if (a.activity && !a.walking) g.rotate(0.055 * Math.sin(a.step * 0.4));
  for (const d of [-1, 1]) {
    const x = d * 4 + d * stride * 4 + (a.seated ? 6 : 0),
      y = -3 - Math.max(0, d * stride) * 3;
    line(g, d * 4, -15, x, y, 6, "#394354");
    line(g, x - 1, y, x + 3, y, 5, "#623a25");
  }
  const striking = a.working && a.job && a.swing != null;
  const lift = striking
    ? Math.sin(Math.PI * Math.max(0, (a.swing - 0.11) / 0.89) ** 1.65) ** 2
    : 0;
  g.translate(0, -Math.abs(stride) * 2);
  if (striking) {
    g.translate(0, -10);
    g.rotate(0.32 - lift * 0.45);
    g.translate(0, 10);
  }
  if (worker && !a.working && !loaded && !a.seated) slung(g, a.k);
  if (!striking) line(g, -6, -21, -9 + stride * 5, -12, 6, "#edac71");
  oval(g, 0, -18, 9, 11, c);
  line(g, -6, -13, 6, -13, 3, "#653823");
  if (worker) outfit(g, a.k);
  if (a.k === 3) oval(g, -8, -28 + stride, 6, 9, "#512f25", 0.5);
  const hand = a.working
    ? -7 * Math.sin(a.step)
    : a.activity
      ? -5 - 5 * Math.sin(a.step * 0.65)
      : stride * 4;
  const picking = a.working && a.job?.action === "Pick";
  const gathering = a.working && a.job?.action === "Harvest";
  if (!striking && !picking && !gathering && !loaded && !pose)
    line(g, 4, -22, 10, -14 + hand, 6, "#fac38a");
  if (a.working && a.job?.action === "Water") {
    g.save();
    g.translate(11, -13 + hand * 0.3);
    g.rotate(0.26);
    line(g, -4, -3, 4, -3, 10, "#3f9297");
    line(g, 2, 0, 13, -6, 3, "#84d2ce");
    for (let d = 0; d < 3; d++)
      oval(g, 14 + d * 2, -4 + ((a.step * 6 + d * 3) % 10), 1, 2, "#6ce6ff");
    g.restore();
  } else if (a.working && ["Breed", "Welcome"].includes(a.job?.action)) {
    const y = -14 + hand * 0.45;
    oval(g, 12, y, 9, 5, "#a75e30");
    oval(g, 12, y - 2, 8, 3, "#f0bf54");
    oval(g, 12, y - 4, 3, 4, "#fff5da");
    const lift = (a.step * 4) % 13;
    oval(g, 14, y - 14 - lift, 3, 5, "#e54254", -0.7);
    oval(g, 18, y - 14 - lift, 3, 5, "#e54254", 0.7);
  } else if (a.working && a.job?.action === "Plow") {
    const swing = Math.sin(a.step);
    line(g, 7, -20 + hand, 18 + 4 * swing, -9 + 9 * swing, 3, "#743719");
    line(
      g,
      14 + 4 * swing,
      -8 + 9 * swing,
      23 + 4 * swing,
      -9 + 9 * swing,
      5,
      "#b1c9c8",
    );
  } else if (picking || gathering) {
    const reach = 0.5 + 0.5 * Math.sin(a.step);
    const x = 10 + reach * 9,
      y = -14 + reach * (picking ? -19 : 12);
    line(g, 5, -20, x, y, 5, "#ffc18b");
    oval(g, x, y, 3, 3, "#ffc18b");
    for (const x of [-4, 1, 5])
      oval(g, x, -14, 3, 3, picking ? "#ea5130" : "#b2dd42");
    oval(g, 0, -10, 10, 5, "#a55a27");
    line(g, -9, -13, 9, -13, 3, "#ffd073");
  } else if (a.working && !striking) {
    oval(g, 11, -12 + hand, 6, 4, "#a65c27");
    line(g, 6, -15 + hand, 17, -15 + hand, 2, "#ffc86f");
  }
  oval(g, 0, -31, 10, 11, "#563325");
  oval(g, 3, -30, 8, 8, "#ffc18b");
  oval(g, 7, -31, 1.3, 1.8, "#192933");
  oval(g, 3.6, -27.6, 1.8, 1.1, "#f08f73");
  hat(g, worker ? a.k : VISITOR, c);
  if (loaded && a.kit) planks(g);
  else if (loaded) carried(g, a.cargoKind);
  else if (pose) reach(g, pose);
  if (
    a.activity &&
    !pose &&
    !a.walking &&
    !a.seated &&
    a.guest === undefined &&
    !a.chat
  ) {
    const y = -14 + hand;
    if (a.k === 0) {
      line(g, 10, y, 14, y - 9, 2, "#47792b");
      oval(g, 16, y - 9, 5, 2, "#aada4f", -0.4);
    } else if (a.k === 1) {
      line(g, 8, y + 4, 14, y - 11, 3, "#704227");
      line(g, 14, y - 11, 20, y - 9, 5, "#b8ced4");
    } else if (a.k === 2) {
      oval(g, 12, y, 5, 4, "#83838e");
      oval(g, 13, y - 2, 2, 1, "#ffd574");
    } else if (a.k === 3) {
      line(g, 9, y, 17, y + 3, 4, "#ff933f");
      oval(g, 8, y, 3, 2, "#a3ce43");
    } else if (a.k >= 4) {
      g.fillStyle = "#ffeabb";
      g.fillRect(7, y - 5, 12, 11);
      line(g, 9, y, 16, y, 1, "#956336");
      line(g, 9, y + 3, 13, y + 3, 1, "#956336");
    }
  }
  if (a.guest !== undefined) {
    if (a.guest === 0 || a.guest === 5) {
      for (const x of [-6, 0, 6])
        oval(g, x, -41 - (x === 0 ? 2 : 0), 6, 6, "#fff5db");
      line(g, -7, -36, 8, -36, 4, "#fff5db");
      g.strokeStyle = "#c67d3f";
      g.lineWidth = 2;
      g.beginPath();
      g.arc(11, -14, 6, Math.PI, Math.PI * 2);
      g.stroke();
      oval(g, 11, -11, 8, 5, "#a86030");
      line(g, 4, -14, 18, -14, 3, "#f4ba5c");
    } else if (a.guest === 2 || a.guest === 4) {
      oval(g, 0, -37, 16, 4, "#f3c975");
      for (const x of [-8, -4, 0])
        oval(g, x, -40, 3, 3, x === -4 ? "#fff8bc" : "#ed738e");
    } else if (a.guest === 1) {
      oval(g, 5, -25, 7, 4, "#8d4c2e");
      line(g, -5, -40, 5, -40, 3, "#dbaa6a");
    } else {
      oval(g, -8, -28, 6, 9, "#5b3727");
      oval(g, -8, -36, 3, 3, "#f9b6c9");
    }
  }
  if (!worker) line(g, -5, -24, 5, -23, 3, "#ffcd68");
  if (striking) {
    g.translate(0, -10);
    g.rotate(lift * 0.45 - 0.32);
    g.translate(0, 10);
    strike(g, a.job.action, a.swing, lift, c);
  }
  if (a.transport) {
    const wagon = a.transport === 3,
      crate = a.transport === 1;
    g.save();
    g.translate(crate ? 14 : 26, crate ? -14 : -9);
    if (!crate) {
      line(g, -21, -6, 11, -1, 3, "#7e4728");
      for (const x of wagon ? [-9, 9] : [6]) {
        oval(g, x, 4, 6, 6, "#542e1c");
        oval(g, x, 4, 4, 4, "#e0aa58");
        const angle = a.walking ? a.step * 1.7 : 0;
        line(
          g,
          x - 4 * Math.cos(angle),
          4 - 4 * Math.sin(angle),
          x + 4 * Math.cos(angle),
          4 + 4 * Math.sin(angle),
          1.8,
          "#8b5725",
        );
      }
    }
    const width = wagon ? 28 : 17;
    g.fillStyle = "#804125";
    g.fillRect(-width / 2, -13, width, 14);
    g.fillStyle = "#eca457";
    g.fillRect(-width / 2 + 1, -12, width - 2, 10);
    for (const d of [-1, 1])
      line(
        g,
        -d * (width / 2 - 2),
        -11,
        d * (width / 2 - 2),
        -3,
        1.6,
        "#995331",
      );
    if (wagon) {
      oval(g, -5, -14, 6, 4, "#f3d781");
      oval(g, 5, -14, 5, 3, "#eac07a");
    }
    g.restore();
  }
  g.restore();
}
// Poles and rails around a large building, sized to its footprint.
function frame(g, w, d) {
  const { box } = model(g);
  const x = w / 2 - 0.06,
    y = d / 2 - 0.06,
    h = 1.35;
  for (const v of [-y, y])
    for (let n = 0; n <= w; n++)
      box(-x + (n * 2 * x) / w - 0.03, v - 0.03, 0, 0.06, 0.06, h, wood);
  for (let n = 1; n < d; n++)
    box(x - 0.03, -y + (n * 2 * y) / d, 0, 0.06, 0.06, h, wood);
  for (const z of [0.5, 1.1]) {
    box(-x - 0.05, y - 0.02, z, 2 * x + 0.1, 0.05, 0.06, wood);
    box(x - 0.02, -y - 0.05, z, 0.05, 2 * y + 0.1, 0.06, wood);
  }
}
export function scaffold(g, t, p, now, staffed = false) {
  const { box } = model(g);
  const { width, height } = boundsOf(p.wings);
  const large = width * height > 1;
  if (large) frame(g, width, height);
  else {
    for (const x of [-0.44, 0.36])
      for (const y of [-0.39, 0.31]) box(x, y, 0, 0.08, 0.08, 0.95, wood);
    for (const z of [0.16, 0.54, 0.84])
      box(-0.5, -0.43, z, 1, 0.88, 0.06, wood);
  }
  if (large) g.translate(0, -28);
  if (!staffed) {
    const a = Math.sin(t * 9);
    line(g, 11, -33, 13 + 10 * a, -55, 5, "#7e4b29");
    line(g, 5 + 10 * a, -54, 21 + 10 * a, -56, 8, "#465367");
  }
  g.fillStyle = "#163634";
  g.fillRect(-24, -80, 48, 10);
  g.fillStyle = "#ffc857";
  g.fillRect(
    -22,
    -78,
    44 * Math.min(1, Math.max(0, 1 - (p.until - now) / (p.until - p.started))),
    6,
  );
  g.textAlign = "center";
  g.font = "bold 12px system-ui";
  g.fillStyle = "#133a34";
  g.fillText(Math.max(0, Math.ceil((p.until - now) / 1000)) + "s", 0, -83);
  if (large) g.translate(0, 28);
}
export function chimneySmoke(g, t) {
  for (let j = 0; j < 3; j++) {
    const k = (t * 0.38 + j / 3) % 1;
    oval(g, 21 + 9 * k, -78 - 24 * k, 4 + k * 3, 4 + k * 4, "#fffbe7a0");
  }
}
export function facility(g, id, t, p = {}, season = 0) {
  if (id === CONVEYOR) return conveyorTile(g);
  const { box, face } = model(g);
  const live = !!p.queue?.length;
  const color = roofs[p.color ?? id % 4];
  oval(g, 4, 1, 32, 12, "#344c3540");
  if (id === 63) {
    box(-0.36, -0.34, 0, 0.72, 0.68, 0.16, slate);
    box(-0.22, -0.22, 0.16, 0.44, 0.44, 0.28, [
      "#81d1d9",
      "#287588",
      "#194e65",
    ]);
    box(-0.08, -0.08, 0.44, 0.16, 0.16, 0.46, ivory);
    oval(g, 0, -48, 13, 6, "#344e60");
    const angle = p.running ? t * 2.1 : 0.3;
    for (const sign of [-1, 1]) {
      const dx = sign * Math.cos(angle),
        dy = sign * Math.sin(angle);
      g.beginPath();
      g.moveTo(0, -48);
      g.lineTo(21 * dx, -48 + 10 * dy);
      g.strokeStyle = "#ecb151";
      g.lineWidth = 5;
      g.stroke();
      oval(g, 21 * dx, -48 + 10 * dy, 5, 3, "#244d5d");
      if (p.running)
        for (let j = 0; j < 10; j++) {
          const v = (t * 1.4 + j / 10) % 1;
          oval(
            g,
            (21 + 40 * v) * dx,
            -48 + (10 + 20 * v) * dy + 48 * v * v - 17 * Math.sin(Math.PI * v),
            1.9,
            2.7,
            "#c5faff",
          );
        }
    }
    oval(g, 0, -51, 7, 4, p.running ? "#75efce" : "#ecc065");
    return;
  }
  if (id >= 45) {
    const roof =
      p.color === undefined
        ? [
            "#bf593d",
            "#317972",
            "#69b3c9",
            "#d9943c",
            "#425f89",
            "#af4730",
            "#3d896e",
            "#db8241",
            "#4877a5",
            "#3f776c",
            "#d05a3f",
            "#844c25",
            "#327995",
            "#529d93",
            "#569bcb",
            "#308dae",
            "#499991",
            "#96624b",
          ][id - 45]
        : color;
    const ice = ["#cdf9fc", "#a5d7e6", "#5b93ad"];
    box(-0.42, -0.37, 0, 0.84, 0.74, 0.1, slate);
    if (id === 59 || id === 60) {
      const h = id === 59 ? 1.05 : 0.18;
      if (id === 59)
        for (const x of [-0.26, 0.19])
          for (const y of [-0.23, 0.17]) box(x, y, 0.08, 0.09, 0.09, h, wood);
      box(-0.35, -0.33, h, 0.7, 0.66, 0.52, ice);
      for (const n of [0, 0.42])
        box(-0.37, -0.35, h + n, 0.74, 0.7, 0.06, slate);
      box(-0.28, -0.27, h + 0.52, 0.56, 0.54, 0.02, [
        "#469abb",
        "#64c7df",
        "#387486",
      ]);
      if (id === 59) box(-0.39, -0.37, h + 0.54, 0.78, 0.74, 0.1, ivory);
      return;
    }
    if (id === 61 || id === 62) {
      box(-0.34, -0.32, 0.08, 0.68, 0.64, 0.5, id === 61 ? ice : gold);
      for (const x of [-0.24, 0, 0.19])
        box(x, 0.32, 0.17, 0.08, 0.04, 0.26, slate);
      box(-0.38, -0.36, 0.59, 0.76, 0.72, 0.09, slate);
      if (id === 62) box(0.17, -0.2, 0.64, 0.11, 0.11, 0.42, wood);
      else
        for (const x of [-0.28, 0.05])
          box(x, -0.15, 0.68, 0.22, 0.3, 0.32, ice);
      return;
    }
    if (id === 52 || id === 56) {
      const turbine = id === 52;
      box(-0.08, -0.08, 0.1, 0.16, 0.16, 1.4, turbine ? ivory : wood);
      if (turbine) {
        g.save();
        g.translate(0, -58);
        g.rotate(t * 1.6);
        for (let n = 0; n < 3; n++) {
          g.rotate((Math.PI * 2) / 3);
          line(g, 0, 0, 22, 0, 5, "#fff1d3");
          line(g, 20, 0, 25, 0, 4, roof);
        }
        oval(g, 0, 0, 5, 5, "#a45738");
        oval(g, 0, -1, 3, 3, "#ffd992");
        g.restore();
      } else {
        for (const h of [0.95, 1.32]) {
          box(-0.33, -0.05, h, 0.66, 0.1, 0.08, wood);
          for (const u of [-0.28, 0.21])
            box(u, -0.04, h + 0.08, 0.07, 0.08, 0.1, gold);
        }
      }
      return;
    }
    if (id === 53) {
      box(-0.06, -0.06, 0.1, 0.12, 0.12, 0.44, slate);
      for (let x = -2; x < 2; x++)
        for (let y = -1; y < 2; y++) {
          const a = x * 0.23,
            b = y * 0.23 - 0.1,
            h = 0.48 - b * 0.64;
          face(
            (x + y) % 2 ? "#3b618a" : "#457dac",
            [a, b, h],
            [a + 0.22, b, h],
            [a + 0.22, b + 0.215, h - 0.14],
            [a, b + 0.215, h - 0.14],
          );
        }
      return;
    }
    if (id === 58) {
      box(-0.28, -0.25, 0.1, 0.56, 0.5, 0.17, ice);
      box(-0.06, -0.06, 0.27, 0.12, 0.12, 0.4, ivory);
      oval(g, 0, -25, 11, 4, "#8fe3ed");
      oval(g, 0, -29, 3, 6, "#d3f9ff");
      for (const x of [-0.4, 0.3]) box(x, -0.24, 0.12, 0.1, 0.48, 0.15, wood);
      return;
    }
    if (id === 57) {
      box(-0.25, -0.25, 0.1, 0.5, 0.5, 0.43, ice);
      box(-0.3, -0.3, 0.5, 0.6, 0.6, 0.08, slate);
      box(-0.07, -0.07, 0.58, 0.14, 0.14, 0.26, wood);
      box(-0.07, 0, 0.75, 0.14, 0.5, 0.11, gold);
      return;
    }
    const h = id === 45 ? 1.16 : id === 48 ? 0.54 : 0.75;
    box(
      -0.38,
      -0.31,
      0.1,
      0.76,
      0.62,
      h - 0.1,
      id === 47 ? ice : id === 54 ? slate : id < 49 ? wood : ivory,
    );
    box(-0.3, 0.31, 0.11, 0.27, 0.04, 0.44, wood);
    box(0.085, 0.31, 0.28, 0.2, 0.04, 0.2, id === 54 ? gold : slate);
    face(
      roof,
      [-0.46, 0.41, h],
      [0.46, 0.41, h],
      [0.46, 0, h + 0.36],
      [-0.46, 0, h + 0.36],
    );
    face("#743e26", [0.46, 0.41, h], [0.46, -0.41, h], [0.46, 0, h + 0.36]);
    box(-0.46, 0.38, h - 0.04, 0.92, 0.04, 0.08, ivory);
    if (id === 50 || id === 51)
      box(0.18, -0.2, h, 0.14, 0.14, 0.5, id === 50 ? wood : slate);
    if (id === 49 || id === 55) {
      box(-0.08, -0.05, h + 0.35, 0.045, 0.045, 0.42, wood);
      face(
        id === 49 ? "#ffce64" : "#e85c39",
        [-0.04, 0, h + 0.77],
        [0.31, 0, h + 0.76],
        [0.22, 0, h + 0.62],
        [-0.04, 0, h + 0.58],
      );
    }
    if (id === 45 || id === 48 || id === 46 || id === 55) {
      for (const x of [0.04, 0.25])
        box(x, 0.36, 0.03, 0.2, 0.18, 0.21, id === 46 ? wood : gold);
      box(0.13, 0.36, 0.24, 0.2, 0.18, 0.2, id === 55 ? ivory : gold);
    }
    if (id === 47) {
      for (let n = 0; n < 3; n++) {
        const a = (n * Math.PI) / 3;
        line(
          g,
          -9 - 6 * Math.cos(a),
          -26 - 6 * Math.sin(a),
          -9 + 6 * Math.cos(a),
          -26 + 6 * Math.sin(a),
          2,
          "#fff",
        );
      }
    }
    if (id === 54)
      for (let n = 0; n < 3; n++)
        box(-0.25 + n * 0.16, 0.38, 0.2, 0.11, 0.07, 0.32, gold);
    return;
  }
  if (id >= 40) {
    if (id === 43) {
      box(-0.27, -0.27, 0, 0.54, 0.54, 0.2, wood);
      for (let n = 0; n < 4; n++)
        box(
          -0.31,
          -0.31,
          0.2 + n * 0.17,
          0.62,
          0.62,
          0.15,
          n % 2 ? gold : ivory,
        );
      box(-0.39, -0.39, 0.9, 0.78, 0.78, 0.11, slate);
      box(-0.15, 0.31, 0.34, 0.28, 0.1, 0.08, wood);
      return;
    }
    const roof = ["#41899b", "#b6563d", "#995254", "#f3c050", "#316a62"][
      id - 40
    ];
    const h = id === 44 ? 1.16 : id === 41 ? 0.62 : 0.82;
    box(-0.38, -0.35, 0, 0.76, 0.65, h, wood);
    box(-0.21, 0.3, 0, 0.38, 0.03, h * 0.76, ["#402619", "#402619", "#271b20"]);
    face(
      roof,
      [-0.5, 0.42, h],
      [0.5, 0.42, h],
      [0.5, 0, h + 0.36],
      [-0.5, 0, h + 0.36],
    );
    face("#783e28", [0.5, 0.42, h], [0.5, -0.42, h], [0.5, 0, h + 0.36]);
    box(-0.5, 0.39, h - 0.03, 1, 0.055, 0.09, ivory);
    if (id === 40 || id === 42) {
      oval(g, -7, 5, 25, 10, id === 40 ? "#479db7" : "#90533b");
      oval(g, -8, 5, 20, 7, id === 40 ? "#7cdadf" : "#b98059");
      oval(g, -15, 3, 7, 1, "#ffffff77");
    } else {
      box(0.13, 0.34, 0.04, 0.24, 0.18, 0.25, gold);
      box(0.18, 0.33, 0.26, 0.15, 0.18, 0.17, ivory);
    }
    return;
  }
  if (id === SEED_DEPOT) {
    box(-0.45, -0.36, 0, 0.9, 0.76, 0.12, slate);
    box(-0.4, -0.33, 0.12, 0.8, 0.66, 0.69, ivory);
    box(-0.31, 0.33, 0.12, 0.28, 0.04, 0.55, wood);
    box(0.075, 0.33, 0.39, 0.25, 0.04, 0.23, slate);
    face(
      p.color === undefined ? "#237b68" : color,
      [-0.5, 0.46, 0.78],
      [0.5, 0.46, 0.78],
      [0.5, 0, 1.13],
      [-0.5, 0, 1.13],
    );
    face("#97542e", [0.5, 0.46, 0.78], [0.5, -0.46, 0.78], [0.5, 0, 1.13]);
    box(-0.52, -0.035, 1.12, 1.04, 0.07, 0.065, wood);
    box(-0.5, 0.435, 0.74, 1, 0.045, 0.055, gold);
    box(0.01, 0.39, 0.11, 0.39, 0.18, 0.17, wood);
    for (let n = 0; n < 3; n++)
      box(
        0.04 + n * 0.115,
        0.42,
        0.27,
        0.09,
        0.075,
        0.1,
        [gold, ivory, wood][n],
      );
    const sign = offset(0, 0.25, 1.01);
    oval(g, sign.x, sign.y, 12, 11, "#864c2e");
    oval(g, sign.x, sign.y, 10, 9, "#ffeda9");
    line(g, sign.x, sign.y + 5, sign.x, sign.y - 2, 2, "#417534");
    oval(g, sign.x - 3, sign.y - 1, 4, 2.4, "#6ea03a", 0.5);
    oval(g, sign.x + 3, sign.y - 4, 4, 2.4, "#3e853a", -0.6);
    for (let n = 0; n < (p.rank || 1); n++)
      box(0.4, -0.26 + n * 0.17, 0.17, 0.08, 0.12, 0.26, gold);
    return;
  }
  if (id === 28) {
    for (const d of [-1, 1]) {
      box(d * 0.38 - 0.055, -0.05, 0, 0.11, 0.1, 1.04, ivory);
      box(d * 0.38 - 0.11, -0.11, 0, 0.22, 0.22, 0.18, slate);
    }
    for (let j = 0; j <= 16; j++) {
      const a = (Math.PI * j) / 16;
      const p = offset(0.39 * Math.cos(a), 0, 0.94 + 0.4 * Math.sin(a));
      oval(g, p.x, p.y, 8, 7, j % 2 ? "#549043" : "#366738");
      if (j % 2 === 0) {
        oval(g, p.x, p.y - 2, 5, 4, j % 4 ? "#ff7a84" : "#fff1ba");
        oval(g, p.x, p.y - 2, 1.7, 1.6, "#ffb248");
      }
    }
    return;
  }
  if (id === 29) {
    for (const x of [-0.32, 0.23]) box(x, -0.36, 0, 0.1, 0.72, 0.34, wood);
    for (const y of [-0.46, 0.3]) box(-0.45, y, 0.29, 0.9, 0.16, 0.07, wood);
    box(-0.46, -0.25, 0.46, 0.92, 0.5, 0.09, wood);
    box(-0.21, -0.26, 0.55, 0.42, 0.52, 0.02, [
      "#ef7561",
      "#c74341",
      "#a03436",
    ]);
    for (const x of [-0.16, 0.01])
      for (const y of [-0.25, -0.08, 0.09])
        box(x, y, 0.57, 0.085, 0.085, 0.01, ivory);
    oval(g, 6, -33, 7, 4, "#fff3ce");
    oval(g, 6, -37, 4, 4, "#d74237");
    return;
  }
  if (id === 30) {
    box(-0.32, -0.32, 0, 0.64, 0.64, 0.15, slate);
    box(-0.23, -0.23, 0.15, 0.46, 0.46, 0.25, ivory);
    box(-0.27, -0.27, 0.4, 0.54, 0.54, 0.09, slate);
    oval(g, 0, -33, 12, 14, "#94a6a4");
    oval(g, 2, -36, 10, 11, "#cdd3c6");
    oval(g, -11, -28, 5, 5, "#e2e7d9");
    for (const x of [-3, 6]) oval(g, x, -57, 4, 12, "#b8c4bf", x / 18);
    oval(g, 4, -47, 11, 9, "#e1e4d8");
    oval(g, 9, -48, 1.7, 2, "#52675c");
    return;
  }
  if (id === 31) {
    box(-0.47, -0.17, 0, 0.94, 0.34, 0.47, ["#91c85e", "#5d9c42", "#39743d"]);
    for (let j = -2; j <= 2; j++) {
      const p = offset(j * 0.18, 0, 0.46);
      oval(g, p.x, p.y, 10, 7, j % 2 ? "#93c956" : "#75b24a");
    }
    return;
  }
  if (id === 32) {
    box(-0.06, -0.06, 0, 0.12, 0.12, 0.9, wood);
    box(-0.37, -0.09, 0.51, 0.74, 0.14, 0.32, wood);
    line(g, -15, -42, 3, -33, 2.5, "#fff3cb");
    line(g, -1, -39, 3, -33, 2.5, "#fff3cb");
    line(g, -3, -31, 3, -33, 2.5, "#fff3cb");
    return;
  }
  if (id === 27) {
    box(-0.49, -0.43, 0, 0.98, 0.86, 0.15, slate);
    box(-0.42, -0.36, 0.15, 0.84, 0.72, 0.72, p.rank >= 3 ? slate : ivory);
    if (p.rank >= 2) box(-0.46, 0.33, 0.1, 0.92, 0.2, 0.07, wood);
    if (p.rank >= 4) box(0.06, 0.4, 0.2, 0.24, 0.11, 0.13, gold);
    for (const x of [-0.42, 0.36]) box(x, 0.345, 0.15, 0.06, 0.06, 0.74, wood);
    box(-0.35, 0.36, 0.15, 0.29, 0.05, 0.54, wood);
    box(-0.34, 0.42, 0.15, 0.32, 0.14, 0.06, slate);
    box(0.03, 0.37, 0.36, 0.26, 0.045, 0.29, wood);
    box(0.04, 0.42, 0.38, 0.24, 0.015, 0.24, gold);
    box(0.15, 0.435, 0.38, 0.02, 0.01, 0.25, wood);
    box(0.04, 0.435, 0.49, 0.24, 0.01, 0.025, wood);
    box(0.18, -0.28, 0.8, 0.18, 0.19, 0.68, slate);
    box(0.16, -0.3, 1.46, 0.22, 0.23, 0.065, ivory);
    const roof = p.color
      ? color
      : p.rank >= 4
        ? "#9d4146"
        : p.rank >= 2
          ? "#357399"
          : "#397877";
    face(
      roof,
      [-0.55, 0.47, 0.87],
      [0.55, 0.47, 0.87],
      [0.55, 0, 1.34],
      [-0.55, 0, 1.34],
    );
    face("#a46646", [0.55, 0.47, 0.87], [0.55, -0.47, 0.87], [0.55, 0, 1.34]);
    box(-0.58, -0.04, 1.32, 1.16, 0.08, 0.07, wood);
    box(-0.57, 0.43, 0.82, 1.14, 0.07, 0.075, ivory);
    for (const x of [0, 0.12, 0.24]) {
      const p = offset(x, 0.48, 0.25);
      oval(g, p.x, p.y, 5, 4, "#5a972f");
      oval(g, p.x, p.y - 4, 3, 3, "#ff8d85");
    }
    if (p.occupied) chimneySmoke(g, t);
    return;
  }
  if (id === 6 || id === 7) {
    box(-0.43, -0.24, 0, 0.86, 0.48, 0.32, wood);
    box(
      -0.37,
      -0.18,
      0.32,
      0.74,
      0.36,
      0.02,
      id === 7 && p.running !== false
        ? ["#7cdada", "#58988e", "#499b9e"]
        : p.feed
          ? gold
          : slate,
    );
    for (const x of [-0.39, 0.27]) box(x, -0.25, 0, 0.07, 0.51, 0.35, slate);
    if (id === 7 && p.running !== false)
      oval(g, 1, -18, 9 + Math.sin(t * 4), 2, "#d2f6fa");
    return;
  }
  if (id === 8) {
    box(-0.37, -0.37, 0, 0.74, 0.74, 1, slate);
    box(-0.39, -0.39, 1, 0.78, 0.78, 0.12, wood);
    box(-0.33, -0.33, 1.12, 0.66, 0.66, 0.02, [
      "#6bd6e0",
      "#4799ab",
      "#347a85",
    ]);
    for (const z of [0.17, 0.75]) box(-0.38, -0.38, z, 0.76, 0.76, 0.06, ivory);
    return;
  }
  if (id === 9) {
    box(-0.5, -0.23, 0, 1, 0.46, 0.06, slate);
    if (p.running === false) return;
    box(-0.5, -0.17, 0.06, 1, 0.34, 0.015, ["#4dbbd4", "#4799ab", "#347a85"]);
    oval(g, Math.sin(t * 2) * 12, -4, 6, 2, "#d2f4ee");
    return;
  }
  if (id === 10) {
    box(-0.18, -0.18, 0, 0.36, 0.36, 0.13, slate);
    box(-0.055, -0.055, 0.13, 0.11, 0.11, 0.55, ivory);
    oval(g, 0, -37, 10, 4, "#267887");
    if (p.running)
      for (let j = 0; j < 18; j++) {
        const a = t * 3 + j * 2.4,
          k = (j / 18 + t) % 1;
        oval(
          g,
          66 * k * Math.cos(a),
          -39 + Math.sin(a) * k * 27 + 45 * k * k - 26 * Math.sin(k * 3),
          2,
          2.6,
          "#d3fcff",
        );
      }
    return;
  }
  if (id === 15) {
    ornament(g, 2, t);
    box(-0.31, 0.19, 0, 0.53, 0.26, 0.19, wood);
    for (let a = -2; a < 2; a++) oval(g, a * 5 - 10, -6, 3.5, 4, "#e34527");
    return;
  }
  if (id === 21 || id === 22) {
    box(
      -0.5,
      -0.5,
      0,
      1,
      1,
      0.03,
      id === 21 ? ["#d8ac6e", "#b68148", "#c99552"] : slate,
    );
    for (let j = 0; j < 9; j++)
      oval(
        g,
        Math.sin(j * 12) * 24,
        Math.cos(j * 10) * 13,
        3,
        1.6,
        id === 21 ? "#c49253" : "#ced3c2",
      );
    return;
  }
  if (id === 23) {
    for (const x of [-0.38, 0.27]) box(x, -0.2, 0, 0.1, 0.4, 0.36, slate);
    box(-0.46, -0.22, 0.36, 0.92, 0.44, 0.09, wood);
    box(-0.46, -0.22, 0.48, 0.92, 0.08, 0.29, wood);
    return;
  }
  if (id === 24) {
    box(-0.4, -0.4, 0, 0.8, 0.8, 0.2, slate);
    box(-0.33, -0.33, 0.2, 0.66, 0.66, 0.01, ["#73ccda", "#4799ab", "#347a85"]);
    box(-0.08, -0.08, 0.2, 0.16, 0.16, 0.49, ivory);
    oval(g, 0, -36, 15, 6, "#89c6dc");
    for (let j = 0; j < 14; j++) {
      const k = (t + j * 0.18) % 1;
      oval(
        g,
        Math.sin(j * 7) * 22 * k,
        -37 + 27 * k * k - 28 * Math.sin(k * 3),
        2,
        3,
        "#e3fffa",
      );
    }
    return;
  }
  if (id === 25) {
    ornament(g, 1, t);
    return;
  }
  if (id === 26) {
    for (let j = 0; j < 12; j++) {
      const x = Math.sin(j * 4) * 22,
        y = Math.cos(j * 7) * 11;
      line(g, x, y, x + Math.sin(t * 2 + j), y - 9, 3, "#5a8e3c");
      oval(
        g,
        x,
        y - 10,
        5,
        4,
        ["#ff9eb0", "#ffcd32", "#e76a32", "#f6fcff"][season],
      );
      oval(g, x, y - 11, 2, 2, "#fff7ca");
    }
    return;
  }
  if (id === 19) {
    box(-0.55, -0.44, 0, 1.1, 0.88, 0.55, wood);
    for (const x of [-0.46, 0.39]) box(x, -0.34, 0.5, 0.07, 0.07, 0.77, wood);
    for (let j = 0; j < 6; j++)
      box(
        -0.6 + j * 0.2,
        -0.44,
        1.23,
        0.2,
        0.96,
        0.14,
        j % 2 ? ivory : [color, "#bf4131", "#9d322a"],
      );
    for (let j = 0; j < 7; j++)
      oval(g, j * 6 - 24, -27 + j * 2, 5, 5, j % 2 ? "#fbad2f" : "#cf4440");
    return;
  }
  if (id === 20) {
    box(-0.51, -0.43, 0, 1.02, 0.86, 0.14, wood);
    for (let j = -2; j <= 2; j++) {
      const { x, y } = offset(j * 0.19, 0.18, 0.16);
      line(g, x, y, x, y - 18, 2, "#368050");
      for (const d of [-1, 1])
        oval(g, x + 4 * d, y - 10 + 3 * d, 6, 3, "#74b435", -0.7 * d);
      oval(g, x, y - 17, 4, 5, j % 2 ? "#ffc54e" : "#ee584a");
    }
    box(-0.5, -0.42, 0.14, 1, 0.84, 0.69, [
      "#abeada55",
      "#65d5cd66",
      "#3695aebb",
    ]);
    face(
      "#a9f7e4bb",
      [-0.5, 0.42, 0.83],
      [0.5, 0.42, 0.83],
      [0.5, 0, 1.23],
      [-0.5, 0, 1.23],
    );
    face("#65bcbf", [0.5, 0.42, 0.83], [0.5, -0.42, 0.83], [0.5, 0, 1.23]);
    for (const j of [-0.5, -0.17, 0.16, 0.49]) {
      box(j - 0.018, 0.4, 0.14, 0.036, 0.05, 0.72, ivory);
      face(
        "#fff8da",
        [j - 0.02, 0.43, 0.85],
        [j + 0.02, 0.43, 0.85],
        [j + 0.02, 0, 1.25],
        [j - 0.02, 0, 1.25],
      );
    }
    for (const y of [-0.42, 0]) box(0.49, y, 0.14, 0.04, 0.04, 0.72, ivory);
    box(-0.53, 0.4, 0.81, 1.06, 0.05, 0.05, ivory);
    box(-0.53, -0.025, 1.23, 1.06, 0.05, 0.05, ivory);
    box(0.5, -0.43, 0.81, 0.04, 0.86, 0.05, ivory);
    return;
  }
  box(-0.45, -0.4, 0, 0.9, 0.8, 0.15, slate);
  box(-0.4, -0.36, 0.15, 0.8, 0.72, 0.78, ivory);
  box(-0.26, 0.36, 0.16, 0.31, 0.05, 0.54, wood);
  box(0.05, 0.36, 0.39, 0.28, 0.05, 0.28, wood);
  box(0.07, 0.41, 0.41, 0.24, 0.015, 0.24, live ? gold : slate);
  box(0.175, 0.43, 0.41, 0.03, 0.02, 0.25, ivory);
  box(0.07, 0.43, 0.51, 0.24, 0.02, 0.03, ivory);
  box(0.02, 0.38, 0.36, 0.33, 0.11, 0.05, wood);
  box(-0.31, 0.405, 0.65, 0.39, 0.15, 0.05, wood);
  box(-0.045, 0.41, 0.37, 0.04, 0.04, 0.04, gold);
  for (const x of [-0.36, 0.32]) box(x, 0.36, 0.14, 0.05, 0.055, 0.74, wood);
  if (id === 11 || id === 14 || id === 12) {
    for (let j = 0; j < 7; j++)
      box(
        -0.41 + 0.12 * j,
        0.39,
        0.69,
        0.12,
        0.18,
        0.1,
        j % 2 ? ivory : [color, color, "#954037"],
      );
  }
  if (id === 16 || id === 17 || id === 18) {
    for (const h of [0.28, 0.48, 0.68])
      box(0.4, -0.36, h, 0.02, 0.73, 0.035, wood);
  }
  if (id === 11 || id === 17 || id === 18) {
    box(0.16, -0.26, 0.75, 0.2, 0.2, 0.74, slate);
    if (live)
      for (let j = 0; j < 4; j++) {
        const k = (t * 0.6 + j / 4) % 1;
        oval(g, 21 + 9 * k, -75 - k * 30, 4 + 4 * k, 5 + 6 * k, "#fffbe795");
      }
  }
  box(-0.55, -0.46, 0.88, 1.1, 0.92, 0.1, wood);
  face(
    color,
    [-0.55, 0.46, 0.98],
    [0.55, 0.46, 0.98],
    [0.55, 0, 1.38],
    [-0.55, 0, 1.38],
  );
  face("#743e38", [0.55, 0.46, 0.98], [0.55, -0.46, 0.98], [0.55, 0, 1.38]);
  box(-0.56, -0.04, 1.37, 1.12, 0.08, 0.05, gold);
  if (id === 13 || id === 17)
    wheel(g, 20, -28, t * (live ? 2 : 0.15), id === 13);
  else {
    g.save();
    g.translate(20, -32 + (live ? Math.sin(t * 5) * 2 : 0));
    oval(g, 0, 0, 14, 14, "#683f29");
    g.scale(0.56, 0.56);
    productIcon(g, { 11: 1, 12: 2, 14: 4, 16: 6, 18: 8 }[id]);
    g.restore();
  }
  if (live) oval(g, 0, -78 + Math.sin(t * 4), 5, 5, "#fff399");
}
