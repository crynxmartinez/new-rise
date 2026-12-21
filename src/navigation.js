import { treeFor } from "./orchard.js";
import { SIZE, estate, owned, reserved } from "./farm.js";
import { resource } from "./land.js";
import { paths } from "./catalog.js";
import { waterAt } from "./seasons.js";

const count = SIZE * SIZE;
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
    const h = this.job.edge ? 0 : distance(i, this.end);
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
  const near = distance(start, job.i);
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
    search.job !== job ||
    search.start !== start ||
    search.end !== job.i ||
    search.range !== range
  )
    search.begin(job, start, range);
  for (let n = 0; search.size; n++) {
    if (
      n >= 96 ||
      (n >= (near <= 8 ? 12 : 4) &&
        n % 4 === 0 &&
        performance.now() >= budget.deadline)
    )
      return;
    const i = search.pop();
    if (distance(i, job.i) <= range) {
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
