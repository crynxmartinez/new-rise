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
const cache = new WeakMap();
function readLayer(rows) {
  const mask = new Uint8Array(area);
  for (const [y, row] of Object.entries(rows || {}))
    for (let x = 0; x < N; x++) mask[y * N + x] = row.charCodeAt(x) - 48;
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
export const closed = (v) => v === 4 || v === 6;
export const large = (v) => v === 2 || v >= 5;
export const control = (v) => v >= 3;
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
        row.length !== N ||
        (layer === "c" ? /[^0134]/ : /[^0-6]/).test(row)
      )
        return false;
      for (let x = 0; x < N; x++)
        if (row[x] !== "0" && !owned(s, +k * N + x)) return false;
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
export function quoteLine(s, tool, a, b, owned, flip = false) {
  const [, layer, rate] = tools[tool],
    mask = lines(s)[layer],
    ids = runTiles(a, b, flip),
    edits = [];
  let cost = 0,
    error = "";
  if (!ids.length || ids.some((i) => !owned(s, i)))
    error = "Keep the whole run inside your land";
  else if (rate === 3 && (a !== b || !mask[a]))
    error = "Click one existing " + (layer === "c" ? "cable" : "pipe");
  else
    for (const i of ids) {
      const before = mask[i];
      let after = before;
      if (rate === 0) after = 0;
      else if (rate === 3)
        after = control(before)
          ? before + (closed(before) ? -1 : 1)
          : large(before)
            ? 5
            : 3;
      else if (!before) after = rate;
      else if (rate === 2 && !large(before))
        after = control(before) ? before + 2 : 2;
      if (after === before) continue;
      edits.push([i, after]);
      cost += before
        ? rate === 2
          ? 1
          : rate === 3 && !control(before)
            ? 3
            : 0
        : rate;
    }
  if (!error && !edits.length)
    error = rate ? "Already installed" : "Nothing to remove";
  if (!error && s.coins < cost)
    error = "Need " + (cost - s.coins) + " more gold";
  return { a, b, flip, tool, layer, ids, edits, cost, error };
}
export function install(s, plan, owned) {
  const { tool, a, b, flip } = plan;
  const q = quoteLine(s, tool, a, b, owned, flip);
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
    changed.get(y)[i % N] = String(val);
  }
  for (const [y, chars] of changed) {
    const row = chars.join("");
    if (row === blank) delete rows[y];
    else rows[y] = row;
  }
  s.coins -= q.cost;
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
  function push(i) {
    if (mask[i] && !closed(mask[i]) && !group[i]) {
      group[i] = count;
      queue[tail++] = i;
    }
  }
  for (let i = 0; i < area; i++) {
    if (group[i] || !mask[i] || closed(mask[i])) continue;
    count++;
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
  function visit(i, d) {
    if (!open(i)) return;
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
      if (j % N) visit(j - 1, d);
      if (j % N !== N - 1) visit(j + 1, d);
      visit(j - N, d);
      visit(j + N, d);
    }
    current.length = 0;
    [current, next] = [next, current];
  }
  return dist;
}
