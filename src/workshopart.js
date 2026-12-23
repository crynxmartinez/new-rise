import { props } from "./shapes.js";
import { offset } from "./world.js";
import { oval } from "./models.js";
import { worksYards, drawWorksYard } from "./worksart.js";

const brick = ["#e0906c", "#b9573f", "#7f3a33"],
  timber = ["#e3a869", "#a96a3f", "#704330"],
  steel = ["#eef5f4", "#c3d2d6", "#7f949f"],
  dark = ["#51434a", "#3b3038", "#2a222b"];

// Workshops give up a strip in front and to the right for the things that
// tell them apart. Doors stay clear on the left half of the front wall.
const yards = new Set([
  11,
  12,
  13,
  14,
  16,
  17,
  18,
  44,
  45,
  46,
  47,
  48,
  ...worksYards,
]);
export const yardInset = (id, w, d) =>
  yards.has(id) && Math.min(w, d) >= 2 ? 0.46 : 0;

const towerSize = ({ w, d, tier }) => ({
  r: Math.min(w, d) * 0.5 - 0.3,
  h: 1.55 + tier * 0.16 + Math.min(w, d) * 0.12,
});
export function drawTower(g, shape) {
  const { box, cylinder, taper, cap, dot, hoop, sack, face, line } = props(g);
  const { w, d, tier } = shape,
    { r, h } = towerSize(shape);
  const x = -w / 2 + r + 0.16,
    y = -d / 2 + r + 0.16;
  cylinder(x, y, 0.12, r + 0.08, 0.16, ["#e4dac0", "#c7b797", "#8b7d6b"]);
  // Tapered whitewashed tower.
  taper(x, y, 0.28, r, r * 0.74, h, ["#fff6dc", "#fff0cd", "#bf9a72"]);
  for (const k of [0.3, 0.68])
    hoop(x, y, 0.28 + h * k, r * (1 - 0.26 * k), "#c9a77ccc", 3);
  const top = 0.28 + h,
    peak = 0.42 + r * 0.62;
  hoop(x, y, top, r * 0.8, "#8a4f34", 5);
  cap(x, y, top, r * 0.94, peak, "#e0704c", "#8f3330");
  dot(x, y, top + peak + 0.04, 3.5, 4.5, tier ? "#ffd367" : "#8a4f34");
  // Door, round windows and flour sacks face the player.
  const f = y + r;
  box(x - 0.23, f - 0.1, 0.12, 0.46, 0.06, 0.62, [
    "#fff2cf",
    "#fff2cf",
    "#dcb98a",
  ]);
  box(x - 0.17, f - 0.03, 0.12, 0.34, 0.02, 0.55, timber);
  dot(x + 0.1, f, 0.4, 2, 2, "#ffd367");
  for (const z of tier ? [1.02, 1.46] : [1.08]) {
    dot(x - 0.05, f - 0.12, z, 8, 9, "#8a4f34");
    dot(x - 0.05, f - 0.12, z, 5.6, 6.6, "#9adbe0");
    dot(x - 0.09, f - 0.12, z + 0.04, 2, 2.6, "#e8fbff");
  }
  for (let n = 0; n < Math.max(2, w); n++)
    sack(w / 2 - 0.3 - (n % 3) * 0.3, d / 2 - 0.24 - Math.floor(n / 3) * 0.28);
  box(w / 2 - 0.5, -0.28, 0.12, 0.34, 0.5, 0.1, timber);
  sack(w / 2 - 0.33, -0.1, 0.22);
  if (tier >= 2) {
    line([x, y, top + peak], [x, y, top + peak + 0.5], 2, "#8a4f34");
    face(
      "#ffcf5c",
      [x, y, top + peak + 0.5],
      [x + 0.45, y, top + peak + 0.4],
      [x, y, top + peak + 0.27],
    );
  }
}
export function towerHub(shape) {
  const { w, d } = shape,
    { r, h } = towerSize(shape);
  return {
    ...offset(-w / 2 + 2 * r + 0.12, -d / 2 + r + 0.2, 0.28 + h * 0.86),
    scale: 1.05 + Math.min(w, d) * 0.14,
  };
}

