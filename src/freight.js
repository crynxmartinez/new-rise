import { credit } from "./reserves.js";
import {
  GRANARY,
  WAREHOUSE,
  COLD,
  HAY,
  POST,
  storageSite,
  learned,
  powered,
  markets,
  places,
  distance,
  town,
  deliverTrade,
  PRECISION,
} from "./town.js";
import { workFactor } from "./machines.js";
import { pausedForUpgrade } from "./plans.js";
import { giveBack } from "./chain.js";
import { farmFacilities, held } from "./village.js";
import { recipeFor, rank, ready } from "./catalog.js";
import { retryPending } from "./dispatch.js";
import { automated, cleanWater } from "./grid.js";
import { rankAt, rule } from "./policy.js";
import { price } from "./seasons.js";
import { products, stockCode, codeStock } from "./catalog.js";

export const BARN = 5049;
export const freightSite = (p) =>
  !!recipeFor(p) ||
  storageSite(p?.building) ||
  [6, 19, POST].includes(p?.building);
export const bins = (p) =>
  Object.entries(p?.bin || {}).filter(([, n]) => n > 0);
export const stored = (p) => bins(p).reduce((a, [, n]) => a + n, 0);
export const room = (s, i) => Math.max(0, capacity(s, i) - stored(s.plots[i]));
export function capacity(s, i) {
  const p = s.plots[i];
  return (
    rank(p) *
    (storageSite(p?.building)
      ? p.building === COLD && !powered(s, i)
        ? 20
        : 40
      : 24)
  );
}
export function acceptsStock(id, key) {
  const [bag, no] = key.split("."),
    n = +no;
  if (id === GRANARY) return bag === "produce" && [1, 6, 17].includes(n);
  if (id === WAREHOUSE) return bag === "materials" || bag === "stock";
  if (id === COLD)
    return (
      bag === "goods" ||
      (bag === "produce" && ![1, 6, 17].includes(n)) ||
      (bag === "stock" && [2, 4, 5, 9, 10, 11].includes(n))
    );
  return id === HAY && key === "stock.3";
}
export function freightNodes(s) {
  const f = farmFacilities(s);
  return [...f.work, ...f.feeders, ...f.town].filter(
    (i) => freightSite(s.plots[i]) && ready(s.plots[i]),
  );
}
function inventory(s, key) {
  const [bag, n] = key.split(".");
  return [bag === "stock" ? s.valley.stock : s[bag], +n, bag];
}
function available(s, i, key, reserve = 0) {
  if (i !== BARN) return s.plots[i]?.bin?.[key] || 0;
  const [items, n, bag] = inventory(s, key);
  return Math.max(
    0,
    items[n] -
      Math.max(
        reserve,
        held(s, bag, n),
        key === "produce.1" ? rule(s, "wheatFloor") : 0,
      ),
  );
}
function change(s, i, key, amount) {
  if (i === BARN) {
    const [items, n] = inventory(s, key);
    if (items === s.materials && amount > 0) credit(s, +n, amount);
    else items[n] += amount;
    return;
  }
  const p = s.plots[i];
  p.bin ??= {};
  const next = (p.bin[key] || 0) + amount;
  if (next) p.bin[key] = next;
  else delete p.bin[key];
  if (!Object.keys(p.bin).length) delete p.bin;
}
export function connect(s, i) {
  const p = s.plots[i];
  if (
    !ready(p) ||
    !freightSite(p) ||
    p.route ||
    p.queue?.length ||
    p.finish ||
    p.listing
  )
    return false;
  // A workshop borrowed for an order joins the route with its own recipe.
  giveBack(p);
  p.route = { target: storageSite(p.building) ? 12 : 3, reserve: 0 };
  if (p.building === 19)
    p.route.key = "stock." + Math.max(1, codeStock(p.auto?.product));
  delete p.auto;
  return true;
}
export function needs(s, i) {
  const p = s.plots[i],
    r = p?.route;
  if (!r || r.drain || !ready(p)) return [];
  const recipe = recipeFor(p);
  if (recipe)
    return recipe[3].map(([bag, n, q]) => [
      bag + "." + n,
      q * Math.min(3, r.target),
    ]);
  if (p.building === 6)
    return [["stock.3", (p.feed || 0) < rank(p) * 9 ? 1 : 0]];
  if (p.building === POST) {
    const o = markets[p.order - 1];
    return o ? [[o[1] + "." + o[2], o[3]]] : [];
  }
  return r.key ? [[r.key, r.target]] : [];
}
function output(p, key) {
  return (
    storageSite(p.building) ||
    p.route?.drain ||
    "stock." + recipeFor(p)?.[0] === key
  );
}
const maxLoad = (s, w) =>
  (learned(s, 3) ? 14 : learned(s, 0) ? 8 : 4) +
  (w.specialty === "porter" ? 4 : 0);
