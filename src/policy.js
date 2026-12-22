import { tiles } from "./world.js";

export const priorityNames = ["Suspended", "Low", "Normal", "High", "Critical"];
export const priorityColors = [
  "#8e829e",
  "#6cadde",
  "#9cbf85",
  "#f4b440",
  "#f65a45",
];
export const rankAt = (s, i) => s.valley.priorities?.[i] ?? 2;
export const rules = {
  plant: true,
  waterFirst: true,
  breed: true,
  feed: true,
  roads: false,
  seedFloor: 0,
  wheatFloor: 0,
};
export const rule = (s, key) => s.valley.policy?.[key] ?? rules[key];
export const offShift = (w, night, hour) =>
  w.timetable && hour !== undefined
    ? w.timetable[Math.floor(hour / 4)] === 4
    : w.shift === "night"
      ? !night
      : w.shift === "day"
        ? night
        : w.home !== undefined && night;

export function validPolicy(v) {
  const { policy, priorities } = v;
  if (
    policy !== undefined &&
    (!policy ||
      typeof policy !== "object" ||
      Array.isArray(policy) ||
      !Object.entries(policy).every(
        ([key, value]) =>
          Object.hasOwn(rules, key) &&
          (typeof rules[key] === "boolean"
            ? typeof value === "boolean"
            : Number.isInteger(value) && value >= 0 && value <= 99999),
      ))
  )
    return false;
  return (
    priorities === undefined ||
    (!!priorities &&
      typeof priorities === "object" &&
      !Array.isArray(priorities) &&
      Object.entries(priorities).every(
        ([key, value]) =>
          String(+key) === key &&
          Number.isInteger(+key) &&
          +key >= 0 &&
          +key < tiles * tiles &&
          Number.isInteger(value) &&
          value >= 0 &&
          value <= 4,
      ))
  );
}

// Invalidate only uncommitted routine work. Never cancel a paid timer, a
// manual order, a trip home or a load already on the way to the barn.
export function reconsider(s, interrupt = false) {
  for (const w of Object.values(s.valley.workers)) {
    delete w.checkAt;
    const j = w.queue[0];
    if (
      j?.auto &&
      !j.done &&
      !j.actAt &&
      j.action !== "Home" &&
      (interrupt || rankAt(s, j.i) === 0)
    ) {
      w.queue.shift();
      w.note = "Checking priorities";
    }
  }
}

const emergencies = new WeakMap();
export function hasEmergency(s) {
  const grid = s.valley.priorities;
  if (!grid) return false;
  if (!emergencies.has(grid))
    emergencies.set(grid, Object.values(grid).includes(4));
  return emergencies.get(grid);
}

export function paintPriority(s, a, b, rank, owned) {
  if (
    !Number.isInteger(rank) ||
    !priorityNames[rank] ||
    ![a, b].every(
      (i) => Number.isInteger(i) && i >= 0 && i < tiles * tiles && owned(s, i),
    )
  )
    return 0;
  const grid = { ...s.valley.priorities };
  let changed = 0;
  for (
    let y = Math.floor(Math.min(a, b) / tiles);
    y <= Math.floor(Math.max(a, b) / tiles);
    y++
  )
    for (
      let x = Math.min(a % tiles, b % tiles);
      x <= Math.max(a % tiles, b % tiles);
      x++
    ) {
      const i = y * tiles + x;
      if (rankAt(s, i) === rank) continue;
      if (rank === 2) delete grid[i];
      else grid[i] = rank;
      changed++;
    }
  if (changed) {
    if (Object.keys(grid).length) s.valley.priorities = grid;
    else delete s.valley.priorities;
    reconsider(s, rank >= 3);
  }
  return changed;
}
