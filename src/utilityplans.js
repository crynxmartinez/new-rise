import { owned } from "./farm.js";
import { electric, flow, forecastNetwork } from "./grid.js";
import { closed, large, priceRoute, zoneOf } from "./lines.js";
import { WIND, SOLAR, BATTERY, BACKUP, FILTER, RAIN, TOWER } from "./sites.js";

// Exclude idle panels, empty storage and relays. A new line can start
// directly at the dot of a generator that has no wiring yet.
function sources(s, g, layer, planning) {
  if (layer === "w") return g.waterOutlets;
  const result = [];
  for (const i of g.sites) {
    const p = s.plots[i],
      id = p.building;
    if (p.until) continue;
    if (
      id === WIND ||
      (id === SOLAR && !g.sky.night) ||
      (id === BATTERY && p.charge > 0) ||
      (id === BACKUP &&
        (p.fuelUntil > g.now ||
          (planning && p.standby !== false && s.materials[0])))
    )
      result.push(i);
  }
  return result;
}
function neighbors(i, visit) {
  if (i % 100) visit(i - 1);
  if (i % 100 !== 99) visit(i + 1);
  if (i >= 100) visit(i - 100);
  if (i < 9900) visit(i + 100);
}

// Dijkstra with integer gold buckets. A position may be revisited only
// with better pressure. Existing main pipes are free to reuse.
export function smartRoute(s, g, layer, target, zone = 0) {
  const plan = leastCost(s, g, layer, target, zone);
  if (plan.error) return plan;
  const check = impact(s, g, plan);
  if (check.served && !check.lost.length) return plan;
  // Try once more without the first, crowded source circuit. Keep the first
  // quote visible if no better alternative is available.
  const alternative = leastCost(s, g, layer, target, zone, plan.a);
  if (alternative.error) return plan;
  const other = impact(s, g, alternative);
  return other.served &&
    (!check.served || other.lost.length < check.lost.length)
    ? alternative
    : plan;
}
function leastCost(s, g, layer, target, zone, skip) {
  const mask = g.lines[layer],
    water = layer === "w",
    size = mask.length;
  if (!owned(s, target)) return { error: "Select a building inside the farm." };
  if (mask[target]) zone = zoneOf(mask[target]);
  if (closed(mask[target]))
    return {
      error: water ? "Open the valve first." : "Turn on the switch first.",
    };
  const states = (water ? g.limit + 1 : 1) * size;
  const cost = new Uint32Array(states).fill(0xffffffff);
  const parent = new Int32Array(states);
  const best = new Uint8Array(size).fill(255);
  const buckets = [];
  let last = 0;
  function add(i, pressure, gold, previous) {
    const key = pressure * size + i;
    if (pressure >= best[i] || cost[key] <= gold) return;
    cost[key] = gold;
    parent[key] = previous;
    (buckets[gold] ??= []).push(key);
    last = Math.max(last, gold);
  }
  const allowed = (i) =>
    owned(s, i) && (!mask[i] || (!closed(mask[i]) && zoneOf(mask[i]) === zone));
  const current = g[layer][target];
  const online = (water ? g.water : g).lit.has(target);
  for (const i of sources(s, g, layer, true)) {
    if (
      i === target ||
      !allowed(i) ||
      i === skip ||
      (g[layer][i] && g[layer][i] === g[layer][skip])
    )
      continue;
    // A saturated circuit needs another source, not a loop back to itself.
    if (
      current &&
      g[layer][i] === current &&
      !online &&
      (!water || g.dist[target] <= g.limit)
    )
      continue;
    add(i, 0, mask[i] ? 0 : 1, -1);
  }
  if (!buckets.length)
    return {
      error: water
        ? "No other water source in this district. Check the pump, supply and valves."
        : "No other active source in this district. Build or enable a generator.",
    };
  let key, pressure, gold;
  function visit(i) {
    if (!allowed(i)) return;
    const base = gold + (mask[i] ? 0 : 1);
    if (!water || large(mask[i])) add(i, pressure, base, key);
    else {
      if (pressure < g.limit) add(i, pressure + 1, base, key);
      // A main costs exactly one more gold than a small pipe, even when
      // upgrading an existing tile. Defer this charge until pressure runs
      // out instead of searching every equivalent placement of the mains.
      else add(i, pressure, base + 1, key);
    }
  }
  for (gold = 0; gold <= last; gold++) {
    if (!buckets[gold]) continue;
    for (key of buckets[gold]) {
      const i = key % size;
      pressure = Math.floor(key / size);
      if (cost[key] !== gold || pressure >= best[i]) continue;
      best[i] = pressure;
      if (i === target) {
        const ids = [],
          mains = new Set();
        for (let k = key; k >= 0; k = parent[k]) {
          const tile = k % size;
          ids.push(tile);
          if (
            water &&
            parent[k] >= 0 &&
            !large(mask[tile]) &&
            Math.floor(parent[k] / size) === Math.floor(k / size)
          )
            mains.add(tile);
        }
        ids.reverse();
        // Put the paid upgrades nearest the source to leave room for branches.
        let remaining = mains.size;
        if (remaining) {
          mains.clear();
          for (let n = 1; n < ids.length && remaining; n++) {
            if (large(mask[ids[n]])) continue;
            mains.add(ids[n]);
            remaining--;
          }
        }
        const q = priceRoute(
          s,
          water ? "pipe" : "cable",
          ids,
          owned,
          zone,
          mains,
        );
        return { ...q, smart: true };
      }
      neighbors(i, visit);
    }
  }
  return {
    error:
      "No route inside the farm. Check closed controls and district boundaries.",
  };
}

