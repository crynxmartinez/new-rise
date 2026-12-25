import { workerType, hireLevel, workerNames, professions } from "./catalog.js";
import { crops } from "./farm.js";
import { goldJob } from "./reserves.js";
import { returnFreight } from "./freight.js";
import { unload } from "./orchard.js";
import { roams } from "./trades.js";
import { assignZone, bounds, createZone, zoneFor, zones } from "./routines.js";
import { hire, sendMiner } from "./valley.js";

const MINER = 2;

// Anyone can do any job. A job picks the worker's role and, for work on the
// land, the kind of area they look after.
export const tasks = [
  {
    id: "farm",
    name: "Farm the land",
    doing: "Farming",
    icon: "plow",
    role: 0,
    kind: 0,
    common: true,
    detail: "Plows, plants, waters and harvests by themselves.",
  },
  {
    id: "wood",
    name: "Cut trees",
    doing: "Cutting trees",
    icon: "obstacle0",
    role: 1,
    kind: 1,
    common: true,
    detail: "Cuts trees until your timber storage is full.",
  },
  {
    id: "stone",
    name: "Mine stone",
    doing: "Mining stone",
    icon: "obstacle1",
    role: 2,
    kind: 2,
    common: true,
    detail: "Breaks rocks until your stone storage is full.",
  },
  {
    id: "animals",
    name: "Care for animals",
    doing: "Caring for animals",
    icon: "pet2",
    role: 3,
    kind: 3,
    common: true,
    detail: "Feeds animals and collects milk, eggs and wool.",
  },
  {
    id: "orchard",
    name: "Pick fruit",
    doing: "Picking fruit",
    icon: "stock5",
    role: 0,
    kind: 5,
    level: 5,
    detail: "Waters fruit trees and picks the ripe fruit.",
  },
  { id: "haul", name: "Carry goods", doing: "Carrying goods", role: 4 },
  { id: "build", name: "Build", doing: "Building", role: 5 },
  { id: "craft", name: "Help workshops", doing: "Helping workshops", role: 6 },
  { id: "repair", name: "Fix machines", doing: "Fixing machines", role: 7 },
];
export const taskById = (id) => tasks.find((t) => t.id === id);
export const taskLevel = (t) => Math.max(t.level ?? 4, hireLevel(t.role));
export const hireCost = () => professions[0].cost;

const areaTask = (z) =>
  tasks.find((t) => t.kind === z.kind) ??
  tasks.find((t) => t.role === zones[z.kind]?.[2]);

const goldTrip = { id: "gold", doing: "At the gold mine" };
const carriesGold = (w) => w.queue.some(goldJob);
// What this worker is set to do, or nothing when they are free.
export function assignment(s, k) {
  const w = s.valley.workers[k];
  if (!w || w.leaving) return null;
  if (carriesGold(w)) return { task: goldTrip };
  const role = workerType(k, w);
  if (roams(role))
    return w.haulOff ? null : { task: tasks.find((t) => t.role === role) };
  const zone = w.on ? zoneFor(s, w) : undefined;
  return zone ? { task: areaTask(zone), zone } : null;
}
export function taskText(current) {
  if (!current) return "No task yet";
  const { task, zone } = current;
  return task.id === "farm" ? "Farming · " + crops[zone.crop].name : task.doing;
}
// Older farms may hold workers whose area is set but switched off.
export function pausedArea(s, k) {
  const w = s.valley.workers[k];
  return w && !w.leaving && !w.on && !assignment(s, k)
    ? s.valley.zones?.find((z) => z.id === w.zone)
    : undefined;
}
// Miners and anyone without a task can go for gold.
export function canMine(s, k) {
  const w = s.valley.workers[k];
  if (workerType(k, w) === MINER) return true;
  return !w.queue.length && !assignment(s, k) && !pausedArea(s, k);
}
export function goMining(s, k, i, repeat) {
  const w = s.valley.workers[k];
  if (!w || !canMine(s, k)) return false;
  const role = workerType(k, w);
  w.role = MINER;
  if (sendMiner(s, k, i, repeat)) {
    delete w.haulOff;
    return true;
  }
  w.role = role;
  return false;
}
export function areaSize(z) {
  const { left, right, top, bottom } = bounds(z.a, z.b);
  return right - left + 1 + " × " + (bottom - top + 1);
}
export const idleWorkers = (s) =>
  Object.entries(s.valley.workers).filter(
    ([k, w]) => !w.leaving && !w.queue.length && !assignment(s, k),
  ).length;

// Hand back whatever the worker carries, then clear the old job.
function release(s, w) {
  returnFreight(s, w);
  unload(s, w);
  w.queue = [];
  w.on = false;
  w.note = "Ready";
  for (const key of [
    "zone",
    "extraZones",
    "checkAt",
    "blocked",
    "retry",
    "goal",
    "helpOff",
    "haulOff",
    "kit",
    "returnBarn",
  ])
    delete w[key];
}
// Areas drawn for a worker go away with their last worker. Areas made in the
// zone planner stay until the player deletes them.
function dropUnusedAreas(s) {
  const used = new Set(
    Object.values(s.valley.workers).flatMap((w) => [
      w.zone,
      ...(w.extraZones ?? []),
    ]),
  );
  if (s.valley.zones)
    s.valley.zones = s.valley.zones.filter((z) => !z.task || used.has(z.id));
}

export function giveTask(s, k, id, { a, b, crop = 0, zoneId } = {}) {
  const w = s.valley.workers[k],
    task = taskById(id);
  if (!w || w.leaving || !task) return "Choose a worker and a job";
  if (s.level < taskLevel(task)) return "Needs barn level " + taskLevel(task);
  if (carriesGold(w)) return "Wait until this worker is back from the mine";
  let zone;
  if (task.kind !== undefined) {
    zone =
      zoneId === undefined
        ? createZone(s, task.kind, a, b, crop)
        : s.valley.zones?.find((z) => z.id === zoneId && z.kind === task.kind);
    if (!zone) return "Draw the area inside your farm";
    if (zoneId === undefined) zone.task = true;
  }
  release(s, w);
  w.role = task.role;
  if (zone) assignZone(s, k, zone);
  dropUnusedAreas(s);
  return "";
}
export function stopTask(s, k) {
  const w = s.valley.workers[k];
  if (!w || w.leaving || carriesGold(w)) return false;
  release(s, w);
  if (roams(workerType(k, w))) w.haulOff = true;
  dropUnusedAreas(s);
  return true;
}
// Everyone starts without a trade. Their first task decides it.
export function hirePerson(s, k, home) {
  return hire(s, k, home, 0);
}
export const hireable = (s, home) =>
  workerNames.flatMap((name, id) =>
    s.valley.workers[id] ||
    (home === undefined && s.valley.village?.departed[id])
      ? []
      : [{ id, name }],
  );

// One crop per field. Seeds already in the ground keep growing.
export function setCrop(s, zone, crop) {
  if (!crops[crop] || crops[crop].level > s.level || zone.crop === crop)
    return false;
  zone.crop = crop;
  for (const w of Object.values(s.valley.workers)) {
    const job = w.queue[0];
    if (job?.auto && !job.done && (job.zoneId ?? w.zone) === zone.id)
      w.queue.shift();
    delete w.checkAt;
  }
  return true;
}
