// Test-only simulation of active play without rendering.
import { finishClearing, remaining, recovery } from "../src/farm.js";
import { routineDue } from "../src/routines.js";
import { DAY } from "../src/seasons.js";
import { stepWorkers, updateValley } from "../src/valley.js";

export const hasWork = (s) =>
  Object.values(s.valley.workers).some(
    (w) => w.queue.length || w.cargo || w.on || w.home !== undefined,
  ) || s.plots.some((p) => p?.auto);

// Wake the simulation when a job can change, never once per missed frame.
function nextWork(workers, time, repeat) {
  let next = Infinity;
  for (const w of workers) {
    const j = w.queue[0];
    if (!j && !w.cargo) {
      if (repeat) next = Math.min(next, Math.max(time + 1, routineDue(w)));
      continue;
    }
    if (j?.blocked && !repeat) continue;
    const due = j?.done ?? j?.arriveAt ?? j?.wait ?? j?.actAt ?? 0;
    next = Math.min(next, Math.max(time + 1, due));
  }
  return next;
}

// World events can change the materials, money and water available to the crew.
function nextFarmEvent(s, time) {
  let next = Infinity,
    growing = false;
  for (const t of Object.values(s.clearing ?? {})) next = Math.min(next, t);
  for (const site of s.valley.pending) next = Math.min(next, site.after);
  for (const p of s.plots) {
    if (!p) continue;
    if (p.until) next = Math.min(next, p.until);
    if (p.queue?.length) next = Math.min(next, p.queue[0]);
    if (p.listing) next = Math.min(next, p.listing.next);
    if (
      p.id !== undefined &&
      !p.watered &&
      p.planted <= time &&
      remaining(p, time)
    )
      growing = true;
  }
  if (growing) {
    const start = s.merchant.start - (s.valley.offset || 0);
    const slot = DAY / 6;
    next = Math.min(
      next,
      start + (Math.floor((time - start) / slot) + 1) * slot,
    );
    // The morning fog can interrupt a rainy forecast until 07:00.
    const dawn =
      start + Math.floor((time - start) / DAY) * DAY + (DAY * 23) / 24;
    if (dawn > time) next = Math.min(next, dawn);
  }
  return next;
}

function settle(s, time) {
  finishClearing(s, time);
  updateValley(s, time);
}

// Replay a single shared timeline. If several workers compete for the same
// supplies, stepWorkers uses the same tie order as it does during live play.
export function resumeWorkers(s, end = Date.now(), actors = {}, onProgress) {
  const replay = replayFarm(s, end, actors);
  let step = replay.next();
  while (!step.done) {
    onProgress?.(step.value);
    step = replay.next();
  }
  return step.value;
}

// Yield between complete simulation events to keep the test timeline deterministic.
export function* replayFarm(s, end, actors = {}) {
  const v = s.valley,
    start = v.workerTime;
  if (start === undefined || end <= start || !hasWork(s)) return null;
  const workers = Object.values(v.workers);
  const report = {
    elapsed: end - start,
    completed: 0,
    skipped: 0,
    byWorker: {},
  };
  const record = (key, job, error) => {
    const tally = (report.byWorker[key] ??= { actions: {}, skipped: 0 });
    const field = error ? "skipped" : "completed";
    report[field]++;
    if (error) {
      tally.skipped++;
      tally.lastFailure = job.action;
    } else {
      tally.actions[job.action] = (tally.actions[job.action] || 0) + 1;
    }
  };
  const automatic = s.plots.some((p) => p?.auto);
  // Protect startup after a long absence. Explicit queues and workshop deadlines
  // still settle beyond the daily budget for generating new repeat orders.
  const repeatUntil = start + DAY * 48;
  let time = start,
    worldAt = start;
  while (time <= end) {
    if (time >= worldAt) {
      settle(s, time);
      worldAt = nextFarmEvent(s, time);
    }
    // Livestock keep their last task targets while the farm is unloaded.
    const repeat = time < repeatUntil;
    const changed = stepWorkers(s, actors, [], 0, time, record, repeat);
    if (changed) {
      if (automatic) settle(s, time);
      if (recovery(s)) s.seeds[0]++;
      worldAt = nextFarmEvent(s, time);
    }
    if (time === end) break;
    const workAt = nextWork(workers, time, repeat);
    if (workAt === Infinity && (!automatic || worldAt === Infinity)) break;
    const next = Math.min(end, workAt, worldAt);
    if (!(next > time)) throw Error("Offline timeline stalled");
    time = next;
    yield (time - start) / (end - start);
  }
  settle(s, end);
  delete v.dirty;
  v.workerTime = end;
  return report;
}
