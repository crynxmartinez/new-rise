import {
  products,
  recipes,
  recipeFor,
  recipeChoices,
  ready,
} from "./catalog.js";
import { buildings } from "./land.js";
import { automated } from "./grid.js";
import { crops, supplies } from "./farm.js";
import { species } from "./livestock.js";
import { held } from "./village.js";
import { ORE } from "./costs.js";
import { pausedForUpgrade } from "./plans.js";
import { gameNow } from "./clock.js";

// An order asks for more of one product. Everything it needs along the way
// is worked out from storage each time, so nothing else has to be saved.
export const MAX_GOODS_ORDERS = 12;
export const MAX_ORDER_QTY = 99;

const bag = (s, key) => (key === "stock" ? s.valley.stock : s[key]);
export const goodName = (key, n) =>
  key === "goods"
    ? species[n].product
    : { produce: crops, materials: supplies, stock: products }[key][n].name;

// Every way to make each product, in building order.
let makers;
export function makersOf(n) {
  if (!makers) {
    makers = products.map(() => []);
    for (const id of Object.keys(recipes).map(Number))
      for (const choice of recipeChoices(id))
        makers[choice.recipe[0]].push({
          id,
          variant: choice.variant,
          level: Math.max(buildings[id].level || 1, choice.level),
          recipe: choice.recipe,
        });
  }
  return makers[n] ?? [];
}
export const canMake = (s, n) => makersOf(n).some((m) => m.level <= s.level);

export function validOrders(orders) {
  return (
    orders === undefined ||
    (Array.isArray(orders) &&
      orders.length <= MAX_GOODS_ORDERS &&
      orders.every(
        (o) =>
          Number.isInteger(o?.n) &&
          makersOf(o.n).length > 0 &&
          Number.isInteger(o.qty) &&
          Number.isInteger(o.left) &&
          o.left > 0 &&
          o.left <= o.qty &&
          o.qty <= MAX_ORDER_QTY,
      ))
  );
}
export function orderGood(s, n, qty) {
  if (!Number.isInteger(qty) || qty < 1) return "Choose an amount";
  if (!products[n] || !makersOf(n).length) return "Workshops cannot make this";
  if (!canMake(s, n))
    return (
      "Unlocks at barn level " + Math.min(...makersOf(n).map((m) => m.level))
    );
  const orders = s.valley.orders ?? [];
  const same = orders.find((o) => o.n === n);
  if (same) {
    const more = Math.min(qty, MAX_ORDER_QTY - same.qty);
    if (more < 1) return "This order is already at " + MAX_ORDER_QTY;
    s.valley.orders = orders.map((o) =>
      o === same ? { n, qty: o.qty + more, left: o.left + more } : o,
    );
    return "";
  }
  if (orders.length >= MAX_GOODS_ORDERS)
    return "Finish or cancel an order first";
  const amount = Math.min(qty, MAX_ORDER_QTY);
  s.valley.orders = [...orders, { n, qty: amount, left: amount }];
  return "";
}
export function cancelOrder(s, n) {
  const orders = s.valley.orders ?? [];
  const rest = orders.filter((o) => o.n !== n);
  if (rest.length === orders.length) return false;
  setOrders(s, rest);
  return true;
}
export function firstOrder(s, n) {
  const orders = s.valley.orders ?? [];
  const chosen = orders.find((o) => o.n === n);
  if (!chosen || chosen === orders[0]) return false;
  s.valley.orders = [chosen, ...orders.filter((o) => o !== chosen)];
  return true;
}
function setOrders(s, orders) {
  if (orders.length) s.valley.orders = orders;
  else delete s.valley.orders;
}

export function workshops(s) {
  const list = [];
  for (let i = 0; i < s.plots.length; i++) {
    const p = s.plots[i];
    if (p && recipes[p.building]) list.push(i);
  }
  return list;
}
// Batches already being made, by product.
function coming(s, sites) {
  const total = new Map();
  for (const i of sites) {
    const p = s.plots[i];
    if (!p.queue?.length || p.route) continue;
    const [n, , amount] = recipeFor(p);
    total.set(n, (total.get(n) || 0) + p.queue.length * amount);
  }
  return total;
}
const usable = (s, i) =>
  ready(s.plots[i]) && !s.plots[i].route && !pausedForUpgrade(s, i, gameNow());
const stocked = (s, recipe) =>
  recipe[3].every(
    ([key, n, q]) =>
      bag(s, key)[n] - held(s, key, n) >= q || canMakeStock(s, key, n),
  );
const canMakeStock = (s, key, n) => key === "stock" && canMake(s, n);

