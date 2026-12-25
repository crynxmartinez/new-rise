import { sellCatalog, surplus } from "./operations.js";
import { trade } from "./farm.js";
import { trees } from "./orchard.js";
import { sellGoods } from "./livestock.js";
import { sellProduct } from "./valley.js";
import { calendar } from "./seasons.js";
import { gameNow } from "./clock.js";
import { room } from "./reserves.js";
import { MAX_RULES, sellGroups, validKeep } from "./sellrules.js";

// Goods are sold late in the evening, just before the farm saves.
export const SELL_HOUR = 23;
// Workshops need these, so they are only sold when a rule names them.
export const buildingParts = new Set([7, 8, 18, 19, 20, 21, 22, 23, 24, 25]);

function groupOf(kind, id) {
  if (kind === "produce") return "crops";
  if (kind === "goods") return "animals";
  if (buildingParts.has(id)) return null;
  return trees.some((t) => t.product === id) ? "fruit" : "crafts";
}
export const goodName = (kind, id) => {
  const item = sellCatalog[kind]?.[id];
  return item && (item.product ?? item.name);
};
export function sellName(what) {
  const group = sellGroups.find(([id]) => id === what);
  if (group) return group[1];
  const [kind, id] = String(what).split("-");
  return /^(produce|goods|stock)-\d+$/.test(what) ? goodName(kind, +id) : "";
}
export const sellRules = (s) => s.valley.autoSell?.rules ?? [];
export const autoSelling = (s) => !!s.valley.autoSell?.on;
// A farm day starts at 8 AM, so the small hours still belong to last evening.
const DAY_START = 8;
function lastEvening(s, now) {
  const { day, hour } = calendar(s, now);
  return hour >= SELL_HOUR || hour < DAY_START ? day : day - 1;
}
const update = (s, changes) => {
  s.valley.autoSell = {
    on: false,
    rules: [],
    ...s.valley.autoSell,
    ...changes,
  };
};

export function setSelling(s, on, now = gameNow()) {
  // Switching on after 11 PM waits for the next evening.
  update(s, { on, day: lastEvening(s, now) });
}
export function addRule(s, what, keep) {
  if (!sellName(what) || !validKeep(keep)) return false;
  const others = sellRules(s).filter((r) => r.what !== what);
  if (others.length >= MAX_RULES) return false;
  update(s, { rules: [...others, { what, keep }] });
  return true;
}
export function dropRule(s, what) {
  update(s, { rules: sellRules(s).filter((r) => r.what !== what) });
}
// The closest rule wins: one item, then its group, then everything.
export function sellLimits(s) {
  const keep = new Map(sellRules(s).map((r) => [r.what, r.keep])),
    limits = {};
  for (const [kind, items] of Object.entries(sellCatalog))
    for (let id = 0; id < items.length; id++) {
      const key = kind + "-" + id,
        group = groupOf(kind, id);
      const n =
        keep.get(key) ?? (group && (keep.get(group) ?? keep.get("all")));
      if (n !== undefined && n !== null) limits[key] = n;
    }
  return limits;
}
export const sellPreview = (s, now = gameNow()) =>
  surplus(s, sellLimits(s), now);

function sell(s, kind, id, qty, now) {
  if (kind === "produce") return trade(s, "sell", id, qty, now);
  return (kind === "stock" ? sellProduct : sellGoods)(s, id, qty, now);
}
// Sells what fits in gold storage and leaves the rest for tomorrow.
export function sellNow(s, now = gameNow()) {
  let count = 0,
    gold = 0;
  for (const { kind, id, qty, gold: value } of sellPreview(s, now).rows) {
    const each = value / qty,
      n = Math.min(qty, Math.floor(room(s, 2) / each));
    if (n < 1 || !sell(s, kind, id, n, now)) continue;
    count += n;
    gold += n * each;
  }
  return { count, gold };
}
// Runs once per farm day at 11 PM, or on return if that evening was missed.
export function nightlySale(s, now = gameNow()) {
  const plan = s.valley.autoSell;
  if (!plan?.on) return null;
  const evening = lastEvening(s, now);
  if (evening <= (plan.day ?? -1)) return null;
  const sold = sellNow(s, now);
  update(s, { day: evening, last: sold });
  return sold;
}
