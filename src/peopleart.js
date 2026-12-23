import { oval } from "./cropart.js";

// Clothing, tools and small gestures that make each job easy to recognize.
// Coordinates are local to a person standing at the origin and facing right.
function line(g, x, y, u, v, w, c) {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(u, v);
  g.strokeStyle = c;
  g.lineWidth = w;
  g.lineCap = "round";
  g.stroke();
}
export const VISITOR = 8;
// Farmer, lumberjack, miner, rancher, hauler, builder, crafter, mechanic.
export const shirts = [
  "#3f8f58",
  "#c23f30",
  "#4d6390",
  "#8d5aa0",
  "#e0822c",
  "#f1efe2",
  "#4f8f9e",
  "#5b7391",
];
export function outfit(g, k) {
  if (k === 0) {
    // Denim overalls over a green shirt.
    g.fillStyle = "#3a679c";
    g.beginPath();
    g.roundRect(-6, -20, 13, 13, 4);
    g.fill();
    line(g, -4, -25, -3, -19, 2.2, "#3a679c");
    line(g, 6, -25, 5, -19, 2.2, "#3a679c");
    oval(g, -3, -19, 1.1, 1.1, "#ffd66b");
    oval(g, 5, -19, 1.1, 1.1, "#ffd66b");
  } else if (k === 1) {
    // Buffalo check.
    for (const y of [-24, -19, -14]) line(g, -6, y, 6, y, 1.8, "#7d2521");
    for (const x of [-3, 3]) line(g, x, -26, x, -10, 1.8, "#7d252199");
    line(g, -7, -11, 7, -11, 2.6, "#5b3622");
  } else if (k === 2) {
    // High-visibility bands.
    for (const x of [-3, 5]) line(g, x, -26, x, -10, 2.4, "#ffc83d");
    line(g, -7, -15, 7, -15, 2.4, "#f3f6e8");
  } else if (k === 3) {
    // Leather vest and neckerchief.
    line(g, -5, -24, -6, -11, 4.4, "#7a4528");
    line(g, 6, -24, 6, -11, 3.4, "#7a4528");
    line(g, -4, -25, 6, -25, 3.6, "#e2493b");
    oval(g, 5, -22, 2.4, 3.4, "#e2493b", 0.3);
  } else if (k === 4) {
    // Carrying strap and work gloves belong to the hauler.
    line(g, -6, -25, 6, -12, 3.4, "#5b3b28");
    line(g, -7, -11, 7, -11, 2.8, "#48392f");
    oval(g, 1, -18, 1.8, 1.8, "#ffd66b");
  } else if (k === 5) {
    // Orange safety vest and a tool belt.
    line(g, -4.5, -24, -5, -13, 4.6, "#f0792c");
    line(g, 5.5, -24, 5.5, -13, 4, "#f0792c");
    line(g, -6, -17, 7, -17, 1.8, "#ffe9a0");
    line(g, -7, -11, 7, -11, 3.4, "#7a4528");
    oval(g, 5, -9, 2.6, 3, "#5b3222");
  } else if (k === 6) {
    // Leather apron with a chest pocket.
    g.fillStyle = "#a5683c";
    g.beginPath();
    g.roundRect(-3, -23, 10, 17, 3);
    g.fill();
    line(g, -2, -24, 0, -27, 1.8, "#7a4528");
    line(g, 6, -24, 4, -27, 1.8, "#7a4528");
    line(g, 0, -17, 5, -17, 1.6, "#d99a5a");
  } else if (k === 7) {
    // Boiler suit, collar and an oily rag.
    line(g, 1, -26, 1, -9, 1.6, "#3c4f68");
    line(g, -4, -25, 6, -25, 2.8, "#e2493b");
    line(g, -7, -11, 7, -11, 2.4, "#35435a");
    oval(g, -5, -8, 2.4, 4, "#f1e6cf", 0.2);
  }
}
export function hat(g, k, color) {
  if (k === 0) {
    oval(g, 1, -36.5, 16, 4.4, "#c98426");
    oval(g, 1, -37.2, 15.4, 3.8, "#ffd06a");
    oval(g, 0, -40.5, 9, 6.4, "#ffc24c");
    line(g, -8, -38.4, 8.4, -38.4, 2.6, "#c44632");
  } else if (k === 1) {
    oval(g, 0, -38, 10.4, 7.4, "#8e2f2a");
    line(g, -8.6, -35.6, 9, -35.6, 4.4, "#5e1f22");
    oval(g, -1, -45.6, 3.4, 3.4, "#fff2d6");
    // Full beard.
    oval(g, 5, -24.6, 6, 4.6, "#70402a");
    oval(g, 7.4, -27, 2.6, 1.1, "#4c2a1e");
  } else if (k === 2) {
    oval(g, 0, -38.4, 11, 8, "#d99a1e");
    oval(g, -1, -39.4, 9.8, 6.8, "#ffd23e");
    line(g, -9.4, -35, 13, -34.6, 3.2, "#e8a92a");
    oval(g, 8, -39.4, 4.4, 4.4, "#514a42");
    oval(g, 8.6, -39.4, 3, 3, "#fffbd0");
  } else if (k === 3) {
    oval(g, 1, -36.6, 17, 4, "#4f2c1c");
    oval(g, 1, -37.6, 16, 3.4, "#8d5230");
    oval(g, -3.4, -41, 5.8, 6.6, "#8d5230");
    oval(g, 4, -41, 5.8, 6.6, "#9c5e38");
    line(g, -8, -38.6, 9, -38.6, 2.2, "#f2c98c");
  } else if (k === 4) {
    oval(g, -1, -38.4, 10.2, 7, "#2f5f7d");
    line(g, 5, -35.4, 16, -34.6, 3.8, "#234a63");
    oval(g, 3, -39.6, 3.4, 3.4, "#fff2d6");
  } else if (k === 5) {
    // Hard hat with a ridge.
    oval(g, 0, -38.2, 11, 8, "#c9541c");
    oval(g, -1, -39.4, 10, 7, "#ff8a3c");
    line(g, -9, -35, 13.5, -34.6, 3, "#e06a24");
    line(g, -6, -45, 5, -45, 2.6, "#ffc08a");
  } else if (k === 6) {
    // Flat cap and safety goggles.
    oval(g, -1, -38.6, 10.6, 5.6, "#6b4a3a");
    line(g, 4, -36, 14, -34.8, 3.6, "#523628");
    oval(g, 4, -39.4, 3.4, 2.8, "#48525c");
    oval(g, 4.4, -39.6, 2.2, 1.8, "#bfeef0");
  } else if (k === 7) {
    oval(g, -1, -38.6, 10.4, 6.8, "#3c4f68");
    line(g, 5, -35.8, 15, -35, 3.6, "#2c3b50");
    line(g, -9, -36.4, 7, -36.4, 2.2, "#e2493b");
  } else {
    oval(g, 0, -38, 10, 6, color);
    oval(g, 2, -36, 14, 2.6, color);
  }
}
// The tool of the trade rests on the back until it is needed.
export function slung(g, k) {
  if (k === 0) {
    line(g, -11, -4, -8, -37, 2.8, "#9a6236");
    line(g, -12, -38, -4, -36.6, 3.4, "#b9c9cf");
    for (const x of [-11, -8, -5])
      line(g, x, -38, x - 0.6, -43, 1.6, "#b9c9cf");
  } else if (k === 1) {
    line(g, -12, -6, -9, -33, 3.2, "#8a5230");
    g.fillStyle = "#c5d2d8";
    g.beginPath();
    g.moveTo(-10, -37);
    g.lineTo(-18, -40);
    g.lineTo(-20, -30);
    g.lineTo(-10, -31);
    g.fill();
    line(g, -19.6, -39, -20.4, -31, 1.4, "#f6fbfc");
  } else if (k === 2) {
    line(g, -12, -5, -9, -36, 3.2, "#8a5230");
    g.beginPath();
    g.moveTo(-21, -30);
    g.quadraticCurveTo(-11, -44, 1, -36);
    g.lineWidth = 3.6;
    g.strokeStyle = "#8c9caa";
    g.stroke();
  } else if (k === 3) {
    g.beginPath();
    g.ellipse(-9, -17, 5, 7, 0.2, 0, Math.PI * 2);
    g.lineWidth = 2.6;
    g.strokeStyle = "#e8bf78";
    g.stroke();
  } else if (k === 5) {
    // Hammer.
    line(g, -11, -6, -9, -30, 3, "#9a6236");
    line(g, -14, -32, -4, -31, 6, "#8c9caa");
  } else if (k === 7) {
    // Wrench.
    line(g, -12, -7, -9, -30, 3.4, "#a9bac3");
    oval(g, -8.6, -33, 4.4, 4.4, "#a9bac3");
    oval(g, -7.6, -35, 2, 2.4, "#4a5561");
  }
}
export function planks(g) {
  for (const y of [-26, -22.6, -19.2]) {
    line(g, -10, y, 20, y - 2, 3.6, "#8a5531");
    line(g, -10, y - 0.6, 20, y - 2.6, 2.4, "#eebd7e");
  }
  line(g, 4, -22, 9, -17, 5, "#fac38a");
  oval(g, 9.6, -17, 2.8, 2.8, "#ffca8f");
}

