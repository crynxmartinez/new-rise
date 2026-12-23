import { credit, expedition } from "./reserves.js";
import {
  SIZE,
  canPlace,
  owned,
  setPlot,
  tend,
  crops,
  PLOW_COST,
} from "./farm.js";
import { foundation, onMap } from "./footprints.js";
import { bounds } from "./routines.js";
import { buildings, waterChanged, nearWater } from "./land.js";
import { treeFor } from "./orchard.js";
import { invalidateYards, starterKit } from "./pastures.js";
import { startProject } from "./valley.js";
import { gameNow } from "./clock.js";
import { costText, hasParts, partsOf, sumParts } from "./costs.js";

export function* rectangle(a, b, screen) {
  const { left, right, top, bottom } = screen ?? bounds(a, b);
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      const i = y * SIZE + x;
      if (!screen || screen.has(i)) yield i;
    }
}
export function footprintIds(s, i) {
  return [i, ...(s.plots[i]?.wings || []).map((d) => i + d)];
}
const inventory = (s) => [
  s.coins + (s.pendingResources?.[2] || 0),
  ...s.materials.map((v, k) => v + (s.pendingResources?.[k] || 0)),
  ...s.seeds,
  ...s.valley.stock,
];
const snapshot = (s, i) => [
  s.plots[i] && structuredClone(s.plots[i]),
  s.restored?.[i],
  s.regrowth[i],
];
const homes = (s) =>
  [...Object.values(s.valley.workers), ...s.animals].map((person) => [
    person,
    person.home,
    person.pendingHome,
  ]);