export function haulPlan(s, w, now, claims) {
  if (w.freight)
    return { action: "Unload", choice: 0, i: w.freight.to, auto: true };
  if (w.haulOff) return;
  const nodes = freightNodes(s).filter(
    (i) => s.plots[i].route && rankAt(s, i) > 0,
  );
  if (!nodes.length) {
    w.note = "Village → Freight · Connect a workshop or store";
    return;
  }
  const active = Object.values(s.valley.workers).flatMap((hand) => {
    const j = hand.queue[0];
    return hand.freight
      ? [{ ...hand.freight, picked: true }]
      : j?.action === "Load"
        ? [j.shipment]
        : [];
  });
  // Only compare requests with suppliers that actually have the requested item.
  const sources = new Map(),
    stores = [];
  for (const i of nodes) {
    const p = s.plots[i];
    if (p.route.drain) continue;
    if (storageSite(p.building)) stores.push(i);
    for (const [key] of bins(p)) {
      if (!output(p, key)) continue;
      if (!sources.has(key)) sources.set(key, []);
      sources.get(key).push(i);
    }
  }
  let best,
    score = -Infinity;
  function plan(from, to, key, qty, priority) {
    if (
      from === to ||
      qty <= 0 ||
      retryPending(w, from, now) ||
      retryPending(w, to, now)
    )
      return;
    if (
      !claims.reachable(w, from, "Load") ||
      !claims.reachable(w, to, "Unload")
    )
      return;
    const dest = s.plots[to],
      src = s.plots[from];
    const preferred = dest?.route?.from;
    if (to !== BARN && preferred !== undefined && preferred !== from) {
      // A dedicated flour supplier still allows the bakery to fetch eggs elsewhere.
      const maker = recipeFor(s.plots[preferred]);
      if (!maker || key === "stock." + maker[0]) return;
    }
    if (
      from !== BARN &&
      src.route?.to !== undefined &&
      src.route.to !== to &&
      !src.route.drain
    )
      return;
    let supply = available(s, from, key, dest?.route?.reserve);
    let space = to === BARN ? Infinity : room(s, to);
    for (const job of active) {
      if (!job.picked && job.from === from && job.key === key) supply -= job.n;
      if (job.to === to) {
        space -= job.n;
        if (job.key === key && to !== BARN) qty -= job.n;
      }
    }
    const n = Math.min(qty, supply, space, maxLoad(s, w));
    if (n <= 0) return;
    const value =
      priority * 1000 +
      (rankAt(s, to) - 2) * 200 -
      distance(w.cell, from) -
      distance(from, to);
    if (value > score) {
      score = value;
      best = {
        action: "Load",
        i: from,
        auto: true,
        choice: 0,
        shipment: { from, to, key, n },
      };
    }
  }
  for (const to of nodes) {
    const p = s.plots[to],
      r = p.route;
    if (r.drain) {
      for (const [key, n] of bins(p)) plan(to, BARN, key, n, 10);
      continue;
    }
    for (const [key, target] of needs(s, to)) {
      const qty = target - (p.bin?.[key] || 0);
      if (qty <= 0) continue;
      const priority = storageSite(p.building)
        ? 1
        : p.building === POST
          ? 5
          : 4;
      for (const from of sources.get(key) || []) {
        const src = s.plots[from];
        if (
          storageSite(p.building) &&
          storageSite(src.building) &&
          r.from !== from
        )
          continue;
        plan(from, to, key, qty, priority + 1);
      }
      plan(BARN, to, key, qty, priority);
    }
  }
  for (const from of nodes) {
    const p = s.plots[from],
      r = recipeFor(p);
    if (!r || p.route.drain) continue;
    const key = "stock." + r[0],
      qty = p.bin?.[key];
    if (!qty) continue;
    for (const to of stores) {
      const d = s.plots[to];
      if (
        !d.route.drain &&
        acceptsStock(d.building, key) &&
        (!d.route.key || d.route.key === key)
      )
        plan(from, to, key, qty, 2);
    }
    plan(from, BARN, key, qty, 1);
  }
  if (!best) w.note = "Waiting for stock or a clear delivery route";
  return best;
}
export function returnFreight(s, w) {
  if (w.freight) {
    change(s, BARN, w.freight.key, w.freight.n);
    delete w.freight;
  }
}
export function transport(s, w, j) {
  if (j.action === "Load") {
    const trip = j.shipment;
    if (!trip || w.freight || trip.from !== j.i)
      return { error: "Shipment changed" };
    const { from, to, key } = trip,
      d = s.plots[to],
      p = s.plots[from];
    if (
      (from !== BARN && (!p?.route || !ready(p))) ||
      (to !== BARN && (!d?.route || d.route.drain || !ready(d)))
    )
      return { error: "Route changed" };
    const n = Math.min(trip.n, available(s, from, key, d?.route?.reserve));
    if (!n) return { error: "Stock reserved" };
    change(s, from, key, -n);
    w.freight = { ...trip, n };
    return { message: "Freight loaded" };
  }
  const trip = w.freight;
  if (!trip || trip.to !== j.i) return { error: "No shipment" };
  const { to, key, n } = trip,
    d = s.plots[to];
  if (
    to !== BARN &&
    (!ready(d) ||
      !d.route ||
      d.route.drain ||
      room(s, to) < n ||
      !(acceptsStock(d.building, key) || needs(s, to).some(([k]) => k === key)))
  ) {
    trip.to = BARN;
    return { message: "Returning to barn" };
  }
  change(s, to, key, n);
  delete w.freight;
  const t = town(s);
  t.loads = (t.loads || 0) + 1;
  return { message: "Delivered " + n };
}

