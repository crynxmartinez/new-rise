import { pay } from "./ledger.js";
import { recipes, ready, recipeFor } from "./catalog.js";

// Workshops slow down when neglected but never stop. Older farms and small
// farms run at the normal speed until a barn reaches the mechanic's level.
export const TUNE_LEVEL = 7;
export const TUNED_BATCHES = 20;
export const WORN_BATCHES = 60;
export const TUNE_COST = 40;
const CRAFT_MS = 6000;

export const wearOf = (p) => p?.wear ?? TUNED_BATCHES;
export function workFactor(p) {
  const wear = wearOf(p);
  return wear < TUNED_BATCHES ? 1.2 : wear >= WORN_BATCHES ? 0.85 : 1;
}
export const condition = (p) =>
  ({ 1.2: "Tuned · 20% faster", 1: "Good", 0.85: "Worn · 15% slower" })[
    workFactor(p)
  ];
export function wearDown(s, p, batches) {
  if (s.level < TUNE_LEVEL) return;
  p.wear = Math.min(WORN_BATCHES, wearOf(p) + batches);
}
export const needsTuning = (s, p) =>
  s.level >= TUNE_LEVEL &&
  ready(p) &&
  !!recipes[p.building] &&
  wearOf(p) >= TUNED_BATCHES;
export function tune(s, i) {
  const p = s.plots[i];
  if (!needsTuning(s, p)) return false;
  p.wear = 0;
  return true;
}
export function payTuning(s, i) {
  if (s.coins < TUNE_COST || !tune(s, i)) return false;
  pay(s, -TUNE_COST, "Machine care");
  return true;
}
// A crafter lends a hand, so every waiting batch finishes sooner.
export function craft(s, i, now) {
  const p = s.plots[i];
  if (!ready(p) || !recipeFor(p) || !p.queue?.length) return false;
  p.queue = p.queue.map((end) => Math.max(now, end - CRAFT_MS));
  return true;
}
