import { pay } from "./ledger.js";
import {
  credit,
  room,
  expedition,
  goldYield,
  extractStone,
  isMine,
  goldJob,
} from "./reserves.js";
import { STONE_MINE, GOLD_MINE } from "./sites.js";
import { hasParts, improveParts, takeParts } from "./costs.js";
import { maxLevel } from "./footprints.js";
import { automated, cleanWater, updatePower } from "./grid.js";
import { instantBarn } from "./testing.js";
import { nearWater } from "./land.js";
import {
  BARN,
  dropSite,
  dropCargo,
  returnFreight,
  processRoutes,
  transport,
  storeOutput,
} from "./freight.js";
import { tickTown, learned, PRECISION } from "./town.js";
import { takeBreak, tired, moveSpeed, workSpeed } from "./workforce.js";
import { rule, offShift } from "./policy.js";
import { performRanch, spareWheat, refillWheat } from "./breeding.js";
import { claimChapter } from "./quests.js";
import { orderJobs } from "./jobs.js";
import {
  fitsMove,
  expansionPlan,
  clearWings,
  occupyWings,
} from "./expansion.js";
import { pickFruit, unload } from "./orchard.js";
export { pickFruit } from "./orchard.js";
import { held } from "./village.js";
import { checkHousing, socialStep } from "./social.js";
import { DAY } from "./seasons.js";
import {
  distance,
  workerPath,
  walkable,
  prepareRoutes,
  workRange,
  jobDistance,
} from "./navigation.js";
import { routesChanged } from "./routes.js";
import { dispatchWork, workCost } from "./dispatch.js";
import { workerInView } from "./view.js";
import { gameNow } from "./clock.js";
import {
  contains,
  zoneFor,
  planWork,
  scanning,
  completeWork,
  loadOf,
  setHome,
} from "./routines.js";
import {
  MAX_ORDERS,
  levelOf,
  capacityOf,
  workerType,
  professions,
  hireLevel,
  candidate,
  COTTAGE,
} from "./catalog.js";
import {
  setPlot,
  barn,
  construct,
  penStats,
  settleHome,
  crops,
  owned,
  reserved,
  remaining,
  duration,
  tend,
  needsWater,
  waterPlot,
  startClearing,
  clearingPlan,
  center,
  index,
} from "./farm.js";
import {
  buildings,
  obstacles,
  resource,
  watered,
  waterChanged,
} from "./land.js";
import {
  shelter,
  invalidateYards,
  accepts,
  yards,
  homeSpace,
} from "./pastures.js";
import { buildYard } from "./yard.js";
import {
  buildTime,
  rank,
  ready,
  recipeFor,
  stockCode,
  codeStock,
  workerNames,
  paths,
  products,
} from "./catalog.js";
import { runOrders, finishGoods } from "./chain.js";
import { workFactor, wearDown } from "./machines.js";
import { pausedForUpgrade, runGrowth } from "./plans.js";
import { roams, performTrade, jobEffort } from "./trades.js";
import { runTractors } from "./tractor.js";
import { runBelts } from "./conveyor.js";
import { expireContracts } from "./contracts.js";
import { calendar, price, sale, sights, waterAt, wildSite } from "./seasons.js";
import { collect, feed, species, buyAnimal } from "./livestock.js";
export const bag = (s, key) => (key === "stock" ? s.valley.stock : s[key]);
export const batchSize = (p) => rank(p) + 1;
export const speed = (p) =>
  Math.round((recipeFor(p)[1] * 1000) / (1 + (rank(p) - 1) * 0.35));
export const batchDuration = (s, i) =>
  Math.ceil(
    (speed(s.plots[i]) *
      (cleanWater(s, i) ? 0.85 : 1) *
      (learned(s, PRECISION) ? 0.85 : 1)) /
      workFactor(s.plots[i]),
  );
export const remainingTime = (end, now = gameNow()) =>
  Math.max(0, Math.ceil((end - now) / 1000)) + "s";