// Tall shapes stand behind the walls, so they go in before the building.
export function drawBehind(g, id, { w, d, tier }) {
  const { cylinder, cap, hoop } = props(g);
  const silo = (x, y, r, h, colors, roof) => {
    cylinder(x, y, 0.1, r, h, colors);
    for (let z = 0.5; z < h; z += 0.42) hoop(x, y, z, r, "#00000022", 1.4);
    cap(x, y, 0.1 + h, r * 1.06, r * 1.1, ...roof, true);
  };
  const height = 2.15 + tier * 0.24 + d * 0.06;
  if (id === 45) {
    silo(
      -w / 2 + 0.5,
      -d / 2 + 0.5,
      0.42,
      height + 0.3,
      ["#f7e3b0", "#ecd094", "#a3865c"],
      ["#ee9a59", "#9c4b33"],
    );
    silo(
      -w / 2 + 1.25,
      -d / 2 + 0.42,
      0.36,
      height,
      ["#f7e3b0", "#ecd094", "#a3865c"],
      ["#ee9a59", "#9c4b33"],
    );
  } else if (id === 48)
    silo(
      -w / 2 + 0.52,
      -d / 2 + 0.52,
      0.42,
      height + 0.2,
      ["#e5806a", "#c65843", "#7a3331"],
      ["#d6dfe2", "#76909e"],
    );
}

function clothes({ box, line, face }, w, d) {
  const y = d / 2 - 0.17,
    a = 0.02,
    b = w / 2 - 0.12;
  for (const x of [a, b]) box(x, y, 0.12, 0.05, 0.05, 0.86, timber);
  line([a, y, 0.95], [b, y, 0.95], 1.6, "#fff4d8");
  const cloth = ["#e8574c", "#ffc94d", "#46a7a4", "#a670bd", "#f39ab3"];
  const n = Math.max(3, Math.round((b - a) / 0.26));
  for (let i = 0; i < n; i++) {
    const x = a + 0.05 + (i * (b - a - 0.05)) / n,
      e = x + ((b - a) / n) * 0.78,
      low = 0.36 + (i % 2) * 0.13;
    face(
      cloth[i % 5],
      [x, y, 0.94],
      [e, y, 0.94],
      [e, y + 0.02, low],
      [x, y + 0.02, low],
    );
    face(
      "#ffffff40",
      [x, y, 0.94],
      [x + 0.05, y, 0.94],
      [x + 0.05, y + 0.02, low],
      [x, y + 0.02, low],
    );
  }
}

