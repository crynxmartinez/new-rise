import { oval, stem, leaf, blossom, bead } from "./plantshapes.js";
import * as plant from "./plantlist.js";

// Each drawing stands on 0,0 and reaches about 28 up. "wave" is the wind from
// -1 to 1, and "f" runs from first blossom to ripe.
const path = (g, d, color) => {
  g.fillStyle = color;
  g.fill(new Path2D(d));
};
const swell = (g, x, y, f, draw) => {
  const size = 0.4 + 0.6 * f;
  g.save();
  g.translate(x, y);
  g.scale(size, size);
  draw();
  g.restore();
};
// Big round leaves lying around fruit that grows on the ground.
function vine(g, wave) {
  for (const [x, y, w] of [
    [-10, -3, 6],
    [10, -4, 6],
    [-5, -11, 5],
    [6, -12, 5],
  ]) {
    oval(g, x + wave * 0.5, y, w, w * 0.72, "#2f6d38");
    oval(g, x - 0.8 + wave * 0.5, y - 1, w * 0.78, w * 0.5, "#74b13c");
  }
}
function florets(g, colors, wide) {
  const [dark, mid, light] = colors;
  const heads = [
    [-7, -13],
    [7, -13],
    [-4, -18],
    [4, -18],
    [0, -14],
  ];
  for (const [x, y] of heads) oval(g, x * wide, y + 1, 5.4, 4.8, dark);
  for (const [x, y] of heads) oval(g, x * wide - 0.6, y - 0.6, 4.4, 3.8, mid);
  for (const [x, y] of heads)
    for (const d of [-1.7, 0.9])
      oval(g, x * wide + d, y - 2 + d * 0.5, 1.3, 1.1, light);
}
function cup(g, x, y, [dark, mid, light]) {
  path(
    g,
    `M${x - 5} ${y - 7} Q${x - 6} ${y + 3} ${x} ${y + 4} Q${x + 6} ${y + 3} ${x + 5} ${y - 7} L${x + 2} ${y - 4} L${x} ${y - 9} L${x - 2} ${y - 4}Z`,
    dark,
  );
  oval(g, x - 1.6, y - 1.6, 2.5, 5, mid, -0.14);
  oval(g, x - 2.4, y - 2.6, 0.9, 2.8, light, -0.14);
}
function roseHead(g, x, y, r) {
  oval(g, x, y, r, r * 0.92, "#a3173a");
  for (let k = 0; k < 5; k++) {
    const a = k * Math.PI * 0.4 + 0.3;
    oval(
      g,
      x + Math.cos(a) * r * 0.5,
      y + Math.sin(a) * r * 0.45,
      r * 0.55,
      r * 0.46,
      k % 2 ? "#dc2f55" : "#f0567a",
      a,
    );
  }
  oval(g, x, y, r * 0.42, r * 0.38, "#b81c43");
  oval(g, x - r * 0.1, y - r * 0.1, r * 0.2, r * 0.17, "#ff9db3");
}
const berries = [
  [0, 0],
  [-2.2, -2],
  [2.2, -2],
  [-1.2, 2.2],
  [1.4, 2.3],
  [0, -3.4],
  [0, 4.2],
];
const bush = (g, wave, dark, mid) => {
  stem(g, 0, 0, wave, -19, 2.2, "#5d4a2c");
  for (const [x, y, a] of [
    [-7, -9, -1],
    [7, -9, 1],
    [-6, -17, -0.8],
    [6, -17, 0.8],
    [0, -22, 0.1],
  ]) {
    oval(g, x + wave, y, 4.4, 7, dark, a);
    oval(g, x - 0.7 + wave, y - 0.8, 3, 5.4, mid, a);
  }
};

