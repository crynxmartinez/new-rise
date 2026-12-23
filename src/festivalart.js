import { props } from "./shapes.js";
import { offset } from "./world.js";
import { oval } from "./cropart.js";

// Decorations for the third day of each season. They hang on the barn and
// its own lot, so they never cover a field or need a free tile.
const themes = [
  ["#f7a8bf", "#fff4dc", "#a9d873", "#f2738f"],
  ["#ffd047", "#f0773f", "#5db7c0", "#fff4dc"],
  ["#e0713a", "#f5b63c", "#a5482f", "#ffe3a0"],
  ["#ffd97a", "#8fc7ec", "#fff8e2", "#f08a68"],
];
const posts = [
  [-1.4, 1.62],
  [0.1, 1.76],
  [1.6, 1.62],
];
// A point along the string between two posts, sagging in the middle.
const hang = (span, k) => {
  const [a, b] = [posts[span], posts[span + 1]];
  return [
    a[0] + (b[0] - a[0]) * k,
    a[1] + (b[1] - a[1]) * k,
    1.46 - Math.sin(Math.PI * k) * 0.26,
  ];
};
// Where the winter lanterns shine after dark, relative to the barn.
export const lanternLights = [0, 1].flatMap((span) =>
  [0.2, 0.5, 0.8].map((k) => {
    const [x, y, z] = hang(span, k);
    return offset(x, y, z - 0.12);
  }),
);
export function festivalDecor(g, season, t) {
  const { box, face, line, dot, cylinder } = props(g);
  const colors = themes[season];
  for (const [x, y] of posts) {
    cylinder(x, y, 0, 0.07, 0.12, ["#e8b373", "#aa6b40", "#68462f"]);
    line([x, y, 0.1], [x, y, 1.5], 3, "#f6ead0");
    line([x, y, 0.1], [x, y, 1.5], 1.2, colors[0]);
    dot(x, y, 1.54, 4, 4, colors[1]);
  }
  for (let s = 0; s < 2; s++) {
    const at = (k) => hang(s, k);
    for (let n = 0; n < 7; n++) {
      line(at(n / 7), at((n + 1) / 7), 1.2, "#fff4dc");
      const [x, y, z] = at((n + 0.5) / 7),
        color = colors[(n + s) % 4],
        sway = Math.sin(t * 2 + n + s * 3) * 0.02;
      if (season === 3) {
        const p = offset(x + sway, y, z - 0.12);
        oval(g, p.x, p.y, 8, 8, "#ffdf7a50");
        oval(g, p.x, p.y, 4, 5, color);
        oval(g, p.x, p.y, 2, 3, "#fffbe0");
      } else if (season === 0) {
        for (let k = 0; k < 5; k++) {
          const p = offset(x + sway, y, z - 0.05);
          oval(
            g,
            p.x + 3 * Math.cos(k * 1.257),
            p.y + 3 * Math.sin(k * 1.257),
            2.2,
            2.2,
            color,
          );
        }
        dot(x + sway, y, z - 0.05, 1.8, 1.8, "#ffc83d");
      } else
        face(color, [x - 0.08, y, z], [x + 0.08, y, z], [x + sway, y, z - 0.2]);
    }
  }
  // A small display table with this season's entries.
  box(-1.12, 1.5, 0, 0.7, 0.26, 0.24, ["#fff4dc", colors[0], colors[0]]);
  for (let n = 0; n < 4; n++)
    dot(-1.02 + n * 0.17, 1.62, 0.32, 5, 5, colors[(n + 1) % 4]);
}