function record(state, entry) {
  const edits = (state.history ??= { past: [], future: [] });
  edits.future.length = 0;
  edits.past.push(entry);
  while (
    edits.past.length > 15 ||
    edits.past.reduce((n, e) => n + e.rows.length, 0) > 20000
  )
    edits.past.shift();
}
export function tracked(state, ids, action) {
  const s = state.game,
    rows = [...new Set(ids)].map((i) => [i, snapshot(s, i)]),
    money = inventory(s),
    refs = homes(s);
  const result = action();
  const changed = rows.filter((row) => {
    row.push(snapshot(s, row[0]));
    return JSON.stringify(row[1]) !== JSON.stringify(row[2]);
  });
  if (changed.length)
    record(state, {
      rows: changed,
      delta: inventory(s).map((n, k) => n - money[k]),
      refs: refs
        .filter(([obj, a, b]) => obj.home !== a || obj.pendingHome !== b)
        .map(([obj, a, b]) => [obj, [a, b], [obj.home, obj.pendingHome]]),
    });
  return result;
}
// Strokes can span simulation ticks. Count only the gold charged for this stroke.
export function recordPlow(state, stroke) {
  if (!stroke.tiles?.length) return;
  const rows = stroke.tiles.map(([i, restored]) => [
    i,
    [null, restored, state.game.regrowth[i]],
    [{}, undefined, state.game.regrowth[i]],
  ]);
  record(state, { rows, delta: [-rows.length * PLOW_COST], refs: [] });
}
function replace(s, i, p) {
  if (s.plots[i]) waterChanged(s, s.plots[i]);
  setPlot(s, i, p);
  if (p) waterChanged(s, p);
}
function setBounds(s, z, a, b) {
  z.a = a;
  z.b = b;
  for (const w of Object.values(s.valley.workers)) {
    const j = w.queue[0];
    if (
      j?.auto &&
      !j.done &&
      (j.zoneId === z.id || (!j.zoneId && w.zone === z.id))
    )
      w.queue.shift();
    delete w.checkAt;
  }
}
export function resizeZone(state, z, a, b) {
  if (z.a === a && z.b === b) return;
  record(state, { rows: [], zone: z, before: [z.a, z.b], after: [a, b] });
  setBounds(state.game, z, a, b);
}
export function historyEdit(state, redo = false) {
  const s = state.game,
    stack = state.history?.[redo ? "future" : "past"],
    e = stack?.at(-1);
  if (!e) return redo ? "Nothing to redo" : "Nothing to undo";
  if (e.zone) {
    if (!s.valley.zones?.includes(e.zone)) return "This zone no longer exists";
    setBounds(s, e.zone, ...(redo ? e.after : e.before));
    state.history[redo ? "past" : "future"].push(stack.pop());
    return "";
  }
  const src = redo ? 1 : 2,
    dst = 3 - src,
    bag = inventory(s),
    sign = redo ? 1 : -1;
  if (e.delta.some((n, k) => bag[k] + sign * n < 0))
    return "More gold, seeds or materials needed";
  const available = { ...starterKit(s) },
    residents = homes(s);
  for (const row of e.rows) {
    const i = row[0],
      current = snapshot(s, i),
      expected = row[src];
    // An untouched construction can finish before undo.
    if (expedition(s, i)) return "Wait for the miner to return";
    const p = expected[0];
    if (p?.until && !current[0]?.until && !p.upgrading && p.building !== 15) {
      const done = { ...p };
      delete done.started;
      delete done.until;
      expected[0] = done;
    }
    if (
      JSON.stringify(current) !== JSON.stringify(expected) ||
      (!current[0] &&
        row[dst][0] &&
        (!canPlace(s, i) || s.mailbox === i || s.clearing?.[i]))
    )
      return "That area has changed. Undo or redo would overwrite work.";
    if (current[0]?.starter) available[current[0].building]++;
    if (row[dst][0]?.starter) available[row[dst][0].building]--;
    if (
      current[0]?.building !== undefined &&
      current[0]?.building !== row[dst][0]?.building &&
      residents.some(
        ([obj, a, b]) =>
          (a === i || b === i) && !e.refs.some(([ref]) => ref === obj),
      )
    )
      return "A resident now uses this home";
  }
  if (Object.values(available).some((n) => n < 0))
    return "Starter pieces are already in use";
  for (const ref of e.refs)
    if (
      !residents.some(([who]) => who === ref[0]) ||
      ref[0].home !== ref[src][0] ||
      ref[0].pendingHome !== ref[src][1]
    )
      return "Housing assignments changed";
  for (const row of e.rows) {
    const i = row[0],
      [p, restored, regrowth] = row[dst];
    replace(s, i, structuredClone(p));
    if (restored) (s.restored ??= {})[i] = true;
    else if (s.restored) delete s.restored[i];
    if (regrowth === undefined) delete s.regrowth[i];
    else s.regrowth[i] = regrowth;
  }
  for (const ref of e.refs) {
    const obj = ref[0];
    if (obj.note === "Sleeping" && obj.cell === obj.home)
      obj.cell = ref[dst][0];
    [obj.home, obj.pendingHome] = ref[dst];
    if (obj.home === undefined) delete obj.home;
    if (obj.pendingHome === undefined) delete obj.pendingHome;
  }
  e.delta.forEach((n, k) => {
    if (k <= 2) {
      const idx = k === 0 ? 2 : k - 1,
        delta = sign * n;
      if (delta > 0) credit(s, idx, delta);
      else {
        const from = Math.min(-delta, s.pendingResources?.[idx] || 0);
        if (from) s.pendingResources[idx] -= from;
        if (!k) s.coins += delta + from;
        else s.materials[idx] += delta + from;
      }
    } else if (k - 3 < s.seeds.length) s.seeds[k - 3] += sign * n;
    else s.valley.stock[k - 3 - s.seeds.length] += sign * n;
  });
  invalidateYards(s, true);
  state.history[redo ? "past" : "future"].push(stack.pop());
  return "";
}
export function selectLayout(s, a, b, copy, screen) {
  const inside = new Set(rectangle(a, b, screen)),
    origin = screen ?? bounds(a, b),
    entries = [];
  for (const i of inside) {
    const p = s.plots[i];
    if (p?.wing !== undefined && !inside.has(p.wing))
      return { error: "Include the whole building" };
    if (!p || p.wing !== undefined || treeFor(p) || p.id !== undefined)
      continue;
    if (!footprintIds(s, i).every((j) => inside.has(j)))
      return { error: "Include the whole building" };
    if (
      p.until ||
      p.queue?.length ||
      p.finish ||
      p.listing ||
      p.feed ||
      p.bin ||
      p.order ||
      p.volume ||
      p.fuelUntil ||
      p.charge
    )
      return { error: "Finish work and empty stations first" };
    if (copy && p.item !== undefined) continue;
    entries.push({
      source: i,
      original: p,
      x: (i % SIZE) - origin.left,
      y: Math.floor(i / SIZE) - origin.top,
    });
  }
  return entries.length
    ? { entries, copy }
    : { error: "Select buildings, paths, decorations or empty soil" };
}
export function layoutSteps(s, layout, to) {
  const steps = [];
  for (const entry of layout.entries) {
    const { source, original: p, x, y } = entry;
    if ((to % SIZE) + x >= SIZE || to + y * SIZE + x >= SIZE * SIZE)
      return { error: "Outside the map" };
    const i = to + y * SIZE + x;
    steps.push({
      i,
      source,
      original: p,
      id: p.building,
      rotated: !!p.rotated,
      gate: p.gate,
      color: p.color,
      move: !layout.copy,
      soil: p.building === undefined && p.item === undefined,
    });
  }
  return { steps };
}
export function quote(s, steps, now = gameNow()) {
  const kit = { ...starterKit(s) },
    from = new Set(),
    targets = new Set(),
    seeds = {},
    blocked = [],
    needed = [];
  let wood = 0,
    stone = 0,
    gold = 0,
    free = 0;
  for (const step of steps) {
    if (step.source !== undefined) {
      const p = s.plots[step.source];
      if (
        p !== step.original ||
        p.until ||
        p.queue?.length ||
        p.finish ||
        p.bin ||
        p.order ||
        p.volume ||
        p.fuelUntil ||
        p.charge ||
        p.listing ||
        p.feed ||
        p.id !== undefined
      )
        return { error: "Selection changed. Select it again." };
      if (step.move) for (const j of footprintIds(s, step.source)) from.add(j);
    }
  }
  for (const step of steps) {
    const { i, id, move, soil, seed } = step;
    if (seed !== undefined && (!crops[seed] || crops[seed].level > s.level))
      return { error: "Choose an unlocked seed" };
    if (!Number.isInteger(i) || i < 0 || i >= SIZE * SIZE)
      return { error: "Outside the map" };
    if (id === 57 && !nearWater(i))
      return { error: "Place the river pump within two tiles of water" };
    for (const d of [
      0,
      ...(move ? step.original.wings || [] : foundation(id, step.rotated)),
    ]) {
      const j = i + d,
        p = s.plots[j];
      if (!onMap(i, d))
        return { error: "Building would extend outside the map" };
      const open =
        seed !== undefined
          ? p &&
            p.id === undefined &&
            p.item === undefined &&
            p.building === undefined &&
            p.wing === undefined
          : from.has(j) || canPlace(s, j, now);
      if (
        !open ||
        !owned(s, j) ||
        s.mailbox === j ||
        s.clearing?.[j] ||
        targets.has(j)
      )
        blocked.push(j);
      targets.add(j);
    }
    if (move) continue;
    if (soil) {
      gold += PLOW_COST;
      continue;
    }
    if (seed !== undefined) {
      seeds[seed] = (seeds[seed] || 0) + 1;
      continue;
    }
    const b = buildings[id];
    if (!b || treeFor({ building: id }) || s.level < (b.level || 1))
      return { error: "Building locked" };
    if (kit[id] > 0) {
      kit[id]--;
      free++;
    } else {
      wood += b.wood;
      stone += b.stone;
      needed.push(partsOf(id));
    }
  }
  const parts = sumParts(needed);
  const price =
    [
      gold && gold + " gold",
      costText(wood, stone, parts),
      free && free + " kit pieces",
      ...Object.entries(seeds).map(
        ([k, n]) => n + " " + crops[k].name + " seeds",
      ),
    ]
      .filter(Boolean)
      .join(" · ") || "Free";
  const error = blocked.length
    ? "Clear blocked tiles or choose another spot"
    : gold > s.coins
      ? "Not enough gold"
      : wood > s.materials[0] || stone > s.materials[1] || !hasParts(s, parts)
        ? "Not enough materials"
        : Object.entries(seeds).some(([k, n]) => s.seeds[k] < n)
          ? "Not enough seeds"
          : "";
  return { price, error, blocked, from, targets, steps };
}
export function applyLayout(state, plan, now = gameNow()) {
  const s = state.game,
    q = quote(s, plan.steps, now);
  if (q.error) return q.error;
  if (q.price !== plan.price) return "Cost changed. Review the plan again.";
  return tracked(state, [...q.from, ...q.targets], () => {
    const moved = new Map();
    for (const i of q.from) replace(s, i, null);
    for (const step of q.steps) {
      const { i, id, source, move, soil, seed, original: p } = step;
      if (move) {
        replace(s, i, p);
        moved.set(source, i);
        for (const d of p.wings || []) replace(s, i + d, { wing: i });
      } else if (soil || seed !== undefined)
        tend(s, i, soil ? "plow" : "plant", seed, now);
      else {
        startProject(s, { i, id, rotated: step.rotated }, now);
        if (step.gate) s.plots[i].gate = step.gate;
        if (step.color) s.plots[i].color = step.color;
      }
    }
    for (const w of Object.values(s.valley.workers)) {
      if (!moved.has(w.home)) continue;
      if (w.cell === w.home && w.note === "Sleeping")
        w.cell = moved.get(w.home);
      w.home = moved.get(w.home);
      w.queue = w.queue.filter((j) => j.action !== "Home");
      delete w.checkAt;
    }
    for (const a of s.animals)
      if (moved.has(a.home)) a.home = moved.get(a.home);
    invalidateYards(s, true);
    return "";
  });
}
export function fieldSteps(s, a, b, seed, now = gameNow(), screen) {
  const steps = [];
  for (const i of rectangle(a, b, screen)) {
    const p = s.plots[i];
    if (seed === undefined) {
      if (canPlace(s, i, now) && i !== s.mailbox && !s.clearing?.[i])
        steps.push({ i, soil: true });
    } else if (
      p &&
      p.id === undefined &&
      p.item === undefined &&
      p.building === undefined &&
      p.wing === undefined
    )
      steps.push({ i, seed });
  }
  return steps;
}
export function preview(state, steps, title, back) {
  if (!steps.length) return "No matching tiles here";
  const plan = quote(state.game, steps);
  if (!plan.targets) return plan.error;
  const ids = [...plan.targets],
    xs = ids.map((i) => i % SIZE),
    ys = ids.map((i) => Math.floor(i / SIZE));
  const bad = new Set(plan.blocked);
  state.review = {
    area: {
      left: Math.min(...xs),
      right: Math.max(...xs),
      top: Math.min(...ys),
      bottom: Math.max(...ys),
    },
    plan,
    title,
    back,
    remove: ids.filter((i) => !bad.has(i)),
    keep: plan.blocked,
  };
  return "";
}