export function enqueue(s, i, now = gameNow()) {
  const p = s.plots[i],
    r = recipeFor(p);
  if (!r || !ready(p) || p.route || p.finish || p.queue?.length >= batchSize(p))
    return false;
  if (r[3].some(([key, n, q]) => bag(s, key)[n] < q)) return false;
  for (const [key, n, q] of r[3]) bag(s, key)[n] -= q;
  p.queue ??= [];
  p.queue.push(Math.max(p.queue.at(-1) || 0, now) + batchDuration(s, i));
  return true;
}
export function cancelBatch(s, i) {
  const p = s.plots[i];
  if (p?.route || !p?.queue?.length) return false;
  for (const [key, n, q] of recipeFor(p)[3]) {
    if (key === "materials") credit(s, n, q);
    else bag(s, key)[n] += q;
  }
  p.queue.pop();
  return true;
}
export function startProject(s, site, now = gameNow()) {
  const { id, i, to = i, rotated = false, yard = false } = site;
  let home = i;
  if (yard) {
    const plan = buildYard(s, id, i, to, rotated, now);
    if (plan.error) return plan.error;
    home = plan.home;
  } else {
    const error = construct(s, i, id, rotated, now);
    if (error) return error;
  }
  if (buildTime(id)) {
    const p = s.plots[home];
    p.started = now;
    p.until = now + buildTime(id) * 1000;
    if (isMine(id)) p.nextStone = p.until + 60000;
    if (shelter(id)) {
      for (const a of s.animals) if (a.home === home) delete a.home;
      invalidateYards(s);
    }
  }
  return "";
}
export function scheduleSite(s, site, sites, now = gameNow()) {
  const quote = clearingPlan(s, sites, now);
  if (!quote.jobs.length || !startClearing(s, sites, now)) return false;
  if (site)
    s.valley.pending.push({
      ...site,
      sites,
      after: Math.max(...sites.map((i) => s.clearing[i])),
    });
  return true;
}
export const upgradeCost = (p) => 40 * rank(p);
export function canUpgrade(p) {
  return !(
    !ready(p) ||
    [23, 24, 25, 26, COTTAGE].includes(p.building) ||
    !buildTime(p.building) ||
    rank(p) >= maxLevel(p.building) ||
    p.finish ||
    p.queue?.length ||
    p.listing
  );
}
export function improve(s, i, now = gameNow(), direction) {
  const p = s.plots[i];
  if (!canUpgrade(p) || expedition(s, i)) return false;
  const plan = expansionPlan(s, i, now, direction);
  if (plan?.blocked || (direction !== undefined && !plan?.selected))
    return false;
  const parts = improveParts(p);
  if (!hasParts(s, parts)) return false;
  if (s.valley.stock[8]) s.valley.stock[8]--;
  else if (s.coins >= upgradeCost(p))
    pay(s, -upgradeCost(p), "Building upgrades");
  else return false;
  takeParts(s, parts);
  p.started = now;
  p.until = now + Math.min(rank(p), 4) * 15000;
  p.upgrading = true;
  if (isMine(p.building)) p.nextStone = p.until + 60000;
  occupyWings(s, i, plan?.wings);
  waterChanged(s, p);
  invalidateYards(s);
  return true;
}
export function relocate(s, i, dest) {
  const p = s.plots[i];
  if (
    !p ||
    (p.building === undefined && p.item === undefined) ||
    p.until ||
    (p.building === 57 && !nearWater(dest)) ||
    expedition(s, i) ||
    !fitsMove(s, i, dest)
  )
    return false;
  clearWings(s, i);
  setPlot(s, i, null);
  setPlot(s, dest, p);
  if (p.route)
    for (const site of s.plots) {
      if (site?.route?.from === i) site.route.from = dest;
      if (site?.route?.to === i) site.route.to = dest;
    }
  occupyWings(s, dest, p.wings);
  waterChanged(s, p);
  for (const w of Object.values(s.valley.workers))
    if (w.home === i) {
      if (w.cell === i && w.note === "Sleeping") w.cell = dest;
      w.home = dest;
      w.queue = w.queue.filter((j) => j.action !== "Home");
      delete w.checkAt;
    }
  for (const a of s.animals) if (a.home === i) a.home = dest;
  invalidateYards(s);
  return true;
}
export function sellProduct(s, n, q, now = gameNow()) {
  if (
    !products[n] ||
    !Number.isSafeInteger(q) ||
    q < 1 ||
    q > s.valley.stock[n]
  )
    return false;
  const revenue = q * price(s, products[n].price, stockCode(n), now);
  if (room(s, 2) < revenue) return false;
  pay(s, revenue, "Workshop sales");
  s.valley.stock[n] -= q;
  sale(s, stockCode(n), q, now, revenue);
  return true;
}
export function stockStall(s, i, n, now = gameNow(), reserve = 0) {
  const stock = codeStock(n);
  const item = stock >= 0 ? products[stock] : crops[n];
  const inventory = stock >= 0 ? s.valley.stock : s.produce,
    slot = stock >= 0 ? stock : n;
  if (!item || inventory[slot] <= reserve) return false;
  const p = s.plots[i];
  if (p?.route || !ready(p) || p.building !== 19 || p.listing) return false;
  const qty = Math.min(inventory[slot] - reserve, rank(p) * 3);
  inventory[slot] -= qty;
  p.listing = {
    n,
    qty,
    each: Math.ceil(price(s, item.price, n, now) * 1.5),
    next: now + 15000,
  };
  return true;
}
export function explore(s, i, now = gameNow()) {
  if (waterAt(i) || sights.get(i)?.includes("pier")) {
    if (s.level < 5) return "Fishing unlocks at barn level 5";
    if (s.valley.cast)
      return "Fishing · " + remainingTime(s.valley.cast.end, now);
    s.valley.cast = { i, end: now + 8000 };
    return "Line cast · 8s";
  }
  if (!wildSite(s, i)) return "Already explored";
  if (!owned(s, i)) return "Expand the farm to reach this site";
  if (sights.get(i).toLowerCase().includes("chest")) {
    credit(s, 2, 45);
    credit(s, 0, 3);
    s.valley.found[i] = 1;
    routesChanged(s);
    return "Treasure · 45 gold and 3 timber";
  }
  const id = sights.get(i) === "Old orchard" ? 15 : 3;
  if (s.level < (buildings[id].level || 1))
    return "Requires barn level " + buildings[id].level;
  if (s.materials[0] < 2) return "Restoration needs 2 timber";
  s.materials[0] -= 2;
  s.valley.found[i] = 1;
  setPlot(s, i, { building: id, started: now, until: now + 15000 });
  return "Restoration started · 15s";
}

