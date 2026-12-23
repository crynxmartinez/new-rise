import { model, oval } from "./models.js";
import { offset } from "./world.js";

// Round and small prop shapes that share the box model's light: bright tops,
// mid left faces and dark right faces. Coordinates are in tiles.
export function props(g) {
  const { box, face } = model(g);
  const wide = 61,
    tall = 37;
  function cylinder(x, y, z, r, h, [top, light, dark]) {
    const low = offset(x, y, z),
      high = offset(x, y, z + h);
    const shade = g.createLinearGradient(
      low.x - r * wide,
      0,
      low.x + r * wide,
      0,
    );
    shade.addColorStop(0, light);
    shade.addColorStop(0.45, light);
    shade.addColorStop(1, dark);
    g.fillStyle = shade;
    g.beginPath();
    g.ellipse(low.x, low.y, r * wide, r * tall, 0, 0, Math.PI);
    g.lineTo(high.x - r * wide, high.y);
    g.ellipse(high.x, high.y, r * wide, r * tall, 0, Math.PI, 0, true);
    g.closePath();
    g.fill();
    oval(g, high.x, high.y, r * wide, r * tall, top);
  }
  // A round wall that narrows from r to s.
  function taper(x, y, z, r, s, h, [top, light, dark]) {
    const low = offset(x, y, z),
      high = offset(x, y, z + h);
    const shade = g.createLinearGradient(
      low.x - r * wide,
      0,
      low.x + r * wide,
      0,
    );
    shade.addColorStop(0, light);
    shade.addColorStop(0.45, light);
    shade.addColorStop(1, dark);
    g.fillStyle = shade;
    g.beginPath();
    g.ellipse(low.x, low.y, r * wide, r * tall, 0, 0, Math.PI);
    g.lineTo(high.x - s * wide, high.y);
    g.lineTo(high.x + s * wide, high.y);
    g.closePath();
    g.fill();
    oval(g, high.x, high.y, s * wide, s * tall, top);
  }
  function hoop(x, y, z, r, color, width = 2) {
    const p = offset(x, y, z);
    g.beginPath();
    g.ellipse(p.x, p.y, r * wide, r * tall, 0, 0, Math.PI);
    g.strokeStyle = color;
    g.lineWidth = width;
    g.stroke();
  }
  function cap(x, y, z, r, h, light, dark, round = false) {
    const p = offset(x, y, z),
      top = offset(x, y, z + h);
    const shade = g.createLinearGradient(p.x - r * wide, 0, p.x + r * wide, 0);
    shade.addColorStop(0, light);
    shade.addColorStop(0.42, light);
    shade.addColorStop(round ? 1 : 0.62, dark);
    g.fillStyle = shade;
    g.beginPath();
    g.ellipse(p.x, p.y, r * wide, r * tall, 0, 0, Math.PI);
    if (round)
      g.bezierCurveTo(
        p.x - r * wide,
        top.y - 4,
        p.x + r * wide,
        top.y - 4,
        p.x + r * wide,
        p.y,
      );
    else g.lineTo(top.x, top.y);
    g.closePath();
    g.fill();
  }
  function dot(x, y, z, w, h, color, angle) {
    const p = offset(x, y, z);
    oval(g, p.x, p.y, w, h, color, angle);
  }
  function line(a, b, width, color) {
    const p = offset(...a),
      q = offset(...b);
    g.beginPath();
    g.moveTo(p.x, p.y);
    g.lineTo(q.x, q.y);
    g.lineWidth = width;
    g.lineCap = "round";
    g.strokeStyle = color;
    g.stroke();
  }
  const barrel = (x, y, z = 0.12, r = 0.13) => {
    cylinder(x, y, z, r, 0.3, ["#d99a5a", "#b06d38", "#6e4029"]);
    hoop(x, y, z + 0.08, r, "#4d4a50");
    hoop(x, y, z + 0.23, r, "#4d4a50");
  };
  const sack = (x, y, z = 0.12, color = "#f0dcaa") => {
    dot(x, y, z + 0.11, 10, 9, "#a98756");
    dot(x, y, z + 0.13, 9, 8, color);
    dot(x, y, z + 0.29, 4, 3, color);
    dot(x, y, z + 0.25, 3.4, 1.4, "#a34e33");
  };
  const crate = (x, y, z, fill, size = 0.3) => {
    box(x, y, z, size, size, 0.2, ["#8a5531", "#c98a4d", "#91592f"]);
    for (const h of [0.02, 0.13])
      box(x - 0.01, y + size, z + h, size + 0.02, 0.015, 0.05, [
        "#efbe7c",
        "#e4ab67",
        "#a56b3b",
      ]);
    if (fill)
      for (const [u, v] of [
        [0.3, 0.3],
        [0.7, 0.35],
        [0.35, 0.72],
        [0.72, 0.72],
      ])
        dot(x + u * size, y + v * size, z + 0.24, 4.6, 4.2, fill);
  };
  const bale = (x, y, z) => {
    box(x, y, z, 0.38, 0.28, 0.22, ["#ffe079", "#eab043", "#b97a30"]);
    for (const u of [0.09, 0.26])
      box(x + u, y - 0.005, z, 0.03, 0.295, 0.226, [
        "#b5763a",
        "#a1622f",
        "#7d4a28",
      ]);
  };
  return {
    box,
    face,
    cylinder,
    taper,
    hoop,
    cap,
    dot,
    line,
    barrel,
    sack,
    crate,
    bale,
  };
}
