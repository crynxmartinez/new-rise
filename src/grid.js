import {
  dryMap,
  dryInRange,
  upgraded,
  reach,
  pumpRate,
  recordUsage,
} from "./utilitytech.js";
import { gameNow } from "./clock.js";
import { calendar, waterAt } from "./seasons.js";
import { lines, components, pressure, closed } from "./lines.js";
import {
  WIND,
  SOLAR,
  BATTERY,
  PUMP,
  RELAY,
  TOWER,
  RAIN,
  FILTER,
  BACKUP,
  INDUSTRIAL,
} from "./sites.js";

export const electric = {
  3: 3,
  11: 5,
  12: 3,
  13: 3,
  14: 3,
  16: 4,
  17: 5,
  18: 8,
  20: 4,
  27: 1,
  47: 6,
  50: 2,
  57: 2,
  61: 2,
  69: 4,
  70: 5,
  72: 6,
  73: 6,
  74: 8,
  75: 3,
  78: 4,
  79: 3,
  80: 4,
  81: 4,
  [INDUSTRIAL]: 3,
};
export const flow = {
  7: 2,
  9: 3,
  10: 4,
  11: 2,
  12: 2,
  14: 2,
  20: 6,
  50: 2,
  75: 2,
  78: 2,
  [INDUSTRIAL]: 10,
};
export const devices = new Set([
  ...Object.keys(electric).map(Number),
  ...Object.keys(flow).map(Number),
  2,
  8,
  WIND,
  SOLAR,
  BATTERY,
  PUMP,
  RELAY,
  TOWER,
  RAIN,
  FILTER,
  BACKUP,
]);
export const appliance = (p) => devices.has(p?.building);
export const irrigationHours = [
  "Always",
  "Morning · 05–11",
  "Evening · 16–22",
  "Off",
  "Smart · when dry",
  "Smart · 05–11",
  "Smart · 16–22",
];
export const priorities = ["Low", "Normal", "High", "Essential"];
const caches = new WeakMap();
function cache(s) {
  let c = caches.get(s);
  if (!c) {
    c = { sites: new Set(), dirty: true, at: undefined, revision: 0 };
    s.plots.forEach((p, i) => {
      if (appliance(p)) c.sites.add(i);
    });
    caches.set(s, c);
  }
  return c;
}
export function siteChanged(s, i) {
  const c = caches.get(s);
  if (!c) return;
  if (appliance(s.plots[i])) c.sites.add(i);
  else c.sites.delete(i);
  c.dirty = true;
}
export function refreshGrid(s) {
  const c = caches.get(s);
  if (c) c.dirty = true;
}
export function gridStats(s) {
  const c = cache(s);
  return { builds: c.builds || 0, solves: c.solves || 0 };
}
function topology(s, c) {
  const plan = lines(s);
  if (c.plan === plan) return;
  if (c.plan?.c !== plan.c) c.c = components(plan.c);
  if (c.plan?.w !== plan.w) {
    c.w = components(plan.w);
    c.pressureKey = null;
  }
  c.plan = plan;
  c.builds = (c.builds || 0) + 1;
  c.dirty = true;
}
function district(map, id) {
  if (!map.has(id))
    map.set(id, {
      generated: 0,
      used: 0,
      demand: 0,
      stores: [],
      backup: [],
      loads: [],
      sources: [],
      active: false,
    });
  return map.get(id);
}
function scheduled(p, h) {
  const mode = (p.hours || 0) % 4;
  return (
    !mode ||
    (mode === 1 && h >= 5 && h < 11) ||
    (mode === 2 && h >= 16 && h < 22)
  );
}
function byPriority(s, a, b) {
  const priority = (i) =>
    s.plots[i].priority ?? ([57, 7].includes(s.plots[i].building) ? 3 : 1);
  return priority(b) - priority(a) || a - b;
}
export function capacity(p, water) {
  return (p.rank || 1) * (water ? (p.building === RAIN ? 3600 : 18000) : 1800);
}
function distribute(s, map, grid, water, dt, now, preview = false) {
  let timber = s.materials[0];
  const key = water ? "volume" : "charge",
    network = water ? grid.water : grid;
  for (const net of map.values()) {
    let available = net.generated;
    const reserve = water ? (s.valley.waterReserve ?? 20) : 0;
    net.capacity = 0;
    const banks = net.stores.map((i) => {
      const p = s.plots[i],
        max = capacity(p, water);
      net.capacity += max;
      network.capacity += max;
      return { p, max, now: p[key] || 0 };
    });
    // Higher priorities dispatch first, so a single cursor can drain all banks in order.
    let first = 0;
    let total = banks.reduce((sum, b) => sum + b.now, 0);
    let ordinary = banks.reduce(
      (sum, b) => sum + Math.max(0, b.now - (b.max * reserve) / 100),
      0,
    );
    const usable = (essential) => (essential ? total : ordinary);
    const demand = (i) => (water ? flow : electric)[s.plots[i].building];
    net.loads.sort((a, b) => byPriority(s, a, b));
    net.demand = net.loads.reduce((n, i) => n + demand(i), 0);
    if (!water)
      for (const i of net.backup) {
        const p = s.plots[i];
        if (
          p.fuelUntil > now ||
          (net.demand >
            available + Math.floor(usable(true) / Math.max(1, dt)) &&
            timber > 0 &&
            p.standby !== false &&
            dt > 0)
        ) {
          if (!(p.fuelUntil > now)) {
            timber--;
            net.starts = (net.starts || 0) + 1;
            if (!preview) {
              p.fuelUntil = now + 60000;
              s.materials[0]--;
              s.valley.dirty = true;
            }
          }
          net.backupKw = (net.backupKw || 0) + 12 * (p.rank || 1);
          net.generated += 12 * (p.rank || 1);
          available += 12 * (p.rank || 1);
        }
      }
    const interval = Math.max(1, dt);
    net.active = available > 0 || usable(true) >= interval;
    for (const i of net.loads) {
      const p = s.plots[i],
        need = demand(i),
        essential = (p.priority ?? (p.building === 7 ? 3 : 1)) === 3;
      const extra = Math.max(0, need - available);
      if (extra * interval > usable(essential)) {
        grid.faults.set(
          i,
          !net.active
            ? water
              ? "No water source"
              : "No active generator"
            : water
              ? "Water shortage · check reserve"
              : "Power overload",
        );
        continue;
      }
      let draw = extra * interval;
      available = Math.max(0, available - need);
      while (draw && first < banks.length) {
        const b = banks[first],
          floor = (b.max * reserve) / 100;
        const amount = Math.min(
          draw,
          Math.max(0, b.now - (essential ? 0 : floor)),
        );
        ordinary -= Math.min(amount, Math.max(0, b.now - floor));
        total -= amount;
        b.now -= amount;
        draw -= amount;
        if (!b.now || (!essential && b.now <= floor)) first++;
      }
      if (essential) net.essential = (net.essential || 0) + need;
      net.used += need;
      network.lit.add(i);
    }
    net.stored = 0;
    net.usable = 0;
    let spare = available * dt;
    for (const b of banks) {
      const gain = Math.min(spare, b.max - b.now);
      spare -= gain;
      const next = dt ? b.now + gain : b.p[key] || 0;
      if (water && b.p.building === TOWER)
        network.towerVolume += next - (b.p.volume || 0);
      if (!preview && next !== (b.p[key] || 0)) {
        b.p[key] = next;
        s.valley.dirty = true;
      }
      network.charged += next;
      net.stored += next;
      net.usable += Math.max(0, next - (b.max * reserve) / 100);
    }
    // Battery support on one circuit cannot be offset by surplus on another.
    net.drawn = Math.max(0, net.used - net.generated);
    network.drawn += net.drawn;
    network.generated += net.generated;
    network.used += net.used;
    if (net.active)
      for (const i of [...net.sources, ...net.stores, ...net.backup])
        network.lit.add(i);
  }
}
const totals = () => ({
  lit: new Set(),
  generated: 0,
  used: 0,
  demand: 0,
  capacity: 0,
  drawn: 0,
  charged: 0,
  nets: new Map(),
});
const same = (a, b) => a && a.size === b.size && [...a].every((i) => b.has(i));
function riverside(i) {
  const x = i % 100,
    y = Math.floor(i / 100);
  for (let v = Math.max(0, y - 2); v <= Math.min(99, y + 2); v++)
    for (let u = Math.max(0, x - 2); u <= Math.min(99, x + 2); u++)
      if (waterAt(v * 100 + u)) return true;
  return false;
}
function scheduleIrrigation(s, g, c) {
  const { sky, now } = g;
  let dry;
  g.paused = new Map();
  for (const i of g.sites) {
    const p = s.plots[i],
      id = p.building;
    if (p.until) continue;
    if (id === 9 || id === 10 || id === INDUSTRIAL) {
      let reason;
      if (!scheduled(p, sky.hour))
        reason = p.hours === 3 ? "Irrigation off" : "Outside watering hours";
      else if (p.hours >= 4) {
        if (sky.wet) reason = "Rain is watering this area";
        else {
          dry ??= c.dry = dryMap(s, now, c.dry);
          if (!dryInRange(dry, i, p)) reason = "Waiting for dry crops or trees";
        }
      }
      if (reason) {
        g.sleep.add(i);
        g.paused.set(i, reason);
        continue;
      }
    }
  }
}
function solveElectric(s, g, sky, dt, now, preview = false) {
  const bonus =
    (s.valley.town?.learned?.includes(7) ? 2 : 0) + (upgraded(s, 2) ? 3 : 0);

  for (const i of g.sites) {
    const p = s.plots[i];
    if (p.until || g.sleep.has(i)) continue;
    const id = p.building,
      rank = p.rank || 1;

    if (!electric[id] && ![WIND, SOLAR, BACKUP, BATTERY, RELAY].includes(id))
      continue;
    if (electric[id]) g.demand += electric[id];
    if (!g.c[i]) {
      g.faults.set(i, closed(g.lines.c[i]) ? "Switch off" : "Missing cable");
      continue;
    }
    const net = district(g.nets, g.c[i]);
    if (id === WIND || id === SOLAR) {
      const kw =
        id === WIND
          ? sky.weather === "Breeze"
            ? 15
            : sky.weather === "Thunder"
              ? 12
              : 10
          : sky.night
            ? 0
            : sky.wet
              ? 5
              : ["Clouds", "Fog"].includes(sky.weather)
                ? 9
                : 15;
      net.generated += kw ? (kw + bonus) * rank : 0;
      net.sources.push(i);
    } else if (id === BATTERY) net.stores.push(i);
    else if (id === BACKUP) net.backup.push(i);
    else if (id === RELAY) net.sources.push(i);
    else net.loads.push(i);
  }
  distribute(s, g.nets, g, false, dt, now, preview);
}

