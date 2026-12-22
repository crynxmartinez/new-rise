import { owned, canPlace, needsWater, remaining, crops, SIZE } from "./farm.js";
import { resource, watered, supplied } from "./land.js";
import { paths, recipeFor, ready, professions } from "./catalog.js";
import { bounds, contains, zones } from "./routines.js";
import { homeCapacity, yards, shelter } from "./pastures.js";
import { treeFor, fruitReady } from "./orchard.js";
import { rule, priorityColors, priorityNames } from "./policy.js";
import { walkable } from "./navigation.js";
import { held } from "./village.js";

export const colors = ["#59bf83", "#ffbf45", "#ff6353", "#4cb8f4", "#b0babb"];
export const layers = {
  workers: ["Workers", "Working", "Waiting", "Blocked", "Walking", "Idle"],
  water: ["Water", "Watered", "Dry", "Disconnected", "Irrigated"],
  crops: [
    "Crops & orchards",
    "Ready",
    "Needs water",
    null,
    "Growing",
    "Plowed",
  ],
  access: ["Barn access", "Reachable", null, "Cut off", "Gate", "Obstacle"],
  animals: ["Animals", "Enclosed", "Ready to collect", "Open or full", "Home"],
  production: [
    "Production",
    "Target met",
    "Waiting",
    "Missing inputs",
    "Running",
    "Manual",
  ],
  market: ["Market", "Stocked", "Empty", null, "Road"],
  projects: ["Construction", "Planned", "Clearing", null, "Building"],
  traffic: ["Foot traffic", "Light", "Busy", "Heavy", "Unused road"],
  zones: ["Zones"],
  priority: ["Priority", ...priorityNames],
};
export function staffing(s, z) {
  return Object.entries(s.valley.workers).filter(
    ([, w]) =>
      !w.leaving && w.on && (w.zone === z.id || w.extraZones?.includes(z.id)),
  );
}
function production(s, p) {
  if (p.queue?.length || p.finish) return 3;
  if (!p.auto) return 4;
  const recipe = recipeFor(p);
  if (!recipe) return 1;
  if (s.valley.stock[recipe[0]] >= p.auto.target) return 0;
  return recipe[3].some(
    ([key, n, q]) =>
      (key === "stock" ? s.valley.stock : s[key])[n] <
      Math.max(p.auto.reserve || 0, held(s, key, n)) + q,
  )
    ? 2
    : 1;
}
export function zoneReport(s, z, now, map) {
  const area = bounds(z.a, z.b),
    facilities = new Set(),
    homes = new Set(),
    checks = [];
  let soil = 0,
    wet = 0,
    dry = 0,
    trees = 0,
    nodes = 0,
    roads = 0,
    shops = 0,
    stock = 0,
    machines = 0,
    blocked = 0,
    reachable = 0,
    open = 0,
    capacity = 0,
    closed = 0,
    gate = false;
  for (let y = area.top; y <= area.bottom; y++)
    for (let x = area.left; x <= area.right; x++) {
      const i = y * SIZE + x,
        p = s.plots[i],
        id = p?.building;
      if (map?.next[i]) reachable++;
      if (canPlace(s, i, now)) open++;
      if (p && id === undefined && p.wing === undefined && p.item === undefined)
        soil++;
      if (needsWater(p, now)) dry++;
      if (watered(s, i)) wet++;
      if (treeFor(p) || id === 15) trees++;
      if ((z.kind === 1 || z.kind === 2) && resource(s, i, now) === z.kind - 1)
        nodes++;
      if (id === undefined || !ready(p)) continue;
      facilities.add(id);
      if (paths.includes(id)) roads++;
      if (p.gate && (!map || map.next[i])) gate = true;
      if (id === 19) {
        shops++;
        if (p.listing) stock++;
      }
      if (recipeFor(p) || id === 3) {
        machines++;
        if (production(s, p) === 2) blocked++;
      }
      if (
        shelter(id) &&
        (z.kind !== 7 || id === 5) &&
        (z.kind !== 8 || id === 4)
      ) {
        homes.add(i);
        capacity += homeCapacity(p);
        if (yards(s).homes.get(i)) closed++;
      }
    }
  function check(ok, label, fix = null, optional = false) {
    checks.push({ ok: !!ok, label, fix, optional });
  }
  const kind = z.kind,
    role = zones[kind][2];
  if (role !== null)
    check(staffing(s, z).length, professions[role].name + " deployed", "team");
  if (map) check(reachable, "Path from barn", "build");
  if (kind === 0 || kind === 6) {
    const sow = z.plant ?? rule(s, "plant");
    check(soil || open, "Workable land");
    check(soil, soil + " cultivated tiles", "plow", true);
    if (sow)
      check(
        s.seeds[z.crop] > rule(s, "seedFloor"),
        s.seeds[z.crop] + " " + crops[z.crop].name + " seeds",
        "shop",
        true,
      );
    check(!dry, dry + " awaiting water", "water", true);
    check(wet, wet + " tiles irrigated", "build", true);
  } else if (kind === 5) {
    check(trees, trees + " fruit trees", "shop");
    check(!dry, dry + " awaiting water", "water", true);
  } else if (kind === 1 || kind === 2)
    check(nodes, nodes + (kind === 1 ? " trees" : " stone deposits"));
  else if (role === 3) {
    const count = s.animals.filter(
      (a) =>
        homes.has(a.home) && (kind === 3 || a.kind === (kind === 7 ? 1 : 0)),
    ).length;
    check(
      homes.size,
      kind === 7
        ? "Livestock pen"
        : kind === 8
          ? "Chicken coop"
          : "Animal shelter",
      "build",
      kind === 3,
    );
    check(closed && closed === homes.size, "Closed fence", "build", kind === 3);
    check(gate, "Accessible gate", "build", true);
    check(
      count,
      count + " animals · " + capacity + " spaces",
      "animals",
      kind === 3,
    );
    check(facilities.has(6), "Feed station", "build", true);
    check(facilities.has(7), "Water trough", "build", true);
  } else {
    check(roads, "Road access", "build");
    if (kind === 9) {
      check(machines, machines + " workshops", "build");
      check(!blocked, blocked + " short on ingredients", "shop", true);
    }
    if (kind === 10) {
      check(shops, shops + " roadside stalls", "build");
      check(stock, stock + " stocked stalls", "shop", true);
    }
    if (kind === 11) {
      check(facilities.has(27), "Worker cottage", "build");
      check(
        facilities.has(23) || facilities.has(29),
        "Rest area",
        "build",
        true,
      );
    }
    if (kind === 12) {
      check(contains(z, s.mailbox), "Mailbox in area", "mail");
      check(open, "Open loading space", "build", true);
    }
  }
  return checks;
}

