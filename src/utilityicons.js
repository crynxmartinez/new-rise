import { electric, flow } from "./grid.js";
import { PUMP, FILTER } from "./sites.js";
export const symbols = {
  power: "M14 2 4 14h7l-1 8 10-13h-7Z",
  water: "M12 3C10 6 5 10 5 14a7 7 0 0 0 14 0c0-4-5-8-7-11Z",
};
const shapes = {};
export function utilityIcon(ctx, type, x, y, size) {
  const path = (shapes[type] ??= new Path2D(symbols[type]));
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(size / 24, size / 24);
  ctx.translate(-12, -12);
  ctx.lineJoin = "round";
  ctx.lineWidth = 1.5;
  ctx.strokeStyle = type === "power" ? "#fff0a7" : "#b9f5ff";
  ctx.fillStyle = type === "power" ? "#ffbe33" : "#45c8f9";
  ctx.fill(path);
  ctx.stroke(path);
  if (type === "water") {
    ctx.strokeStyle = "#f1ffff";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(8, 14);
    ctx.quadraticCurveTo(8, 17, 11, 18);
    ctx.stroke();
  }
  ctx.restore();
}
export const needsPipe = (id) => !!flow[id] || id === FILTER || id === PUMP;
// A pump supplies water. Its missing outlet is a connection issue, not a dry input.
export function missingInputs(grid, id, i) {
  if (grid.sleep.has(i)) return 0;
  return (
    (electric[id] && !grid.lit.has(i) ? 1 : 0) |
    ((flow[id] || id === FILTER) && !grid.water.lit.has(i) ? 2 : 0)
  );
}
export function drawInputs(ctx, mask, x, y, scale) {
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(scale, scale);
  const half = mask === 3 ? 18 : 10;
  ctx.beginPath();
  ctx.roundRect(-half, -10, half * 2, 20, 9);
  ctx.fillStyle = "#112c32";
  ctx.fill();
  ctx.strokeStyle = "#ff946c";
  ctx.lineWidth = 1.5;
  ctx.stroke();
  if (mask & 1) utilityIcon(ctx, "power", mask === 3 ? -7 : 0, 0, 17);
  if (mask & 2) utilityIcon(ctx, "water", mask === 3 ? 7 : 0, 0, 16);
  ctx.restore();
}
