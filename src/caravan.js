import { oval, polygon } from "./models.js";
import { offset } from "./world.js";
const ink = "#482d29",
  leather = "#914627",
  cream = "#fff0bb",
  gold = "#ffc443",
  teal = "#13605b";
function path(g, shape, fill, edge = ink, w = 1.35) {
  const p = new Path2D(shape);
  if (fill) {
    g.fillStyle = fill;
    g.fill(p);
  }
  if (edge) {
    g.strokeStyle = edge;
    g.lineWidth = w;
    g.lineJoin = "round";
    g.lineCap = "round";
    g.stroke(p);
  }
}
function line(g, x, y, a, b, color, w) {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(a, b);
  g.lineWidth = w;
  g.lineCap = "round";
  g.strokeStyle = color;
  g.stroke();
}
function wheel(g, x, y, spin, axis) {
  g.save();
  g.translate(x, y);
  g.transform(axis.x / 51, axis.y / 51, 0, 1, 0, 0);
  oval(g, 2, -2, 18, 18, "#3d2b25");
  oval(g, 0, 0, 18, 18, "#703a22");
  oval(g, 0, 0, 16, 16, "#e09a4a");
  oval(g, 0, 0, 13, 13, "#422a22");
  g.rotate(spin);
  for (let n = 0; n < 5; n++) {
    g.rotate(Math.PI / 5);
    line(g, 0, -13, 0, 13, "#d88438", 2.2);
  }
  oval(g, 0, 0, 5.5, 5.5, "#732f1a");
  oval(g, 0, 0, 3.9, 3.9, gold);
  oval(g, 0, 0, 2, 2, "#ffeb9b");
  g.restore();
}
function mule(g, stride, t, moving, uphill) {
  g.save();
  const slope = uphill ? -0.43 : 0.43;
  const step = moving ? 1 : 0;
  const bob = Math.cos(stride * 2) * 1.55 * step + Math.sin(t * 2) * 0.6;
  oval(g, 0, 0, 32, 10, "#34461f4f", slope);
  function leg(x, z, phase, far) {
    if (uphill) z -= x * 0.95;
    const swing = step * Math.cos(phase),
      lift = step * Math.max(0, Math.sin(phase));
    const knee = x + swing * 4 + lift * (x > 0 ? 4 : -3),
      foot = x + swing * 8;
    const color = far ? "#684233" : "#985c37";
    line(g, x, z - 26 + bob, knee, z - 12 - lift * 3, color, 6.5);
    line(g, knee, z - 12 - lift * 3, foot, z - lift * 6 - 1, color, 4.4);
    line(g, foot - 1, z - lift * 6, foot + 3, z - lift * 6 + 1, "#3a2b2c", 4);
  }
  leg(-10, -11, stride + Math.PI, true);
  leg(20, 3, stride + Math.PI / 2, true);
  g.save();
  g.translate(0, bob);
  g.save();
  g.translate(-18, uphill ? -21 : -36);
  g.rotate(0.24 * Math.sin(t * 3));
  path(g, "M0 0 Q-10 -2 -12 8 L-17 20 Q-8 19 -6 11 Q-6 4 1 4Z", "#392825");
  g.restore();
  oval(g, 1, -27, 25, 13, ink, slope);
  oval(g, 1, -28, 24, 12, "#b46b39", slope);
  oval(g, -5, -33, 15, 6, "#d58c49", slope);
  if (uphill) g.transform(1, -0.72, 0, 1, 0, 0);
  path(g, "M-13 -44 L7 -36 L4 -18 L-14 -26Z", teal);
  line(g, -13, -28, 3, -21, gold, 2);
  path(
    g,
    "M7 -26 Q15 -35 15 -48 L25 -48 Q21 -30 22 -23 L16 -13 L8 -17Z",
    "#b57240",
  );
  path(
    g,
    "M7 -29 L8 -40 L11 -39 L10 -44 L14 -43 L13 -49 L23 -48 L18 -42 L13 -30Z",
    "#543024",
  );
  g.save();
  if (uphill) g.transform(1, 0.72, 0, 1, 0, -15);
  g.translate(21, -45 + Math.sin(t * 2.8) * (moving ? 2 : 1));
  g.rotate(0.06 * Math.sin(t * 2));
  for (const d of [-1, 1]) {
    g.save();
    g.translate(d * 4, -3);
    g.rotate(d * 0.4 + 0.12 * Math.sin(t * 3 + d));
    oval(g, 0, -6, 3.6, 10, ink);
    oval(g, 0, -6, 2, 7, "#e79c75");
    g.restore();
  }
  path(
    g,
    "M-8 -3 Q0 -13 9 -4 L16 9 Q15 19 7 17 L-5 9 Q-11 5 -8 -3Z",
    "#cf8249",
  );
  oval(g, 11, 12, 8, 6, "#ffe0a8", 0.35);
  oval(g, 14, 12, 1.6, 1.3, ink);
  oval(g, 1, 2, 2.4, 2.7, ink);
  oval(g, 1, 1, 1, 1, "white");
  line(g, 3, 12, 12, 5, leather, 3);
  line(g, -7, -4, 3, 12, leather, 2.2);
  oval(g, 3, 12, 2.4, 2.4, gold);
  g.restore();
  g.restore();
  leg(-19, -3, stride, false);
  leg(10, 11, stride + Math.PI * 1.5, false);
  line(g, -19, uphill ? -10 : -25, 12, uphill ? -22 : -10, ink, 3);
  line(g, 12, uphill ? -22 : -10, 21, uphill ? -44 : -29, "#5b3727", 4);
  oval(g, 13, uphill ? -23 : -14, 3, 3, gold);
  g.restore();
}
// Milo is drawn in parts so his head, arm and hat move independently of the cart.
export function driver(g, t, wave = false, ivy = false) {
  g.save();
  const bend = Math.sin(t * 2) * 0.65;
  path(g, "M-10 0 Q-12 -18 1 -20 Q14 -19 12 -2 L5 5Z", "#135e58");
  path(g, "M-5 -16 L1 0 L6 -17Z", cream);
  line(g, 6, -12, 15, -4, teal, 7);
  oval(g, 16, -3, 3.8, 3.8, "#f7b674");
  if (wave) {
    line(g, -8, -10, -17, -13, teal, 7);
    g.save();
    g.translate(-17, -13);
    g.rotate(0.4 * Math.sin(t * 6) - 0.5);
    line(g, 0, 0, 0, -10, teal, 6);
    line(g, -3, -9, 3, -9, gold, 2);
    oval(g, 0, -14, 3.8, 5, "#ffc68b");
    oval(g, 3, -13, 2, 3, "#ffc68b", 0.5);
    g.restore();
  } else {
    line(g, -9, -11, -4, -3, teal, 7);
    line(g, -4, -3, 7, 0, teal, 6);
    oval(g, 9, 0, 3.3, 3.3, "#ffbf86");
  }
  g.translate(1, -25 + bend);
  if (ivy) {
    oval(g, -4, 4, 12, 15, "#482c42");
    oval(g, -10, 15, 5, 10, "#683541");
    oval(g, 1, 0, 11, 11, "#ffbe85");
    for (const x of [-2, 7]) oval(g, x, 1, 1.5, 2, ink);
    oval(g, -5, 4, 2, 1.3, "#fa897b");
    line(g, 1, 6, 5, 6, "#a14c50", 1.5);
    oval(g, 0, -7, 14, 7, "#994469");
    oval(g, -9, -11, 7, 6, "#672342");
    oval(g, -6, -8, 4, 4, "#ffd06a");
    g.restore();
    return;
  }
  oval(g, 0, 2, 12, 12, ink);
  oval(g, -10, 3, 3, 4, "#df8a55");
  oval(g, 1, 1, 10, 10, "#ffbf80");
  path(g, "M-10 4 Q-10 15 2 16 Q12 14 11 6 Q5 12 0 7Z", "#6b3727", null);
  for (const x of [-2, 7])
    oval(g, x, 1, 1.4, Math.sin(t * 2.5) > 0.985 ? 0.24 : 2.2, ink);
  oval(g, -5, 4, 2, 1.3, "#ee8661");
  oval(g, 0, 7, 5, 2.4, ink, -0.27);
  oval(g, 7, 7, 4, 2.3, ink, 0.32);
  oval(g, 3, 4, 2.9, 2.2, "#ee945b");
  path(g, "M1 10 Q4 14 7 10Z", cream, null);
  g.rotate(-0.1 + 0.04 * Math.sin(t * 2));
  oval(g, 0, -6, 17, 5, ink);
  oval(g, 0, -7, 17, 4.5, "#d58a36");
  path(g, "M-11 -8 L-8 -18 Q-3 -23 7 -18 L11 -8 Q1 -4 -11 -8Z", "#ffca5c");
  path(g, "M-10 -12 Q0 -8 10 -12 L11 -8 Q0 -4 -11 -8Z", teal, null);
  path(g, "M-8 -9 Q-20 -14 -16 -24 Q-7 -22 -8 -9Z", "#e25131");
  line(g, -9, -9, -14, -19, "#ffbc51", 1.4);
  g.restore();
}
// Project the chassis, axles and canopy along the hitch in the same ground
// coordinates as the road. The driver and animal stay upright as it turns.
export function drawCart(g, cart, t, ivy = false) {
  const { x, y, distance, moving, heading = { u: 1, v: 0 } } = cart;
  const stride = distance / 7,
    bump = moving ? Math.sin(stride * 2) * 0.95 : 0;
  const axis = offset(heading.u, heading.v);
  const side = offset(-heading.v * 0.84, heading.u * 0.84);
  const near = side.y >= 0 ? 1 : -1,
    front = axis.y >= 0 ? 1 : -1;
  const hx = cart.lead ? cart.lead.x - x : 93,
    hy = cart.lead ? cart.lead.y - y : 42;
  const facing = cart.muleFace ?? 1;
  const point = (u, v, z) => ({
    x: u * axis.x + v * side.x,
    y: u * axis.y + v * side.y - z * 52,
  });
  function face(color, ...coords) {
    polygon(
      g,
      color,
      coords.map((c) => point(...c)),
    );
  }
  function box(u, v, z, w, d, h, colors) {
    const U = u + w,
      V = v + d,
      H = z + h,
      edge = near > 0 ? V : v,
      end = front > 0 ? U : u;
    face(colors[1], [u, edge, z], [U, edge, z], [U, edge, H], [u, edge, H]);
    face(colors[2], [end, v, z], [end, V, z], [end, V, H], [end, v, H]);
    face(colors[0], [u, v, H], [U, v, H], [U, V, H], [u, V, H]);
  }
  function wheels(side) {
    for (const u of [-0.56, 0.56]) {
      const p = point(u, side * 0.53, 0.34);
      wheel(g, p.x, p.y, distance / 18, axis);
    }
  }
  function hitch() {
    for (const d of [-1, 1]) {
      const joint = point(0.77, d * 0.32, 0.4);
      const endX = hx - facing * 7 + d * 6,
        endY = hy - 21 + d * 5;
      line(g, joint.x, joint.y, endX, endY, ink, 5);
      line(g, joint.x, joint.y - 1, endX, endY - 1, "#d79d51", 2);
    }
    g.save();
    g.translate(hx, hy);
    g.scale(facing, 1);
    mule(g, stride, t, moving, cart.uphill);
    g.restore();
  }
  function seat() {
    const p = point(0.83, near * 0.13, 0.79);
    box(0.52, -0.37, 0.54, 0.31, 0.74, 0.22, ["#d89549", "#8c482c", "#65321e"]);
    g.save();
    g.translate(p.x, p.y);
    g.scale(cart.face ?? 1, 1);
    for (const a of [-8, 9]) {
      line(g, a, 1, a + 9, 12, ink, 7);
      line(g, a + 9, 12, a + 10, 19, "#462e2a", 7);
    }
    g.scale(1.15, 1.15);
    driver(g, t, !moving && t % 6 < 2.6, ivy);
    g.restore();
    const bitX = hx + facing * 24,
      bitY = hy - (cart.uphill ? 48 : 33) - bump;
    g.strokeStyle = "#613820";
    g.lineWidth = 1.55;
    for (const d of [0, 1]) {
      const handX = p.x + (cart.face ?? 1) * (d ? 18 : 10);
      g.beginPath();
      g.moveTo(handX, p.y - 3 * d);
      g.quadraticCurveTo(
        (handX + bitX) / 2,
        (p.y + bitY) / 2 + 9 + d * 7,
        bitX,
        bitY,
      );
      g.stroke();
    }
  }
  g.save();
  g.translate(x, y);
  oval(g, 0, 4, 63, 21, "#30491e4d", Math.atan2(axis.y, axis.x));
  if (moving) {
    g.save();
    for (let i = 0; i < 5; i++) {
      const p = (t * 1.7 + i * 0.2) % 1;
      g.globalAlpha = 0.35 * (1 - p);
      oval(
        g,
        -axis.x * (0.8 + p),
        -axis.y * (0.8 + p) - p * 12 + 5 * Math.sin(i * 2),
        4 + p * 8,
        3 + p * 5,
        "#fae4ac",
      );
    }
    g.restore();
  }
  if (front < 0) hitch();
  wheels(-near);
  g.save();
  g.translate(0, bump);
  box(-1, -0.46, 0.38, 2, 0.92, 0.16, ["#eab160", "#91512d", "#6b351f"]);
  if (front < 0) seat();
  box(-0.98, -0.45, 0.54, 1.54, 0.9, 0.52, ["#643d29", "#21736b", "#135452"]);
  for (const z of [0.56, 1.01]) {
    for (const d of [-0.48, 0.42])
      box(-1, d, z, 1.62, 0.06, 0.065, ["#ffc968", "#d48130", "#a95629"]);
    box(front > 0 ? 0.55 : -1, -0.48, z, 0.07, 0.96, 0.065, [
      "#ffc968",
      "#d48130",
      "#a95629",
    ]);
  }
  for (const a of [-0.94, 0.25])
    for (const b of [-0.42, 0.36])
      box(a, b, 1, 0.07, 0.07, 0.76, ["#ffcc72", "#b26732", "#69371d"]);
  for (let i = 0; i < 5; i++) {
    const p = point(-0.86 + i * 0.22, near * 0.47, 1.14);
    oval(g, p.x, p.y, 8, 8, ["#e84b2a", "#fac537", "#93b740"][i % 3]);
    oval(g, p.x - 2, p.y - 3, 2, 1, "#fff4aa");
  }
  const end = front > 0 ? 0.44 : -1.09;
  face(
    ivy ? "#532c62" : "#13514e",
    [end, -0.59, 1.61],
    [end, 0, 1.98],
    [end, 0.59, 1.61],
  );
  for (const d of [-near, near]) {
    for (let i = 0; i < 7; i++) {
      const a = -1.09 + i * 0.218,
        b = a + 0.22,
        light = i % 2 === 1,
        v = d * 0.59;
      face(
        light
          ? "#fff5ca"
          : ivy
            ? "#a269b0"
            : d === near
              ? "#208b82"
              : "#30a196",
        [a, v, 1.61],
        [a, 0, 1.98],
        [b, 0, 1.98],
        [b, v, 1.61],
      );
      if (d === near)
        face(
          light ? "#f5d796" : ivy ? "#653770" : "#15655f",
          [a, v, 1.61],
          [b, v, 1.61],
          [b, v, 1.48],
          [(a + b) / 2, v, 1.4],
          [a, v, 1.48],
        );
    }
  }
  box(-1.12, -0.03, 1.965, 1.58, 0.06, 0.04, ["#ffe696", "#ffbb41", "#c57629"]);
  if (ivy) {
    box(-1.09, -0.05, 1.98, 0.04, 0.04, 0.42, [
      "#f9ce6a",
      "#914722",
      "#bd8038",
    ]);
    face(
      "#bf4f83",
      [-1.05, 0, 2.4],
      [-1.05, 0, 2.1],
      [-0.6, 0, 2.25 + 0.05 * Math.sin(t * 4)],
    );
    for (let j = 0; j < 7; j++) {
      const p = point(-0.95 + j * 0.22, near * 0.5, 1.21);
      oval(g, p.x - 3, p.y + 6, 6, 3, "#699b46", 0.65);
      oval(g, p.x + 3, p.y + 3, 6, 3, "#9ac655", -0.58);
      oval(g, p.x, p.y, 6, 5, j % 2 ? "#ffa5c7" : "#fff0c2");
      oval(g, p.x, p.y, 2, 2, "#e3a62e");
    }
  }
  const lamp = point(0.42, near * 0.45, 1.43);
  line(g, lamp.x, lamp.y, lamp.x, lamp.y + 19, ink, 1.5);
  oval(g, lamp.x, lamp.y + 19, 5.4, 7, "#f39723");
  oval(g, lamp.x, lamp.y + 18, 3.2, 5, "#ffe7a4");
  if (front > 0) seat();
  g.restore();
  wheels(near);
  if (front > 0) hitch();
  g.restore();
}