const drawings = {
  [plant.RADISH](g, wave, f) {
    for (const d of [-1, 1, 0])
      leaf(g, d * 3 + wave * 0.5, -14, 8, d * 0.5 + wave * 0.06, d !== 1);
    swell(g, 0, -4, f, () => {
      path(g, "M-6 -3 Q-6 5 -1 7 L0 12 L1 7 Q6 5 6 -3 Q0 -8 -6 -3Z", "#a81f4c");
      oval(g, 0, -1, 5.6, 4.8, "#e8386b");
      oval(g, -2, -2.6, 1.6, 1.3, "#ffb5c6");
      path(g, "M-3 4 Q0 8 3 4 L0 12Z", "#fff1ea");
    });
  },
  [plant.SPINACH](g, wave) {
    for (const [x, y, a] of [
      [-7, -6, -1.05],
      [7, -6, 1.05],
      [-4, -11, -0.5],
      [5, -11, 0.5],
      [0, -13, 0],
    ]) {
      const turn = a + wave * 0.06;
      oval(g, x, y, 4.6, 8.4, "#1d5a34", turn);
      oval(g, x - 0.5, y - 0.6, 3.6, 7, "#3c8b3f", turn);
      oval(g, x, y, 0.7, 7, "#b9dd7a", turn);
    }
  },
  [plant.BEANS](g, wave, f) {
    stem(g, 0, 1, 0, -29, 2.2, "#c08a4d");
    for (let k = 0; k < 4; k++)
      leaf(
        g,
        (k % 2 ? 5 : -5) + wave * 0.6,
        -7 - k * 6,
        5.4,
        k % 2 ? 1 : -1,
        k % 2 === 0,
      );
    for (const [x, y] of [
      [-6, -13],
      [5, -8],
      [6, -20],
      [-3, -23],
    ])
      if (f < 0.25) blossom(g, x, y, 1.4, "#f3e4ff");
      else
        swell(g, x + wave * 0.5, y, f, () => {
          oval(g, 0, 5, 1.9, 7.4, "#3f7f2a", 0.12);
          oval(g, -0.4, 4.6, 1.1, 6.6, "#9bd24a", 0.12);
        });
  },
  [plant.CABBAGE](g, wave, f) {
    for (const d of [-1, 1]) {
      oval(g, d * 8, -5, 6, 8, "#2f7d55", d * 1.05);
      oval(g, d * 7.6, -5.6, 4.6, 6.8, "#6fb377", d * 1.05);
    }
    swell(g, 0, -8, f, () => {
      oval(g, 0, 0, 9.4, 8.6, "#4f9a55");
      oval(g, -0.8, -0.8, 8.2, 7.4, "#a6d67c");
      oval(g, 2.6, 0.6, 5, 6.6, "#c5e795", -0.35);
      stem(g, -4, 5, -1, -6, 0.9, "#eef8cf");
      stem(g, -2.6, 0, -6.5, -2.4, 0.7, "#eef8cf");
      stem(g, 4, 5, 3, -5, 0.8, "#eef8cf");
    });
  },
  [plant.TULIP](g, wave, f) {
    const colors = [
      ["#b3203f", "#ef4b5f", "#ffb3b0"],
      ["#c98712", "#ffc936", "#fff0a8"],
      ["#8d3aa5", "#c66fdb", "#f3cbff"],
    ];
    for (const [k, x, top] of [
      [2, -6, -17],
      [1, 6, -18],
      [0, 0, -23],
    ]) {
      stem(g, x * 0.4, 0, x + wave, top, 1.8, "#4f8c36");
      leaf(g, x * 0.9, -7, 7.6, x * 0.07, k !== 1);
      swell(g, x + wave, top, f, () => cup(g, 0, 0, colors[k]));
    }
  },
  [plant.BROCCOLI](g, wave, f) {
    for (const d of [-1, 1]) leaf(g, d * 8, -6, 8, d * 1.1, d < 0);
    swell(g, wave * 0.4, 0, f, () => {
      path(g, "M-3 0 L-4 -11 L4 -11 L3 0Z", "#9cc46a");
      path(g, "M-3 0 L-4 -11 L-1 -11 L-1 0Z", "#c8e296");
      florets(g, ["#1f5a33", "#35823f", "#7cb851"], 1);
    });
  },
  [plant.WATERMELON](g, wave, f) {
    vine(g, wave);
    swell(g, 0, -7, f, () => {
      oval(g, 0, 0.8, 12, 8.8, "#17452b");
      oval(g, 0, 0, 11.4, 8.2, "#7cc653");
      for (const x of [-7.6, -2.6, 2.6, 7.6])
        oval(g, x, 0, 1.3, 8 - Math.abs(x) * 0.36, "#2a7a3c", x * 0.03);
      oval(g, -4.4, -4, 3.2, 1.5, "#efffc8aa", -0.3);
    });
  },
  [plant.BEETROOT](g, wave, f) {
    for (const d of [-1, 1, 0]) {
      stem(g, 0, -4, d * 6 + wave, -18, 1.5, "#b3214f");
      leaf(g, d * 6 + wave, -18, 6.4, d * 0.45, d === 0);
    }
    swell(g, 0, -4, f, () => {
      path(g, "M-7 -2 Q-6 6 -1 7 L0 12 L1 7 Q6 6 7 -2 Q0 -8 -7 -2Z", "#5a1436");
      oval(g, -0.4, -0.6, 6, 5, "#96245a");
      oval(g, -2.4, -2.2, 2, 1.4, "#e07ba6");
    });
  },
  [plant.ZUCCHINI](g, wave, f) {
    vine(g, wave);
    blossom(g, 1, -14, 2.8, "#ffb928");
    for (const [x, y, a] of [
      [-4, -5, 1.25],
      [5, -4, -1.1],
    ])
      swell(g, x, y, f, () => {
        oval(g, 0, 0, 3.4, 9.2, "#184d2c", a);
        oval(g, -0.5, -0.8, 2.3, 8, "#3f8b3c", a);
        oval(g, -0.8, -1.4, 0.7, 6.4, "#b3dd72", a);
      });
  },
  [plant.CAULIFLOWER](g, wave, f) {
    for (const d of [-1, 1]) {
      oval(g, d * 8, -8, 5, 9.4, "#3c7d43", d * 0.6);
      oval(g, d * 7.5, -8.4, 3.7, 8, "#8cc25e", d * 0.6);
    }
    swell(g, 0, 4, f, () =>
      florets(g, ["#cdbf97", "#f6edd2", "#ffffff"], 0.86),
    );
    oval(g, 0, -1, 7, 3.4, "#5b9d48");
    oval(g, wave * 0.2, -1.6, 5.4, 2, "#a5d36d");
  },
  [plant.RASPBERRY](g, wave, f) {
    bush(g, wave, "#2f6a35", "#68a63c");
    for (const [x, y] of [
      [-6, -8],
      [6, -10],
      [-1, -15],
      [7, -20],
      [-7, -18],
    ])
      if (f < 0.25) blossom(g, x, y, 1.4, "#ffffff");
      else
        swell(g, x + wave, y, f, () => {
          for (const [a, b] of berries)
            oval(g, a * 0.8, b * 0.8, 1.7, 1.7, "#a3123c");
          for (const [a, b] of berries)
            oval(g, a * 0.8 - 0.3, b * 0.8 - 0.4, 1.1, 1, "#ec3a5f");
          oval(g, 0, -4.2, 2, 0.9, "#75b046");
        });
  },
  [plant.CANTALOUPE](g, wave, f) {
    vine(g, wave);
    swell(g, 0, -7, f, () => {
      oval(g, 0, 0.8, 9.6, 8.8, "#8b6a35");
      oval(g, 0, 0, 9, 8.2, "#dcb469");
      for (const x of [-6, -2, 2, 6])
        oval(g, x, 0, 0.7, 7.8 - Math.abs(x) * 0.4, "#a8bb62", x * 0.04);
      for (const [x, y] of [
        [-4, -3],
        [0, -5],
        [4, -2],
        [-3, 3],
        [2, 2],
      ])
        oval(g, x, y, 1.6, 0.5, "#fff0c0", x * 0.2);
    });
  },
  [plant.ROSE](g, wave, f) {
    bush(g, wave, "#23573a", "#4b8f45");
    for (const [x, y, r] of [
      [-6, -13, 4.4],
      [7, -16, 4.6],
      [0, -23, 5.2],
    ])
      swell(g, x + wave, y, f, () => roseHead(g, 0, 0, r));
  },
  [plant.GRAPES](g, wave, f) {
    for (const x of [-10, 10]) stem(g, x, 1, x, -25, 2.2, "#a36b3c");
    stem(g, -11, -23, 11, -23, 1.8, "#c98d52");
    for (const x of [-8, 0, 8]) {
      oval(g, x + wave * 0.6, -24, 5.6, 4.6, "#38713a");
      oval(g, x - 0.7 + wave * 0.6, -25, 4.2, 3.2, "#83ba45");
    }
    for (const x of [-5, 5])
      swell(g, x + wave * 0.6, -19, f, () => {
        for (let row = 0; row < 4; row++)
          for (let k = 0; k < 4 - row; k++)
            bead(
              g,
              (k - (3 - row) / 2) * 2.9,
              row * 3.4,
              1.9,
              (k + row) % 2 ? "#6c3aa0" : "#8d55c4",
            );
      });
  },
  [plant.PINEAPPLE](g, wave, f) {
    for (const [x, a] of [
      [-9, -1.1],
      [9, 1.1],
      [-6, -0.75],
      [6, 0.75],
    ]) {
      oval(g, x, -5, 2, 9, "#2d6b3c", a);
      oval(g, x - 0.4, -5.6, 1, 7.6, "#7eb653", a);
    }
    swell(g, 0, -9, f, () => {
      for (const a of [-0.65, 0.65, -0.3, 0.3, 0])
        oval(
          g,
          a * 7,
          -13 + Math.abs(a) * 3,
          1.7,
          6.4,
          a ? "#3c8145" : "#77b852",
          a + wave * 0.04,
        );
      oval(g, 0, 0, 6.6, 8.6, "#9a5a14");
      oval(g, -0.3, -0.4, 5.9, 7.9, "#f0a527");
      for (let row = -2; row <= 2; row++)
        for (let k = -1; k <= 1; k++) {
          const x = k * 3.6 + (row % 2 ? 1.8 : 0);
          if (Math.abs(x) < 5) oval(g, x, row * 3, 1.2, 1, "#ffdc6b");
        }
    });
  },
  [plant.COFFEE](g, wave, f) {
    bush(g, wave, "#1c4d33", "#38804a");
    for (const [x, y] of [
      [-7, -8],
      [-4, -10],
      [7, -9],
      [4, -12],
      [-5, -17],
      [6, -19],
      [0, -20],
    ])
      if (f < 0.25) blossom(g, x, y, 1.1, "#ffffff");
      else
        bead(
          g,
          x + wave,
          y,
          1.2 + f * 1.1,
          f < 0.7 ? "#a9c04a" : (x + y) % 2 ? "#d02f2a" : "#ec5236",
        );
  },
  [plant.DRAGON_FRUIT](g, wave, f) {
    stem(g, 0, 1, 0, -20, 4.6, "#2f7443");
    stem(g, -1, 0, -1, -20, 1.3, "#8cc765");
    for (const d of [-1, 1]) {
      g.beginPath();
      g.moveTo(0, -19);
      g.quadraticCurveTo(d * 8, -29, d * 11 + wave, -13);
      g.lineWidth = 4;
      g.strokeStyle = d < 0 ? "#3f8b4c" : "#2f7443";
      g.stroke();
      swell(g, d * 10.5 + wave, -9, f, () => {
        for (const a of [-0.8, 0.8, 0])
          oval(g, a * 4, 4.4 - Math.abs(a) * 2, 1.2, 3.4, "#8fc653", -a);
        oval(g, 0, 0, 4.6, 5.8, "#a3145c");
        oval(g, -0.4, -0.5, 3.8, 4.9, "#ee3a86");
        for (const [x, y] of [
          [-3, -1],
          [3, -1],
          [0, 2],
        ])
          oval(g, x, y, 0.9, 2, "#b8df66", x * 0.2);
      });
    }
    swell(g, wave * 0.4, -24, f, () => {
      oval(g, 0, 0, 4, 5, "#a3145c");
      oval(g, -0.4, -0.5, 3.2, 4.1, "#f5559a");
      oval(g, 0, -5, 1, 2.6, "#a6d85e");
    });
  },
};
export function gardenPlant(g, id, wave, f) {
  g.lineCap = "round";
  drawings[id](g, wave, f);
}