export function fill(s, i, key) {
  const p = s.plots[i],
    food = key === "stock" ? 3 : 1;
  if (p?.route || !ready(p) || p.building !== 6 || !bag(s, key)[food])
    return false;
  const amount = food === 3 ? 3 : 1;
  if ((p.feed || 0) + amount > rank(p) * 9) return false;
  bag(s, key)[food]--;
  p.feed = (p.feed || 0) + amount;
  return true;
}
export function adopt(s, kind, rare, now = gameNow()) {
  if (rare && (s.level < 8 || s.coins < species[kind].cost * 2)) return false;
  if (!buyAnimal(s, kind, now)) return false;
  const a = s.animals.at(-1);
  if (rare) {
    pay(s, -species[kind].cost, "Rare animals");
    a.rare = true;
  }
  for (const [home, zone] of yards(s).homes) {
    if (
      zone &&
      homeSpace(s, home) > 0 &&
      accepts(s.plots[home].building, kind)
    ) {
      const { count, space } = penStats(s, home, now);
      if (count >= space) continue;
      a.home = home;
      break;
    }
  }
  return true;
}
export function runMachines(s, now = gameNow(), machines) {
  let changed = runOrders(s, now, enqueue, machines);
  const promised = Array(products.length).fill(0);
  for (const i of machines) {
    const p = s.plots[i],
      r = recipeFor(p);
    if (r && !p.route) promised[r[0]] += (p.queue?.length || 0) * r[2];
  }
  for (const i of machines) {
    const p = s.plots[i];
    if (p?.route || !ready(p) || !p.auto || !automated(s, i)) continue;
    if (p.was !== undefined || pausedForUpgrade(s, i, now)) continue;
    const { target, reserve, product } = p.auto;
    if (p.building === 19) {
      if (
        stockStall(
          s,
          i,
          product,
          now,
          Math.max(
            reserve,
            held(
              s,
              codeStock(product) >= 0 ? "stock" : "produce",
              codeStock(product) >= 0 ? codeStock(product) : product,
            ),
          ),
        )
      )
        changed = true;
      continue;
    }
    const [out, , amount, ingredients] = recipeFor(p);
    while (
      s.valley.stock[out] + promised[out] < target &&
      ingredients.every(
        ([key, n, q]) =>
          bag(s, key)[n] >= Math.max(reserve, held(s, key, n)) + q,
      ) &&
      enqueue(s, i, now)
    ) {
      changed = true;
      promised[out] += amount;
    }
  }
  return changed;
}
export function updateValley(s, now = gameNow()) {
  updatePower(s, now);
  const machines = [];
  const v = s.valley,
    events = [],
    c = calendar(s, now);
  const notify = (i, msg) => events.push({ i, msg });
  if (v.cast?.end <= now) {
    v.stock[9]++;
    notify(v.cast.i, "+1 River trout");
    delete v.cast;
  }
  v.pending = v.pending.filter((site) => {
    if (site.after > now) return true;
    const error = startProject(s, site, site.after);
    notify(
      site.i,
      error
        ? "Build canceled · " + error
        : "Site cleared · " + buildings[site.id].name,
    );
    return false;
  });
  for (let i = 0; i < s.plots.length; i++) {
    const p = s.plots[i];
    if (!p) continue;
    if (p.id !== undefined) {
      if (p.dry && (c.wet || watered(s, i))) {
        waterPlot(p, now, s, i);
        v.dirty = true;
      }
      continue;
    }
    if (p.until <= now) {
      if (p.upgrading) {
        p.rank = rank(p) + 1;
        delete p.upgrading;
      } else if (p.building === 15) p.fruit = p.until + 600000;
      delete p.started;
      delete p.until;
      waterChanged(s, p);
      if (shelter(p.building)) {
        invalidateYards(s);
        settleHome(s, i, now);
      }
      notify(i, buildings[p.building].name + " ready");
    }
    if (
      p.fruit > now &&
      !p.watered &&
      (c.wet || watered(s, i)) &&
      waterPlot(p, now, s, i)
    )
      v.dirty = true;
    if (isMine(p.building)) {
      const made = extractStone(s, p, now);
      if (made)
        notify(i, "+" + made + (p.building === STONE_MINE ? " stone" : " ore"));
    }
    if (p.auto || p.queue?.length || p.was !== undefined) machines.push(i);
    if (p.queue?.[0] <= now) {
      const [n, , amount] = recipeFor(p);
      let made = 0;
      while (p.queue[0] <= now) {
        made += amount;
        wearDown(s, p, 1);
        p.queue.shift();
      }
      if (p.route) storeOutput(s, i, n, made);
      else v.stock[n] += made;
      notify(i, "+" + made + " " + products[n].name);
      if (!p.route && finishGoods(s, n, made))
        notify(i, products[n].name + " order complete");
    }
    const l = p.listing;
    if (l && l.next <= now) {
      const qty = Math.min(
        l.qty,
        Math.floor(room(s, 2) / l.each),
        1 + Math.floor((now - l.next) / 15000),
      );
      if (!qty) continue;
      pay(s, qty * l.each, "Market stall");
      sale(s, l.n, qty, now, qty * l.each);
      l.next += qty * 15000;
      l.qty -= qty;
      if (!l.qty) delete p.listing;
      notify(i, "Customer · +" + qty * l.each + " gold");
    }
  }
  tickTown(s, now, notify);
  processRoutes(s, now, notify);
  if (runBelts(s, now)) v.dirty = true;
  if (runTractors(s, now, notify)) v.dirty = true;
  if (runGrowth(s, now, improve)) v.dirty = true;
  if (expireContracts(s, now, notify)) v.dirty = true;
  if ((machines.length || v.orders) && runMachines(s, now, machines))
    v.dirty = true;
  if (s.barnUntil && (instantBarn || s.barnUntil <= now)) {
    const bonus = finishBarnUpgrade(s);
    notify(
      index(barn.u + 1, barn.v + 1),
      "Barn level " +
        s.level +
        " ready" +
        (bonus ? " · +" + bonus + " quest gold" : ""),
    );
  }
  return events;
}

