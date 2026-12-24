// Small brush strokes shared by every crop and fruit tree.
export function oval(g, x, y, w, h, c, angle = 0) {
  g.beginPath();
  g.ellipse(x, y, w, h, angle, 0, Math.PI * 2);
  g.fillStyle = c;
  g.fill();
}

export function stem(g, x, y, u, v, w, color) {
  g.beginPath();
  g.moveTo(x, y);
  g.lineTo(u, v);
  g.lineWidth = w;
  g.strokeStyle = color;
  g.stroke();
}
export function leaf(g, x, y, size, a, light = false) {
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
export function blossom(g, x, y, r, color) {
  for (let k = 0; k < 5; k++) {
    const a = k * Math.PI * 0.4;
    oval(g, x + r * Math.sin(a), y + r * Math.cos(a), r * 0.76, r, color, -a);
  }
  oval(g, x, y, r * 0.65, r * 0.65, "#ffb128");
}
export function bead(g, x, y, r, color) {
  oval(g, x, y + 0.75, r + 0.35, r, "#62233880");
  oval(g, x, y, r, r, color);
  oval(g, x - r * 0.32, y - r * 0.4, r * 0.35, r * 0.2, "#fff8c9be", -0.6);
}
