import { returnFreight } from "./freight.js";
import { unload } from "./orchard.js";
import { canPlace, center, estate, index, SIZE } from "./farm.js";
import { offShift } from "./policy.js";
import { walkable, findPath, distance, roadEntrance } from "./navigation.js";
import { workerInView } from "./view.js";
import { workerNames, ready, workerType } from "./catalog.js";
import { resource } from "./land.js";
import {
  requestType,
  neighbors,
  destinations,
  activeStall,
} from "./village.js";
import { setHome } from "./routines.js";

function nearestOpen(s, i, now, skip) {
  for (const d of [
    0,
    1,
    SIZE,
    -1,
    -SIZE,
    SIZE + 1,
    SIZE - 1,
    -SIZE + 1,
    -SIZE - 1,
  ]) {
    const n = i + d;
    if (n !== skip && distance(i, n) <= 2 && walkable(s, n, now)) return n;
  }
}
function gate(s, now, start = index(50, 51)) {
  const lane = roadEntrance(s, start, now);
  if (lane) return lane[0];
  const { u, v, size } = estate(s);
  let best,
    score = Infinity;
  for (let d = 0; d < size; d++) {
    for (const n of [
      index(u + d, v),
      index(u + d, v + size - 1),
      index(u, v + d),
      index(u + size - 1, v + d),
    ]) {
      const cost = distance(start, n) - (s.plots[n]?.gate ? 12 : 0);
      if (cost < score && walkable(s, n, now)) {
        best = n;
        score = cost;
      }
    }
  }
  return best;
}
export function invite(s, now, requested) {
  const c = s.valley.village;
  if (c.guest) return false;
  let id = requested;
  if (id === undefined) {
    for (let n = 0; n < neighbors.length; n++) {
      const k = (c.visit + n) % neighbors.length;
      if (
        (k === 3 && !s.animals.some((a) => a.kind === 0)) ||
        c.favors.some((f) => f.id === k)
      )
        continue;
      id = k;
      break;
    }
  }
  const favor = c.favors.find((f) => f.id === id);
  if (requested !== undefined && (!favor || favor.end <= now)) return false;
  const entry = gate(s, now);
  const cell = entry ?? index(50, 50 + estate(s).size / 2 - 1);
  c.guest = {
    id,
    type: favor?.type ?? requestType(s, id),
    mode: "arrive",
    gate: cell,
    cell,
    end: now + 180000,
    since: now,
    blocked: entry === undefined,
  };
  if (!favor) c.visit++;
  c.next = now + 240000 + Math.floor(Math.random() * 120000);
  return true;
}