export function finishBarnUpgrade(s) {
  if (!s.barnUntil) return 0;
  const bonus = claimChapter(s);
  delete s.barnUntil;
  s.level++;
  invalidateYards(s);
  return bonus;
}
const entrance = index(49, 51);
export function hireRole(s, role, home, contractEnd) {
  const id = candidate(s, role, home);
  if (
    id === undefined ||
    !Number.isInteger(role) ||
    !hire(s, id, home, role, contractEnd)
  )
    return null;
  return id;
}
export function hire(
  s,
  k,
  home,
  type = workerType(k, s.valley.village?.departed[k]),
  contractEnd,
) {
  const role = professions[type];
  const cost = contractEnd ? Math.ceil(role?.cost / 2) : role?.cost;
  if (
    !Number.isInteger(+k) ||
    !workerNames[k] ||
    !Number.isInteger(type) ||
    !role ||
    s.level < hireLevel(type) ||
    s.coins < cost ||
    s.valley.workers[k]
  )
    return false;
  const town = s.valley.village,
    former = town?.departed[k];
  if (home === undefined && former) return false;
  const used = new Set(Object.values(s.valley.workers).map((w) => w.cell));
  const base = home ?? entrance;
  const cell =
    [
      base,
      base - 1,
      base + 1,
      base + 100,
      base + 99,
      base + 101,
      base - 100,
      entrance,
    ].find(
      (i) =>
        !used.has(i) &&
        owned(s, i) &&
        !reserved(i) &&
        s.mailbox !== i &&
        resource(s, i) < 0 &&
        s.plots[i]?.item === undefined &&
        (s.plots[i]?.building === undefined ||
          paths.includes(s.plots[i].building)),
    ) ?? entrance;
  s.valley.workers[k] = {
    ...former,
    role: type,
    cell,
    queue: [],
    note: "Ready",
  };
  if (home !== undefined && !setHome(s, k, home)) {
    delete s.valley.workers[k];
    return false;
  }
  if (contractEnd) s.valley.workers[k].temporary = contractEnd;
  else if (home === undefined) s.valley.workers[k].due = gameNow() + 2 * DAY;
  if (former) delete town.departed[k];
  pay(s, -cost, "Hiring");
  return true;
}
export function changeRole(s, id, type) {
  const w = s.valley.workers[id];
  if (
    !w ||
    w.leaving ||
    w.cargo ||
    w.freight ||
    w.queue.length ||
    !Number.isInteger(type) ||
    !professions[type] ||
    s.level < hireLevel(type) ||
    type === workerType(id, w)
  )
    return false;
  w.role = type;
  w.on = false;
  w.note = "Ready";
  for (const key of [
    "zone",
    "extraZones",
    "checkAt",
    "blocked",
    "retry",
    "goal",
    "helpOff",
    "haulOff",
    "kit",
  ])
    delete w[key];
  return true;
}
export function command(s, k, action, i, choice = 0, batch = false) {
  const w = s.valley.workers[k];
  if (
    !w ||
    w.leaving ||
    roams(workerType(k, w)) ||
    !professions[workerType(k, w)].tasks.includes(action) ||
    !owned(s, i) ||
    w.queue.length >= MAX_ORDERS
  )
    return false;
  if (w.queue[0]?.auto && !w.queue[0].done) w.queue.shift();
  const job = { action, i, choice };
  if ((w.newPriority ?? 1) !== 1) {
    job.priority = w.newPriority;
    w.sorted = true;
  }
  w.queue.push(job);
  if (w.sorted && !batch) orderJobs(w);
  return true;
}
export function sendMiner(s, k, i, repeat = false) {
  const w = s.valley.workers[k],
    p = s.plots[i];
  if (
    !w ||
    w.leaving ||
    workerType(k, w) !== 2 ||
    w.queue.length >= MAX_ORDERS ||
    !ready(p) ||
    p.building !== GOLD_MINE ||
    expedition(s, i) ||
    room(s, 2) < goldYield(p) ||
    w.queue.some(goldJob)
  )
    return false;
  if (w.queue[0]?.auto && !w.queue[0].done) w.queue.shift();
  w.queue.push({ action: "Prospect", i, choice: i, repeat });
  delete w.checkAt;
  return true;
}

