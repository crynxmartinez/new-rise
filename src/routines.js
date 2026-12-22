import { ranchTask, spareWheat, refillWheat } from "./breeding.js";
import { yards } from "./pastures.js";
import { fruitReady } from "./orchard.js";
import { held, farmFacilities } from "./village.js";
import { gameNow } from "./clock.js";
import { claimsFor, deferTarget, retryPending } from "./dispatch.js";
import { distance as dist } from "./navigation.js";
import { SIZE, owned, canPlace, remaining, crops, needsWater } from "./farm.js";
import { resource, obstacles } from "./land.js";
import { calendar } from "./seasons.js";
import { workerType, ready, COTTAGE, capacityOf, levelOf } from "./catalog.js";

export const zones = [
  ["Field", "#238fbd", 0, "Plow, sow, water, harvest and replant."],
  ["Woodlot", "#368350", 1, "Cut trees until the barn has enough timber."],
  ["Quarry", "#7960bd", 2, "Mine rocks until the barn has enough stone."],
  [
    "Pasture",
    "#146e66",
    3,
    "Ranchers collect and feed animals inside this work area. Use fences to keep animals in.",
  ], // Reserved old building-site ID. Keep orchard and garden IDs stable.
  ,
  [
    "Orchard",
    "#c04880",
    0,
    "Barn 5 · Water trees, pick fruit and deliver it to the barn.",
  ],
  ["Vegetable garden", "#548b23", 0, "Grow and replant the crop you select."],
];
export const label = (z) => zones[z.kind][0] + " " + z.id;
export const zoneFor = (s, w) => s.valley.zones?.find((z) => z.id === w.zone);
export function bounds(a, b) {
  return {
    left: Math.min(a % 100, b % 100),
    top: Math.floor(Math.min(a, b) / 100),
    right: Math.max(a % 100, b % 100),
    bottom: Math.floor(Math.max(a, b) / 100),
  };
}
export function contains(z, i) {
  if (!z || !Number.isInteger(i)) return false;
  const { left, right, top, bottom } = bounds(z.a, z.b);
  return (
    i % 100 >= left &&
    i % 100 <= right &&
    Math.floor(i / 100) >= top &&
    Math.floor(i / 100) <= bottom
  );
}
export function createZone(s, kind, a, b, crop = 0) {
  if (
    s.level < (kind === 5 ? 5 : 4) ||
    !zones[kind] ||
    !owned(s, a) ||
    !owned(s, b) ||
    !crops[crop] ||
    crops[crop].level > s.level
  )
    return null;
  const list = (s.valley.zones ??= []);
  const id = 1 + list.reduce((max, z) => Math.max(max, z.id), 0);
  const z = { id, kind, a, b, crop };
  list.push(z);
  return z;
}
export function pause(w) {
  w.on = false;
  w.note = "Routine paused";
  w.queue = w.queue.filter((j) => !j.auto || j.done);
  delete w.checkAt;
}
export function assignZone(s, k, z) {
  const w = s.valley.workers[k];
  if (!w || !z || zones[z.kind]?.[2] !== workerType(k, w)) return false;
  pause(w);
  if (w.zone !== z.id) {
    delete w.extraZones;
  }
  w.zone = z.id;
  w.on = true;
  w.note = "Checking " + label(z);
  return true;
}
export function setHome(s, k, i, now = gameNow()) {
  const w = s.valley.workers[k];
  if (
    !w ||
    w.leaving ||
    !ready(s.plots[i]) ||
    s.plots[i].building !== COTTAGE ||
    Object.values(s.valley.workers).some(
      (other) => other.home === i || (other !== w && other.pendingHome === i),
    )
  )
    return false;
  if (w.due) w.left = Math.max(0, w.due - now);
  delete w.due;
  delete w.legacy;
  delete w.pendingHome;
  w.home = i;
  w.note = "Moved in";
  w.queue = w.queue.filter((j) => j.action !== "Home");
  delete w.checkAt;
  return true;
}
export function train(s, k, key) {
  const w = s.valley.workers[k];
  if (!w || !["pack", "tools"].includes(key)) return false;
  const n = w[key] || 0,
    cost = (n + 1) * 35;
  if (n >= 3 || s.coins < cost || n >= levelOf(w)) return false;
  s.coins -= cost;
  w[key] = n + 1;
  return true;
}
export const loadOf = (w) =>
  (w.goodsCargo?.reduce((a, b) => a + b, 0) || 0) +
  (w.cargo?.reduce((a, b) => a + b, 0) || 0) +
  (w.fruitCargo?.reduce((a, b) => a + b, 0) || 0);