export function dropSite(s, w) {
  if (w.returnBarn) return BARN;
  const cargo = cargoEntries(w);
  let best = BARN,
    score = -Infinity;
  for (const i of places(s)) {
    const p = s.plots[i],
      rank = rankAt(s, i);
    if (
      !storageSite(p.building) ||
      !p.route ||
      p.route.drain ||
      p.route.from !== undefined ||
      !rank
    )
      continue;
    let units = 0;
    for (const [key, a, n] of cargo)
      if (
        acceptsStock(p.building, key) &&
        (!p.route.key || p.route.key === key)
      )
        units += a[n];
    const amount = Math.min(units, room(s, i));
    if (!amount) continue;
    const value = rank * 100000 + amount * 200 - distance(w.cell ?? BARN, i);
    if (value > score) {
      score = value;
      best = i;
    }
  }
  return best;
}
function cargoEntries(w) {
  const out = [];
  for (const [bag, a] of [
    ["produce", w.cargo],
    ["stock", w.fruitCargo],
    ["goods", w.goodsCargo],
  ])
    a?.forEach((n, k) => {
      if (n) out.push([bag + "." + k, a, k]);
    });
  return out;
}
export function dropCargo(s, w, i) {
  const p = s.plots[i];
  if (ready(p) && p.route && !p.route.drain) {
    for (const [key, a, k] of cargoEntries(w)) {
      if (
        !acceptsStock(p.building, key) ||
        (p.route.key && p.route.key !== key)
      )
        continue;
      const n = Math.min(a[k], room(s, i));
      if (n) {
        a[k] -= n;
        change(s, i, key, n);
      }
    }
  }
  if (cargoEntries(w).length) w.returnBarn = true;
  else {
    delete w.cargo;
    delete w.goodsCargo;
    delete w.fruitCargo;
  }
}
export function processRoutes(s, now, notify) {
  for (const i of freightNodes(s)) {
    const p = s.plots[i],
      r = p.route;
    if (!r) continue;
    if (r.drain) {
      if (!stored(p) && !p.queue?.length) {
        delete p.route;
        delete p.bin;
        notify(i, "Disconnected");
      }
      continue;
    }
    if (p.order) {
      const income = deliverTrade(s, i, now);
      if (income) notify(i, "Export · +" + income + " gold");
    }
    if (p.building === 6 && p.bin?.["stock.3"] && (p.feed || 0) < 9 * rank(p)) {
      change(s, i, "stock.3", -1);
      p.feed = Math.min(9 * rank(p), (p.feed || 0) + 3);
    }
    if (p.building === 19 && !p.listing && p.bin?.[r.key]) {
      const n = +r.key.split(".")[1],
        qty = Math.min(3 * rank(p), p.bin[r.key]);
      change(s, i, r.key, -qty);
      p.listing = {
        n: stockCode(n),
        qty,
        each: Math.ceil(price(s, products[n].price, stockCode(n), now) * 1.5),
        next: now + 15000,
      };
    }
    const recipe = recipeFor(p);
    if (!recipe || p.queue?.length || p.finish || !automated(s, i)) continue;
    if (pausedForUpgrade(s, i, now)) continue;
    const [product, seconds, amount, ingredients] = recipe;
    if ((p.bin?.["stock." + product] || 0) >= r.target || room(s, i) < amount)
      continue;
    if (!ingredients.every(([bag, n, q]) => (p.bin?.[bag + "." + n] || 0) >= q))
      continue;
    for (const [bag, n, q] of ingredients) change(s, i, bag + "." + n, -q);
    p.queue = [
      now +
        Math.ceil(
          (seconds *
            1000 *
            (cleanWater(s, i) ? 0.85 : 1) *
            (learned(s, PRECISION) ? 0.85 : 1) *
            (powered(s, i) ? (learned(s, 4) ? 0.6 : 0.8) : 1)) /
            (1 + 0.35 * (rank(p) - 1)) /
            workFactor(p),
        ),
    ];
  }
}
export function storeOutput(s, i, n, qty) {
  change(s, i, "stock." + n, qty);
}
export function routeStatus(s, i) {
  const p = s.plots[i];
  if (!ready(p)) return "Under construction";
  if (!p.route) return "Barn supply";
  if (recipeFor(p) && !automated(s, i)) return "Utilities offline";
  if (rankAt(s, i) === 0) return "Suspended · change tile priority";
  if (
    [p.route.from, p.route.to].some(
      (j) => j !== undefined && j !== BARN && !s.plots[j]?.route,
    )
  )
    return "Link lost · choose a new connection";
  if (p.route.drain) return "Sending contents back to barn";
  if (p.queue?.length) return "Processing";
  if (p.listing) return "Selling · " + p.listing.qty + " left";
  if (!room(s, i)) return "Full · add an outlet";
  if (
    !Object.values(s.valley.workers).some(
      (w) => w.role === 4 && !w.haulOff && !w.leaving,
    )
  )
    return "Hire a hauler";
  const need = needs(s, i).find(([key, n]) => n > (p.bin?.[key] || 0));
  if (need) {
    const [key] = need;
    if (
      Object.values(s.valley.workers).some(
        (w) => w.freight?.to === i || w.queue[0]?.shipment?.to === i,
      )
    )
      return "Delivery en route";
    if (
      !available(s, BARN, key, p.route.reserve) &&
      !freightNodes(s).some(
        (j) => j !== i && s.plots[j].bin?.[key] && output(s.plots[j], key),
      )
    )
      return "Supply shortage";
    return "Waiting for pickup · check access";
  }
  return stored(p) ? "Ready for pickup" : "Connected";
}
