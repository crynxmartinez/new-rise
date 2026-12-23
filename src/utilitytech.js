import { pay } from "./ledger.js";
import { INDUSTRIAL } from "./sites.js";
import { pipeLimit } from "./lines.js";
export const retrofits = [
  {
    name: "High-flow pumps",
    level: 3,
    cost: 140,
    effect: "River pumps supply 60 instead of 40 L/min per level.",
    icon: "water",
  },
  {
    name: "Reinforced pipes",
    level: 4,
    cost: 200,
    effect:
      "Small pipes reach 12 tiles instead of 8. Mains still carry pressure for free.",
    icon: "pipe",
  },
  {
    name: "Turbine tuning",
    level: 5,
    cost: 260,
    effect: "Wind and active solar generators produce 3 extra kW per level.",
    icon: "power",
  },
];
export const upgraded = (s, k) => !!((s.valley.utilityTech || 0) & (1 << k));
export const reach = (s) => pipeLimit + (upgraded(s, 1) ? 4 : 0);
export const pumpRate = (s) => (upgraded(s, 0) ? 60 : 40);
export function retrofit(s, k) {
  const item = retrofits[k];
  if (!item || upgraded(s, k)) return "Already installed";
  if (s.level < item.level) return "Requires Barn " + item.level;
  if (s.coins < item.cost)
    return "Need " + (item.cost - s.coins) + " more gold";
  pay(s, -item.cost, "Utility upgrades");
  s.valley.utilityTech = (s.valley.utilityTech || 0) | (1 << k);
  s.valley.dirty = true;
  return "";
}
// Sample served load on the simulation clock. Store kW-seconds and L/min-seconds
// as integers. Existing checkpoints persist the seven rows with the farm.
export function recordUsage(s, grid, dt) {
  if (!dt || !grid.sites.size) return;
  const rows = (s.valley.usage ??= []);
  const day = grid.sky.day;
  if (rows.at(-1)?.day !== day) {
    rows.push({ day, c: 0, w: 0 });
    if (rows.length > 7) rows.shift();
  }
  const row = rows.at(-1);
  row.c += grid.used * dt;
  row.w += grid.water.used * dt;
}
// Sum dry tiles once per simulation step when a smart sprinkler needs them.
// A rectangle query then takes constant time even at the maximum radius.
export function dryMap(s, now, buffer = new Uint16Array(101 * 101)) {
  for (let y = 0; y < 100; y++) {
    let row = 0;
    for (let x = 0; x < 100; x++) {
      const p = s.plots[y * 100 + x];
      if (p && (p.dry || (p.fruit > now && !p.until && !p.watered))) row++;
      buffer[(y + 1) * 101 + x + 1] = buffer[y * 101 + x + 1] + row;
    }
  }
  return buffer;
}
export function radius(p) {
  const level = p.rank || 1;
  switch (p.building) {
    case 2:
      return level;
    case 9:
      return 1;
    case 10:
      return level + 2;
    case INDUSTRIAL:
      return level + 4;
    case 20:
      return level + 1;
    default:
      return 0;
  }
}
export function dryInRange(map, i, p) {
  const r = radius(p),
    x = i % 100,
    y = Math.floor(i / 100);
  const left = Math.max(0, x - r),
    right = Math.min(100, x + r + 1),
    top = 101 * Math.max(0, y - r),
    bottom = 101 * Math.min(100, y + r + 1);
  return (
    map[bottom + right] -
    map[top + right] -
    map[bottom + left] +
    map[top + left]
  );
}
