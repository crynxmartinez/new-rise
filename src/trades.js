import { recipes, ready, recipeFor } from "./catalog.js";
import { buildings } from "./land.js";
import { rankAt } from "./policy.js";
import { retryPending } from "./dispatch.js";
import { distance, learned, MASTER_BUILDERS } from "./town.js";
import { refined } from "./costs.js";
import { craft, needsTuning, tune, wearOf } from "./machines.js";
import { planStatus, dropPlan } from "./plans.js";
import { workshops } from "./chain.js";

export const BUILDER = 5,
  CRAFTER = 6,
  MECHANIC = 7;
// Couriers, builders, crafters and mechanics look after the whole farm, so
// they need no zone.
export const roams = (role) => role >= 4;
export const KIT_USES = 3;
const BUILD_MS = 15000;
const entrance = 5149;
// Longer jobs than a single swing of a tool.
const effort = { Build: 4, Craft: 5, Tune: 8 };
export const jobEffort = (action) => effort[action] ?? 1;

function nearest(s, w, sites, action, now, claims, score) {
  let best,
    top = -Infinity;
  for (const i of sites) {
    if (
      !rankAt(s, i) ||
      retryPending(w, i, now) ||
      !claims.available(i) ||
      !claims.reachable(w, i, action)
    )
      continue;
    const value = score(i) + rankAt(s, i) * 200 - distance(w.cell, i);
    if (value > top) {
      best = i;
      top = value;
    }
  }
  return best;
}
function builderJob(s, w, now, claims) {
  const active = [];
  for (let i = 0; i < s.plots.length; i++)
    if (s.plots[i]?.until > now + 2000) active.push(i);
  const plans = (s.valley.plans ?? []).filter(
    (plan) => !planStatus(s, plan, now),
  );
  const order = new Map(plans.map((plan, n) => [plan.i, -n]));
  const target =
    nearest(s, w, active, "Build", now, claims, () => 100) ??
    nearest(s, w, [...order.keys()], "Build", now, claims, (i) => order.get(i));
  if (target === undefined) {
    w.note = s.valley.plans?.length
      ? "Plans are waiting for materials"
      : "Nothing to build";
    return;
  }
  return w.kit
    ? { action: "Build", i: target }
    : { action: "Fetch", i: entrance };
}
function crafterJob(s, w, now, claims) {
  const busy = workshops(s).filter((i) => {
    const p = s.plots[i];
    return ready(p) && p.queue?.at(-1) > now + 4000;
  });
  const i = nearest(s, w, busy, "Craft", now, claims, (k) =>
    refined.includes(recipeFor(s.plots[k])[0]) ? 1000 : 0,
  );
  if (i === undefined) w.note = "No workshop needs a hand";
  return i === undefined ? undefined : { action: "Craft", i };
}
function mechanicJob(s, w, now, claims) {
  const worn = workshops(s).filter((i) => needsTuning(s, s.plots[i]));
  const i = nearest(
    s,
    w,
    worn,
    "Tune",
    now,
    claims,
    (k) => wearOf(s.plots[k]) * 10,
  );
  if (i === undefined) w.note = "Every machine is tuned";
  return i === undefined ? undefined : { action: "Tune", i };
}
const jobs = {
  [BUILDER]: builderJob,
  [CRAFTER]: crafterJob,
  [MECHANIC]: mechanicJob,
};
export function tradeWork(s, w, role, now, claims) {
  if (w.haulOff) return;
  const job = jobs[role]?.(s, w, now, claims);
  return job && { ...job, choice: 0, auto: true };
}
function build(s, w, i, now, startProject) {
  if (!w.kit) return { error: "Fetch materials first" };
  const plan = s.valley.plans?.find((p) => p.i === i);
  if (plan && !s.plots[i]?.until) {
    const error = startProject(s, plan, now);
    if (error) return { error };
    dropPlan(s, i);
    if (!s.plots[i].until)
      return { message: buildings[plan.id].name + " built" };
  }
  const p = s.plots[i];
  if (!(p?.until > now)) return { error: "Already finished" };
  const saved = BUILD_MS * (learned(s, MASTER_BUILDERS) ? 2 : 1);
  // Started must stay before the finish time, or the save is refused.
  p.until = Math.max(p.started + 1, now, p.until - saved);
  if (w.kit > 1) w.kit--;
  else delete w.kit;
  return { message: "Building " + buildings[p.building].name.toLowerCase() };
}
export function performTrade(s, w, { action, i }, now, startProject) {
  if (action === "Fetch") {
    w.kit = KIT_USES;
    return { message: "Carrying building materials" };
  }
  if (action === "Build") return build(s, w, i, now, startProject);
  if (action === "Craft")
    return craft(s, i, now)
      ? { message: "Helping at the workshop" }
      : { error: "Batch already finished" };
  if (action === "Tune")
    return tune(s, i)
      ? { message: "Machine tuned" }
      : { error: "Already tuned" };
}
export const isWorkshop = (id) => !!recipes[id];