// Prefer a workshop the farm already owns, then one with ingredients at hand.
export function chooseMaker(s, n, sites) {
  const open = makersOf(n).filter((m) => m.level <= s.level);
  const score = (m) =>
    (sites.some((i) => s.plots[i].building === m.id && usable(s, i)) ? 2 : 0) +
    (stocked(s, m.recipe) ? 1 : 0);
  let best,
    top = -1;
  for (const m of open) {
    const value = score(m);
    if (value > top) {
      best = m;
      top = value;
    }
  }
  return best;
}

// Works back from every order to the batches still to start. `used` counts
// goods that later steps will consume, so they never finish an order.
export function planOrders(s, sites = workshops(s)) {
  const making = coming(s, sites),
    free = new Map(),
    used = new Map(),
    steps = new Map();
  const stock = (n) =>
    free.get(n) ?? Math.max(0, s.valley.stock[n] - held(s, "stock", n));
  function make(n, qty, inside, path) {
    let need = qty;
    if (inside) {
      used.set(n, (used.get(n) || 0) + qty);
      const taken = Math.min(need, stock(n));
      free.set(n, stock(n) - taken);
      need -= taken;
    }
    const started = Math.min(need, making.get(n) || 0);
    making.set(n, (making.get(n) || 0) - started);
    need -= started;
    if (need <= 0 || path.includes(n)) return;
    const maker = chooseMaker(s, n, sites);
    if (!maker) return;
    const amount = maker.recipe[2],
      batches = Math.ceil(need / amount);
    for (const [key, k, q] of maker.recipe[3])
      if (key === "stock") make(k, q * batches, true, [...path, n]);
    const step = steps.get(n);
    // Later parts come first, so ingredients start before what needs them.
    if (step) step.batches += batches;
    else steps.set(n, { n, maker, batches });
    if (inside) free.set(n, stock(n) + batches * amount - need);
  }
  for (const o of s.valley.orders ?? []) make(o.n, o.left, false, []);
  return { steps: [...steps.values()], used };
}

function switchRecipe(p, variant) {
  if ((p.variant || 0) === variant) return true;
  if (p.queue?.length) return false;
  p.was ??= p.variant || 0;
  if (variant) p.variant = variant;
  else delete p.variant;
  if (p.was === variant) delete p.was;
  return true;
}
const canStart = (s, recipe) =>
  recipe[3].every(([key, n, q]) => bag(s, key)[n] - held(s, key, n) >= q);
// Machines that must finish their current batches before an order can use them.
const awaited = new WeakMap();
export const saveForOrder = (s, i) => !!awaited.get(s)?.has(i);
// Starts whatever the orders need next. Returns true when a workshop changed.
export function runOrders(s, now, enqueue, machines) {
  const waiting = new Set();
  awaited.set(s, waiting);
  if (!s.valley.orders?.length)
    return restore(s, machines ?? workshops(s), new Set());
  const sites = workshops(s);
  const { steps } = planOrders(s, sites);
  const wanted = new Set();
  let changed = false;
  for (const { maker, batches } of steps) {
    let left = batches;
    const shops = sites.filter(
      (i) =>
        s.plots[i].building === maker.id && usable(s, i) && automated(s, i),
    );
    // One batch each in turn keeps every workshop of a kind busy.
    for (let busy = true; busy && left > 0;) {
      busy = false;
      for (const i of shops) {
        if (left <= 0 || !canStart(s, maker.recipe)) break;
        if (!switchRecipe(s.plots[i], maker.variant)) continue;
        if (!enqueue(s, i, now)) continue;
        left--;
        busy = changed = true;
      }
    }
    // An order that is out of ingredients lets go of the workshops it borrowed.
    if (canStart(s, maker.recipe))
      for (const i of shops) {
        wanted.add(i + ":" + maker.variant);
        if (left > 0 && (s.plots[i].variant || 0) !== maker.variant)
          waiting.add(i);
      }
  }
  return restore(s, sites, wanted) || changed;
}
export function giveBack(p) {
  if (p.was === undefined) return;
  if (p.was) p.variant = p.was;
  else delete p.variant;
  delete p.was;
}
// Give a borrowed workshop its own recipe back once the orders are done.
function restore(s, sites, wanted) {
  let changed = false;
  for (const i of sites) {
    const p = s.plots[i];
    if (p.was === undefined || p.queue?.length) continue;
    if (wanted.has(i + ":" + (p.variant || 0))) continue;
    giveBack(p);
    changed = true;
  }
  return changed;
}
// Counts finished goods toward their order. Returns the order once complete.
export function finishGoods(s, n, made) {
  const order = s.valley.orders?.find((o) => o.n === n);
  if (!order) return;
  const spoken = planOrders(s).used.get(n) || 0;
  const done = Math.min(order.left, made, s.valley.stock[n] - spoken);
  if (done <= 0) return;
  const left = order.left - done;
  setOrders(
    s,
    s.valley.orders.flatMap((o) =>
      o !== order ? [o] : left ? [{ ...o, left }] : [],
    ),
  );
  return left ? undefined : order;
}

