import { pay } from "./ledger.js";
import { tiles as N } from "./world.js";
const area = N * N,
  blank = "0".repeat(N);
export const tools = {
  cable: ["Cable", "c", 1],
  pipe: ["Pipe", "w", 1],
  main: ["Main", "w", 2],
  switch: ["Switch", "c", 3],
  valve: ["Valve", "w", 3],
  cutCable: ["Remove cable", "c", 0],
  cutPipe: ["Remove pipe", "w", 0],
};
// Each row is saved only when occupied. A line and a pipe can share every tile.
// Low three bits store the line fitting. Each district has its own adjacent network.
// The first seven characters preserve the original compact save format.
export const districtColors = ["#f2eed4", "#e7adfa", "#82f49d", "#75cfff"];
export const districts = ["Shared", "Residential", "Farming", "Production"];
const glyphs = "0123456__ABCDEF__GHIJKL__MNOPQR";
export const zoneOf = (value) => value >> 3;
export const fitting = (value) => value & 7;
export const joins = (a, b) => !!a && !!b && zoneOf(a) === zoneOf(b);
const cache = new WeakMap();
function readLayer(rows) {
  const mask = new Uint8Array(area);
  for (const [y, row] of Object.entries(rows || {}))
    for (let x = 0; x < N; x++) mask[y * N + x] = glyphs.indexOf(row[x]);
  return mask;
}
export function lines(s) {
  const prior = cache.get(s),
    raw = s.valley.lines;
  if (prior && prior.raw === raw) return prior;
  const data = { raw, c: readLayer(raw?.c), w: readLayer(raw?.w) };
  cache.set(s, data);
  return data;
}
export const closed = (v) => fitting(v) === 4 || fitting(v) === 6;
export const large = (v) => fitting(v) === 2 || fitting(v) >= 5;
export const control = (v) => fitting(v) >= 3;
export function validLines(s, owned) {
  const raw = s.valley.lines;
  if (raw === undefined) return true;
  if (!raw || typeof raw !== "object" || Array.isArray(raw)) return false;
  for (const [layer, rows] of Object.entries(raw)) {
    if (
      !["c", "w"].includes(layer) ||
      !rows ||
      typeof rows !== "object" ||
      Array.isArray(rows)
    )
      return false;
    for (const [k, row] of Object.entries(rows)) {
      if (
        !/^(0|[1-9][0-9]?)$/.test(k) ||
        +k >= N ||
        typeof row !== "string" ||
        row.length !== N
      )
        return false;
      for (let x = 0; x < N; x++) {
        if (row[x] === "0") continue;
        const v = glyphs.indexOf(row[x]);
        if (
          v < 0 ||
          !fitting(v) ||
          fitting(v) > 6 ||
          (layer === "c" && ![1, 3, 4].includes(fitting(v))) ||
          !owned(s, +k * N + x)
        )
          return false;
      }
    }
  }
  return true;
}
export function runTiles(a, b, flip = false) {
  if (![a, b].every((i) => Number.isInteger(i) && i >= 0 && i < area))
    return [];
  const ids = [a],
    dx = (b % N) - (a % N),
    dy = Math.floor(b / N) - Math.floor(a / N);
  function leg(n, stride) {
    for (let i = 0; i < Math.abs(n); i++)
      ids.push(ids.at(-1) + Math.sign(n) * stride);
  }
  if (flip) leg(dy, N);
  leg(dx, 1);
  if (!flip) leg(dy, N);
  return ids;
}
export function quoteLine(s, tool, a, b, owned, flip = false, zone = 0) {
  return priceRoute(s, tool, runTiles(a, b, flip), owned, zone, null, flip);
}
export function priceRoute(
  s,
  tool,
  ids,
  owned,
  zone,
  mains = null,
  flip = false,
) {
  const a = ids[0],
    b = ids.at(-1),
    [, layer, rate] = tools[tool],
    mask = lines(s)[layer],
    edits = [];
  let cost = 0,
    error = "";
  if (!Number.isInteger(zone) || !districts[zone]) error = "Choose a district";
  else if (!ids.length || ids.some((i) => !owned(s, i)))
    error = "Keep the whole run inside your land";
  else if (rate === 3 && (a !== b || !mask[a]))
    error = "Click one existing " + (layer === "c" ? "cable" : "pipe");
  else
    for (const i of ids) {
      const before = mask[i],
        size = mains?.has(i) ? 2 : rate;
      if (before && rate > 0 && rate < 3 && zoneOf(before) !== zone) {
        error =
          "Line belongs to " +
          districts[zoneOf(before)] +
          ". Change district or reroute.";
        break;
      }
      let after = before;
      if (rate === 0) after = 0;
      else if (rate === 3)
        after = control(before)
          ? before + (closed(before) ? -1 : 1)
          : large(before)
            ? before + 3
            : before + 2;
      else if (!before) after = size + zone * 8;
      else if (size === 2 && !large(before))
        after = control(before) ? before + 2 : before + 1;
      if (after === before) continue;
      edits.push([i, after]);
      cost += before
        ? size === 2
          ? 1
          : rate === 3 && !control(before)
            ? 3
            : 0
        : size;
    }
  if (!error && !edits.length)
    error = rate ? "Already installed" : "Nothing to remove";
  if (!error && s.coins < cost)
    error = "Need " + (cost - s.coins) + " more gold";
  return { a, b, flip, tool, layer, ids, edits, cost, error, zone, mains };
}
export function districtQuote(s, layer, i, zone) {
  const mask = lines(s)[layer],
    ids = [],
    edits = [];
  const groups = components(mask);
  if (!groups[i] || !Number.isInteger(zone) || !districts[zone])
    return { error: "Select an open line and a district." };
  for (let j = 0; j < mask.length; j++)
    if (groups[j] === groups[i] && zoneOf(mask[j]) !== zone) {
      ids.push(j);
      edits.push([j, zone * 8 + fitting(mask[j])]);
    }
  return {
    layer,
    zone,
    a: i,
    b: i,
    ids,
    edits,
    tool: layer === "c" ? "cable" : "pipe",
    district: true,
    cost: 0,
    error: ids.length ? "" : "Already in this district",
  };
}
export function install(s, plan, owned) {
  const { tool, a, b, flip } = plan;
  const q = plan.district
    ? districtQuote(s, plan.layer, a, plan.zone)
    : plan.smart
      ? priceRoute(s, tool, plan.ids, owned, plan.zone, plan.mains)
      : quoteLine(s, tool, a, b, owned, flip, plan.zone);
  if (q.error) return q.error;
  if (
    plan.cost !== q.cost ||
    plan.edits.length !== q.edits.length ||
    plan.edits.some(([i, v], j) => i !== q.edits[j][0] || v !== q.edits[j][1])
  )
    return "The route changed. Preview it again.";
  const raw = (s.valley.lines ??= {}),
    rows = (raw[q.layer] ??= {});
  const changed = new Map();
  for (const [i, val] of q.edits) {
    const y = Math.floor(i / N);
    if (!changed.has(y)) changed.set(y, (rows[y] || blank).split(""));
    changed.get(y)[i % N] = glyphs[val];
  }
  for (const [y, chars] of changed) {
    const row = chars.join("");
    if (row === blank) delete rows[y];
    else rows[y] = row;
  }
  pay(s, -q.cost, "Pipes and cables");
  const current = cache.get(s);
  if (current) {
    const mask = current[q.layer].slice();
    for (const [i, v] of q.edits) mask[i] = v;
    cache.set(s, { ...current, raw, [q.layer]: mask });
  } else cache.delete(s);
  return "";
}
// Four-way flood fill. Adjacent rows must never wrap at the edge of the map.
export function components(mask) {
  const group = new Uint16Array(area),
    queue = new Uint16Array(area);
  let count = 0,
    tail = 0;
  let zone;
  function push(i) {
    if (mask[i] && !closed(mask[i]) && !group[i] && zoneOf(mask[i]) === zone) {
      group[i] = count;
      queue[tail++] = i;
    }
  }
  for (let i = 0; i < area; i++) {
    if (group[i] || !mask[i] || closed(mask[i])) continue;
    count++;
    zone = zoneOf(mask[i]);
    tail = 0;
    push(i);
    for (let head = 0; head < tail; head++) {
      const j = queue[head];
      if (j % N) push(j - 1);
      if (j % N !== N - 1) push(j + 1);
      push(j - N);
      push(j + N);
    }
  }
  return group;
}
// Mains carry pressure without using a step. Count past the limit too, so
// both the inspector and the planning overlay can explain how to fix a run.
export const pipeLimit = 8,
  noSource = 65535;
export function pressure(mask, group, sources) {
  const dist = new Uint16Array(area).fill(noSource);
  let current = [],
    next = [];
  const open = (i) => (group ? group[i] : mask[i] && !closed(mask[i]));
  for (const i of sources)
    if (open(i)) {
      dist[i] = 0;
      current.push(i);
    }
  function visit(i, d, from) {
    if (!open(i) || !joins(mask[i], mask[from])) return;
    const main = large(mask[i]),
      cost = main ? d : d + 1;
    if (cost >= dist[i]) return;
    dist[i] = cost;
    (main ? current : next).push(i);
  }
  // Visit zero-cost mains in the current pass before following small pipes.
  for (let d = 0; current.length; d++) {
    for (const j of current) {
      if (dist[j] !== d) continue;
      if (j % N) visit(j - 1, d, j);
      if (j % N !== N - 1) visit(j + 1, d, j);
      visit(j - N, d, j);
      visit(j + N, d, j);
    }
    current.length = 0;
    [current, next] = [next, current];
  }
  return dist;
}
