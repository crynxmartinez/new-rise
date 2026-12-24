import { tiles } from "./world.js";
import { perimeterDistance } from "./footprints.js";
import { treeFor } from "./orchard.js";
import { SIZE, estate, owned, reserved } from "./farm.js";
import { resource } from "./land.js";
import { paths } from "./catalog.js";
import { waterAt } from "./seasons.js";

import { routeRevision, connected, deliveryPath } from "./routes.js";
// Read from the map itself. This file can load before farm.js finishes.
const count = tiles * tiles;
// One worker per game tab. Transfer only a byte per tile, never the farm or saves.
// While a map is incomplete or unavailable the existing sliced A* stays in charge.
let mapper,
  failed = false,
  generation = 0;
const maps = new WeakMap();
export function prepareRoutes(s, now, entrance) {
  if (failed || typeof Worker === "undefined") return;
  const version = routeRevision(s);
  let m = maps.get(s);
  if (
    !m ||
    m.version !== version ||
    m.level !== s.level ||
    m.mailbox !== s.mailbox ||
    now >= m.expires
  ) {
    m = {
      version,
      level: s.level,
      mailbox: s.mailbox,
      expires: Infinity,
      mask: new Uint8Array(count),
      cursor: 0,
    };
    maps.set(s, m);
  }
  if (!m.mask) return m.result;
  const limit = Math.min(count, m.cursor + 640);
  while (m.cursor < limit) {
    const i = m.cursor++;
    m.mask[i] = walkable(s, i, now) ? 1 : 0;
    if (s.regrowth[i] > now && !s.plots[i] && !s.kept?.[i])
      m.expires = Math.min(m.expires, s.regrowth[i]);
  }
  if (m.cursor < count) return;
  function fallback() {
    failed = true;
    mapper?.terminate();
    mapper = null;
  }
  try {
    mapper ??= new Worker(new URL("./src/routeworker.js", document.baseURI), {
      type: "module",
    });
    mapper.onerror = fallback;
    const token = ++generation;
    mapper.onmessage = ({ data }) => {
      if (data.generation === token) m.result = data;
    };
    mapper.postMessage(
      { mask: m.mask, side: SIZE, entrance, generation: token },
      [m.mask.buffer],
    );
    m.mask = null;
  } catch {
    fallback();
  }
}
export function workRange(s, action, i) {
  return action === "Plant" ||
    action === "Plow" ||
    action === "Harvest" ||
    (action === "Water" && s.plots[i]?.id !== undefined)
    ? 0
    : 1;
}
export function jobDistance(s, from, i) {
  const parts = s.plots[i]?.wings;
  return parts ? perimeterDistance(from, i, parts) : distance(from, i);
}
export function canReach(map, start, i, range, s) {
  return (
    connected(map?.regions, SIZE, start, i, range) ||
    !!s?.plots[i]?.wings?.some((d) =>
      connected(map?.regions, SIZE, start, i + d, range),
    )
  );
}
export function workerPath(
  map,
  entrance,
  actor,
  s,
  start,
  job,
  range,
  now,
  budget,
) {
  if (jobDistance(s, start, job.i) <= range) return [];
  if (!canReach(map, start, job.i, range, s)) return null;
  if (!job.roads && job.action === "Deliver" && job.i === entrance) {
    const path = deliveryPath(map?.next, start, entrance, SIZE);
    if (path) return path;
  }
  return findPath(actor, s, start, job, range, now, budget);
}
export const distance = (a, b) =>
  Math.abs((a % SIZE) - (b % SIZE)) +
  Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE));

export function walkable(s, i, now) {
  const p = s.plots[i];
  return (
    owned(s, i) &&
    !reserved(i) &&
    s.mailbox !== i &&
    !waterAt(i) &&
    p?.item === undefined &&
    p?.wing === undefined &&
    (p?.building === undefined ||
      paths.includes(p.building) ||
      !!treeFor(p) ||
      p.gate) &&
    resource(s, i, now) < 0
  );
}

// Reuse one indexed min-heap per active walker. Nothing here goes into a save.
// Slots are zero for unseen tiles, positive while queued and -1 once visited.
const searches = new WeakMap();
class Search {
  heap = new Uint16Array(count + 1);
  slot = new Int16Array(count);
  cost = new Uint32Array(count);
  parent = new Uint16Array(count);
  priority = new Uint32Array(count);

  begin(job, start, range) {
    this.job = job;
    this.start = start;
    this.end = job.i;
    this.range = range;
    this.slot.fill(0);
    this.cost[start] = 0;
    this.heap[1] = start;
    this.slot[start] = 1;
    this.size = 1;
  }