function perform(s, w, job, now) {
  const { i, action, choice } = job;
  if (action === "Prospect") {
    const p = s.plots[i];
    if (!ready(p) || p.building !== GOLD_MINE)
      return { error: "Mine unavailable" };
    return { returnGold: goldYield(p), message: "Carrying gold to the barn" };
  }
  if (action === "Return gold") {
    credit(s, 2, job.payout, "Gold mine");
    return { message: "Delivered " + job.payout + " gold" };
  }
  if (action === "Load" || action === "Unload") return transport(s, w, job);
  const trade = performTrade(s, w, job, now, startProject);
  if (trade) return trade;
  if (action === "Break") return takeBreak(s, w, job, now);
  if (action === "Breed" || action === "Welcome")
    return performRanch(s, job, now);
  if (action === "Refill") {
    const p = s.plots[i];
    if (!ready(p) || p.building !== 6) return { error: "Station moved" };
    let added = 0;
    while ((p.feed || 0) < 3) {
      const ok =
        (s.valley.stock[3] > held(s, "stock", 3) && fill(s, i, "stock")) ||
        (refillWheat(s) && fill(s, i, "produce"));
      if (!ok) break;
      added++;
    }
    return added
      ? { message: "Station refilled" }
      : { error: "Need wheat or feed" };
  }
  if (action === "Water") return { error: tend(s, i, "water", 0, now) };
  if (job.auto && action === "Plow" && s.restored?.[i])
    return { error: "Grass restored" };
  if (["Plant", "Plow", "Harvest"].includes(action)) {
    if (
      action === "Harvest" &&
      s.plots[i]?.id !== undefined &&
      remaining(s.plots[i], now)
    ) {
      if (s.plots[i].dry) waterPlot(s.plots[i], now, s, i);
      return { wait: Math.ceil(s.plots[i].planted + duration(s.plots[i])) };
    }
    if (action === "Plant" && !crops[choice]) return { error: "Pick seeds" };
    if (action === "Harvest" && s.plots[i]?.id === undefined)
      return { error: "Crop gone" };
    const crop = s.plots[i]?.id,
      before = s.produce[crop];
    if (
      job.auto &&
      action === "Plant" &&
      s.seeds[choice] <= rule(s, "seedFloor")
    )
      return { error: "Seed reserve" };
    const error = tend(s, i, action.toLowerCase(), choice, now);
    if (!error && action === "Harvest") {
      w.cargo ??= s.produce.map(() => 0);
      w.cargo[crop] += s.produce[crop] - before;
      s.produce[crop] = before;
    }
    return { error };
  }
  if (action === "Home") {
    if (w.home !== i || s.plots[i]?.building !== COTTAGE)
      return { error: "Home changed" };
    w.cell = i;
    return { message: "Sleeping" };
  }
  if (action === "Pick")
    return { error: pickFruit(s, i, now, w) ? "" : "Fruit not ready" };
  if (action === "Deliver") {
    if (job.store) {
      dropCargo(s, w, i);
      return { message: w.returnBarn ? "Returning to barn" : "Stored" };
    }
    unload(s, w);
    delete w.returnBarn;
    return { message: "Delivered to barn" };
  }
  if (action === "Chop" || action === "Mine") {
    if (
      resource(s, i, now) !== (action === "Chop" ? 0 : 1) ||
      !startClearing(s, [i], now)
    )
      return { error: "Wrong site or insufficient gold" };
    return { working: s.clearing[i] };
  }
  if (action === "Feed" || action === "Collect") {
    const animal = s.animals[choice];
    if (!animal) return { error: "Animal moved" };
    const policy = s.plots[animal.home]?.ranch;
    if (
      job.auto &&
      (action === "Feed" ? policy?.feed === false : policy?.collect === false)
    )
      return { error: "Ranch care paused" };
    if (
      action === "Feed" &&
      job.auto &&
      animal.trait !== 2 &&
      spareWheat(s, animal.home) <= 0
    )
      return { error: "Wheat reserved for ranch care or visitors" };
    const ok =
      action === "Feed"
        ? feed(s, choice, now)
        : collect(s, choice, now, job.auto ? w : undefined);
    return { error: ok ? "" : "No wheat or animal not ready" };
  }
  return { error: "Unknown task" };
}