// Run the same dispatch rules for the next two-second tick without changing stores or fuel.
export function forecastPower(s, grid, mask) {
  const g = {
    ...totals(),
    sites: grid.sites,
    sleep: grid.sleep,
    lines: { c: mask },
    c: components(mask),
    faults: new Map(),
  };
  solveElectric(s, g, grid.sky, 2, grid.now, true);
  return g;
}

export function updatePower(s, now = gameNow(), force = false) {
  const c = cache(s);
  topology(s, c);
  if (!force && !c.dirty && now >= c.at && now < c.next) return c.grid;
  if (c.at > now) c.at = now;
  const changed = c.dirty;
  const prev = c.grid,
    sky = calendar(s, now);
  const dt =
    c.at === undefined
      ? 0
      : Math.max(0, Math.min(15, Math.floor((now - c.at) / 1000)));
  if (c.at === undefined || dt) c.at = now;
  c.next = now + 2000;
  c.solves = (c.solves || 0) + 1;
  c.dirty = false;
  const g = {
    ...totals(),
    water: totals(),
    c: c.c,
    w: c.w,
    lines: c.plan,
    sites: c.sites,
    faults: new Map(),
    sleep: new Set(),
    treated: new Set(),
  };
  g.sky = sky;
  g.now = now;
  scheduleIrrigation(s, g, c);
  solveElectric(s, g, sky, dt, now);
  solveWater(s, g, c, dt, false);
  recordUsage(s, g, dt);
  finishGrid(c, g, changed, prev);
  return g;
}