// One color per crop, in seed order. Animal goods use the cream crate.
const produce = [
  "#f58a2c",
  "#ffcf4d",
  "#e23b36",
  "#f0822a",
  "#6f3fa3",
  "#ffc022",
  "#ffc83a",
  "#9ed650",
  "#ea4a30",
  "#f4e6da",
  "#3d8854",
  "#dba055",
  "#d56d8e",
  "#4b9a42",
  "#a7d63c",
  "#dcc7e4",
  "#e2442c",
  "#f0dc86",
  "#e8341f",
  "#5661c6",
  "#9a6be0",
  "#fffaf0",
  "#a5c944",
];
export function carried(g, kind) {
  const goods = kind < 0;
  const color = goods ? "#fff6de" : (produce[kind] ?? "#f58a2c");
  for (const [x, y] of [
    [6, -20],
    [14, -20],
    [10, -22.5],
  ]) {
    oval(g, x, y, 4.4, 4.2, "#5a34228c");
    oval(g, x, y - 0.6, 3.9, 3.7, color);
    oval(g, x - 1.2, y - 2, 1.3, 1, "#ffffff80");
  }
  g.fillStyle = "#80492a";
  g.beginPath();
  g.roundRect(1, -19, 18, 10.5, 3);
  g.fill();
  g.fillStyle = "#cf8f4e";
  g.beginPath();
  g.roundRect(2, -18.4, 16, 8.6, 2.4);
  g.fill();
  line(g, 3, -14.4, 17, -14.4, 1.3, "#95592f");
  for (const x of [6, 10, 14]) line(g, x, -18, x, -10.4, 1, "#95592f");
  // Hands on both sides of the basket.
  line(g, 4, -22, 4, -13, 5, "#fac38a");
  oval(g, 17.6, -13, 2.8, 2.8, "#ffca8f");
}
const CYCLE = 15,
  SPEED = 9;