const rawAdvice = {
  "materials:0": ["Chop trees or build a log yard", "zones"],
  "materials:1": ["Mine rocks or build a stone mine", "zones"],
};
function advice(s, key, n) {
  if (rawAdvice[key + ":" + n]) return rawAdvice[key + ":" + n];
  if (key === "produce") return ["Plant more", "zones"];
  if (key === "goods") return ["Feed and collect from animals", "zones"];
  if (n === ORE)
    return s.plots.some((p) => p?.building === 71)
      ? ["The iron mine is still digging", "resources"]
      : ["Build an iron mine", "guideBuild:71"];
  if (n === 9) return ["Catch trout from a pier", "atlas"];
  if (n === 31) return ["Collect wax from beehives", "facilities"];
  return ["Grow fruit trees", "garden"];
}
const lower = (text) => text.toLowerCase();

// Follows a product back to the first thing holding it up.
export function trace(s, n, sites = workshops(s), path = [], maker) {
  const steps = [...path, n];
  const stop = (reason, action, label, i) => ({
    steps,
    reason,
    action,
    label,
    i,
  });
  maker ??= chooseMaker(s, n, sites);
  if (!maker) {
    const level = Math.min(...makersOf(n).map((m) => m.level));
    return stop("unlocks at barn level " + level, "upgrade", "View upgrade");
  }
  const place = buildings[maker.id].name;
  const own = sites.filter((i) => s.plots[i].building === maker.id);
  if (!own.length)
    return stop(
      "needs a " + lower(place),
      "guideBuild:" + maker.id,
      "Build it",
    );
  const working = own.find(
    (i) => s.plots[i].queue?.length && recipeFor(s.plots[i])[0] === n,
  );
  if (working !== undefined) return { steps, working: true, i: working };
  const open = own.filter((i) => ready(s.plots[i]));
  if (!open.length)
    return stop(
      place +
        (own.some((i) => s.plots[i].upgrading)
          ? " is being upgraded"
          : " is still being built"),
      "manageSite:" + own[0],
      "View",
    );
  const free = open.filter((i) => !s.plots[i].route);
  if (!free.length)
    return stop(
      place + " is on a hauling route",
      "manageSite:" + open[0],
      "View",
    );
  const on = free.filter((i) => automated(s, i));
  if (!on.length)
    return stop(
      place + " needs power or water",
      "manageSite:" + free[0],
      "Connect it",
    );
  for (const [key, k, q] of maker.recipe[3]) {
    const spare = bag(s, key)[k] - held(s, key, k);
    if (spare >= q) continue;
    if (key === "stock" && makersOf(k).length && !steps.includes(k))
      return trace(s, k, sites, steps);
    const [text, action] = advice(s, key, k);
    return {
      ...stop(
        "needs " +
          (q - Math.max(0, spare)) +
          " more " +
          lower(goodName(key, k)),
        action,
        "Show me",
      ),
      text,
      raw: [key, k],
    };
  }
  const busy = on.find((i) => s.plots[i].queue?.length);
  return busy === undefined
    ? { steps, working: true, i: on[0] }
    : {
        steps,
        busy: true,
        i: busy,
        reason: place + " is finishing other work",
      };
}
export function describe(t) {
  const [first, ...rest] = t.steps.map((n) => products[n].name);
  const chain = rest.length
    ? first + " waiting for " + rest.map(lower).join(", then ")
    : first;
  if (t.working) return chain + " · In production";
  return chain + " · " + t.reason;
}
// Problems across the farm, worst first and one line for each cause.
export function bottlenecks(s) {
  const sites = workshops(s),
    found = new Map();
  const add = (t, order) => {
    if (t.working || t.busy) return;
    const key = t.steps.at(-1) + ":" + t.reason;
    const old = found.get(key);
    if (old) old.count++;
    else found.set(key, { ...t, order, count: 1 });
  };
  for (const o of s.valley.orders ?? []) add(trace(s, o.n, sites), true);
  for (const i of sites) {
    const p = s.plots[i];
    if (!p.auto || p.route || p.queue?.length || p.was !== undefined) continue;
    const recipe = recipeFor(p);
    add(
      trace(s, recipe[0], sites, [], {
        id: p.building,
        variant: p.variant || 0,
        recipe,
      }),
      false,
    );
  }
  return [...found.values()];
}
