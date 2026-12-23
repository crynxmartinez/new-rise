import { canBuild, owned, mapRevision } from "./farm.js";
import { buildings } from "./land.js";
import { maxLevel } from "./footprints.js";
import { buildingPlan, expansionPlan } from "./expansion.js";
import { ready } from "./catalog.js";
import {
  shortText,
  partsOf,
  improveParts,
  lacking,
  hasParts,
} from "./costs.js";

export const MAX_PLANS = 20;
const SIZE = 100;

export const planCells = (s, { id, i, rotated }) =>
  buildingPlan(s, i, id, rotated).cells.map((c) => c.i);
export const validPlans = (plans) =>
  plans === undefined ||
  (Array.isArray(plans) &&
    plans.length <= MAX_PLANS &&
    plans.every(
      (p) =>
        Number.isInteger(p?.id) &&
        !!buildings[p.id] &&
        Number.isInteger(p.i) &&
        p.i >= 0 &&
        p.i < SIZE * SIZE &&
        typeof p.rotated === "boolean",
    ));
// Lets a planned site show on the map before its materials exist.
export function addPlan(s, { id, i, rotated = false }, now) {
  const plans = s.valley.plans ?? [];
  if (!buildings[id] || (buildings[id].level || 1) > s.level)
    return "Upgrade the barn first";
  if (plans.length >= MAX_PLANS) return "Finish or remove a plan first";
  const site = buildingPlan(s, i, id, rotated, now);
  if (site.error) return site.error;
  if (site.sites.length) return "Clear the trees and rocks here first";
  const plan = { id, i, rotated };
  const cells = new Set(planCells(s, plan));
  if (plans.some((p) => planCells(s, p).some((c) => cells.has(c))))
    return "Another plan is already here";
  s.valley.plans = [...plans, plan];
  return "";
}
export function dropPlan(s, i) {
  const plans = s.valley.plans ?? [];
  const rest = plans.filter((p) => p.i !== i);
  if (rest.length === plans.length) return false;
  if (rest.length) s.valley.plans = rest;
  else delete s.valley.plans;
  return true;
}
export function planStatus(s, plan, now) {
  const site = buildingPlan(s, plan.i, plan.id, plan.rotated, now);
  if (site.error || !owned(s, plan.i))
    return "Blocked · move or remove the plan";
  if (site.sites.length) return "Clear the trees and rocks";
  if (canBuild(s, plan.id)) return "";
  const { wood, stone } = buildings[plan.id];
  return "Needs " + shortText(s, wood, stone, partsOf(plan.id));
}

// Marked buildings upgrade themselves while gold stays above the limit.
export const growing = (s, i) => s.plots[i]?.grow > (s.plots[i]?.rank || 1);
const growSites = new WeakMap();
export function growList(s) {
  const revision = mapRevision(s);
  let known = growSites.get(s);
  if (known?.revision !== revision) {
    const sites = [];
    for (let i = 0; i < s.plots.length; i++)
      if (s.plots[i]?.grow !== undefined) sites.push(i);
    known = { revision, sites };
    growSites.set(s, known);
  }
  return known.sites.filter((i) => s.plots[i]?.grow !== undefined);
}
export function setGrowth(s, i, target) {
  const p = s.plots[i];
  if (p?.building === undefined) return false;
  const top = maxLevel(p.building);
  if (!Number.isInteger(target) || target > top) return false;
  growSites.delete(s);
  if (target <= (p.rank || 1)) delete p.grow;
  else p.grow = target;
  return true;
}
export const growFloor = (s) =>
  Math.max(s.valley.goldFloor || 0, s.valley.growKeep || 0);
const goldCost = (s, p) => (s.valley.stock[8] ? 0 : 40 * (p.rank || 1));
export function growStatus(s, i, now) {
  const p = s.plots[i];
  if (p.until) return "Upgrading";
  if (expansionPlan(s, i, now)?.blocked) return "Needs clear land beside it";
  const parts = improveParts(p);
  if (!hasParts(s, parts)) return "Needs " + shortText(s, 0, 0, parts);
  if (s.coins - goldCost(s, p) < growFloor(s)) return "Waiting for gold";
  if (p.queue?.length || p.listing) return "Finishing current work";
  return "";
}
// A machine stops taking new batches once its upgrade is paid for in full.
export const pausedForUpgrade = (s, i, now) =>
  growing(s, i) &&
  ["", "Finishing current work"].includes(growStatus(s, i, now));
export function runGrowth(s, now, improve) {
  let changed = false;
  for (const i of growList(s)) {
    const p = s.plots[i];
    if (p.grow <= (p.rank || 1)) {
      delete p.grow;
      changed = true;
    } else if (ready(p) && !growStatus(s, i, now) && improve(s, i, now))
      changed = true;
  }
  return changed;
}
export const growthNeeds = (s, i) => lacking(s, improveParts(s.plots[i]));