export function drawYard(g, id, { w, d, tier }) {
  if (id >= 69) return drawWorksYard(g, id, { w, d });
  const p = props(g);
  const {
    box,
    face,
    cylinder,
    cap,
    hoop,
    dot,
    line,
    barrel,
    sack,
    crate,
    bale,
  } = p;
  const right = w / 2 - 0.05,
    front = d / 2 - 0.05;
  if (id === 11) {
    // Brick oven with a glowing mouth and a tall chimney.
    const x = right - 0.42;
    box(x + 0.06, -d / 2 + 0.3, 0.12, 0.3, 0.3, 2.05 + tier * 0.2, brick);
    box(x + 0.02, -d / 2 + 0.26, 2.12 + tier * 0.2, 0.38, 0.38, 0.1, [
      "#f3d9ae",
      "#dcb486",
      "#9d7458",
    ]);
    cylinder(x + 0.16, 0.1, 0.12, 0.38, 0.34, [
      "#e8c49a",
      "#cf7d5b",
      "#8d4437",
    ]);
    cap(x + 0.16, 0.1, 0.46, 0.38, 0.5, "#e2936c", "#96483a", true);
    const m = offset(x + 0.1, 0.42, 0.46);
    oval(g, m.x + 6, m.y - 2, 11, 10, "#5a2a26");
    oval(g, m.x + 6, m.y, 8, 7, "#ff8b2e");
    oval(g, m.x + 6, m.y + 2, 5, 4, "#ffe07a");
    crate(0.12, front - 0.3, 0.12, "#e6a452");
    if (w > 2) crate(0.5, front - 0.3, 0.12, "#f0c070");
  } else if (id === 12) {
    // Milk silo and churns.
    const y = -d / 2 + 0.62;
    cylinder(right - 0.3, y, 0.12, 0.32, 1.85 + tier * 0.2, [
      "#ffffff",
      "#fbfdf6",
      "#a9bcc4",
    ]);
    for (let z = 0.55; z < 1.9 + tier * 0.2; z += 0.45)
      hoop(right - 0.3, y, z, 0.32, "#8fb2c466");
    cap(
      right - 0.3,
      y,
      1.97 + tier * 0.2,
      0.34,
      0.4,
      "#79bfe0",
      "#3d6f9c",
      true,
    );
    dot(right - 0.33, y + 0.3, 1.2, 8, 9, "#4b99c4");
    dot(right - 0.33, y + 0.3, 1.18, 4.6, 5.6, "#ffffff");
    for (let n = 0; n < Math.min(4, w + 1); n++) {
      const x = 0.14 + n * 0.24;
      cylinder(x, front - 0.14, 0.12, 0.09, 0.26, steel);
      cap(x, front - 0.14, 0.38, 0.09, 0.09, "#f3fafa", "#8fa3ad", true);
      cylinder(x, front - 0.14, 0.44, 0.055, 0.05, steel);
    }
  } else if (id === 13) {
    // Grain hopper on legs over a pile of feed.
    const x = right - 0.32,
      y = -d / 2 + 0.75;
    for (const [u, v] of [
      [-0.22, -0.2],
      [0.22, -0.2],
      [-0.22, 0.2],
      [0.22, 0.2],
    ])
      box(x + u - 0.025, y + v - 0.025, 0.12, 0.05, 0.05, 0.75, steel);
    dot(x, y, 0.16, 15, 8, "#d99a35");
    dot(x, y, 0.24, 9, 6, "#ffcf5c");
    cap(x, y, 0.86, 0.32, -0.4, "#cfdadd", "#7d929d");
    cylinder(x, y, 0.86, 0.33, 0.85 + tier * 0.15, steel);
    for (let z = 1.02; z < 1.7; z += 0.2) hoop(x, y, z, 0.33, "#6f869255", 1.4);
    cap(x, y, 1.71 + tier * 0.15, 0.36, 0.34, "#58b1a6", "#28655f");
    for (let n = 0; n < Math.min(4, w); n++)
      sack(0.2 + n * 0.28, front - 0.16, 0.12, n % 2 ? "#f0dcaa" : "#d8e2b4");
  } else if (id === 14) {
    // Rows of jam jars beside a copper kettle.
    cylinder(right - 0.26, 0.05, 0.12, 0.2, 0.1, dark);
    cylinder(right - 0.26, 0.05, 0.22, 0.27, 0.26, [
      "#a83250",
      "#e58a52",
      "#93452f",
    ]);
    hoop(right - 0.26, 0.05, 0.47, 0.27, "#ffc58d", 2.4);
    const jam = ["#d9304a", "#f08a2c", "#7b48a8", "#e9b52f"];
    box(0.08, front - 0.3, 0.12, right - 0.12, 0.24, 0.2, timber);
    for (let n = 0; n < Math.round((right - 0.16) / 0.19); n++) {
      const x = 0.18 + n * 0.19;
      cylinder(x, front - 0.17, 0.32, 0.065, 0.16, [
        "#fff",
        jam[n % 4],
        "#6b2440",
      ]);
      cylinder(x, front - 0.17, 0.48, 0.07, 0.035, [
        "#fff3cf",
        "#f3d28e",
        "#b98a52",
      ]);
    }
    barrel(right - 0.2, -d / 2 + 0.45);
  } else if (id === 16) {
    clothes(p, w, d);
    // Yarn bolts on the right-hand side.
    for (const [n, c] of [
      ["#ea6a5a", "#8c3140"],
      ["#4fb2ad", "#23666b"],
      ["#ffcf5e", "#b0762c"],
    ].entries()) {
      const y = -d / 2 + 0.5 + n * 0.36;
      cylinder(right - 0.2, y, 0.12, 0.13, 0.34, ["#fff0d0", c[0], c[1]]);
      hoop(right - 0.2, y, 0.26, 0.13, "#ffffff55", 1.4);
    }
  } else if (id === 17) {
    // A log ready on the saw bed, with fresh planks stacked beside it.
    for (let n = 0; n < 3; n++)
      for (let k = 0; k < 2; k++)
        box(
          right - 0.4 + k * 0.03,
          -d / 2 + 0.24 + n * 0.02,
          0.12 + (n * 2 + k) * 0.075,
          0.3,
          0.95,
          0.06,
          ["#ffdf9f", "#e8b36a", "#b47a43"],
        );
    box(0.02, front - 0.3, 0.12, right - 0.06, 0.26, 0.2, dark);
    box(0.02, front - 0.24, 0.32, right - 0.06, 0.15, 0.15, [
      "#a86c42",
      "#7c4a30",
      "#f2c98a",
    ]);
    const c = offset(right * 0.52, front - 0.02, 0.4);
    g.save();
    g.translate(c.x, c.y);
    g.transform(0.9, 0.43, 0, 1, 0, 0);
    g.beginPath();
    for (let n = 0; n < 32; n++) {
      const a = (n * Math.PI) / 16,
        r = n % 2 ? 15 : 12;
      g.lineTo(r * Math.cos(a), r * Math.sin(a));
    }
    g.closePath();
    g.fillStyle = "#dfe8ea";
    g.fill();
    oval(g, 0, 0, 9, 9, "#b6c6cc");
    oval(g, 0, 0, 3, 3, "#c0432f");
    g.restore();
  } else if (id === 18) {
    // Anvil, workbench and a wall-mounted gear.
    box(right - 0.36, -0.1, 0.12, 0.26, 0.26, 0.24, timber);
    box(right - 0.42, -0.04, 0.36, 0.4, 0.15, 0.1, [
      "#8b97a3",
      "#5c6874",
      "#38424d",
    ]);
    box(right - 0.34, -0.72, 0.12, 0.28, 0.4, 0.36, brick);
    dot(right - 0.2, -0.52, 0.53, 9, 5, "#ff7a2c");
    dot(right - 0.2, -0.52, 0.55, 5, 3, "#ffe27c");
    box(0.08, front - 0.28, 0.12, 0.06, 0.2, 0.32, timber);
    box(right - 0.16, front - 0.28, 0.12, 0.06, 0.2, 0.32, timber);
    box(0.04, front - 0.32, 0.44, right - 0.1, 0.28, 0.07, timber);
    line([0.18, front - 0.14, 0.53], [0.4, front - 0.14, 0.56], 3, "#d64a35");
    line([0.52, front - 0.2, 0.53], [0.68, front - 0.12, 0.53], 3, "#cbd6da");
  } else if (id === 44) {
    for (const [n, k] of [
      [0, 0],
      [1, 0],
      [0, 1],
    ])
      bale(right - 0.42, -d / 2 + 0.3 + n * 0.3 + k * 0.14, 0.12 + k * 0.22);
    barrel(right - 0.2, front - 0.55);
  } else if (id === 45) {
    for (let n = 0; n < 3; n++) sack(right - 0.18, -d / 2 + 0.5 + n * 0.32);
    crate(0.14, front - 0.32, 0.12, "#ffcf5c");
    if (w > 2) crate(0.56, front - 0.32, 0.12, "#e8903a");
  } else if (id === 46) {
    for (let n = 0; n < Math.max(3, d + 1); n++)
      crate(right - 0.38, -d / 2 + 0.25 + n * 0.36, 0.12, null, 0.33);
    crate(right - 0.36, -d / 2 + 0.42, 0.33, null, 0.33);
    crate(0.14, front - 0.36, 0.12, null, 0.33);
    barrel(0.72, front - 0.16);
  } else if (id === 47) {
    // Ice blocks and a chilled vent.
    const ice = ["#f4feff", "#b5e6f2", "#79b9d6"];
    for (const [x, y, z] of [
      [right - 0.4, -0.5, 0],
      [right - 0.4, -0.12, 0],
      [right - 0.36, -0.3, 0.27],
      [0.16, front - 0.34, 0],
    ])
      box(x, y, 0.12 + z, 0.32, 0.32, 0.26, ice);
    dot(right - 0.28, front - 0.24, 0.26, 7, 8, "#ffffff");
    dot(right - 0.28, front - 0.24, 0.45, 5, 5.5, "#ffffff");
  } else if (id === 48) {
    for (const [x, y, z] of [
      [right - 0.42, -d / 2 + 0.3, 0],
      [right - 0.42, -d / 2 + 0.62, 0],
      [right - 0.42, -d / 2 + 0.94, 0],
      [right - 0.42, -d / 2 + 0.46, 1],
      [0.1, front - 0.32, 0],
      [0.52, front - 0.32, 0],
    ])
      if (x < right - 0.3) bale(x, y, 0.12 + z * 0.22);
  } else if (id === 39) {
    // Trays of seedlings on a low bench.
    box(0.12, front - 0.02, 0.06, right - 0.12, 0.2, 0.2, timber);
    for (let n = 0; n < 4; n++) {
      const x = 0.24 + n * 0.21;
      dot(x, front + 0.08, 0.31, 5, 3, "#5e3a2b");
      line([x, front + 0.08, 0.3], [x, front + 0.08, 0.44], 2, "#4c8a35");
      dot(x - 0.035, front + 0.08, 0.45, 4, 2.2, "#8cc84c", 0.5);
      dot(x + 0.035, front + 0.08, 0.47, 4, 2.2, "#a9dc5e", -0.5);
    }
    sack(right + 0.02, -0.05, 0.06, "#d8e2b4");
  } else if (id === 49) {
    // Clock on the gable, seen at the same angle as the shop badges.
    const c = offset(right - 0.01, 0, 1.36);
    g.save();
    g.translate(c.x, c.y);
    g.transform(0.55, -0.31, 0, 0.65, 0, 0);
    oval(g, 0, 0, 21, 21, "#6b4029");
    oval(g, 0, 0, 17, 17, "#fff6da");
    g.fillStyle = "#3b3038";
    g.fillRect(-1.6, -13, 3.2, 14);
    g.fillRect(-1.6, -1.6, 10, 3.2);
    g.restore();
  } else if (id === 50) {
    // Outdoor stew pot and a board with today's menu.
    cylinder(right - 0.16, front, 0.06, 0.13, 0.08, dark);
    dot(right - 0.16, front, 0.16, 7, 3, "#ff9a36");
    cylinder(right - 0.16, front, 0.17, 0.15, 0.2, [
      "#e9a64a",
      "#6b7680",
      "#39434d",
    ]);
    box(0.2, front + 0.04, 0.06, 0.28, 0.04, 0.42, [
      "#e3a869",
      "#38494a",
      "#704330",
    ]);
    for (const z of [0.36, 0.27, 0.18])
      line([0.25, front + 0.09, z], [0.42, front + 0.09, z], 1.5, "#f4f1da");
  } else if (id === 51) {
    // A bench under a string of lanterns.
    box(0.2, front - 0.02, 0.22, 0.62, 0.18, 0.05, [
      "#ffd08c",
      "#d2904f",
      "#8c5732",
    ]);
    for (const x of [0.24, 0.72]) box(x, front, 0.06, 0.05, 0.14, 0.17, dark);
    const colors = ["#ffcf4d", "#f0785a", "#6fc3b8"];
    for (let n = 0; n < 7; n++)
      dot(
        -right + 0.14 + n * 0.3,
        front + 0.06,
        1.02 - (n % 2) * 0.05,
        4,
        5,
        colors[n % 3],
      );
  } else if (id === 55) {
    barrel(right - 0.16, front - 0.02, 0.06, 0.1);
    face("#f2b43c", [right, 0, 2.25], [right, 0.42, 2.12], [right, 0, 1.96]);
    line([right, 0, 1.3], [right, 0, 2.27], 2.4, "#6b4029");
  }
}
