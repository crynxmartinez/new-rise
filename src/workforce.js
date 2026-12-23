import { pay } from "./ledger.js";
import { automated } from "./grid.js";
import { calendar } from "./seasons.js";
import { held } from "./village.js";
import {
  places,
  KITCHEN,
  LODGE,
  SQUARE,
  learned,
  distance,
  villageLevel,
} from "./town.js";
import { rule } from "./policy.js";
import { ready } from "./catalog.js";
import { retryPending } from "./dispatch.js";

export const specialties = {
  swift: "Runner · faster walks",
  craft: "Artisan · faster tools",
  porter: "Porter · larger loads",
};
export const blocks = ["Work", "Meal", "Rest", "Social", "Sleep"];
export function duty(s, w, now) {
  if (!w.timetable) return;
  const { day, hour } = calendar(s, now),
    index = Math.floor(hour / 4);
  return { slot: day * 6 + index, kind: w.timetable[index] };
}
export function assignTraining(s, w, id) {
  if (
    !Object.hasOwn(specialties, id) ||
    !w ||
    w.leaving ||
    w.temporary ||
    w.specialty === id ||
    s.coins < 80 + (s.valley.goldFloor || 0)
  )
    return false;
  pay(s, -80, "Worker specialty");
  w.specialty = id;
  return true;
}
export function effort(w) {
  return (
    ((w.energy ?? 100) < 25 ? 0.82 : 1) * ((w.morale ?? 80) >= 90 ? 1.1 : 1)
  );
}
export function workSpeed(s, w, role) {
  return (
    effort(w) *
    (w.specialty === "craft" ? 1.3 : 1) *
    ((role === 0 && learned(s, 1)) || (role === 3 && learned(s, 2)) ? 1.25 : 1)
  );
}
export function moveSpeed(s, w) {
  return (
    effort(w) *
    (w.specialty === "swift" ? 1.28 : 1) *
    (w.freight && learned(s, 3) ? 1.2 : 1)
  );
}
export function tired(w, job) {
  if (["Home", "Break", "Load"].includes(job.action)) return;
  w.energy = Math.max(0, (w.energy ?? 100) - 2);
  w.hunger = Math.min(100, (w.hunger ?? 0) + 2);
  if (!w.energy || w.hunger >= 90)
    w.morale = Math.max(20, (w.morale ?? 80) - 1);
}
export function nextBreak(s, w, now, d, claims) {
  if (w.cargo || w.freight || w.queue.length) return;
  const planned = d?.kind > 0 && d.kind < 4;
  if (planned && w.lastBreak === d.slot) return;
  if (!planned && w.breakAt > now) return;
  const mealAvailable =
    s.produce[1] > Math.max(rule(s, "wheatFloor"), held(s, "produce", 1)) &&
    places(s, KITCHEN).length > 0;
  const kind = planned
    ? d.kind
    : w.hunger >= 60 && mealAvailable
      ? 1
      : w.energy < 30
        ? 2
        : w.morale < 45
          ? 3
          : 0;
  if (!kind) return;
  const options =
    kind === 1 ? [KITCHEN] : kind === 2 ? [LODGE] : [SQUARE, LODGE];
  let best,
    score = Infinity;
  for (const i of places(s)) {
    if (
      !options.includes(s.plots[i].building) ||
      !automated(s, i) ||
      retryPending(w, i, now) ||
      (claims && !claims.reachable(w, i, "Break"))
    )
      continue;
    if (
      kind === 1 &&
      s.produce[1] <= Math.max(rule(s, "wheatFloor"), held(s, "produce", 1))
    )
      continue;
    if (distance(w.cell, i) < score) {
      best = i;
      score = distance(w.cell, i);
    }
  }
  if (
    best === undefined &&
    kind !== 1 &&
    w.home !== undefined &&
    !retryPending(w, w.home, now)
  )
    best = w.home;
  if (best === undefined) {
    if (planned)
      w.note =
        kind === 1
          ? "Meal · connect power and water, stock wheat"
          : "Break · need lounge or cottage";
    return;
  }
  return {
    action: "Break",
    i: best,
    choice: kind,
    auto: true,
    ...(planned ? { slot: d.slot } : {}),
  };
}
export function takeBreak(s, w, j, now) {
  const p = s.plots[j.i];
  if (!ready(p)) return { error: "Break destination moved" };
  if (j.choice === 1) {
    if (
      p.building !== KITCHEN ||
      !automated(s, j.i) ||
      s.produce[1] <= Math.max(rule(s, "wheatFloor"), held(s, "produce", 1))
    )
      return { error: "Meal unavailable" };
    s.produce[1]--;
    w.hunger = 0;
  }
  w.energy = Math.min(100, (w.energy ?? 100) + (j.choice === 2 ? 80 : 35));
  w.morale = Math.min(
    100,
    (w.morale ?? 80) + (j.choice === 3 ? 50 : 10) + villageLevel(s),
  );
  if (j.slot !== undefined) w.lastBreak = j.slot;
  w.breakAt = now + 20000;
  return { message: blocks[j.choice] + " finished" };
}
