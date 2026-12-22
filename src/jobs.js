// Most queued jobs stay unchanged while a worker is walking. Track their
// tile membership separately from the moving head of each queue.
const queuedTiles = new WeakMap();
function indexFor(queue) {
  const head = queue[0],
    last = queue.at(-1);
  let index = queuedTiles.get(queue);
  if (
    !index ||
    index.length !== queue.length ||
    index.first !== head ||
    index.last !== last ||
    index.tile !== head?.i ||
    index.done !== head?.done
  ) {
    index = {
      first: head,
      last,
      length: queue.length,
      tile: head?.i,
      done: head?.done,
    };
    queuedTiles.set(queue, index);
  }
  return index;
}

// Lazily build only the projections needed for rendering and dispatch.
export function jobTiles(queue) {
  const index = indexFor(queue);
  if (!index.tiles) {
    index.tiles = new Set();
    for (const job of queue) if (!job.done) index.tiles.add(job.i);
  }
  return index.tiles;
}

export function reservations(queue, manual = false) {
  const index = indexFor(queue);
  const key = manual ? "manual" : "all";
  if (index[key]) return index[key];
  const work = new Set(),
    previous = new Map(),
    actions = new Map();
  for (const j of queue) {
    if (manual && j.auto && !j.done) continue;
    if (j.action === "Home" || j.action === "Deliver") continue;
    work.add(j.i);
    if (
      j.action === "Plant" ||
      j.action === "Water" ||
      j.action === "Plow" ||
      j.action === "Harvest"
    ) {
      previous.set(j.i, j.action);
      continue;
    }
    if (!actions.has(j.action)) actions.set(j.action, new Set());
    actions
      .get(j.action)
      .add(j.action === "Feed" || j.action === "Collect" ? j.choice : j.i);
  }
  return (index[key] = { work, previous, actions });
}

export function setPriority(worker, n, priority) {
  const job = worker?.queue[n];
  if (!job || job.done || job.auto || job.action === "Deliver") return false;
  job.priority = priority;
  worker.sorted = true;
  orderJobs(worker);
  return true;
}
export function orderJobs(w) {
  const active = w.queue[0]?.done || w.queue[0]?.action === "Deliver" ? 1 : 0;
  const pending = w.queue.slice(active);
  pending.sort((a, b) => (b.priority ?? 1) - (a.priority ?? 1));
  if (pending[0] !== w.queue[active] && !active) {
    const old = w.queue[0];
    delete old.next;
    delete old.arriveAt;
    delete old.actAt;
  }
  w.queue = [...w.queue.slice(0, active), ...pending];
}

// Waiting orders keep their place relative to tasks on the same tile.
// Cache an all-waiting pass so a long stalled queue isn't scanned every frame.
export function promoteReady(queue, now, changed, canStart) {
  const head = queue[0];
  if (!head || head.done || !(head.wait > now)) return false;
  const index = indexFor(queue);
  if (!changed && index.wake > now) return false;
  const held = new Set();
  let wake = Infinity;
  for (let n = 0; n < queue.length; n++) {
    const j = queue[n];
    if (changed && j.blocked) delete j.wait;
    if (j.wait > now) {
      if (j.action === "Deliver") return false;
      wake = Math.min(wake, j.wait);
      held.add(j.i);
    } else if (!canStart(j)) held.add(j.i);
    else if (!held.has(j.i)) {
      if (n) queue.unshift(queue.splice(n, 1)[0]);
      return true;
    }
  }
  index.wake = wake;
  return false;
}