// Keep pathfinding on the approach tile and step into reach for the strike.
function workPose(a, w, job, now) {
  a.working = true;
  const start = center(w.cell),
    target = center(job.i);
  if (target.x !== start.x) a.face = Math.sign(target.x - start.x);
  if (job.action === "Home") {
    const progress = Math.min(
      1,
      Math.max(0, 1 - (job.actAt - now) / toolTime(w)),
    );
    a.x = start.x + (target.x - start.x) * progress;
    a.y = start.y + (target.y - start.y) * progress;
    a.working = false;
    a.walking = true;
    return;
  }
  if (job.action === "Pick") {
    const reach = Math.min(
      1,
      Math.max(0, (toolTime(w) - (job.actAt - now)) / 220),
    );
    a.x = start.x + (target.x - start.x) * 0.48 * reach;
    a.y = start.y + (target.y + 6 - start.y) * 0.65 * reach;
    return;
  }
  if (["Prospect", "Build", "Craft", "Tune"].includes(job.action)) {
    a.swing = (now % 940) / 940;
    return;
  }
  if (!["Mine", "Chop"].includes(job.action)) return;
  const duration = toolTime(w);
  const reach = Math.max(
    0,
    Math.min(
      1,
      job.done ? (job.done - now) / 300 : (duration - (job.actAt - now)) / 300,
    ),
  );
  const dx = 33;
  a.x = start.x + (target.x - a.face * dx - start.x) * reach;
  a.y = start.y + (target.y + 6 - start.y) * reach;
  a.walking = reach < 1;
  a.working = !a.walking;
  if (a.working) {
    const elapsed = now - (job.actAt ?? job.done);
    a.swing = (((elapsed % 940) + 940) % 940) / 940;
  }
}
function toolTime(w) {
  return Math.round(
    750 / (1 + 0.22 * (w.tools || 0) + 0.08 * (levelOf(w) - 1)),
  );
}
// Save only the next step and tool deadline. Rebuild routes against the current farm.
// A carried load would immediately recreate a skipped delivery. Return it
// exactly once, including goods collected by ranchers and freight in transit.
function recoverDelivery(s, w, job) {
  if (job.action === "Deliver" && w.cargo) {
    unload(s, w);
    delete w.returnBarn;
  } else if (job.action === "Unload" && w.freight) returnFreight(s, w);
  else return false;
  w.note = "Load recovered at barn · Clear a route or add a people gate";
  w.checkAt = gameNow() + 3000;
  return true;
}
export function skipOrders(s, w, index) {
  const kept = [];
  for (const [pos, j] of w.queue.entries()) {
    if (j.done || (index !== undefined && pos !== index)) kept.push(j);
    else recoverDelivery(s, w, j);
  }
  w.queue = kept;
}