export const atHome = (w) => w.home !== undefined && w.cell === w.home;
// A zone shares one short-lived candidate list across its workers. Scan a
// large area in slices. Recheck the selected tile against live state before use.
const boards = new WeakMap();
function taskAt(s, z, i, now) {
  if (i === s.mailbox) return;
  if (z.kind === 1 || z.kind === 2) {
    if (!s.clearing?.[i] && resource(s, i, now) === z.kind - 1)
      return obstacles[z.kind - 1].action;
    return;
  }
  const p = s.plots[i];
  if (z.kind === 5) {
    if (fruitReady(p, now)) return "Pick";
    if (needsWater(p, now)) return "Water";
  } else if (p?.id !== undefined) {
    if (p.dry) return "Water";
    if (!remaining(p, now)) return "Harvest";
  } else if (
    p &&
    p.wing === undefined &&
    p.building === undefined &&
    p.item === undefined
  )
    return "Plant";
  else if (!p && !s.restored?.[i] && canPlace(s, i, now)) return "Plow";
}

const scanLimit = 320;
function zoneTasks(s, z, now) {
  let board = boards.get(z);
  if (
    !board ||
    board.until <= now ||
    board.a !== z.a ||
    board.b !== z.b ||
    board.kind !== z.kind
  ) {
    const { left, right, top, bottom } = bounds(z.a, z.b);
    board = {
      a: z.a,
      b: z.b,
      kind: z.kind,
      left,
      top,
      width: right - left + 1,
      total: (bottom - top + 1) * (right - left + 1),
      cursor: 0,
      tasks: new Map(),
    };
    boards.set(z, board);
  }
  if (!board.until) {
    const limit = Math.min(board.total, board.cursor + scanLimit);
    for (; board.cursor < limit; board.cursor++) {
      const i =
        (board.top + Math.floor(board.cursor / board.width)) * 100 +
        board.left +
        (board.cursor % board.width);
      const action = taskAt(s, z, i, now);
      if (!action) continue;
      if (!board.tasks.has(action)) board.tasks.set(action, []);
      const rows = board.tasks.get(action);
      (rows[Math.floor(i / SIZE)] ??= []).push(i);
    }
    if (board.cursor < board.total) return;
    board.until = now + 500;
  }
  return board.tasks;
}