function solveWater(s, g, c, dt, preview) {
  const { sky, now } = g;
  const active = [];
  const sources = [];
  g.limit = reach(s);
  g.water.towerCapacity = 0;
  g.water.towerVolume = 0;
  for (const i of c.sites) {
    if (s.plots[i].until) continue;
    const p = s.plots[i],
      id = p.building,
      rank = p.rank || 1;
    if (id === TOWER) {
      g.water.towerCapacity += capacity(p, true);
      g.water.towerVolume += p.volume || 0;
    }
    if (!flow[id] && ![2, 8, PUMP, RAIN, TOWER, FILTER].includes(id)) continue;
    if (g.sleep.has(i) || (id === INDUSTRIAL && !g.lit.has(i))) continue;
    active.push(i);
    if (flow[id]) g.water.demand += flow[id];
    // Keep available outlets even before the player lays their first pipe.
    const pumpReady = id === PUMP && g.lit.has(i) && riverside(i);
    if (
      id === 2 ||
      id === 8 ||
      pumpReady ||
      ((id === TOWER || id === RAIN) &&
        (p.volume > 0 || (id === RAIN && sky.wet)))
    )
      sources.push(i);
    if (!c.w[i]) {
      if (id !== 2 && !g.faults.has(i))
        g.faults.set(i, closed(c.plan.w[i]) ? "Valve closed" : "Missing pipe");
      continue;
    }
    const net = district(g.water.nets, c.w[i]);
    if (id === TOWER || id === RAIN) {
      net.stores.push(i);
      if (id === RAIN && sky.wet) net.generated += 20 * rank;
    } else if (id === 2 || id === 8 || id === PUMP) {
      if (id === PUMP) {
        if (!g.lit.has(i)) continue;
        if (!pumpReady) {
          g.faults.set(i, "Needs river within two tiles");
          continue;
        }
      }
      net.generated += (id === PUMP ? pumpRate(s) : id === 8 ? 8 : 4) * rank;
      net.sources.push(i);
    }
  }
  const signature = sources.join();
  if (c.pressureKey !== signature) {
    c.pressureKey = signature;
    c.dist = pressure(c.plan.w, c.w, sources);
  }
  g.dist = c.dist;
  g.waterOutlets = sources;
  for (const net of g.water.nets.values())
    net.stores = net.stores.filter((i) => {
      if (c.dist[i] <= g.limit) return true;
      g.faults.set(i, "Storage needs a water main");
      return false;
    });
  for (const i of active) {
    const id = s.plots[i].building;
    if (!c.w[i] || g.sleep.has(i) || (!flow[id] && id !== FILTER)) continue;
    const net = g.water.nets.get(c.w[i]);
    g.water.furthest = Math.max(g.water.furthest ?? 0, c.dist[i]);
    if (c.dist[i] > g.limit) {
      if (!g.faults.has(i))
        g.faults.set(
          i,
          net.generated ? "Low pressure · extend the main" : "No water source",
        );
      continue;
    }
    if (id === FILTER) {
      if (g.lit.has(i)) g.treated.add(c.w[i]);
      continue;
    }
    net.loads.push(i);
  }
  distribute(s, g.water.nets, g, true, dt, now, preview);
  for (const i of active) {
    const id = s.plots[i].building;
    if (
      id === FILTER &&
      g.treated.has(c.w[i]) &&
      g.lit.has(i) &&
      c.dist[i] <= g.limit
    )
      g.water.lit.add(i);
    if (id === PUMP && g.lit.has(i) && !g.water.lit.has(i) && !g.faults.has(i))
      g.faults.set(i, "Connect outlet pipe");
  }
}
export function forecastNetwork(s, grid, layer, mask) {
  const plan = { ...grid.lines, [layer]: mask };
  const c = {
    plan,
    sites: grid.sites,
    w: layer === "w" ? components(mask) : grid.w,
  };
  const g = {
    ...totals(),
    water: totals(),
    sites: c.sites,
    lines: plan,
    c: layer === "c" ? components(mask) : grid.c,
    w: c.w,
    faults: new Map(),
    // Underground edits do not change which fields are dry.
    sleep: grid.sleep,
    treated: new Set(),
    sky: grid.sky,
    now: grid.now,
  };
  solveElectric(s, g, g.sky, 2, g.now, true);
  solveWater(s, g, c, 2, true);
  return g;
}
function finishGrid(c, g, changed, prev) {
  if (
    !same(prev?.water.lit, g.water.lit) ||
    !same(prev?.lit, g.lit) ||
    !same(prev?.treated, g.treated)
  )
    c.revision++;
  g.revision = c.revision;
  const visualChange =
    changed ||
    prev?.revision !== g.revision ||
    prev.dist !== g.dist ||
    !same(prev.sleep, g.sleep) ||
    prev.faults.size !== g.faults.size ||
    [...g.faults].some(([i, msg]) => prev.faults.get(i) !== msg);
  g.visual = (prev?.visual || 0) + (visualChange ? 1 : 0);
  c.grid = g;
}
export function power(s) {
  const c = cache(s);
  return !c.grid || c.dirty || c.plan !== lines(s)
    ? updatePower(s, c.at ?? gameNow())
    : c.grid;
}
export const powered = (s, i) => power(s).lit.has(i);
export const piped = (s, i) => power(s).water.lit.has(i);
export function automated(s, i) {
  const g = power(s),
    id = s.plots[i]?.building;
  return (!electric[id] || g.lit.has(i)) && (!flow[id] || g.water.lit.has(i));
}
export function cleanWater(s, i) {
  const g = power(s);
  return g.water.lit.has(i) && g.treated.has(g.w[i]);
}