// Walk back along the installed network. Water steps must follow the actual
// pressure field, so the highlighted route cannot cut through a dry branch.
export function traceRoute(s, g, layer, target) {
  const groups = g[layer],
    water = layer === "w",
    mask = g.lines[layer];
  if (!groups[target]) return [];
  const ends = new Set(sources(s, g, layer, false));
  if (water && [RAIN, TOWER].includes(s.plots[target]?.building))
    ends.delete(target);
  const parent = new Int32Array(mask.length).fill(-1),
    queue = [target];
  parent[target] = target;
  let i;
  function visit(j) {
    if (parent[j] !== -1 || groups[j] !== groups[target]) return;
    if (water && g.dist[j] + (large(mask[i]) ? 0 : 1) !== g.dist[i]) return;
    parent[j] = i;
    queue.push(j);
  }
  for (i of queue) {
    if (ends.has(i)) {
      const path = [i];
      while (i !== target) {
        i = parent[i];
        path.push(i);
      }
      return path;
    }
    neighbors(i, visit);
  }
  return [];
}
const forecasts = new WeakMap();
// A background quote is reusable only for the exact network and fuel
// snapshot it came from. A new dispatch tick automatically expires it.
export function rememberImpact(q, grid, timber, result) {
  if (q && result) forecasts.set(q, { grid, timber, result });
}
// Only for a pending confirmation, never while the pointer is moving.
export function impact(s, g, q) {
  if (!q || q.error || !q.edits.length) return null;
  const saved = forecasts.get(q);
  if (saved?.grid === g && saved.timber === s.materials[0]) return saved.result;
  const mask = g.lines[q.layer].slice();
  for (const [i, val] of q.edits) mask[i] = val;
  const next = forecastNetwork(s, g, q.layer, mask);
  const lost = [];
  for (const i of g.sites) {
    const id = s.plots[i].building;
    const power = electric[id] && g.lit.has(i) && !next.lit.has(i);
    const water =
      (flow[id] || id === FILTER) &&
      g.water.lit.has(i) &&
      !next.water.lit.has(i);
    if (power || water) lost.push({ i, power: !!power, water: !!water });
  }
  const result = {
    lost,
    served: (q.layer === "w" ? next.water : next).lit.has(q.b),
  };
  rememberImpact(q, g, s.materials[0], result);
  return result;
}

export function runtime(net) {
  if (!net?.stores.length) return "";
  if (!net.used) return net.demand ? "No load served" : "Idle";
  const drain = net.used - net.generated;
  if (drain <= 0) return "No drain";
  const normal = net.used - (net.essential || 0);
  const seconds = Math.floor((normal > 0 ? net.usable : net.stored) / drain);
  return seconds >= 60
    ? Math.floor(seconds / 60) + "m " + (seconds % 60) + "s left"
    : seconds + "s left";
}
