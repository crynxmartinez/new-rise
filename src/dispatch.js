import { hasEmergency } from "./policy.js";
import { roams } from "./trades.js";
import { jobTiles, reservations, promoteReady } from "./jobs.js";
import { routeRevision } from "./routes.js";
import { obstacles, resource } from "./land.js";
import { SIZE, PLOW_COST } from "./farm.js";
import { MAX_ORDERS } from "./catalog.js";
import { canReach, workRange } from "./navigation.js";

export const workCost = (action) =>
  action === "Plow"
    ? PLOW_COST
    : action === "Mine"
      ? obstacles[1].cost
      : action === "Chop"
        ? obstacles[0].cost
        : 0;

// Reservations live only for this dispatch pass. Reuse the cached manual
// queue indexes instead of copying thousands of pending orders every frame.
export function claimsFor(s, now, map) {
  const active = [],
    animals = new Set(),
    seeds = s.seeds.slice(),
    targets = new Map();
  let gold = s.coins - (s.valley.goldFloor || 0);
  function reserve(queue) {
    const head = queue[0];
    if (!head) return;
    active.push({ tiles: jobTiles(queue), queue });
    if (head.done) return;
    if (head.action === "Plant") seeds[head.choice]--;
    gold -= workCost(head.action);
    if (head.action === "Breed") {
      animals.add(head.choice);
      animals.add(head.mate);
    }
    if (head.action === "Chop" || head.action === "Mine")
      targets.delete(head.action);
  }
  for (const w of Object.values(s.valley.workers)) reserve(w.queue);
  return {
    reserve,
    seeds,
    get gold() {
      return gold;
    },
    animalFree(id) {
      return (
        !animals.has(id) &&
        !active.some(({ queue }) => {
          const { actions } = reservations(queue);
          return (
            actions.get("Feed")?.has(id) || actions.get("Collect")?.has(id)
          );
        })
      );
    },
    available(i) {
      return !active.some(({ tiles }) => tiles.has(i));
    },
    reachable(w, i, action) {
      return canReach(map, w.cell, i, workRange(s, action, i), s);
    },
    pending(n) {
      const name = obstacles[n].action;
      if (!targets.has(name)) {
        const set = new Set(Object.keys(s.clearing ?? {}).map(Number));
        for (const { queue } of active)
          for (const i of reservations(queue).actions.get(name) || [])
            set.add(i);
        let count = 0;
        for (const i of set) if (resource(s, i, now) === n) count++;
        targets.set(name, count);
      }
      return targets.get(name);
    },
  };
}

function distanceToZone(s, w) {
  const z = s.valley.zones?.find((z) => z.id === w.zone);
  if (!w.on || !z) return Infinity;
  const x = w.cell % SIZE,
    y = Math.floor(w.cell / SIZE);
  return (
    Math.max(
      0,
      Math.min(z.a % SIZE, z.b % SIZE) - x,
      x - Math.max(z.a % SIZE, z.b % SIZE),
    ) +
    Math.max(
      0,
      Math.floor(Math.min(z.a, z.b) / SIZE) - y,
      y - Math.floor(Math.max(z.a, z.b) / SIZE),
    )
  );
}

// Hold failed routine targets only until their retry deadline or a layout change.
// This also covers farms running without Web Worker support.
const cooldowns = new WeakMap();
export function deferTarget(w, i, until) {
  let targets = cooldowns.get(w);
  if (!targets) cooldowns.set(w, (targets = new Map()));
  if (targets.size >= 32) targets.delete(targets.keys().next().value);
  targets.set(i, until);
}
export function retryNow(w) {
  cooldowns.delete(w);
  delete w.blocked;
  delete w.checkAt;
  delete w.retry;
  const job = w.queue[0];
  if (job?.wait && !job.done) delete job.wait;
}
export function retryPending(w, i, now) {
  return (w.blocked === i && w.retry > now) || cooldowns.get(w)?.get(i) > now;
}
const topology = new WeakMap(),
  wake = new WeakSet();
export function dispatchWork(s, crew, herd, now, routines, map, planWork) {
  const revision = routeRevision(s),
    prior = topology.get(s);
  const changed =
    !!prior &&
    (prior.revision !== revision ||
      s.mailbox !== prior.mailbox ||
      s.level !== prior.level);
  if (s.valley.paused) return new Map();
  if (!prior || changed)
    topology.set(s, { revision, mailbox: s.mailbox, level: s.level });
  const urgent = hasEmergency(s);
  const idle = [],
    assigned = new Map();
  const canStart = (j) =>
    !s.valley.goldFloor ||
    !workCost(j.action) ||
    s.coins - workCost(j.action) >= s.valley.goldFloor;
  for (const [key, w] of crew) {
    if (w.leaving) continue;
    if (changed) {
      if (w.retry || w.on || s.valley.assist) delete w.checkAt;
      cooldowns.delete(w);
      if (w.queue.length) wake.add(w);
      delete w.blocked;
      delete w.retry;
    }
    if (!w.queue.length) wake.delete(w);
    if (
      w.queue[0]?.wait &&
      promoteReady(w.queue, now, wake.delete(w), canStart)
    )
      assigned.set(w, true);
    const head = w.queue[0];
    if (
      !routines ||
      w.checkAt > now ||
      w.queue.length >= MAX_ORDERS ||
      (head &&
        (!(head.wait > now) ||
          head.action === "Deliver" ||
          head.auto ||
          head.done)) ||
      (!w.on &&
        !s.valley.assist &&
        !urgent &&
        w.home === undefined &&
        !roams(w.role) &&
        !w.timetable)
    )
      continue;
    idle.push({ key, w, distance: distanceToZone(s, w) });
  }
  if (!idle.length) return assigned;
  // Assigned hands get first pick over helpers. Nearest zones win, with
  // the longest idle hand breaking ties.
  idle.sort(
    (a, b) =>
      a.distance - b.distance || (a.w.checkAt || now) - (b.w.checkAt || now),
  );
  // Home and sleep checks need no indexes of other workers’ orders.
  const claims =
    urgent || s.valley.assist || idle.some(({ w }) => w.on || w.role > 4)
      ? claimsFor(s, now, map)
      : undefined;
  for (const { key, w } of idle) {
    const result = planWork(s, +key, w, herd, now, claims);
    if (result === true) claims?.reserve(w.queue);
    if (result) assigned.set(w, result);
  }
  return assigned;
}