// Idle people wipe their brow, wave or eat now and then instead of standing
// still. Returns where the free hand goes, or null for the resting arm.
export function gesture(a) {
  if (a.walking || a.working || a.sleeping) return null;
  if (a.activity === "Picnic break") {
    const bite = (Math.sin(a.step * 0.28) + 1) / 2;
    return { x: 13 - bite * 4, y: -16 - bite * 12, food: true };
  }
  const at = (a.step / SPEED + (a.k ?? 0) * 4.3) % CYCLE;
  if (a.chat || at < 1.7)
    return { x: 15, y: -39 + Math.sin(a.step * 1.5) * 3.4 };
  if (at > 7 && at < 9 && a.guest === undefined)
    return { x: 5 + Math.sin(a.step) * 4, y: -34, wipe: true };
  return null;
}
export function reach(g, { x, y, food, wipe }) {
  line(g, 4, -22, x * 0.72 + 4, (y - 20) / 2, 6, "#fac38a");
  line(g, x * 0.72 + 4, (y - 20) / 2, x, y, 5, "#fac38a");
  if (food) {
    oval(g, x + 1, y - 2, 3.6, 3.6, "#e23b36");
    oval(g, x, y - 3.4, 1.2, 0.8, "#ffb0a0");
    line(g, x + 1, y - 5, x + 2, y - 7.4, 1.3, "#4c7a35");
  }
  if (wipe)
    for (const d of [0, 5]) oval(g, 14, -33 + d, 1.3, 2, "#8fe0f2", 0.3);
}
