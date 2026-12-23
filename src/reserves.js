import { pay } from "./ledger.js";
import { BANK, LOG_YARD, STONE_YARD, GOLD_MINE, STONE_MINE } from "./sites.js";

export const stores = [LOG_YARD, STONE_YARD, BANK];
export const stockNames = ["Timber", "Stone", "Gold"];
export const bonus = [100, 100, 5000];
const locations = new WeakMap();
export function storageChanged(s, i, p) {
  const list = locations.get(s);
  if (!list) return;
  if (stores.includes(p?.building)) list.add(i);
  else list.delete(i);
}

// Index just the storage anchors. Read their current ranks so construction,
// upgrades and undo do not need an extra world scan on each deposit.
export function limits(s) {
  let list = locations.get(s);
  if (!list) {
    locations.set(s, (list = new Set()));
    s.plots.forEach((p, i) => {
      if (stores.includes(p?.building)) list.add(i);
    });
  }
  const level = s.level - 1;
  const result = [150 + 25 * level, 150 + 25 * level, 5000 + 500 * level];
  for (const i of list) {
    const p = s.plots[i];
    if (!p || (p.until && !p.upgrading)) continue;
    const k = stores.indexOf(p.building);
    if (k >= 0) result[k] += bonus[k] * (p.rank || 1);
  }
  return result;
}
export const balance = (s, k) => (k === 2 ? s.coins : s.materials[k]);
export const room = (s, k) => Math.max(0, limits(s)[k] - balance(s, k));

// Completed jobs, refunds and one-off rewards must survive a full barn.
// Purchases and repeatable production check available room before proceeding.
export function credit(s, k, n, reason = "Rewards and refunds") {
  const taken = Math.min(n, room(s, k));
  if (k === 2) pay(s, taken, reason);
  else s.materials[k] += taken;
  if (n > taken) (s.pendingResources ??= [0, 0, 0])[k] += n - taken;
  return taken;
}
export function claimResources(s) {
  const pending = s.pendingResources;
  if (!pending) return 0;
  delete s.pendingResources;
  return pending.reduce((n, amount, k) => n + credit(s, k, amount), 0);
}

export function extractStone(s, p, now) {
  if (p.building !== STONE_MINE || p.until) return 0;
  p.nextStone ??= now + 60000;
  if (p.nextStone > now) return 0;
  const minutes = 1 + Math.floor((now - p.nextStone) / 60000);
  const made = Math.min(minutes * 2 * (p.rank || 1), room(s, 1));
  s.materials[1] += made;
  p.nextStone += minutes * 60000;
  s.valley.dirty = true;
  return made;
}

export const goldYield = (p) => 30 * (p.rank || 1);
export const goldJob = (j) =>
  j?.action === "Prospect" || j?.action === "Return gold";
export function expedition(s, i) {
  if (s.plots[i]?.building !== GOLD_MINE) return;
  for (const [k, w] of Object.entries(s.valley.workers)) {
    const job = w.queue.find((j) => goldJob(j) && j.choice === i);
    if (job) return { k, w, job };
  }
}