// Create a sparse overlay only for the active lens. Never scan the farm during rendering.
export function survey(state, layer, now, map) {
  const s = state.game,
    marks = new Map(),
    counts = [],
    legend = layers[layer],
    traffic = state.management?.traffic;
  const mark = (i, code) => {
    if (i >= 0) marks.set(i, code);
  };
  if (layer === "workers") {
    for (const w of Object.values(s.valley.workers)) {
      const j = w.queue[0];
      if (j)
        mark(j.i, j.blocked ? 2 : j.wait > now ? 1 : j.actAt || j.done ? 0 : 3);
      else mark(w.cell, /route|path to/.test(w.note) ? 2 : w.on ? 1 : 4);
    }
  } else if (layer === "priority") {
    for (const [i, n] of Object.entries(s.valley.priorities || {})) mark(+i, n);
  } else if (layer === "projects") {
    for (const p of state.draft || []) mark(p.i, 0);
    for (const p of s.valley.pending) mark(p.i, 0);
    for (const i of Object.keys(s.clearing || {})) mark(+i, 1);
    s.plots.forEach((p, i) => {
      if (p?.until) mark(i, 3);
    });
  } else if (layer === "animals") {
    for (const i of yards(s).inside) mark(i, 0);
    const population = new Map();
    s.animals.forEach((a, id) => {
      population.set(a.home, (population.get(a.home) || 0) + 1);
      if (a.ready <= now) mark(state.herd[id]?.cell ?? a.lastCell ?? a.home, 1);
    });
    for (const [home, pen] of yards(s).homes)
      mark(
        home,
        !pen || population.get(home) >= homeCapacity(s.plots[home]) ? 2 : 3,
      );
  } else if (layer !== "zones")
    s.plots.forEach((p, i) => {
      const id = p?.building;
      if (layer === "access") {
        if (map && owned(s, i))
          mark(
            i,
            map.next[i] ? (p?.gate ? 3 : 0) : walkable(s, i, now) ? 2 : 4,
          );
      } else if (layer === "water") {
        if ((id === 9 || id === 10 || id === 63) && !supplied(s, i)) mark(i, 2);
        else if (needsWater(p, now)) mark(i, 1);
        else if (watered(s, i)) mark(i, 3);
        else if (p?.watered) mark(i, 0);
      } else if (layer === "crops" && p) {
        if (p.id !== undefined) mark(i, p.dry ? 1 : remaining(p, now) ? 3 : 0);
        else if (id === 15 || treeFor(p))
          mark(i, fruitReady(p, now) ? 0 : needsWater(p, now) ? 1 : 3);
        else if (
          id === undefined &&
          p.wing === undefined &&
          p.item === undefined
        )
          mark(i, 4);
      } else if (layer === "production" && (recipeFor(p) || id === 3))
        mark(i, production(s, p));
      else if (layer === "market") {
        if (id === 19) mark(i, p.listing ? 0 : 1);
        else if (paths.includes(id)) mark(i, 3);
      } else if (layer === "traffic") {
        const visits = traffic?.[i] || 0;
        if (visits || paths.includes(id))
          mark(i, visits > 6 ? 2 : visits > 2 ? 1 : visits ? 0 : 3);
      }
    });
  for (const n of marks.values()) counts[n] = (counts[n] || 0) + 1;
  return {
    marks,
    counts,
    legend,
    palette: layer === "priority" ? priorityColors : colors,
  };
}