export function stepWorkers(
  s,
  actors,
  herd,
  dt,
  now,
  onFinish,
  routines = true,
  view,
) {
  // Share a soft time budget for searching only. Every worker still advances each frame.
  const budget = { deadline: performance.now() + 1.5, starts: 0 };
  let changed = false;
  const crew = Object.entries(s.valley.workers);
  // Direct orders can start immediately. Warm the shared map when routines,
  // blocked routes or deliveries make it useful.
  const map =
    !s.valley.paused &&
    crew.some(
      ([, w]) => w.on || w.cargo || roams(w.role) || w.queue[0]?.blocked,
    )
      ? prepareRoutes(s, now, entrance)
      : undefined;
  for (const [key, w] of crew) {
    if (view?.game?.valley.village && checkHousing(s, w, key, now, view.notice))
      changed = true;
    if (
      w.note === "Sleeping" &&
      (w.cell !== w.home ||
        w.queue.length ||
        (view?.sky && !offShift(w, view.sky.night, view.sky.hour)))
    ) {
      if (w.cell !== w.home) w.note = "Ready";
      delete w.checkAt;
    }
  }
  const assignments = dispatchWork(s, crew, herd, now, routines, map, planWork);
  for (const [key, w] of crew) {
    const a = (actors[key] ??= {
      ...center(w.cell),
      k: +key,
      step: 0,
      face: 1,
    });
    a.k = workerType(key, w);
    a.transport = w.freight ? (learned(s, 3) ? 3 : learned(s, 0) ? 2 : 1) : 0;
    // What the basket shows. Animal goods travel without a crop index.
    a.load = w.cargo ? loadOf(w) : w.kit || 0;
    a.cargoKind = w.cargo ? w.cargo.findIndex((n) => n > 0) : -1;
    a.kit = !!w.kit && !w.cargo;
    if (w.leaving) {
      a.sleeping = false;
      a.job = null;
      a.working = false;
      a.swing = null;
      a.step += dt * 9;
      continue;
    }
    if (s.valley.paused && !w.queue[0]?.done) {
      a.walking = a.working = false;
      a.swing = null;
      a.trip = a.activity = a.cross = null;
      a.sleeping = w.note === "Sleeping";
      continue;
    }
    const assignment = assignments.get(w);
    if (assignment === true) changed = true;
    if (
      w.cargo &&
      assignment !== scanning &&
      (!w.queue.length ||
        (w.queue[0].wait > now && w.queue[0].action !== "Deliver") ||
        (loadOf(w) >= capacityOf(w, s, now) &&
          ["Harvest", "Pick", "Collect"].includes(w.queue[0].action))) &&
      w.queue.length < MAX_ORDERS
    ) {
      const store = dropSite(s, w);
      w.queue.unshift(
        store === BARN
          ? { action: "Deliver", i: entrance, choice: 0 }
          : { action: "Deliver", i: store, choice: 0, store: true },
      );
    }
    a.sleeping = w.cell === w.home && !w.queue.length && w.note === "Sleeping";
    if (a.sleeping) {
      Object.assign(a, center(w.home));
      a.job = a.cross = a.activity = a.trip = null;
      a.walking = a.working = false;
      continue;
    }
    const job = w.queue[0];
    const animate = !view || workerInView(a, view);
    if (animate) a.step += dt * 9;
    a.walking = false;
    a.working = false;
    a.swing = null;
    if (a.job !== job) {
      if (
        job &&
        a.cross &&
        job.next === undefined &&
        walkable(s, a.cross.to, now)
      ) {
        job.next = a.cross.to;
        job.arriveAt = a.cross.at;
      }
      a.trip = a.cross = a.activity = a.seat = a.object = null;
      a.idleSince = 0;
      a.seated = a.chat = false;
      a.job = job;
      a.path =
        job?.next !== undefined && distance(w.cell, job.next) === 1
          ? [job.next]
          : null;
      Object.assign(a, center(w.cell));
    }
    if (!job) continue;
    // Rain or a sprinkler can finish the job during the walk. Finish
    // crossing the current tile, then release the assignment without a
    // failed-task cooldown, fatigue or experience for work already done.
    if (
      job.auto &&
      job.action === "Water" &&
      job.next === undefined &&
      !needsWater(s.plots[job.i], now)
    ) {
      w.queue.shift();
      delete w.checkAt;
      w.note = "Watering no longer needed";
      changed = true;
      continue;
    }
    const range = workRange(s, job.action, job.i);
    const finish = (error) => {
      w.queue.shift();
      completeWork(w, job, error, now);
      if (!error) {
        tired(w, job);
        if (["Break", "Load", "Unload"].includes(job.action)) delete w.checkAt;
      }
      if (job.action !== "Home") onFinish?.(key, job, error);
    };
    if (job.done) {
      if (now < job.done) {
        if (animate) workPose(a, w, job, now);
        else a.working = true;
        continue;
      }
      finish();
      w.note =
        {
          Chop: "Tree cleared",
          Mine: "Rock cleared",
        }[job.action] || "Ready";
      changed = true;
      continue;
    }
    if (job.wait > now) continue;
    delete job.wait;
    delete job.blocked;
    if (["Feed", "Collect"].includes(job.action)) {
      const pet = herd[job.choice];
      const position =
        pet?.cell >= 0 ? pet.cell : (s.animals[job.choice]?.lastCell ?? job.i);
      if (
        job.auto &&
        !contains(
          job.zoneId !== undefined
            ? s.valley.zones?.find((z) => z.id === job.zoneId)
            : zoneFor(s, w),
          position,
        )
      ) {
        w.note = "Animal left pasture";
        finish(w.note);
        changed = true;
        continue;
      }
      if (position >= 0 && position !== job.i) {
        job.i = position;
        // Finish the tile already being crossed before turning toward the animal.
        a.path = job.next === undefined ? null : [job.next];
        delete job.actAt;
      }
      if (pet && job.next === undefined && distance(w.cell, job.i) <= 1) {
        pet.pause = 2;
        if (pet.next != null) {
          delete job.actAt;
          w.note = "Waiting for animal";
          continue;
        }
      }
    }
    if (!a.path?.length && jobDistance(s, w.cell, job.i) > range) {
      delete job.actAt;
      if (a.k === 4 || rule(s, "roads")) job.roads = true;
      else delete job.roads;
      a.path = workerPath(map, entrance, a, s, w.cell, job, range, now, budget);
      if (a.path === undefined) {
        w.note = "Finding route";
        continue;
      }
      if (a.path)
        w.note =
          "Going to " +
          ((job.i % 100) + 1) +
          ", " +
          (Math.floor(job.i / 100) + 1);
      if (!a.path) {
        if (job.store) {
          delete job.store;
          job.i = entrance;
          changed = true;
          continue;
        }
        if (job.action === "Unload" && w.freight && job.i !== BARN) {
          w.freight.to = job.i = BARN;
          changed = true;
          continue;
        }
        // Try the other faces of the barn, once each. Search remains
        // under the normal per-frame pathfinding budget.
        if (job.action === "Deliver" && w.cargo) {
          const doors = [entrance, 4947, 4750, 4951];
          const next = doors[doors.indexOf(job.i) + 1];
          if (next !== undefined) {
            job.i = next;
            delete job.next;
            delete job.arriveAt;
            changed = true;
            continue;
          }
        }
        if (recoverDelivery(s, w, job)) {
          finish(w.note);
          changed = true;
          continue;
        }
        if (
          job.action === "Deliver" ||
          job.action === "Unload" ||
          job.failedRoute
        ) {
          w.note =
            "Skipped unreachable " + job.action + " · Check fences and gates";
          finish(w.note);
          changed = true;
          continue;
        }
        job.failedRoute = true;
        w.note = "No route · check fences and gates";
        if (job.auto) finish(w.note);
        else {
          job.wait = now + 15000;
          job.blocked = true;
        }
        changed = true;
        continue;
      }
    }
    if (a.path?.length) {
      delete job.failedRoute;
      const upcoming = a.path.at(-1);
      if (!walkable(s, upcoming, now)) {
        if (map) routesChanged(s);
        Object.assign(a, center(w.cell));
        a.path = null;
        delete job.next;
        delete job.arriveAt;
        continue;
      }
      a.walking = true;
      const start = center(w.cell),
        target = center(upcoming);
      const dx = target.x - start.x,
        dy = target.y - start.y;
      const walkMs = Math.ceil(
        (Math.hypot(dx, dy) * 10) /
          moveSpeed(s, w) /
          (1 + 0.09 * (levelOf(w) - 1)),
      );
      if (job.next !== upcoming) {
        job.next = upcoming;
        job.arriveAt = now + walkMs;
        delete job.actAt;
      }
      a.face = dx < 0 ? -1 : 1;
      const progress = Math.max(0, 1 - (job.arriveAt - now) / walkMs);
      if (progress >= 1) {
        w.cell = a.path.pop();
        Object.assign(a, target);
        delete job.next;
        delete job.arriveAt;
      } else {
        a.x = start.x + dx * progress;
        a.y = start.y + dy * progress;
      }
      continue;
    }
    delete job.next;
    delete job.arriveAt;
    if (jobDistance(s, w.cell, job.i) > range) {
      a.path = null;
      continue;
    }
    const floor = s.valley.goldFloor || 0;
    const cost = workCost(job.action);
    if (floor && cost && s.coins - cost < floor) {
      w.note = "Waiting for gold · reserve";
      job.wait = now + 3000;
      delete job.actAt;
      continue;
    }
    w.note = job.action + " · working";
    if (job.action === "Prospect" && !job.actAt) changed = true;
    job.actAt ??=
      now +
      (job.action === "Prospect"
        ? 15000
        : job.action === "Break"
          ? 5000
          : Math.ceil(
              (toolTime(w) * jobEffort(job.action)) / workSpeed(s, w, a.k),
            ));
    if (animate) workPose(a, w, job, now);
    else a.working = true;
    if (now < job.actAt) continue;
    const result = perform(s, w, job, now);
    if (job.action === "Home" && !result.error) {
      Object.assign(a, center(w.home));
      a.sleeping = true;
      a.walking = a.working = false;
      delete w.checkAt;
    }
    if (result.returnGold) {
      w.queue[0] = {
        action: "Return gold",
        i: entrance,
        choice: job.i,
        repeat: job.repeat,
        payout: result.returnGold,
      };
    } else if (result.working) job.done = result.working;
    else if (result.wait) {
      job.wait = result.wait;
      delete job.actAt;
    } else {
      finish(result.error);
      if (job.action === "Return gold" && job.repeat)
        sendMiner(s, key, job.choice, true);
    }
    w.note =
      result.error ||
      result.message ||
      (result.wait ? "Waiting on crop" : job.action);
    changed = true;
  }
  if (
    view?.game?.valley.village &&
    socialStep(view, now, dt, budget, view.notice)
  )
    changed = true;
  return changed;
}
