import { props } from "./shapes.js";
import { offset } from "./world.js";
import { oval } from "./cropart.js";
import { milestones } from "./milestones.js";

// The barn grows with the farm: a side shed at level 3, a silo at 5, a
// second wing at 7 and a clock, gilding and weathervane at 9. Everything
// stays on the three by three lot that the barn has always reserved.
const cream = ["#fff9cd", "#fff1ce", "#e2c994"],
  red = ["#ff9360", "#d84d32", "#a4332b"],
  slate = ["#6b8490", "#435766", "#26374b"],
  timber = ["#e8b373", "#aa6b40", "#68462f"],
  dark = ["#72432f", "#65392d", "#422f29"],
  lit = ["#fff9b3", "#ffdb60", "#ffef86"],
  gold = ["#fff3a2", "#f3bd45", "#bd7a2b"];

function silo(g, level) {
  const { cylinder, hoop, cap, line } = props(g);
  const x = 1.36,
    y = -1.36,
    h = level >= milestones.wing ? 3.05 : 2.65;
  cylinder(x, y, 0, 0.44, 0.16, ["#ded3b6", "#b29b7a", "#89735f"]);
  cylinder(x, y, 0.16, 0.39, h, ["#f5f4e8", "#eceadb", "#a5a79f"]);
  for (let z = 0.5; z < h; z += 0.36) hoop(x, y, z, 0.39, "#7f8a8d88", 1.6);
  cap(x, y, h + 0.16, 0.42, 0.5, "#ef7a52", "#99382f", true);
  for (const s of [-0.07, 0.07])
    line(
      [x + 0.3 + s, y + 0.2, 0.2],
      [x + 0.3 + s, y + 0.2, h],
      1.5,
      "#5b6d78",
    );
}
function wing(g, level, night) {
  const { box, face } = props(g);
  const a = -1.86,
    b = -1.05,
    back = -1.22,
    front = 0.98,
    mid = (a + b) / 2;
  box(a - 0.04, back, 0, b - a, front - back + 0.05, 0.16, [
    "#ded3b6",
    "#b29b7a",
    "#89735f",
  ]);
  box(a, back, 0.16, b - a, front - back, 1.02, red);
  for (const x of [a - 0.03, b - 0.14])
    box(x, front - 0.05, 0.14, 0.1, 0.09, 1.06, cream);
  face(red[1], [a, front, 1.18], [b, front, 1.18], [mid, front, 1.74]);
  box(mid - 0.2, front, 0.16, 0.4, 0.04, 0.72, cream);
  box(mid - 0.15, front + 0.05, 0.16, 0.3, 0.01, 0.66, night ? lit : dark);
  box(mid - 0.1, front + 0.01, 1.2, 0.2, 0.03, 0.22, night ? lit : slate);
  for (const d of [-1, 1]) {
    const eave = mid + d * 0.52;
    face(
      d === 1 ? "#415566" : "#6b8291",
      [mid, back - 0.1, 1.86],
      [eave, back - 0.1, 1.16],
      [eave, front + 0.12, 1.16],
      [mid, front + 0.12, 1.86],
    );
    face(
      "#fff2c8",
      [mid, front + 0.12, 1.86],
      [eave, front + 0.12, 1.16],
      [eave, front + 0.12, 1.06],
      [mid, front + 0.12, 1.75],
    );
  }
  box(
    mid - 0.05,
    back - 0.1,
    1.82,
    0.1,
    front - back + 0.22,
    0.08,
    level >= milestones.grand ? gold : slate,
  );
}
function shed(g, level, night) {
  const { box, face, dot, line, barrel } = props(g);
  const x = 1.19,
    right = 1.7,
    back = -1.16,
    front = 0.14;
  box(x, back, 0.02, right - x, front - back, 0.13, [
    "#ded3b6",
    "#b29b7a",
    "#89735f",
  ]);
  box(x, back, 0.15, right - x - 0.05, front - back - 0.04, 0.72, [
    "#e8b373",
    "#b8743f",
    "#8b5232",
  ]);
  for (let y = back + 0.12; y < front - 0.1; y += 0.16)
    box(right - 0.05, y, 0.15, 0.012, 0.022, 0.72, timber);
  box(right - 0.05, -0.75, 0.42, 0.02, 0.44, 0.32, cream);
  box(right - 0.03, -0.71, 0.46, 0.01, 0.16, 0.24, night ? lit : slate);
  box(right - 0.03, -0.51, 0.46, 0.01, 0.16, 0.24, night ? lit : slate);
  face(
    "#7b96a1",
    [x - 0.02, back - 0.06, 1.2],
    [right + 0.07, back - 0.06, 0.84],
    [right + 0.07, front + 0.06, 0.84],
    [x - 0.02, front + 0.06, 1.2],
  );
  for (let y = back + 0.1; y < front; y += 0.22)
    line([x, y, 1.2], [right + 0.07, y, 0.845], 1.1, "#50697888");
  box(right + 0.04, back - 0.06, 0.77, 0.04, front - back + 0.12, 0.07, slate);
  face(
    "#d0935a",
    [x, front + 0.01, 0.8],
    [right - 0.02, front + 0.01, 0.8],
    [x, front + 0.01, 1.14],
  );
  // Garden tools lean by the shed's open end.
  line([1.34, front + 0.08, 0.04], [1.28, front + 0.02, 0.86], 2.2, "#8a5532");
  line([1.5, front + 0.1, 0.04], [1.44, front + 0.02, 0.8], 2.2, "#8a5532");
  dot(1.34, front + 0.08, 0.08, 4, 6, "#b9c8cc");
  if (level >= 4) barrel(1.58, front + 0.2, 0.02, 0.1);
}
function grand(g) {
  const { box, dot, line, face } = props(g);
  // Clock over the loft, bunting and gilded corners.
  const c = offset(0, 1.31, 2.2);
  oval(g, c.x, c.y, 13, 14, "#7b4a2b");
  oval(g, c.x, c.y, 11, 12, "#ffd367");
  oval(g, c.x, c.y, 9, 10, "#fffbe6");
  line([0, 1.31, 2.2], [0, 1.31, 2.33], 2, "#3b3038");
  line([0, 1.31, 2.2], [0.1, 1.31, 2.2], 2, "#3b3038");
  for (const x of [-1.24, 1.08])
    for (const z of [0.14, 1.36]) box(x, 1.13, z, 0.18, 0.13, 0.1, gold);
  const colors = ["#ffcf4d", "#4db0aa", "#fff6da", "#e8788f"];
  for (let n = 0; n < 10; n++) {
    const u = -1.1 + n * 0.22,
      z = 1.44 - Math.sin(((n + 0.5) / 10) * Math.PI) * 0.12;
    face(
      colors[n % 4],
      [u, 1.37, z],
      [u + 0.18, 1.37, z],
      [u + 0.09, 1.37, z - 0.2],
    );
  }
  // Rooster weathervane at the front of the ridge.
  line([0, 1.1, 2.66], [0, 1.1, 3.16], 2.4, "#9b6426");
  line([-0.2, 1.1, 2.92], [0.2, 1.1, 2.92], 2, "#9b6426");
  dot(0, 1.1, 3.22, 8, 5, "#ffcf4d");
  dot(0.13, 1.1, 3.36, 3.6, 4, "#ffcf4d");
  dot(0.18, 1.1, 3.45, 2, 2.4, "#e04a35");
  dot(-0.16, 1.1, 3.36, 3.4, 6, "#f0a92f", -0.5);
}
export function barnBehind(g, level, night) {
  if (level >= milestones.silo) silo(g, level);
  if (level >= milestones.wing) wing(g, level, night);
}
export function barnFront(g, level, night) {
  if (level >= milestones.shed) shed(g, level, night);
  if (level >= milestones.grand) grand(g);
}
