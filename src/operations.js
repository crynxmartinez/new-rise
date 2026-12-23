import { logGold } from "./ledger.js";
import { room } from "./reserves.js";
import { SIZE, crops, supplies, trade, decor, penStats } from "./farm.js";
import { products, recipeFor, stockCode, workerNames } from "./catalog.js";
import { held, bagFor, farmFacilities } from "./village.js";
import { price, calendar } from "./seasons.js";
import { gameNow } from "./clock.js";
import { sellProduct } from "./valley.js";
import { sellGoods, species } from "./livestock.js";
import { yards, accepts, FENCE, homeSpace } from "./pastures.js";
import { dropError, moveAnimal } from "./herd.js";
import { buildings } from "./land.js";
export function today(s, now = gameNow()) {
  const day = calendar(s, now).day,
    v = s.valley;
  if (v.book?.day !== day) {
    if (v.book) v.yesterday = v.book;
    v.book = { day, income: 0, spent: 0, sold: {} };
  }
  return v.book;
}
// Track each transaction, including simultaneous purchases and sales in a single tick.
export function watchMoney(s) {
  let balance = s.coins;
  today(s);
  Object.defineProperty(s, "coins", {
    enumerable: true,
    configurable: true,
    get() {
      return balance;
    },
    set(value) {
      const d = value - balance;
      if (d) {
        const book = today(s);
        logGold(s, book, d);
        if (d > 0) book.income += d;
        else book.spent -= d;
      }
      balance = value;
    },
  });
}
export const buyCatalog = { seeds: crops, materials: supplies, items: decor };
export const sellCatalog = { produce: crops, goods: species, stock: products };
export function availableNow(s, b, now) {
  return (
    b &&
    !b.exclusive &&
    b.cost > 0 &&
    (!b.level || b.level <= s.level) &&
    (b.season === undefined || b.season === calendar(s, now).season)
  );
}
export function cartQuote(s, cart, now = gameNow()) {
  let cost = 0;
  const rows = [];
  for (const [key, n] of Object.entries(cart)) {
    if (!n) continue;
    const [kind, id] = key.split("-"),
      p = buyCatalog[kind]?.[id];
    if (
      !Number.isSafeInteger(n) ||
      n < 0 ||
      n > 9999 ||
      !availableNow(s, p, now)
    )
      return { error: "Check availability and quantities" };
    if (kind === "materials" && room(s, +id) < n)
      return { error: "Not enough storage for " + p.name };
    rows.push({ kind, id: +id, n });
    cost += n * p.cost;
  }
  return {
    cost,
    rows,
    error: !rows.length
      ? "Choose quantities"
      : s.coins < cost
        ? "Not enough gold"
        : "",
  };
}
export function checkout(s, cart, now = gameNow()) {
  const q = cartQuote(s, cart, now);
  if (q.error) return q.error;
  for (const { kind, id, n } of q.rows) trade(s, kind, id, n, now);
  return "";
}
export function depotLevel(s) {
  let level = 0;
  for (const i of farmFacilities(s).depots) {
    const p = s.plots[i];
    if (p && (!p.until || p.upgrading)) level = Math.max(level, p.rank || 1);
  }
  return level;
}
// Calculate from zone dimensions, without walking every tile or counting a field once per farmer.
export function fieldTargets(s, rounds) {
  const targets = {};
  if (!rounds) return targets;
  for (const { a, b, kind, crop } of s.valley.zones || []) {
    if (kind !== 0 && kind !== 6) continue;
    const width = 1 + Math.abs((a % SIZE) - (b % SIZE)),
      height = 1 + Math.abs(Math.floor(a / SIZE) - Math.floor(b / SIZE));
    targets[crop] = Math.min(
      9999,
      (targets[crop] || 0) + width * height * rounds,
    );
  }
  return targets;
}
export function seedQuote(s, minimum, rounds, reserve, now = gameNow()) {
  const fields = fieldTargets(s, rounds ? Math.min(rounds, depotLevel(s)) : 0);
  const targets = { ...minimum },
    rows = [];
  for (const [id, n] of Object.entries(fields))
    targets[id] = Math.max(n, targets[id] || 0);
  let cost = 0;
  for (const [id, target] of Object.entries(targets)) {
    const crop = crops[id];
    if (
      !Number.isInteger(target) ||
      target <= s.seeds[id] ||
      target > 9999 ||
      !availableNow(s, crop, now)
    )
      continue;
    const qty = Math.min(
      target - s.seeds[id],
      Math.floor((s.coins - reserve - cost) / crop.cost),
    );
    if (qty > 0) {
      cost += qty * crop.cost;
      rows.push({ id: +id, qty });
    }
  }
  return { fields, rows, cost };
}
export function restock(s, now = gameNow()) {
  const { minimum, seedRounds, goldFloor } = s.valley;
  if (!minimum && !seedRounds) return 0;
  const q = seedQuote(s, minimum, seedRounds, goldFloor || 0, now);
  let spent = 0;
  for (const { id, qty } of q.rows)
    if (trade(s, "seeds", id, qty, now)) spent += qty * crops[id].cost;
  return spent;
}
export function surplus(s, limits, now = gameNow()) {
  const rows = [];
  let total = 0;
  for (const [key, min] of Object.entries(limits)) {
    const [kind, num] = key.split("-"),
      id = +num,
      p = sellCatalog[kind]?.[id];
    if (!p || !Number.isSafeInteger(min) || min < 0) continue;
    const qty = bagFor(s, kind)[id] - Math.max(min, held(s, kind, id));
    if (qty <= 0) continue;
    const code =
      kind === "stock" ? stockCode(id) : id + (kind === "goods" ? 60 : 0);
    const gold = qty * price(s, p.price, code, now);
    rows.push({ kind, id, qty, gold });
    total += gold;
  }
  return { rows, total };
}
export function sellSurplus(s, limits, approved, now = gameNow()) {
  const q = surplus(s, limits, now);
  if (
    q.total > room(s, 2) ||
    !q.rows.length ||
    JSON.stringify(q) !== JSON.stringify(approved)
  )
    return false;
  for (const { kind, id, qty } of q.rows) {
    if (kind === "produce") trade(s, "sell", id, qty, now);
    else if (kind === "stock") sellProduct(s, id, qty, now);
    else sellGoods(s, id, qty, now);
  }
  return true;
}
export { setPriority } from "./jobs.js";
export function report(s) {
  const v = s.valley,
    issues = [],
    hands = Object.entries(v.workers);
  const warn = (text, action, label) => issues.push({ text, action, label });
  let running = 0,
    waiting = 0;
  for (const [k, w] of hands) {
    if (w.leaving) continue;
    if (w.home === undefined && w.pendingHome === undefined)
      warn(workerNames[k] + " needs a cottage", "housing", "Housing");
    if (
      /Out of |Waiting for (gold|supplies)|No route|Open a path|insufficient|Need wheat|not enough|reserved for/i.test(
        w.note,
      )
    )
      warn(
        workerNames[k] + " · " + w.note,
        w.note.startsWith("Out of ") ? "shopping" : "worker:" + k,
        w.note.startsWith("Out of ") ? "Buy" : "Tasks",
      );
  }
  for (const i of farmFacilities(s).work) {
    const p = s.plots[i],
      r = recipeFor(p);
    if (!p || p.until) continue;
    if (p.queue?.length || p.finish || p.listing) running++;
    if (
      !r ||
      !p.auto ||
      p.queue?.length ||
      p.finish ||
      v.stock[r[0]] >= p.auto.target
    )
      continue;
    const shortages = [];
    for (const [kind, id, amount] of r[3]) {
      const lacking =
        amount +
        Math.max(p.auto.reserve, held(s, kind, id)) -
        bagFor(s, kind)[id];
      if (lacking > 0) {
        const item = (sellCatalog[kind] || supplies)[id];
        const maker =
          kind === "stock"
            ? buildings.findIndex(
                (b, k) => recipeFor({ building: k })?.[0] === id,
              )
            : -1;
        const source =
          maker >= 0
            ? buildings[maker].name
            : kind === "goods"
              ? item.name
              : kind === "materials"
                ? "Market"
                : kind === "produce"
                  ? "Fields"
                  : "Orchard";
        shortages.push(
          lacking + " " + (item.product || item.name) + " from " + source,
        );
      }
    }
    if (shortages.length) {
      waiting++;
      warn(
        buildings[p.building].name + " needs " + shortages.join(", "),
        "manageSite:" + i,
        "View",
      );
    }
  }
  for (const [i, region] of yards(s).homes)
    if (!region && s.animals.some((a) => a.home === i))
      warn(
        buildings[s.plots[i].building].name + " · Open yard",
        "inspectPen:" + i,
        "Inspect",
      );
  return {
    issues,
    running,
    waiting,
    working: hands.filter(([, w]) => w.queue.length).length,
    total: hands.length,
  };
}
export { penStats };
export function moveGroup(state, ids, home) {
  const s = state.game,
    zone = yards(s).homes.get(home);
  if (!ids.length || !zone) return "Choose animals and a fenced home";
  const sites = [],
    moving = ids.filter((id) => s.animals[id]?.home !== home);
  if (!moving.length) return "Already living here";
  if (moving.length > homeSpace(s, home))
    return "Home full · Upgrade or build another before moving this group";
  const stats = penStats(s, home);
  if (
    stats.count +
      moving.filter(
        (id) => !zone.has(s.animals[id]?.home ?? s.animals[id]?.pasture),
      ).length >
    stats.space
  )
    return "More walking space needed";
  for (const id of moving) {
    if (!s.animals[id] || !accepts(s.plots[home].building, s.animals[id].kind))
      return "Choose animals of a compatible species";
    const i = Array.from(zone).find(
      (j) =>
        !sites.includes(j) && !dropError(s, state.herd, id, j, state.stopRow),
    );
    if (i === undefined) return "Make room on empty grass first";
    sites.push(i);
  }
  moving.forEach((id, n) => {
    moveAnimal(s, state.herd, id, sites[n], state.stopRow);
    s.animals[id].home = home;
    state.herd[id].home = home;
  });
  return "";
}
// Find the nearest connected rails and flag missing sections between aligned ends.
export function gaps(s, home) {
  const fences = [],
    gaps = new Set();
  s.plots.forEach((p, i) => {
    if (p?.building === FENCE) fences.push(i);
  });
  if (!fences.length || yards(s).homes.get(home)) return [];
  const distance = (i) =>
    Math.abs((i % 100) - (home % 100)) +
    Math.abs(Math.floor(i / 100) - Math.floor(home / 100));
  const nearby = new Set([
    fences.reduce((a, b) => (distance(a) < distance(b) ? a : b)),
  ]);
  const rail = new Set(fences);
  for (const i of nearby) {
    if (s.plots[i].gate === "open") gaps.add(i);
    for (const d of [-1, 1, 100, -100]) {
      const j = i + d;
      if (Math.abs((j % 100) - (i % 100)) > 1 || j < 0 || j >= 10000) continue;
      if (rail.has(j)) nearby.add(j);
      else if (rail.has(j + d) && Math.abs(((j + d) % 100) - (j % 100)) <= 1) {
        gaps.add(j);
        nearby.add(j + d);
      }
    }
  }
  for (const i of nearby)
    if ([-1, 1, 100, -100].filter((d) => nearby.has(i + d)).length < 2)
      gaps.add(i);
  return [...gaps];
}
