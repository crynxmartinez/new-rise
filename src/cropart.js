export function oval(g, x, y, w, h, c, angle = 0) {
  g.beginPath();
  g.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
  g.fillStyle = c;
  g.fill();
}

function stem(g, x, y, u, v, w, color) {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(u, v);
  g.lineWidth = w;
  g.strokeStyle = color;
  g.stroke();
}
function leaf(g, x, y, size, a, light = false) {
  oval(g, x, y, size * 0.46, size, light ? "#8bc63a" : "#3a833e", a);
  oval(
    g,
    x - 0.6,
    y - 0.6,
    size * 0.17,
    size * 0.89,
    light ? "#cee854" : "#7fbc3c",
    a,
  );
}
function blossom(g, x, y, r, color) {
  for (let k = 0; k < 5; k++) {
    const a = k * Math.PI * 0.4;
    oval(g, x + r * Math.sin(a), y + r * Math.cos(a), r * 0.76, r, color, -a);
  }
  oval(g, x, y, r * 0.65, r * 0.65, "#ffb128");
}
function bead(g, x, y, r, color) {
  oval(g, x, y + 0.75, r + 0.35, r, "#62233880");
  oval(g, x, y, r, r, color);
  oval(g, x - r * 0.32, y - r * 0.4, r * 0.35, r * 0.2, "#fff8c9be", -0.6);
}
// Four plants per tile. The canopy stays in place between pickings.
export function fieldPlant(g, id, t, progress = 1) {
  const wave = Math.sin(t * 2);
  const f = Math.min(1, Math.max(0, (progress - 0.58) / 0.42));
  for (const d of [-1, 1])
    leaf(g, d * 5, -6, 8, d * (0.9 + wave * 0.08), d < 0);
  if (id === 17 || id === 20 || id === 22) {
    for (let d = -1; d <= 1; d++) {
      const x = d * 6 + wave * 1.3,
        top = -26 + Math.abs(d) * 4;
      const cane = id === 22;
      stem(g, d * 3, 0, x, top, cane ? 4 : 1.5, cane ? "#92b935" : "#608830");
      if (cane) {
        for (let j = 1; j < 4; j++)
          stem(g, x - 2, j * -6, x + 2, j * -6, 1.3, "#d9e66e");
        leaf(g, x + d * 3, top, 7, 0.85 * d + 0.1 * wave, d < 1);
      } else {
        const rice = id === 17;
        for (let j = 0; j < 5; j++) {
          const side = j % 2 ? 1 : -1;
          oval(
            g,
            x + side * 1.3 + j * 0.45,
            top + 7 - j * 2.3,
            1.6,
            2.5,
            rice
              ? f > 0.4
                ? j % 2
                  ? "#ffc233"
                  : "#ffe992"
                : "#c1ce51"
              : j % 2
                ? "#7544c7"
                : "#bc94ff",
            side * 0.5,
          );
        }
      }
    }
    return;
  }
  if (id === 14) {
    for (let j = -2; j <= 2; j++) {
      oval(g, j * 3, -10, 5, 8, j % 2 ? "#6bad24" : "#b2dc36", j * 0.42);
      oval(g, j * 3, -12, 3.9, 5, "#d0ef60", j * 0.42);
    }
    leaf(g, 0, -6, 6, 1.5, true);
    return;
  }
  if ([11, 12, 15].includes(id)) {
    const onion = id === 12,
      potato = id === 11;
    for (let d = -1; d <= 1; d++)
      leaf(g, d * 3, -13, potato ? 6 : 10, d * 0.4 + 0.1 * wave, d !== 1);
    g.scale(0.53 + f * 0.47, 0.53 + f * 0.47);
    if (potato) {
      for (const x of [-4, 4]) {
        oval(g, x, -4, 5.8, 4.7, x < 0 ? "#c27b35" : "#eda745", x * 0.08);
        oval(g, x - 1, -6, 2.7, 1.1, "#ffdc85");
        oval(g, x + 2, -3, 1, 0.8, "#a65724");
      }
    } else {
      for (const d of [-1, 1, 0])
        oval(
          g,
          d * 3,
          -5,
          4,
          5.5,
          onion ? (d ? "#a04561" : "#de7394") : d ? "#cfb5dc" : "#fff3d7",
          d * 0.35,
        );
      oval(g, -2, -7, 1.2, 3, "#fff6ceb5", 0.4);
    }
    return;
  }
  stem(g, 0, 0, wave, -21, 2, "#497438");
  for (const d of [-1, 1]) {
    leaf(g, d * 5, -16 + d * 2, 7, d * 0.96, d > 0);
    leaf(g, d * 2, -21, 6, d * 0.45, d < 0);
    const x = d * 5 + wave,
      y = -13 + d * 2;
    if (f < 0.2) {
      blossom(g, x, y, 1.6, "#fff4bd");
      continue;
    }
    g.save();
    g.translate(x, y);
    const swell = 0.4 + 0.6 * f + 0.04 * wave;
    g.scale(swell, swell);
    if (id === 13) {
      oval(g, 0, 1, 3.7, 9, "#126239", d * 0.26);
      oval(g, -1, 0, 1.65, 8, "#7cca39", d * 0.26);
      for (let j = -1; j <= 1; j++) oval(g, 1 - j, j * 4, 0.67, 0.7, "#cae843");
    } else if (id === 16) {
      for (let j = -1; j <= 1; j++)
        oval(g, j * 2.4, 0, 3, 5.7, j ? "#d73826" : "#ff6736", j * 0.18);
      oval(g, 0, -5, 3, 1.5, "#467435");
    } else if (id === 18) {
      g.fillStyle = "#f4341e";
      g.fill(new Path2D("M-3 -4 Q6 -7 3 3 Q2 8 -5 10 Q0 6 -3 -4"));
      oval(g, -1, -1, 1, 3, "#ffb02e");
      oval(g, 0, -4, 3, 1.6, "#428038");
    } else {
      for (const [a, b] of [
        [-2, -2],
        [2, -2],
        [0, 2],
      ]) {
        bead(
          g,
          a,
          b,
          id === 21 ? 4 : 3.1,
          id === 21 ? "#fff8e6" : a > 0 ? "#4351ab" : "#646dde",
        );
        if (id === 19) oval(g, a + 0.7, b + 0.7, 1, 1, "#2f295b");
      }
    }
    g.restore();
  }
}
export function fruitIcon(g, tree) {
  g.save();
  if (tree.product === 15) {
    for (const d of [-1, 1]) {
      stem(g, 0, -14, 8 * d, 6, 1.8, "#673d25");
      bead(g, 8 * d, 7, 8, tree.color);
    }
  } else {
    stem(g, 0, -8, 2, -17, 2.6, "#704328");
    if (tree.product === 16) oval(g, 0, -4, 8, 13, tree.color);
    if (tree.product === 13) g.rotate(0.6);
    const lemon = tree.product === 13;
    oval(g, 0, 4, 13, lemon ? 16 : 13, "#883927");
    oval(g, 0, 2, 13, lemon ? 16 : 13, tree.color);
    oval(g, -5, -3, 3.1, 5.2, "#fffadb9e", 0.6);
    if (tree.product === 14) oval(g, 6, 6, 6, 8, "#ed6061aa", 0.45);
    if (tree.product === 17)
      for (let i = 0; i < 3; i++)
        oval(g, 4 + i * 2, 5 - (i % 2) * 3, 0.9, 1, "#ef631d");
  }
  leaf(g, 7, -14, 8, 1.12, true);
  g.restore();
}
export function fruitTree(g, tree, f, picked, t) {
  const size = picked ? 1 : Math.min(1, 0.28 + f * 1.42);
  const wind = Math.sin(t * 2);
  g.save();
  oval(g, 3, 1, 25 * size, 11 * size, "#3c522147");
  oval(g, 0, 0, 11, 5, "#8d5832");
  oval(g, -2, -1, 8, 3.2, "#bd773c");
  g.scale(size, size);
  g.lineCap = "round";
  stem(g, 0, -2, -2, -39, 8, "#693f29");
  stem(g, -2, -3, -4, -38, 3, "#b56c32");
  for (const d of [-1, 1]) stem(g, -1, -18, d * 17, -35, 4, "#7c4529");
  g.translate(wind * 1.35, 0);
  const bloom = f >= 0.5 && f < 0.72;
  const pink = tree.product === 14 || tree.product === 15;
  const citrus = tree.product === 13 || tree.product === 17;
  for (const [x, y, r] of [
    [-14, -39, 15],
    [13, -39, 16],
    [0, -54, 17],
    [0, -34, 14],
  ]) {
    oval(g, x, y, r, r * 0.91, citrus ? "#255a38" : "#33642f");
    oval(g, x - 1, y - 4, r * 0.95, r * 0.78, citrus ? "#398550" : "#599b31");
    oval(
      g,
      x - 3,
      y - 8,
      r * 0.76,
      r * 0.55,
      bloom && pink ? "#f49ba2" : citrus ? "#75af39" : "#8dc338",
    );
    for (let j = -1; j <= 1; j++) {
      const a = x + j * 8,
        b = y - 7 + j * j * 3;
      if (bloom)
        blossom(g, a, b, 2.2 + 0.35 * wind, pink ? "#ffe2e0" : "#fffde3");
      else leaf(g, a, b, 4, 0.9 * j + wind * 0.14, j <= 0);
    }
  }
  if (f >= 0.72) {
    for (const [x, y] of [
      [-17, -48],
      [9, -57],
      [-4, -41],
      [19, -34],
      [-13, -29],
      [4, -26],
    ]) {
      g.save();
      g.translate(x, y + Math.sin(t * 2 + x) * 0.9);
      const r = 0.12 + 0.25 * ((f - 0.72) / 0.28);
      g.scale(r, r);
      fruitIcon(g, tree);
      g.restore();
    }
  }
  if (f >= 1) {
    const a = 3 + wind * 1.5;
    oval(g, 17, -62, 1.5, a * 1.5, "#fffad3");
    oval(g, 17, -62, a, 1.6, "#fffad3");
  }
  g.restore();
}
