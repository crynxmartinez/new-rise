import { reservations, orderJobs } from "./jobs.js";
import { gameNow } from "./clock.js";
import {
  pickings,
  needsWater,
  canPlace,
  index,
  owned,
  reserved,
  PLOW_COST,
  SIZE,
} from "./farm.js";
import { resource, obstacles } from "./land.js";
import { fruitReady } from "./orchard.js";
import { MAX_ORDERS } from "./catalog.js";
import { bounds, contains } from "./routines.js";
import { command } from "./valley.js";

function matches(s, i, action, now, previous) {
  if (!owned(s, i) || reserved(i) || i === s.mailbox || s.clearing?.[i])
    return false;
  const p = s.plots[i];
  switch (action) {
    case "Mine":
      return resource(s, i, now) === 1;
    case "Chop":
      return resource(s, i, now) === 0;

    case "Plow":
      return !previous && canPlace(s, i, now);
    case "Plant":
      if (previous)
        return (
          previous === "Plow" ||
          (previous === "Harvest" && (!p || pickings(p) === 1))
        );
      return (
        !!p &&
        p.id === undefined &&
        p.building === undefined &&
        p.wing === undefined &&
        p.item === undefined
      );
    case "Water":
      return previous ? previous === "Plant" : needsWater(p, now);
    case "Harvest":
      return previous
        ? ["Plant", "Water"].includes(previous)
        : p?.id !== undefined;
    case "Pick":
      return fruitReady(p, now);

    default:
      return false;
  }
}

// A box is a one-time order. Rebuild the selection at release so moving animals,
// completed work and a shrinking rectangle never leave stale targets behind.
export function workBox(s, k, job, a, b, herd = [], now = gameNow(), screen) {
  const { action, choice = 0 } = job;
  const worker = s.valley.workers[k];

  const jobs = [],
    taken = [];
  const { previous } = reservations(worker.queue, true);
  const ranch = action === "Feed" || action === "Collect";
  const room = MAX_ORDERS - worker.queue.length;
  const box = { a, b, jobs, full: false, action };
  if (screen) box.points = screen.points;
  if (a < 0 || b < 0 || a >= SIZE * SIZE || b >= SIZE * SIZE) return box;
  for (const other of Object.values(s.valley.workers)) {
    const claims = reservations(other.queue, other === worker);
    const tiles =
      ranch || other === worker ? claims.actions.get(action) : claims.work;
    if (tiles?.size) taken.push(tiles);
  }
  const claimed = (i) => taken.some((tiles) => tiles.has(i));
  const add = (i, id = choice) => {
    if (jobs.length >= room) {
      box.full = true;
      return;
    }
    jobs.push({ action, i, choice: id });
  };
  if (ranch) {
    for (const [id, animal] of s.animals.entries()) {
      const i = herd[id]?.cell ?? animal.lastCell ?? animal.home;
      if (
        !owned(s, i) ||
        claimed(id) ||
        !(screen ? screen.has(i) : contains(box, i))
      )
        continue;
      if (
        action === "Collect"
          ? animal.ready <= now
          : !animal.fed && animal.ready > now
      )
        add(i, id);
    }
  } else {
    const { left, top, right, bottom } = screen ?? bounds(a, b);
    // Alternate row direction to avoid walking back across the field after every row.
    const stepY = Math.floor(a / SIZE) === top ? 1 : -1;
    let forward = a % SIZE === left;
    for (let row = 0; row <= bottom - top; row++) {
      const y = stepY > 0 ? top + row : bottom - row;
      for (let col = 0; col <= right - left; col++) {
        const i = index(forward ? left + col : right - col, y);
        if (claimed(i) || (screen && !screen.has(i))) continue;
        if (matches(s, i, action, now, previous.get(i))) add(i);
      }
      forward = !forward;
    }
  }
  return box;
}

export function boxLabel(s, box) {
  const { action, jobs, a, b } = box,
    n = jobs.length;
  const { left, top, right, bottom } = bounds(a, b);

  const unit =
    action === "Plow"
      ? PLOW_COST
      : obstacles.find((o) => o.action === action)?.cost;
  let label =
    (box.points
      ? "Screen box · "
      : right - left + 1 + " × " + (bottom - top + 1) + " · ") +
    action +
    " × " +
    n;
  if (unit && n)
    label +=
      " · " + unit * n + " gold" + (unit * n > s.coins ? " (short)" : "");
  if (action === "Plant" && n)
    label += " · " + s.seeds[jobs[0].choice] + " seeds left";
  if (box.full) label += " · Queue full";
  return label;
}

export function submitBox(s, k, box) {
  let count = 0;
  for (const j of box.jobs) {
    const accepted = command(s, k, j.action, j.i, j.choice, true);
    if (accepted) count++;
  }
  const worker = s.valley.workers[k];
  if (count && worker.sorted) orderJobs(worker);
  return count;
}