export const scanning = Symbol("scanning");
function checking(w, now) {
  w.checkAt = now + 1;
  w.note = "Checking zone";
  return scanning;
}
function choose(s, w, z, herd, now, claims) {
  let unreachable = false;
  function available(i, action) {
    if (retryPending(w, i, now) || !claims.available(i)) return false;
    if (claims.reachable(w, i, action)) return true;
    unreachable = true;
    return false;
  }
  const job = (action, i, choice = 0) => ({ action, i, choice, auto: true });
  if (z.kind === 3) {
    let blocker = "";
    for (const home of yards(s).homes.keys()) {
      if (
        !contains(z, home) ||
        !s.plots[home]?.ranch?.target ||
        !available(home, "Breed")
      )
        continue;
      const plan = ranchTask(s, home, now);
      if (
        plan.action &&
        claims.animalFree(plan.choice) &&
        (plan.mate === undefined || claims.animalFree(plan.mate))
      )
        return { ...plan, i: home, auto: true };
      blocker ||= plan.reason;
    }
    for (const type of ["Collect", "Feed"])
      for (const [id, a] of s.animals.entries()) {
        const policy = s.plots[a.home]?.ranch;
        if (
          type === "Feed" ? policy?.feed === false : policy?.collect === false
        )
          continue;
        const here =
          herd[id]?.cell >= 0 ? herd[id].cell : (a.lastCell ?? a.home);
        const i = here >= 0 ? here : a.home;
        if (!contains(z, i) || !available(i, type) || !claims.animalFree(id))
          continue;
        if (
          type === "Collect"
            ? a.ready <= now
            : a.ready > now &&
              !a.fed &&
              (a.trait === 2 || spareWheat(s, a.home) > 0)
        )
          return job(type, i, id);
      }
    if (
      s.valley.refill &&
      (refillWheat(s) || s.valley.stock[3] > held(s, "stock", 3))
    ) {
      for (const i of farmFacilities(s).feeders) {
        const p = s.plots[i];
        if (
          ready(p) &&
          p.building === 6 &&
          contains(z, i) &&
          available(i, "Refill") &&
          (p.feed || 0) < 3
        )
          return job("Refill", i);
      }
    }
    w.note = unreachable
      ? "No route · check fences and gates"
      : blocker || "Waiting for animals or wheat";
    return;
  }
  const gather = z.kind === 1 || z.kind === 2;
  if (gather) {
    const n = z.kind - 1,
      pending = claims.pending(n);
    if (s.materials[n] + pending * obstacles[n].yield >= (w.goal ?? 10)) {
      w.note = "Stock target met";
      return;
    }
    if (claims.gold < obstacles[n].cost) {
      w.note = "Waiting for gold";
      return;
    }
  }
  const tasks = zoneTasks(s, z, now);
  if (!tasks) return checking(w, now);
  for (const action of [
    "Chop",
    "Mine",
    ...(!w.cargo ? ["Water"] : []),
    "Pick",
    "Harvest",
    "Plant",
    "Plow",
  ]) {
    const rows = tasks.get(action);
    if (
      !rows ||
      ((action === "Plant" || action === "Plow") &&
        claims.seeds[z.crop] <= 0) ||
      (action === "Plow" && claims.gold <= 0)
    )
      continue;
    let best,
      score = Infinity;
    // Start near the worker. No farther row can beat the best walking distance.
    const y = Math.floor(w.cell / SIZE);
    for (let offset = 0; offset < SIZE && offset <= score; offset++) {
      for (
        let row = y - offset;
        row <= y + offset;
        row += Math.max(1, 2 * offset)
      ) {
        const tiles = rows[row];
        if (!tiles) continue;
        for (const i of tiles) {
          const value = dist(w.cell, i);
          if (
            value > score ||
            (value === score && i > best) ||
            !available(i, action) ||
            taskAt(s, z, i, now) !== action
          )
            continue;
          score = value;
          best = i;
        }
      }
    }
    if (best !== undefined)
      return job(action, best, action === "Plant" ? z.crop : 0);
  }
  w.note = unreachable
    ? "No route · check fences and gates"
    : gather
      ? "Waiting for resources"
      : z.kind === 5
        ? "Waiting for fruit"
        : claims.seeds[z.crop] <= 0 && s.seeds[z.crop]
          ? "Seeds reserved"
          : !s.seeds[z.crop]
            ? "Out of " +
              crops[z.crop].name +
              " seeds" +
              (crops[z.crop].regrow ? " · Still harvesting" : "")
            : claims.gold <= 0
              ? "Waiting for gold"
              : "Waiting for crops or open soil";
}
export function planWork(s, k, w, herd, now, claims) {
  const help = s.valley.assist && workerType(k, w) === 0 && !w.helpOff;
  if (
    (w.queue.length && !claims) ||
    (!w.on && w.home === undefined && !help) ||
    w.checkAt > now
  )
    return false;
  if (w.cargo && (!w.on || loadOf(w) >= capacityOf(w, s, now))) return false;
  const night = calendar(s, now).night;
  w.checkAt = now + 10000;
  if (w.home !== undefined && night && !w.queue.length) {
    if (w.cargo) return false;
    if (atHome(w)) {
      w.note = "Sleeping";
      return false;
    }
    w.queue.push({ action: "Home", i: w.home, choice: 0, auto: true });
    return true;
  }
  if (w.note === "Sleeping" || w.note === "Home") w.note = "Ready";
  const primary = zoneFor(s, w);
  if (!w.on && primary) return false;
  const routes = w.on && primary ? [primary] : [];
  if (primary && w.on)
    for (const id of w.extraZones || []) {
      const z = s.valley.zones?.find((x) => x.id === id);
      if (z && zones[z.kind]?.[2] === workerType(k, w)) routes.push(z);
    }
  if (help)
    for (const [id, other] of Object.entries(s.valley.workers)) {
      if (
        other === w ||
        !other.on ||
        workerType(id, other) !== 0 ||
        other.leaving
      )
        continue;
      for (const n of [other.zone, ...(other.extraZones || [])]) {
        const z = s.valley.zones?.find((x) => x.id === n);
        if (z && !routes.includes(z)) routes.push(z);
      }
    }
  let next;
  for (const z of routes) {
    next = choose(s, w, z, herd, now, (claims ??= claimsFor(s, now)));
    if (next === scanning) return scanning;
    if (next) {
      next.zoneId = z.id;
      break;
    }
  }
  if (
    !next ||
    (w.cargo && !["Pick", "Harvest", "Collect"].includes(next.action))
  )
    return false;
  w.queue.unshift(next);
  delete w.checkAt;
  return true;
}
export function completeWork(w, job, error, now) {
  if (job.auto && error) {
    w.blocked = job.i;
    w.retry = now + 30000;
    deferTarget(w, job.i, w.retry);
    w.checkAt = now + 2500;
  }
  if (error || job.action === "Home" || job.action === "Deliver") return;
  w.xp = (w.xp || 0) + 1;
}
export function routineDue(w) {
  return (w.on || w.home !== undefined) && !w.queue.length && !w.cargo
    ? w.checkAt || 0
    : Infinity;
}