function begin(a, i, range, label, kind) {
  a.trip = { i, range, label, kind };
  a.activity = null;
  a.seated = false;
  a.chat = false;
}
// Finish a committed step even if a visitor changes plans or the seat is removed.
function travel(s, unit, a, now, budget) {
  const trip = a.trip;
  a.walking = false;
  if (a.cross) {
    const { from, to, at, ms } = a.cross;
    if (!walkable(s, to, now)) {
      Object.assign(a, center(unit.cell));
      a.cross = null;
      if (trip) trip.path = null;
      return;
    }
    const p = Math.min(1, Math.max(0, 1 - (at - now) / ms));
    a.x = from.x + (a.cross.x - from.x) * p;
    a.y = from.y + (a.cross.y - from.y) * p;
    a.walking = true;
    if (p >= 1) {
      unit.cell = to;
      a.cross = null;
    }
    return;
  }
  if (!trip) return;
  if (distance(unit.cell, trip.i) <= trip.range) return "there";
  if (!trip.path?.length) {
    if (trip.kind === "idle" && performance.now() >= budget.deadline) return;
    trip.roads = unit === s.valley.village?.guest || unit === a;
    trip.path = findPath(a, s, unit.cell, trip, trip.range, now, budget);
    if (trip.path === null) return "blocked";
    if (!trip.path) return;
  }
  const to = trip.path.pop();
  if (!walkable(s, to, now) || distance(unit.cell, to) !== 1) {
    trip.path = null;
    return;
  }
  const from = center(unit.cell),
    p = center(to),
    ms = 530;
  a.cross = { from, to, ...p, at: now + ms, ms };
  a.face = p.x < from.x ? -1 : 1;
  a.walking = true;
}
function leisure(s, w, a, state, now, taken) {
  if (
    a.trip &&
    a.trip.kind === "idle" &&
    a.trip.object &&
    s.plots[a.trip.i] !== a.trip.object
  ) {
    a.trip = null;
    a.rest = 0;
    a.activity = null;
    a.seated = false;
  }
  if (a.rest > now) {
    if (a.seated && a.seat != null) {
      const p = center(a.seat),
        from = center(w.cell),
        fraction = Math.min(1, (now - a.satAt) / 390);
      a.x = from.x + (p.x - from.x) * fraction;
      a.y = from.y + (p.y + 4 - from.y) * fraction;
    }
    if (a.seat != null && s.plots[a.seat] !== a.object) {
      Object.assign(a, center(w.cell));
      a.rest = 0;
      a.activity = null;
      a.seated = false;
      a.seat = null;
    } else return;
  }
  if (a.trip || a.cross) return;
  Object.assign(a, center(w.cell));
  a.seated = false;
  a.seat = null;
  a.activity = null;
  let choice,
    score = Infinity,
    label;
  const consider = (i, text, limit, weight = 0) => {
    if (i === a.lastSpot || taken.has(i)) return;
    const d = distance(w.cell, i);
    if (d > limit || d === 0 || (d === 1 && text === "Chatting")) return;
    const cost = d + Math.random() * 4 + weight;
    if (cost < score) {
      choice = i;
      score = cost;
      label = text;
    }
  };
  for (const i of destinations(s, w.cell)) {
    const p = s.plots[i];
    if (!p || p.until) continue;
    const text =
      {
        19: "Browsing",
        23: "Resting",
        24: "At the fountain",
        25: "Out for a walk",
        26: "Admiring flowers",
        28: "Smelling roses",
        29: "Picnic break",
        30: "Admiring the carving",
        31: "Checking hedges",
        32: "Reading the sign",
      }[p.building] || "In the garden";
    consider(i, text, 10);
  }
  if (a.guest === undefined) {
    if (a.k <= 2) {
      for (let y = -3; y <= 3; y++)
        for (let x = -3; x <= 3; x++) {
          const i = w.cell + SIZE * y + x;
          if (i < 0 || i >= s.plots.length) continue;
          if (
            a.k === 0
              ? s.plots[i]?.id !== undefined
              : resource(s, i, now) === a.k - 1
          )
            consider(
              i,
              ["Checking crops", "Inspecting timber", "Studying rocks"][a.k],
              4,
              5,
            );
        }
    }
    if (a.k === 3)
      for (const pet of state.herd)
        if (pet.cell >= 0) consider(pet.cell, "Watching animals", 5, 2);
    for (const other of Object.values(state.people))
      if (
        other !== a &&
        !other.walking &&
        !other.working &&
        !other.sleeping &&
        other.cell != null
      )
        consider(other.cell, "Chatting", 4, 4);
  }
  if (choice !== undefined) {
    begin(a, choice, 1, label, "idle");
    a.trip.object = s.plots[choice];
    taken.add(choice);
    return;
  }
  for (let j = 0; j < 12; j++) {
    const dx = Math.floor(Math.random() * 9) - 4,
      dy = Math.floor(Math.random() * 9) - 4;
    const i = w.cell + dx + SIZE * dy;
    if (
      distance(i, w.cell) > 6 ||
      distance(i, w.cell) < 2 ||
      taken.has(i) ||
      !walkable(s, i, now) ||
      distance(i, a.anchor) > 10
    )
      continue;
    const task =
      s.plots[i]?.id !== undefined
        ? "Checking crops"
        : [
            "Looking around",
            "Checking fences",
            "Inspecting soil",
            "Birdwatching",
            "Checking paths",
            "Taking a stroll",
          ][a.k];
    begin(a, i, 0, task, "idle");
    taken.add(i);
    return;
  }
  a.rest = now + 5000;
}
function settle(a, unit, result, now) {
  const t = a.trip;
  a.lastSpot = t.i;
  a.trip = null;
  a.walking = false;
  a.rest = now + (result === "there" ? 8000 + Math.random() * 11000 : 4500);
  if (result !== "there") return;
  a.activity = t.label;
  a.chat = t.label === "Chatting";
  a.face = Math.sign(center(t.i).x - a.x) || a.face;
  a.seat = t.object ? t.i : null;
  a.object = t.object;
  if (t.object?.building === 23) {
    a.seated = true;
    a.satAt = now;
  }
}
export function checkHousing(s, w, key, now, notify) {
  if (w.temporary) {
    if (w.temporary > now || w.leaving || w.queue[0]?.done || w.freight)
      return false;
    unload(s, w);
    w.queue = [];
    w.on = false;
    w.leaving = now;
    notify(workerNames[key] + " finished the contract");
    return true;
  }
  if (w.pendingHome !== undefined) {
    const p = s.plots[w.pendingHome];
    if (p?.building !== 27) delete w.pendingHome;
    else if (ready(p) && setHome(s, +key, w.pendingHome, now)) {
      notify(workerNames[key] + " moved in");
      return true;
    }
  }
  if (w.home !== undefined || !w.due || w.leaving) return false;
  const left = w.due - now;
  if (left > 0) {
    const warning = left <= 300000 ? 2 : left <= 1800000 ? 1 : 0;
    if (warning > (w.warn || 0)) {
      w.warn = warning;
      notify(
        workerNames[key] +
          " needs a cottage · " +
          (warning === 2 ? "5 minutes" : "30 minutes") +
          " left",
      );
    }
    return false;
  }
  if (w.queue[0]?.done) {
    w.queue.length = 1;
    return false;
  }
  returnFreight(s, w);
  unload(s, w);
  w.queue = [];

  w.on = false;
  w.leaving = now;
  w.note = "Leaving the farm";
  notify(workerNames[key] + " is leaving · No cottage");
  return true;
}

