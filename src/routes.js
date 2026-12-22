// Navigation data is disposable. A plow or a harvest does not close a path.
const revisions = new WeakMap();
export const routeRevision = (s) => revisions.get(s) || 0;
export function routesChanged(s) {
  revisions.set(s, routeRevision(s) + 1);
}

// Compute walkable islands and shortest delivery paths from every tile.
// The barn accepts deliveries from the entrance or any adjacent square.
export function routeMap(mask, side, entrance) {
  const regions = new Uint16Array(mask.length),
    next = new Uint16Array(mask.length),
    queue = new Uint16Array(mask.length);
  let head = 0,
    tail = 0,
    region = 0;
  function visit(i, from) {
    if (!mask[i]) return;
    if (region) {
      if (regions[i]) return;
      regions[i] = region;
    } else {
      if (next[i]) return;
      next[i] = from + 1;
    }
    queue[tail++] = i;
  }
  function around(i) {
    if (i % side) visit(i - 1, i);
    if (i % side !== side - 1) visit(i + 1, i);
    visit(i - side, i);
    visit(i + side, i);
  }
  visit(entrance, entrance);
  around(entrance);
  while (head < tail) around(queue[head++]);
  head = tail = 0;
  for (let i = 0; i < mask.length; i++) {
    if (!mask[i] || regions[i]) continue;
    region++;
    visit(i, i);
    while (head < tail) around(queue[head++]);
  }
  return { regions, next };
}
export function connected(regions, side, from, i, range) {
  const r = regions?.[from];
  // A worker may be stepping out of a cottage on a non-walkable tile.
  if (!r || regions[i] === r) return true;
  return (
    !!range &&
    ((i % side !== 0 && regions[i - 1] === r) ||
      (i % side !== side - 1 && regions[i + 1] === r) ||
      regions[i - side] === r ||
      regions[i + side] === r)
  );
}
export function deliveryPath(next, start, entrance, side) {
  if (!next?.[start]) return;
  const path = [];
  for (
    let i = start;
    Math.abs((i % side) - (entrance % side)) +
      Math.abs(Math.floor(i / side) - Math.floor(entrance / side)) >
    1;
  ) {
    i = next[i] - 1;
    path.push(i);
  }
  return path.reverse();
}
