import { credit } from "./reserves.js";
import { crops } from "./farm.js";
import { EARLY_CROPS } from "./plantlist.js";
const neighbors = [
  "Mira’s Kitchen",
  "Hilltop Bakery",
  "Market Square",
  "Willow Inn",
  "River Café",
  "Pine Lodge",
];
export function order(s, slot) {
  const { number, level, expanded, garden } = s.orders[slot];
  const choices = crops.filter(
    (c, i) =>
      // Orders already on the board keep asking for the same crops.
      (garden || i < (expanded ? EARLY_CROPS : 11)) &&
      !c.exclusive &&
      c.season === undefined &&
      c.level <= level,
  );
  const first = (slot + Math.floor(number / 3)) % choices.length;
  const goods = [{ id: first, quantity: 3 + (Math.floor(number / 3) % 4) }];
  if (slot === 2) {
    goods[0].quantity = 2;
    goods.push({
      id: (first + 1) % choices.length,
      quantity: 2 + (number % 2),
    });
  }
  for (const g of goods) g.id = crops.indexOf(choices[g.id]);
  const base = goods.reduce(
    (sum, g) => sum + crops[g.id].price * g.quantity,
    0,
  );
  const xp = goods.reduce((sum, g) => sum + g.quantity * 4, 0);
  return {
    number,
    customer: neighbors[(number + Math.floor(number / 6)) % neighbors.length],
    goods,
    gold: Math.ceil(base * 1.35),
    xp,
    ready: goods.every((g) => s.produce[g.id] >= g.quantity),
  };
}
export function completeOrder(s, slot, number, skip = false) {
  if (!Number.isInteger(slot) || s.orders[slot]?.number !== number) return null;
  const request = order(s, slot);
  if (!skip) {
    if (!request.ready) return null;
    for (const { id, quantity } of request.goods) s.produce[id] -= quantity;
    credit(s, 2, request.gold);
    if ((s.xp % 50) + request.xp >= 50) credit(s, 2, 25);
    s.xp += request.xp;
    s.delivered++;
  }
  s.orders[slot] = {
    number: number + 3,
    level: s.level,
    expanded: true,
    garden: true,
  };
  return request;
}
export function readyCount(s) {
  return s.orders.filter((_, slot) => order(s, slot).ready).length;
}

// Roll only the current board. Missing several days never requires a replay.
export function refreshOrders(s, day) {
  if (s.orderDay === undefined) {
    s.orderDay = day;
    return true;
  }
  if (s.orderDay >= day) return false;
  const used = new Set();
  for (let slot = 0; slot < s.orders.length; slot++) {
    const old = order(s, slot),
      entry = s.orders[slot];
    const start = 1 + ((s.merchant.start + day * 17 + slot * 13) % 19);
    for (let attempt = 0; attempt < 24; attempt++) {
      s.orders[slot] = {
        number: entry.number + 3 * (start + attempt),
        level: s.level,
        expanded: true,
        garden: true,
      };
      const next = order(s, slot);
      if (next.goods[0].id === old.goods[0].id || used.has(next.goods[0].id))
        continue;
      used.add(next.goods[0].id);
      break;
    }
  }
  s.orderDay = day;
  return true;
}