export function socialStep(state, now, dt, budget, notify) {
  const s = state.game,
    c = s.valley.village;
  let changed = false;
  if (c.favors.some((f) => f.end <= now)) {
    c.favors = c.favors.filter((f) => f.end > now);
    notify("A favor expired · Your goods are free");
    changed = true;
  }
  if (!c.guest && now >= c.next && invite(s, now)) {
    notify(neighbors[c.guest.id][0] + " is visiting your farm");
    changed = true;
  }
  const taken = new Set();
  for (const a of [...Object.values(state.people), state.visitor]) {
    if (a?.seat != null) taken.add(a.seat);
    if (a?.trip) taken.add(a.trip.i);
  }
  const g = c.guest;
  if (g) {
    if (state.visitor?.unit !== g)
      state.visitor = {
        unit: g,
        guest: g.id,
        k: 5,
        step: 0,
        face: 1,
        ...center(g.cell),
      };
    const a = state.visitor;
    if (workerInView(a, state)) a.step += dt * 9;
    if (now >= g.end && g.mode !== "exit") {
      g.mode = "exit";
      g.since = now;
      changed = true;
    }
    if (g.mode !== a.mode) {
      a.mode = g.mode;
      a.trip = null;
      a.rest = 0;
      a.activity = null;
      a.seated = false;
      a.seat = null;
      Object.assign(a, center(g.cell));
      if (g.mode === "arrive" && !g.blocked) {
        const dest = nearestOpen(s, index(50, 51), now);
        if (dest === undefined) g.blocked = true;
        else begin(a, dest, 0, "Visiting", "arrive");
      } else if (g.mode === "exit") begin(a, g.gate, 0, "Leaving", "exit");
      else {
        a.anchor = g.cell;
        a.rest = now + 6500;
      }
    }
    if (g.mode === "stay" && !g.blocked) leisure(s, g, a, state, now, taken);
    const result = travel(s, g, a, now, budget);
    if (g.mode === "exit" && (result || now - g.since > 90000)) {
      delete c.guest;
      state.visitor = null;
      changed = true;
    } else if (g.mode === "arrive" && (result || g.blocked)) {
      g.blocked = g.blocked || result === "blocked";
      g.mode = "stay";
      g.since = now;
      g.end = now + 180000;
      a.trip = null;
      changed = true;
    } else if (result) settle(a, g, result, now);
  }
  // A single shopper uses actual walkable lanes even if many stalls list goods.
  if (!state.shopper && now >= (state.nextShopper || 0)) {
    state.nextShopper = now + 15000;
    const stall = activeStall(s);
    if (stall !== undefined) {
      const start = gate(s, now, stall);
      if (start !== undefined) {
        const a = (state.shopper = {
          cell: start,
          gate: start,
          k: 5,
          ...center(start),
          step: 0,
          face: 1,
        });
        begin(a, stall, 1, "Shopping", "idle");
      }
    }
  }
  if (state.shopper) {
    const a = state.shopper;
    if (workerInView(a, state)) a.step += dt * 9;
    if (a.rest <= now) {
      delete a.rest;
      begin(a, a.gate, 0, "Leaving", "exit");
    }
    const result = travel(s, a, a, now, budget);
    if (result) {
      if (a.trip.kind === "exit" || result === "blocked") state.shopper = null;
      else settle(a, a, result, now);
    }
  }
  const crew = Object.entries(s.valley.workers);
  if (
    crew.some(([, w]) => w.home === undefined && !w.leaving && !w.temporary)
  ) {
    if (
      state.camp == null ||
      !canPlace(s, state.camp, now) ||
      state.camp === s.mailbox
    )
      state.camp = [5248, 5247, 5348, 5347, 5346, 5246, 5146, 5147, 5351].find(
        (i) => canPlace(s, i, now) && i !== s.mailbox,
      );
  } else state.camp = null;
  state.rotation = ((state.rotation || 0) + 1) % Math.max(crew.length, 1);
  for (let j = 0; j < crew.length; j++) {
    const [key, w] = crew[(j + state.rotation) % crew.length],
      a = state.people[key];
    a.cell = w.cell;
    if (s.valley.paused && !w.leaving) continue;
    if (w.queue.length || w.cargo || a.sleeping || a.job) continue;
    if (w.leaving) {
      if (a.trip?.kind !== "exit") {
        const dest = gate(s, now, w.cell);
        begin(a, dest ?? w.cell, 0, "Leaving", "exit");
      }
      const result = travel(s, w, a, now, budget);
      if (result || now - w.leaving >= 90000) {
        if (!w.temporary)
          c.departed[key] = {
            role: workerType(key, w),
            xp: w.xp || 0,
            tools: w.tools || 0,
            pack: w.pack || 0,
          };
        delete s.valley.workers[key];
        delete state.people[key];
        if (!w.temporary)
          notify(workerNames[key] + " left a letter at the mailbox");
        changed = true;
      }
      continue;
    }
    if (
      w.home === w.cell &&
      !offShift(w, state.sky.night, state.sky.hour) &&
      !a.cross &&
      !a.trip
    ) {
      const door = [w.cell + SIZE, w.cell + 1, w.cell - 1, w.cell - SIZE].find(
        (i) => distance(i, w.cell) === 1 && walkable(s, i, now),
      );
      if (door !== undefined) begin(a, door, 0, "Heading out", "idle");
    }
    if (!a.idleSince) {
      a.idleSince = now;
      a.rest = now + 15000 + Math.random() * 15000;
      a.anchor = w.cell;
    }
    if (
      offShift(w, state.sky.night, state.sky.hour) ||
      (!w.timetable && !w.shift && state.sky.night)
    ) {
      if (w.home !== undefined) continue;
      if (a.trip?.kind !== "camp" && a.activity !== "Camping") {
        const goal = state.camp ?? nearestOpen(s, index(48, 52), now);
        if (goal !== undefined) begin(a, goal, 1, "Camping", "camp");
      }
    } else leisure(s, w, a, state, now, taken);
    const result = travel(s, w, a, now, budget);
    if (result) settle(a, w, result, now);
  }
  return changed;
}