  visit(s, i, from, now) {
    const slot = this.slot[i];
    if (slot < 0) return;
    const p = s.plots[i];
    const road = paths.includes(p?.building);
    if (this.job.cart && (treeFor(p) || p?.id !== undefined)) return;
    const step =
      !this.job.roads || road || p?.gate ? 1 : p?.id !== undefined ? 24 : 7;
    const cost = this.cost[from] + step;
    if ((slot && cost >= this.cost[i]) || !walkable(s, i, now)) return;
    const h = this.job.edge ? 0 : jobDistance(s, i, this.end);
    // A* with closer tiles winning ties. Manhattan distance is below 2*SIZE.
    const score = (cost + h) * 2 * SIZE + h;
    this.cost[i] = cost;
    this.parent[i] = from;
    this.priority[i] = score;
    let j = slot || ++this.size;
    while (j > 1) {
      const up = this.heap[j >> 1];
      if (this.priority[up] <= score) break;
      this.heap[j] = up;
      this.slot[up] = j;
      j >>= 1;
    }
    this.heap[j] = i;
    this.slot[i] = j;
  }

  expand(s, i, now) {
    if (i >= SIZE) this.visit(s, i - SIZE, i, now);
    if (i < count - SIZE) this.visit(s, i + SIZE, i, now);
    if (i % SIZE) this.visit(s, i - 1, i, now);
    if (i % SIZE !== SIZE - 1) this.visit(s, i + 1, i, now);
  }

  pop() {
    const i = this.heap[1],
      tail = this.heap[this.size--];
    this.slot[i] = -1;
    if (!this.size) return i;
    let pos = 1;
    while (pos * 2 <= this.size) {
      let child = pos * 2;
      if (
        child < this.size &&
        this.priority[this.heap[child + 1]] < this.priority[this.heap[child]]
      )
        child++;
      const tile = this.heap[child];
      if (this.priority[tail] <= this.priority[tile]) break;
      this.heap[pos] = tile;
      this.slot[tile] = pos;
      pos = child;
    }
    this.slot[tail] = pos;
    this.heap[pos] = tail;
    return i;
  }
}

// Undefined means still searching, null means unreachable. Even on a slow
// frame each worker gets a small turn so a blocked job cannot starve the rest.
export function findPath(actor, s, start, job, range, now, budget) {
  const near = jobDistance(s, start, job.i);
  if (near <= range) return [];
  if (!range && !walkable(s, job.i, now)) return null;
  let search = searches.get(actor);
  if (!search) {
    // Limit cold allocations when a save opens with a full crew. Admit at
    // least one distant worker per update, even if other searches ran long.
    if (near > 8) {
      if (
        budget.starts >= 2 ||
        (budget.starts && performance.now() >= budget.deadline)
      )
        return;
      budget.starts++;
    }
    search = new Search();
    searches.set(actor, search);
  }
  if (
    search.revision !== routeRevision(s) ||
    search.job !== job ||
    search.start !== start ||
    search.end !== job.i ||
    search.range !== range
  ) {
    search.begin(job, start, range);
    search.revision = routeRevision(s);
  }
  for (let n = 0; search.size; n++) {
    if (
      n >= 96 ||
      (n >= (near <= 8 ? 12 : 4) &&
        n % 4 === 0 &&
        performance.now() >= budget.deadline)
    )
      return;
    const i = search.pop();
    if (jobDistance(s, i, job.i) <= range) {
      const path = [];
      for (let p = i; p !== start; p = search.parent[p]) path.push(p);
      search.job = null;
      return path;
    }
    search.expand(s, i, now);
  }
  search.job = null;
  return null;
}

// Work outwards once per arrival so a lane can start on any farm edge.
// Only the best connected approach is kept. A short grass link is allowed.
let entranceSearch;
export function roadEntrance(s, goal, now, cart = false) {
  const { u, size } = estate(s),
    end = u + size - 1;
  const gx = goal % SIZE,
    gy = Math.floor(goal / SIZE);
  const candidates = [];
  for (let y = Math.max(u + 1, gy - 10); y <= Math.min(end - 1, gy + 10); y++) {
    for (
      let x = Math.max(u + 1, gx - 10);
      x <= Math.min(end - 1, gx + 10);
      x++
    ) {
      const i = y * SIZE + x;
      if (paths.includes(s.plots[i]?.building) && walkable(s, i, now))
        candidates.push(i);
    }
  }
  if (!candidates.length) return null;
  candidates.sort((a, b) => distance(a, goal) - distance(b, goal));
  const search = (entranceSearch ??= new Search());
  const job = { roads: true, cart, edge: true };
  // A blocked private path must not prevent the use of a public road.
  const blocked = new Set();
  for (const stop of candidates) {
    if (blocked.has(stop)) continue;
    search.begin(job, stop, 0);
    while (search.size) {
      const i = search.pop(),
        x = i % SIZE,
        y = Math.floor(i / SIZE);
      if (x === u || x === end || y === u || y === end) {
        const result = [i];
        for (let j = i; j !== stop;) {
          j = search.parent[j];
          result.push(j);
        }
        return result;
      }
      blocked.add(i);
      search.expand(s, i, now);
    }
  }
  return null;
}
