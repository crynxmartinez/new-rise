import { pay } from "./ledger.js";
import { validEntries } from "./ledger.js";
import {
  credit,
  room,
  storageChanged,
  expedition,
  goldJob,
} from "./reserves.js";
import { STONE_MINE, IRON_MINE } from "./sites.js";
import {
  BLOCKS,
  BEAMS,
  MASONRY,
  BARS,
  GLASS,
  FRAMES,
  PARTS,
  PLANKS,
  WAX,
  partsOf,
  refundParts,
  hasParts,
  takeParts,
  giveParts,
} from "./costs.js";
import { validOrders } from "./chain.js";
import { validPlans } from "./plans.js";
import { validContracts } from "./contracts.js";
import { validImports } from "./imports.js";
import { validTractor } from "./tractor.js";
import { WORN_BATCHES } from "./machines.js";
import { KIT_USES } from "./trades.js";
import { validLines } from "./lines.js";
import { siteChanged, appliance } from "./grid.js";
import { validPolicy } from "./policy.js";
import { routesChanged } from "./routes.js";
import { maxLevel } from "./footprints.js";
import {
  validFootprint,
  clearWings,
  occupyWings,
  buildingPlan,
} from "./expansion.js";
import { trees, treeFor, fieldCrops, pickFruit } from "./orchard.js";
import { EARLY_CROPS } from "./plantlist.js";
import { validVillage, updateSpot } from "./village.js";
import { gameNow } from "./clock.js";
import {
  shelter,
  homeCapacity,
  yards,
  accepts,
  homeSpace,
  validHomes,
  starterKit,
  invalidateYards,
  FENCE,
} from "./pastures.js";
import { calendar, price, sale, wild } from "./seasons.js";
import {
  paths,
  recipeFor,
  expand,
  products,
  workerNames,
  workerType,
  professions,
  recipes,
  codeStock,
  MAX_ORDERS,
  COTTAGE,
} from "./catalog.js";
import { addLivestock, validLivestock, species } from "./livestock.js";
import { newVisit, validVisit } from "./merchant.js";
import {
  buildings,
  watered,
  waterChanged,
  resource,
  REGROW,
  obstacles,
  MILL_TIME,
  MILL_GOLD,
} from "./land.js";
import { ground, lot, tiles } from "./world.js";
export const SIZE = tiles;
// View-only journals, bounded by the tile count. Created lazily on first draw.
const edits = new WeakMap();
export function plotEdits(game) {
  if (!edits.has(game)) edits.set(game, { fields: new Set(), mini: new Set() });
  return edits.get(game);
}
const revisions = new WeakMap();
export const mapRevision = (game) => revisions.get(game) ?? 0;
// Plowing open grass changes the minimap and crop layer, while distant
// scenery stays the same. Removals can start regrowth and must invalidate it.
const sceneryRevisions = new WeakMap();
export const sceneryRevision = (game) => sceneryRevisions.get(game) ?? 0;
function mapChanged(game, plowing = false) {
  revisions.set(game, mapRevision(game) + 1);
  if (!plowing) sceneryRevisions.set(game, sceneryRevision(game) + 1);
}
export function setPlot(game, i, plot, plowing = false) {
  const previous = game.plots[i];
  const structureChanged =
    previous?.building !== plot?.building ||
    previous?.wing !== plot?.wing ||
    previous?.item !== plot?.item ||
    previous?.gate !== plot?.gate;
  if (!!previous !== !!plot || structureChanged)
    mapChanged(game, plowing && !structureChanged);
  if (structureChanged) routesChanged(game);
  if (!!previous !== !!plot) edits.get(game)?.mini.add(i);
  edits.get(game)?.fields.add(i);
  game.plots[i] = plot;
  if (structureChanged) storageChanged(game, i, plot);
  updateSpot(game, i, plot);
  if (appliance(previous) || appliance(plot)) siteChanged(game, i);
}
export const PLOW_COST = 1;
export const barn = lot(SIZE / 2 - 2, SIZE / 2 - 2, 3);
export const crops = [
  { name: "Carrot", seconds: 20, cost: 4, price: 10, level: 1 },
  { name: "Wheat", seconds: 45, cost: 7, price: 20, level: 1 },
  { name: "Strawberry", seconds: 70, cost: 12, price: 36, level: 2 },
  { name: "Pumpkin", seconds: 120, cost: 22, price: 68, level: 3 },
  { name: "Eggplant", seconds: 180, cost: 32, price: 110, level: 4 },
  { name: "Sunflower", seconds: 60, price: 50, level: 1, exclusive: true },
  { name: "Corn", seconds: 50, cost: 9, price: 25, level: 2 },
  ...["Peas", "Tomato", "Turnip", "Kale"].map((name, season) => ({
    name,
    season,
    seconds: 65,
    cost: 11,
    price: 38,
    level: 2,
  })),
  ...fieldCrops,
].map((c) => {
  const delay = Math.min(60, 25 + c.level * 5);
  return {
    ...c,
    seconds: c.seconds + delay,
    regrow: c.regrow ? c.regrow + delay : c.regrow,
    delay,
  };
});
export const supplies = [
  { name: "Timber", cost: 8 },
  { name: "Stone", cost: 10 },
];
export const upgrades = [
  null,
  { coins: 65, wood: 3, stone: 2 },
  { coins: 180, wood: 6, stone: 4 },
  // Each stage of the barn is built from the materials learned before it.
  { coins: 340, parts: { [PLANKS]: 8, [BLOCKS]: 6 } },
  { coins: 560, parts: { [PLANKS]: 12, [BLOCKS]: 10 } },
  { coins: 850, parts: { [BEAMS]: 8, [MASONRY]: 6, [BARS]: 2 } },
  { coins: 1200, parts: { [BEAMS]: 10, [MASONRY]: 8, [BARS]: 4 } },
  { coins: 1650, parts: { [FRAMES]: 6, [MASONRY]: 10, [GLASS]: 6 } },
  { coins: 2200, parts: { [FRAMES]: 10, [MASONRY]: 14, [PARTS]: 8 } },
].map(
  (cost, level) =>
    cost && {
      wood: 0,
      stone: 0,
      ...cost,
      parts: Object.entries(cost.parts ?? {}).map(([n, q]) => [+n, q]),
      hours: level,
    },
);
export const inside = (u, v) => u >= 0 && v >= 0 && u < SIZE && v < SIZE;
export const index = (u, v) => v * SIZE + u;
export const center = (i) =>
  ground((i % SIZE) + 0.5, Math.floor(i / SIZE) + 0.5);
export const reserved = (i) =>
  i % SIZE >= barn.u &&
  i % SIZE < barn.u + barn.size &&
  Math.floor(i / SIZE) >= barn.v &&
  Math.floor(i / SIZE) < barn.v + barn.size;
export function fresh(now = gameNow()) {
  const s = {
    version: 2,
    level: 1,
    coins: 135,
    seeds: [12, 8, 0, 0, 0],
    produce: [0, 0, 0, 0, 0],
    materials: [0, 0],
    items: [3, 2, 2],
    plots: Array(SIZE * SIZE).fill(null),
  };
  for (let row = 0; row < 3; row++)
    for (let column = 0; column < 4; column++) {
      s.plots[index(barn.u + 4 + column, barn.v - 1 + row)] =
        row === 2
          ? {}
          : { id: row, planted: now - (row === 0 ? 25000 : 18000) };
    }
  return growInventory(addHomestead(s, now));
}
const count = (n) => Number.isSafeInteger(n) && n >= 0;
const bag = (a, l) => Array.isArray(a) && a.length === l && a.every(count);
const tile = (i) => count(i) && i < SIZE * SIZE;
const optionalCount = (n) => n === undefined || count(n);
const record = (o) => !!o && typeof o === "object" && !Array.isArray(o);
function validDesk(v) {
  const mapOf = (o, validate) =>
    o === undefined ||
    (record(o) && Object.entries(o).every(([k, value]) => validate(value, k)));
  const totals = (o) =>
    o === undefined ||
    (record(o) &&
      count(o.day) &&
      count(o.income) &&
      count(o.spent) &&
      validEntries(o.entries) &&
      record(o.sold) &&
      mapOf(
        o.sold,
        (row, id) => count(+id) && count(row?.qty) && count(row?.revenue),
      ));
  return (
    (v.breedLog === undefined ||
      (Array.isArray(v.breedLog) &&
        v.breedLog.length <= 12 &&
        v.breedLog.every(
          (e) =>
            tile(e?.home) &&
            count(e.kind) &&
            species[e.kind] &&
            count(e.day) &&
            typeof e.auto === "boolean",
        ))) &&
    optionalCount(v.harvests) &&
    (v.quest === undefined ||
      (record(v.quest) &&
        count(v.quest.level) &&
        v.quest.level >= 1 &&
        v.quest.level <= 9 &&
        typeof v.quest.claimed === "boolean" &&
        Array.isArray(v.quest.done) &&
        v.quest.done.length <= 20 &&
        v.quest.done.every(
          (k) => typeof k === "string" && /^[a-z0-9]{1,20}$/.test(k),
        ))) &&
    validPolicy(v) &&
    validFestival(v.festival) &&
    validAutoSell(v.autoSell) &&
    validAlbum(v.album) &&
    optionalCount(v.goldFloor) &&
    (v.seedRounds === undefined ||
      (count(v.seedRounds) && v.seedRounds <= 3)) &&
    [v.paused, v.assist, v.refill].every(
      (flag) => flag === undefined || typeof flag === "boolean",
    ) &&
    totals(v.book) &&
    totals(v.yesterday) &&
    mapOf(
      v.views,
      (view, id) =>
        /^[1-9]$/.test(id) &&
        [view?.x, view?.y, view?.z].every(Number.isFinite) &&
        view.z > 0,
    ) &&
    mapOf(
      v.minimum,
      (value, id) => count(+id) && !!crops[id] && count(value) && value <= 9999,
    ) &&
    mapOf(
      v.limits,
      (value, key) =>
        /^(produce|goods|stock)-[0-9]+$/.test(key) &&
        count(value) &&
        value <= 9999,
    ) &&
    (v.favorites === undefined ||
      (Array.isArray(v.favorites) &&
        v.favorites.every(
          (k) =>
            typeof k === "string" && /^(seeds|materials|items)-[0-9]+$/.test(k),
        )))
  );
}
import { validFestival } from "./festival.js";
import { validAlbum } from "./collection.js";
import { validAutoSell } from "./sellrules.js";
import { nearWater } from "./land.js";
import { markets, techs, POST, storageSite, BATTERY } from "./town.js";
function validToken(key) {
  if (
    typeof key !== "string" ||
    !/^(produce|goods|stock|materials)\.(0|[1-9]\d*)$/.test(key)
  )
    return false;
  const [bag, n] = key.split(".");
  return (
    +n <
    {
      produce: crops.length,
      goods: species.length,
      stock: products.length,
      materials: supplies.length,
    }[bag]
  );
}
const validShipment = (t) =>
  record(t) &&
  tile(t.from) &&
  tile(t.to) &&
  validToken(t.key) &&
  count(t.n) &&
  t.n > 0 &&
  t.n <= 18;
function validTown(t) {
  if (t === undefined) return true;
  if (
    !record(t) ||
    ![t.reputation, t.exports, t.loads, t.festival].every(optionalCount)
  )
    return false;
  if (
    t.learned !== undefined &&
    (!Array.isArray(t.learned) ||
      t.learned.length > techs.length ||
      !t.learned.every((i) => count(i) && techs[i]))
  )
    return false;
  return (
    t.project === undefined ||
    (record(t.project) &&
      count(t.project.id) &&
      !!techs[t.project.id] &&
      count(t.project.end))
  );
}
function validRoute(p) {
  const r = p.route;
  if (
    p.charge !== undefined &&
    (p.building !== BATTERY ||
      !count(p.charge) ||
      p.charge > 1800 * (p.rank || 1))
  )
    return false;
  if (!optionalCount(p.lastTrade)) return false;
  if (
    p.order !== undefined &&
    (p.building !== POST || !r || !count(p.order) || !markets[p.order - 1])
  )
    return false;
  if (!r) return r === undefined && p.bin === undefined;
  if (
    !record(r) ||
    (!storageSite(p.building) &&
      ![6, 19, POST].includes(p.building) &&
      !recipes[p.building]) ||
    p.auto
  )
    return false;
  if (
    !count(r.target) ||
    r.target < 1 ||
    r.target > 24 ||
    !count(r.reserve) ||
    r.reserve > 24
  )
    return false;
  if ([r.from, r.to].some((i) => i !== undefined && !tile(i))) return false;
  if (r.key !== undefined && !validToken(r.key)) return false;
  if (p.building === 19 && !r.key?.startsWith("stock.")) return false;
  return (
    p.bin === undefined ||
    (record(p.bin) &&
      Object.entries(p.bin).every(
        ([k, n]) =>
          validToken(k) &&
          count(n) &&
          n <=
            Math.max(120, (p.rank || 1) * (storageSite(p.building) ? 40 : 24)),
      ))
  );
}
function validValley(s) {
  const v = s.valley;
  if (
    !record(v) ||
    !validLines(s, owned) ||
    !optionalCount(v.utilityTech) ||
    v.utilityTech > 7 ||
    (v.usage !== undefined &&
      (!Array.isArray(v.usage) ||
        v.usage.length > 7 ||
        v.usage.some(
          (row) => !record(row) || ![row.day, row.c, row.w].every(count),
        ))) ||
    !optionalCount(v.waterReserve) ||
    v.waterReserve > 100 ||
    !validTown(v.town) ||
    !bag(v.stock, products.length) ||
    !record(v.found) ||
    !record(v.workers) ||
    !validVillage(v) ||
    !validDesk(v) ||
    !Array.isArray(v.pending) ||
    !validOrders(v.orders) ||
    !validPlans(v.plans) ||
    !validContracts(v.contracts) ||
    !validImports(v.imports) ||
    !optionalCount(v.growKeep)
  )
    return false;
  if (
    ![v.offset, v.ivy, v.premium, v.contract, v.workerTime].every(
      optionalCount,
    ) ||
    typeof v.sound !== "boolean" ||
    (v.musicVolume !== undefined &&
      (!Number.isInteger(v.musicVolume) ||
        v.musicVolume < 0 ||
        v.musicVolume > 100)) ||
    (v.frameLimit !== undefined && ![60, 120].includes(v.frameLimit)) ||
    (v.lightweight !== undefined && typeof v.lightweight !== "boolean") ||
    (v.clearView !== undefined && typeof v.clearView !== "boolean")
  )
    return false;
  if (
    v.sales !== undefined &&
    (!count(v.sales?.day) ||
      !record(v.sales.counts) ||
      !Object.values(v.sales.counts).every(count))
  )
    return false;
  if (v.cast !== undefined && (!tile(v.cast?.i) || !count(v.cast.end)))
    return false;
  for (const site of v.pending) {
    if (
      !tile(site?.i) ||
      !count(site.id) ||
      !buildings[site.id] ||
      !count(site.after) ||
      (site.to !== undefined && !tile(site.to)) ||
      !Array.isArray(site.sites) ||
      !site.sites.length ||
      !site.sites.every(tile)
    )
      return false;
  }
  if (s.animals.some((a) => a.lastCell !== undefined && !tile(a.lastCell)))
    return false;
  if (
    v.zones !== undefined &&
    (!Array.isArray(v.zones) ||
      !v.zones.every(
        (z) =>
          count(z?.id) &&
          count(z.kind) &&
          z.kind < 13 &&
          (z.plant === undefined || typeof z.plant === "boolean") &&
          z.kind !== 4 &&
          tile(z.a) &&
          tile(z.b) &&
          count(z.crop) &&
          (z.task === undefined || z.task === true) &&
          !!crops[z.crop],
      ))
  )
    return false;
  for (const [key, w] of Object.entries(v.workers)) {
    if (
      !w ||
      ![
        w.home,
        w.temporary,
        w.breakAt,
        w.lastBreak,
        w.zone,
        w.xp,
        w.pack,
        w.tools,
        w.goal,
        w.checkAt,
        w.retry,
        w.blocked,
        w.kit,
      ].every(optionalCount) ||
      w.kit > KIT_USES ||
      (w.extraZones !== undefined &&
        (!Array.isArray(w.extraZones) || !w.extraZones.every(count))) ||
      (w.freight !== undefined &&
        (w.role !== 4 || !validShipment(w.freight))) ||
      [w.energy, w.hunger, w.morale].some(
        (n) => !optionalCount(n) || n > 100,
      ) ||
      (w.specialty !== undefined &&
        !["swift", "craft", "porter"].includes(w.specialty)) ||
      (w.timetable !== undefined &&
        (!Array.isArray(w.timetable) ||
          w.timetable.length !== 6 ||
          !w.timetable.every((n) => count(n) && n <= 4))) ||
      (w.shift !== undefined && !["day", "night"].includes(w.shift)) ||
      !optionalCount(w.newPriority) ||
      w.newPriority > 2 ||
      w.pack > 3 ||
      w.tools > 3 ||
      (w.home !== undefined && s.plots?.[w.home]?.building !== 27)
    )
      return false;
    if (
      !count(+key) ||
      String(+key) !== key ||
      !workerNames[key] ||
      !count(workerType(key, w)) ||
      !professions[workerType(key, w)] ||
      !tile(w?.cell) ||
      typeof w.note !== "string" ||
      !Array.isArray(w.queue) ||
      w.queue.length > MAX_ORDERS
    )
      return false;
    if (
      w.goodsCargo !== undefined &&
      (!w.cargo || !bag(w.goodsCargo, species.length))
    )
      return false;
    if (w.cargo !== undefined && !bag(w.cargo, crops.length)) return false;
    if (
      w.fruitCargo !== undefined &&
      (!w.cargo || !bag(w.fruitCargo, products.length))
    )
      return false;
    for (const job of w.queue) {
      if (
        !tile(job?.i) ||
        (job.action === "Load" &&
          (!validShipment(job.shipment) || job.shipment.from !== job.i)) ||
        (job.action === "Break" &&
          (!optionalCount(job.slot) || job.choice < 1 || job.choice > 3)) ||
        (goldJob(job) &&
          (workerType(key, w) !== 2 ||
            !tile(job.choice) ||
            (job.repeat !== undefined && typeof job.repeat !== "boolean") ||
            (job.action === "Prospect"
              ? job.choice !== job.i
              : job.i !== index(49, 51) ||
                !count(job.payout) ||
                job.payout > 30 * maxLevel(64)))) ||
        (!goldJob(job) &&
          !professions[workerType(key, w)].tasks.includes(job.action) &&
          job.action !== "Home" &&
          job.action !== "Break") ||
        !count(job.choice) ||
        !optionalCount(job.priority) ||
        job.priority > 2 ||
        !optionalCount(job.zoneId) ||
        !optionalCount(job.done) ||
        !optionalCount(job.wait) ||
        !optionalCount(job.actAt) ||
        !optionalCount(job.arriveAt) ||
        (job.next !== undefined && !tile(job.next)) ||
        (job.next === undefined) !== (job.arriveAt === undefined)
      )
        return false;
      if (
        (job.action === "Breed" &&
          (!count(job.mate) || !s.animals[job.mate])) ||
        (job.action === "Plant" && !crops[job.choice]) ||
        (["Feed", "Collect", "Breed", "Welcome"].includes(job.action) &&
          !s.animals[job.choice])
      )
        return false;
    }
  }
  return true;
}
function validProject(p) {
  if (
    (p.nextStone !== undefined &&
      (![STONE_MINE, IRON_MINE].includes(p.building) || !count(p.nextStone))) ||
    (p.parts !== undefined && p.parts !== true) ||
    ![p.volume, p.hours, p.priority, p.fuelUntil].every(optionalCount) ||
    p.hours > 6 ||
    p.priority > 3 ||
    (p.volume !== undefined &&
      (![59, 60].includes(p.building) ||
        p.volume > (p.building === 59 ? 18000 : 3600) * (p.rank || 1))) ||
    (p.standby !== undefined && typeof p.standby !== "boolean")
  )
    return false;
  if (!validRoute(p) || !validTractor(p)) return false;
  if (
    !optionalCount(p.wear) ||
    p.wear > WORN_BATCHES ||
    (p.wear !== undefined && !recipes[p.building]) ||
    (p.grow !== undefined &&
      (!count(p.grow) || p.grow < 2 || p.grow > maxLevel(p.building)))
  )
    return false;
  if (
    p.ranch !== undefined &&
    (!shelter(p.building) ||
      !count(p.ranch?.target) ||
      p.ranch.target > Math.max(8, homeCapacity(p)) ||
      !count(p.ranch.reserve) ||
      p.ranch.reserve > 9999 ||
      !["select", "welcome", "feed", "collect"].every(
        (k) => typeof p.ranch[k] === "boolean",
      ))
  )
    return false;
  if (
    (p.dry !== undefined &&
      (p.dry !== true || p.id === undefined || p.watered || !p.cycle)) ||
    (p.cycle !== undefined &&
      (p.cycle !== true || p.id === undefined || (!p.watered && !p.dry)))
  )
    return false;
  if (p.variant !== undefined && (!count(p.variant) || !recipeFor(p)))
    return false;
  if (
    p.was !== undefined &&
    (!count(p.was) || !recipeFor({ building: p.building, variant: p.was }))
  )
    return false;
  if (
    treeFor(p) &&
    (!count(p.fruit) ||
      p.until !== undefined ||
      (p.picked !== undefined && p.picked !== true))
  )
    return false;
  if (
    p.picks !== undefined &&
    (!crops[p.id]?.regrow || ![1, 2].includes(p.picks))
  )
    return false;
  for (const a of [p.auto, p.settings]) {
    if (a === undefined) continue;
    if (!count(a?.reserve) || !count(a.target) || a.target < 1 || a.target > 99)
      return false;
    if (
      p.building === 19
        ? !count(a.product) ||
          !(crops[a.product] || products[codeStock(a.product)])
        : !recipes[p.building]
    )
      return false;
  }
  if (
    ![p.until, p.started, p.rank, p.feed, p.fruit, p.color].every(
      optionalCount,
    ) ||
    p.color > 3 ||
    p.rank > maxLevel(p.building) ||
    p.rank === 0
  )
    return false;
  if (
    p.until !== undefined &&
    (!count(p.started) || p.started >= p.until || p.building === undefined)
  )
    return false;
  if (
    p.queue !== undefined &&
    (!recipes[p.building] ||
      !Array.isArray(p.queue) ||
      p.queue.length > (p.rank || 1) + 1 ||
      !p.queue.every(count))
  )
    return false;
  const l = p.listing;
  return (
    l === undefined ||
    (p.building === 19 &&
      count(l?.n) &&
      !!(crops[l.n] || products[codeStock(l.n)]) &&
      count(l.qty) &&
      l.qty > 0 &&
      count(l.each) &&
      count(l.next))
  );
}
export function valid(s) {
  return (
    s?.version === 5 &&
    optionalCount(s.wax) &&
    optionalCount(s.fertilizer) &&
    validLivestock(s) &&
    validValley(s) &&
    validVisit(s.merchant) &&
    count(s.level) &&
    s.level >= 1 &&
    s.level <= upgrades.length &&
    (s.barnUntil === undefined ||
      (s.level < upgrades.length && count(s.barnUntil) && s.barnUntil > 0)) &&
    count(s.coins) &&
    bag(s.seeds, crops.length) &&
    bag(s.produce, crops.length) &&
    bag(s.materials, 2) &&
    (s.pendingResources === undefined || bag(s.pendingResources, 3)) &&
    bag(s.items, decor.length) &&
    Array.isArray(s.plots) &&
    s.plots.length === SIZE * SIZE &&
    validHomestead(s) &&
    validClearing(s) &&
    (s.kept === undefined ||
      (record(s.kept) &&
        Object.entries(s.kept).every(
          ([i, value]) =>
            String(+i) === i &&
            owned(s, +i) &&
            !reserved(+i) &&
            (value === 1 || value === 2),
        ))) &&
    (s.restored === undefined ||
      (record(s.restored) &&
        Object.entries(s.restored).every(
          ([i, v]) =>
            String(+i) === i && owned(s, +i) && !reserved(+i) && v === true,
        ))) &&
    validHomes(s) &&
    s.plots.every(
      (p, i) =>
        p === null ||
        (!reserved(i) &&
          owned(s, i) &&
          typeof p === "object" &&
          !Array.isArray(p) &&
          validProject(p) &&
          validFootprint(s, i, p) &&
          (p.building !== undefined
            ? count(p.building) &&
              !!buildings[p.building] &&
              p.item === undefined &&
              p.id === undefined &&
              (p.finish === undefined || (p.building === 3 && count(p.finish)))
            : p.item !== undefined
              ? count(p.item) && !!decor[p.item] && p.id === undefined
              : p.id === undefined ||
                (count(p.id) && !!crops[p.id] && count(p.planted)))),
    )
  );
}
export function needsWater(p, now = gameNow()) {
  return (
    (!!p &&
      (p.dry ||
        ((treeFor(p) || p.building === 15) &&
          !p.until &&
          !p.watered &&
          p.fruit > now))) ||
    false
  );
}
export function waterPlot(p, now, game, i) {
  if (!needsWater(p, now)) return false;
  if (p.dry) {
    edits.get(game)?.fields.add(i);
    delete p.dry;
    p.planted = now;
  }
  p.watered = true;
  return true;
}
function planting(s, i, id, now, picks = 0) {
  const wet = watered(s, i) || calendar(s, now).wet;
  return {
    id,
    planted: now,
    watered: wet,
    ...(!wet ? { dry: true } : {}),
    ...(picks ? { picks } : {}),
    cycle: true,
  };
}
export function duration(p) {
  if (p.dry) return Infinity;
  if (p.cycle)
    return (p.picks ? crops[p.id].regrow : crops[p.id].seconds) * 1000;
  // Legacy plots keep their original deadlines, including the old water speed bonus.
  return (
    ((p.picks ? crops[p.id].regrow : crops[p.id].seconds) - crops[p.id].delay) *
    1000 *
    (p.watered === true ? 0.75 : 1)
  );
}
export function remaining(p, now = gameNow()) {
  return Math.max(0, Math.ceil((p.planted + duration(p) - now) / 1000));
}
export const pickings = (p) => (crops[p.id]?.regrow ? 3 - (p.picks || 0) : 1);
export function plantTree(s, i, id, convert = false, now = gameNow()) {
  const tree = treeFor({ building: id });
  if (!count(id) || !tree || s.level < tree.level)
    return "Upgrade the barn first";
  if (convert) {
    if (id !== trees[0].building || s.plots[i]?.item !== 2)
      return "Choose a decorative apple tree";
  } else if (!canPlace(s, i, now) || i === s.mailbox || s.clearing[i])
    return "Choose open grass inside your fence";
  const cost = tree.cost - (convert ? decor[2].cost : 0);
  if (s.coins < cost) return "Not enough gold for this tree";
  pay(s, -cost, "Tree planting");
  setPlot(s, i, {
    building: id,
    fruit: now + tree.first * 1000,
    watered: watered(s, i) || calendar(s, now).wet,
  });
  return "";
}
export function removeTree(s, i, confirmed = false) {
  if (!confirmed || !treeFor(s.plots[i])) return false;
  setPlot(s, i, null);
  return true;
}
export function tend(s, i, tool, seed, now = gameNow()) {
  if (!count(i) || i >= SIZE * SIZE || reserved(i)) return "Choose a farm tile";
  if (!owned(s, i))
    return "Outside your fence. Upgrade the barn for more land.";
  if (i === s.mailbox) return "Move the mailbox first";
  const p = s.plots[i];
  if (tool === "water")
    return waterPlot(p, now, s, i)
      ? ""
      : "Choose dry crops or a growing fruit tree";
  if (tool === "harvest" && (treeFor(p) || p?.building === 15))
    return pickFruit(s, i, now) ? "" : "Fruit isn't ripe yet";
  if (p?.building !== undefined || p?.wing !== undefined)
    return "There’s a structure here";
  if (tool === "unplow") {
    if (!p || p.item !== undefined) return "Choose empty plowed land";
    if (p.id !== undefined) return "Harvest this crop first";
    setPlot(s, i, null);
    (s.restored ??= {})[i] = true;
    routesChanged(s);
    s.regrowth[i] = Math.max(s.regrowth[i] || 0, now + REGROW);
    return "";
  }
  if (p?.item !== undefined) return "Store the decoration in the barn first";
  if (tool === "plow") {
    if (wild(s, i)) return "Choose open grass";
    if (resource(s, i, now) >= 0) return blockedByObstacle(s, i);
    if (p !== null)
      return p.id === undefined ? "Already plowed" : "A crop is growing here";
    if (s.coins < PLOW_COST) return "Not enough gold to plow";
    pay(s, -PLOW_COST, "Plowing");
    if (s.restored) delete s.restored[i];
    setPlot(s, i, {}, true);
  } else if (tool === "plant") {
    if (!p) return "Plow this tile first";
    if (p.id !== undefined) return "Already planted";
    if (!crops[seed] || crops[seed].level > s.level || !s.seeds[seed])
      return "Choose an available seed";
    s.seeds[seed]--;
    edits.get(s)?.fields.add(i);
    s.plots[i] = planting(s, i, seed, now);
  } else if (tool === "harvest") {
    if (p?.id === undefined) return "Choose a ripe crop";
    if (p.dry) return "Water this crop to start growing";
    if (remaining(p, now)) return "Ready in " + remaining(p, now) + "s";
    edits.get(s)?.fields.add(i);
    s.valley.harvests = (s.valley.harvests || 0) + 1;
    s.produce[p.id] += watered(s, i, true) ? 2 : 1;
    s.plots[i] =
      pickings(p) > 1 ? planting(s, i, p.id, now, (p.picks || 0) + 1) : {};
  } else return "Choose a tool";
  return "";
}
export function trade(s, kind, id, q, now = gameNow()) {
  if (
    !count(q) ||
    !q ||
    !count(id) ||
    !["sell", "seeds", "materials", "items"].includes(kind)
  )
    return false;
  const item =
    kind === "materials"
      ? supplies[id]
      : kind === "items"
        ? decor[id]
        : crops[id];
  if (!item || (item.exclusive && kind !== "sell") || item.level > s.level)
    return false;
  if (kind === "sell") {
    if (q > s.produce[id]) return false;
    const revenue = price(s, item.price, id, now) * q;
    if (room(s, 2) < revenue) return false;
    pay(s, revenue, "Crop sales");
    sale(s, id, q, now, revenue);
    s.produce[id] -= q;
  } else {
    if (
      kind === "seeds" &&
      item.season !== undefined &&
      calendar(s, now).season !== item.season
    )
      return false;
    if (q * item.cost > s.coins || (kind === "materials" && q > room(s, id)))
      return false;
    pay(
      s,
      -q * item.cost,
      kind === "seeds"
        ? "Seeds"
        : kind === "materials"
          ? "Building materials"
          : "Decorations",
    );
    s[kind][id] += q;
  }
  return true;
}
export function affordable(s) {
  const next = upgrades[s.level];
  return (
    !!next &&
    s.barnUntil === undefined &&
    s.coins >= next.coins &&
    s.materials[0] >= next.wood &&
    s.materials[1] >= next.stone &&
    hasParts(s, next.parts)
  );
}
export function upgrade(s, now = gameNow()) {
  if (!affordable(s)) return false;
  const next = upgrades[s.level];
  pay(s, -next.coins, "Barn upgrades");
  s.materials[0] -= next.wood;
  s.materials[1] -= next.stone;
  takeParts(s, next.parts);
  // The saved game clock excludes time while closed.
  s.barnUntil = now + next.hours * 3600000;
  return true;
}
export function recovery(s) {
  return (
    s.coins < 4 &&
    !s.seeds.some(Boolean) &&
    !s.produce.some(Boolean) &&
    !s.plots.some((p) => p?.id !== undefined)
  );
}
export const decor = [
  { name: "Flower box", cost: 6 },
  { name: "Lantern", cost: 12 },
  { name: "Apple tree", cost: 18 },
  { name: "Star lantern", exclusive: true },
];
export function estate(s) {
  const size = 10 + s.level * 10;
  const start = (SIZE - size) / 2;
  return { u: start, v: start, size };
}
export function owned(s, i) {
  const { u, v, size } = estate(s);
  const x = i % SIZE,
    y = Math.floor(i / SIZE);
  return (
    Number.isInteger(i) && x >= u && x < u + size && y >= v && y < v + size
  );
}
export function place(s, i, item) {
  if (!owned(s, i) || reserved(i)) return "Choose land inside your fence";
  if (i === s.mailbox) return "Move the mailbox first";
  const p = s.plots[i];
  if (item === -1) {
    if (p?.item === undefined) return "Select a decoration to put away";
    s.items[p.item]++;
    setPlot(s, i, null);
  } else {
    if (p || wild(s, i)) return "Choose an empty grass tile";
    if (resource(s, i) >= 0) return blockedByObstacle(s, i);
    if (!count(item) || !s.items[item]) return "No more in storage";
    s.items[item]--;
    setPlot(s, i, { item });
  }
  return "";
}

// Keep old tile coordinates relative to the barn when expanding the world.
// Only widen complete pre-orchard inventories. Malformed saves still fail validation.
export function migrateOrchard(s) {
  if (
    s?.version !== 5 ||
    s.seeds?.length !== 11 ||
    s.produce?.length !== 11 ||
    s.valley?.stock?.length !== 13
  )
    return s;
  const pad = (a, n) => a.concat(Array(n - a.length).fill(0));
  const workers = Object.fromEntries(
    Object.entries(s.valley.workers).map(([k, w]) => [
      k,
      w.cargo?.length === 11 ? { ...w, cargo: pad(w.cargo, crops.length) } : w,
    ]),
  );
  const sales = s.valley.sales;
  const counts = { ...sales?.counts };
  for (let i = 20; i <= 22; i++)
    if (Object.hasOwn(counts, i)) {
      counts[i + 40] = counts[i];
      delete counts[i];
    }
  return {
    ...s,
    seeds: pad(s.seeds, crops.length),
    produce: pad(s.produce, crops.length),
    valley: {
      ...s.valley,
      ...(sales ? { sales: { ...sales, counts } } : {}),
      workers,
      stock: pad(s.valley.stock, products.length),
    },
  };
}
// Farms saved before the later crops arrived gain empty places for them.
function growCrops(s) {
  const grow = (a) =>
    Array.isArray(a) && a.length === EARLY_CROPS
      ? [...a, ...Array(crops.length - a.length).fill(0)]
      : a;
  const workers = Object.fromEntries(
    Object.entries(s.valley.workers ?? {}).map(([id, w]) => [
      id,
      w?.cargo ? { ...w, cargo: grow(w.cargo) } : w,
    ]),
  );
  return {
    ...s,
    seeds: grow(s.seeds),
    produce: grow(s.produce),
    valley: { ...s.valley, workers },
  };
}
function growInventory(s) {
  if (s?.version !== 5) return s;
  if (s.valley && s.seeds.length === EARLY_CROPS) return growCrops(s);
  if (s.valley && s.seeds.length > 6) return migrateOrchard(s);
  const pad = (a) =>
    a.length >= 5 && a.length < crops.length
      ? [...a, ...Array(crops.length - a.length).fill(0)]
      : a;
  return expand({ ...s, seeds: pad(s.seeds), produce: pad(s.produce) });
}
// Goods added after a farm was saved start empty. Wax used to be counted
// apart from the other goods.
const FIRST_STOCK = 18;
function growStock(s, v) {
  const pad = (list) => {
    if (!Array.isArray(list)) return;
    while (list.length >= FIRST_STOCK && list.length < products.length)
      list.push(0);
  };
  pad(v.stock);
  for (const w of Object.values(v.workers ?? {})) pad(w?.fruitCargo);
  if (count(s.wax) && Array.isArray(v.stock) && v.stock.length > WAX) {
    v.stock[WAX] += s.wax;
    delete s.wax;
  }
}
// Timed construction is stored on the building itself. Retire only old
// builder instructions, leaving paid projects, homes and experience intact.
export function migrateFarmData(s) {
  const v = s?.valley;
  if (!v) return s;
  growStock(s, v);
  if (Array.isArray(s.goods) && s.goods.length === 3)
    s.goods = [...s.goods, ...species.slice(3).map(() => 0)];
  // Old five-minute trip IDs could otherwise block trading for many farm days.
  if (s.merchant && !s.merchant.calendarTrips) {
    const m = s.merchant;
    if (m.stockVisit > 0 && Array.isArray(m.sold)) {
      m.stockVisit = 0;
      m.sold.fill(false);
    }
    if (v.premium > 0) delete v.premium;
    if (v.ivy > 0) delete v.ivy;
    m.calendarTrips = true;
  }
  if (Array.isArray(v.zones)) v.zones = v.zones.filter((z) => z?.kind !== 4);
  for (const id of [4, 9]) {
    const w = v.workers?.[id];
    if (!w || w.role !== undefined || !Array.isArray(w.queue)) continue;
    w.role = 0;
    w.queue = w.queue.filter(
      (j) => j?.action !== "Build" && j?.action !== "Upgrade",
    );
    for (const key of [
      "plans",
      "extraZones",
      "zone",
      "checkAt",
      "goal",
      "blocked",
      "retry",
    ])
      delete w[key];
    w.on = false;
    w.note = "Ready";
  }
  return s;
}
export function migrateSave(save) {
  return migrateFarmData(growInventory(migrateLegacy(save)));
}
function migrateLegacy(save) {
  if (save?.version === 4) return addLivestock(save);
  if (save?.version === 3) return addMerchant(save);
  if (save?.version === 2) return addHomestead(save);
  if (save?.version !== 1) return save;
  const oldSide = 50;
  if (
    !Array.isArray(save.plots) ||
    save.plots.length !== oldSide ** 2 ||
    save.level > 4
  )
    throw Error("Invalid legacy farm");
  const pad = (SIZE - oldSide) / 2;
  const plots = Array(SIZE ** 2).fill(null);
  save.plots.forEach((p, i) => {
    plots[index((i % oldSide) + pad, Math.floor(i / oldSide) + pad)] = p;
  });
  return addHomestead({ ...save, plots, version: 2 });
}

function addMerchant(s, now = gameNow()) {
  const extend = (bag, length) =>
    bag.length === length - 1 ? [...bag, 0] : bag;
  return addLivestock(
    {
      ...s,
      merchant: newVisit(now),
      seeds: extend(s.seeds, crops.length),
      produce: extend(s.produce, crops.length),
      items: extend(s.items, decor.length),
    },
    now,
  );
}
function addHomestead(s, now = gameNow()) {
  const preferred = index(barn.u - 1, barn.v + 2);
  const open = (i) => owned(s, i) && !reserved(i) && s.plots[i] === null;
  const mailbox = open(preferred)
    ? preferred
    : s.plots.findIndex((_, i) => open(i));
  return addMerchant(
    {
      ...s,
      mailbox,
      xp: 0,
      delivered: 0,
      orderDay: 0,
      regrowth: {},
      clearing: {},
      orders: [0, 1, 2].map((number) => ({ number, level: 1 })),
    },
    now,
  );
}
function validHomestead(s) {
  return (
    count(s.xp) &&
    count(s.delivered) &&
    optionalCount(s.orderDay) &&
    Array.isArray(s.orders) &&
    s.orders.length === 3 &&
    s.orders.every(
      (o, i) =>
        count(o?.number) &&
        o.number % 3 === i &&
        count(o.level) &&
        o.level >= 1 &&
        o.level <= s.level,
    ) &&
    (s.mailbox === -1 ||
      (owned(s, s.mailbox) &&
        !reserved(s.mailbox) &&
        s.plots[s.mailbox] === null)) &&
    s.regrowth &&
    typeof s.regrowth === "object" &&
    !Array.isArray(s.regrowth) &&
    Object.entries(s.regrowth).every(
      ([i, time]) => count(+i) && +i < SIZE * SIZE && count(time),
    )
  );
}
export function canPlace(s, i, now = gameNow()) {
  return (
    owned(s, i) &&
    !reserved(i) &&
    s.plots[i] === null &&
    !wild(s, i) &&
    resource(s, i, now) < 0
  );
}
export function moveMailbox(s, i) {
  if (owned(s, i) && resource(s, i) >= 0) return blockedByObstacle(s, i);
  if (!canPlace(s, i)) return "Choose open grass inside your fence";
  s.mailbox = i;
  return "";
}
function blockedByObstacle(s, i) {
  return s.clearing?.[i]
    ? "Clearing in progress"
    : "Clear the tree or rock first";
}

function validClearing(s) {
  const jobs = s.clearing;
  if (jobs === undefined) return true; // Older farms have no pending jobs.
  return (
    jobs !== null &&
    typeof jobs === "object" &&
    !Array.isArray(jobs) &&
    Object.entries(jobs).every(([key, finish]) => {
      const i = Number(key);
      return (
        key === String(i) &&
        owned(s, i) &&
        !reserved(i) &&
        count(finish) &&
        finish > 0 &&
        resource(s, i, finish) >= 0
      );
    })
  );
}

export function clearingPlan(s, sites, now = gameNow()) {
  const jobs = [],
    counts = [0, 0];
  let cost = 0;
  for (const i of new Set(sites)) {
    if (!owned(s, i) || reserved(i) || s.clearing?.[i]) continue;
    const id = resource(s, i, now);
    if (id < 0) continue;
    counts[id]++;
    cost += obstacles[id].cost;
    jobs.push({ i, id });
  }
  return { jobs, counts, cost };
}

export function startClearing(s, sites, now = gameNow()) {
  const plan = clearingPlan(s, sites, now);
  if (!plan.jobs.length || plan.cost > s.coins) return false;
  pay(s, -plan.cost, "Clearing trees and rocks");
  s.clearing ??= {};
  for (const { i, id } of plan.jobs)
    s.clearing[i] = now + obstacles[id].seconds * 1000;
  return true;
}

// A standing obstacle still costs time and gold. Protection activates on completion.
export function maintainLand(s, a, b, protect, now = gameNow()) {
  if (!tile(a) || !tile(b)) return 0;
  const kept = (s.kept ??= {});
  let changed = 0;
  const left = Math.min(a % SIZE, b % SIZE),
    right = Math.max(a % SIZE, b % SIZE);
  for (
    let y = Math.floor(Math.min(a, b) / SIZE);
    y <= Math.floor(Math.max(a, b) / SIZE);
    y++
  )
    for (let x = left; x <= right; x++) {
      const i = index(x, y);
      if (!owned(s, i) || reserved(i) || wild(s, i) || !!kept[i] === protect)
        continue;
      if (protect) kept[i] = resource(s, i, now) >= 0 ? 1 : 2;
      else {
        if (kept[i] === 2 && s.regrowth[i] !== undefined)
          s.regrowth[i] = now + REGROW;
        delete kept[i];
      }
      changed++;
    }
  if (changed) {
    mapChanged(s);
    routesChanged(s);
  }
  return changed;
}
// Both clearing and regrowth use farm time.
export function finishClearing(s, now = gameNow()) {
  const rewards = [0, 0];
  for (const [key, finish] of Object.entries(s.clearing ?? {})) {
    if (finish > now) continue;
    const i = Number(key),
      id = resource(s, i, finish);
    delete s.clearing[key];
    if (id < 0) continue;
    rewards[id] += obstacles[id].yield;
    credit(s, id, obstacles[id].yield);
    s.regrowth[i] = finish + REGROW;
    routesChanged(s);
    if (s.kept?.[i]) s.kept[i] = 2;
  }
  return rewards;
}
export function penStats(s, home, now = gameNow()) {
  const zone = yards(s).homes.get(home);
  if (!zone)
    return { count: s.animals.filter((a) => a.home === home).length, space: 0 };
  let space = 0;
  for (const i of zone)
    if (paths.includes(s.plots[i]?.building) || canPlace(s, i, now)) space++;
  const count = s.animals.filter((a) => zone.has(a.home ?? a.pasture)).length;
  return { count, space: Math.max(0, space - 1) };
}
export function settleHome(game, home, now) {
  const p = game.plots[home];
  let free = homeSpace(game, home);
  if (yards(game).homes.get(home)) {
    const { count, space } = penStats(game, home, now);
    free = Math.min(free, space - count);
  }
  for (const a of game.animals) {
    if (free <= 0) break;
    if (
      a.home === undefined &&
      a.pasture === undefined &&
      accepts(p.building, a.kind)
    ) {
      a.home = home;
      free--;
    }
  }
}
export function canBuild(s, id) {
  const b = buildings[id];
  return (
    !!b &&
    !treeFor({ building: id }) &&
    (b.level || 1) <= s.level &&
    (starterKit(s)[id] > 0 ||
      (s.materials[0] >= b.wood &&
        s.materials[1] >= b.stone &&
        hasParts(s, partsOf(id))))
  );
}
export function construct(s, i, id, rotated = false, now = gameNow()) {
  const plan = buildingPlan(s, i, id, rotated, now);
  if (plan.wings.length && (plan.error || plan.sites.length))
    return (
      (plan.error || "Obstacle") +
      " in the way. Clear the entire building site."
    );
  return placeAnchor(s, i, id, rotated, now, plan.wings);
}
// Prebuilt, tightly packed legacy demonstration maps keep their original lots.
export function placeAnchor(s, i, id, rotated = false, now = gameNow(), wings) {
  if (owned(s, i) && resource(s, i, now) >= 0) return blockedByObstacle(s, i);
  if (!canPlace(s, i, now) || i === s.mailbox)
    return "Choose open grass inside your fence";
  if (id === 57 && !nearWater(i))
    return "Place the river pump within two tiles of water";
  if (!count(id) || !canBuild(s, id)) return "Gather more materials first";
  const b = buildings[id];
  const kit = starterKit(s);
  const p = { building: id, rotated };
  if (id === STONE_MINE || id === IRON_MINE) p.nextStone = now + 60000;
  if ((id >= 45 && id <= 48) || id === 55) p.route = { target: 12, reserve: 0 };
  if (kit[id] > 0) {
    p.starter = true;
    kit[id]--;
  } else {
    s.materials[0] -= b.wood;
    s.materials[1] -= b.stone;
    if (partsOf(id).length) {
      takeParts(s, partsOf(id));
      p.parts = true;
    }
  }
  setPlot(s, i, p);
  occupyWings(s, i, wings);
  waterChanged(s, p);
  if (id === FENCE || shelter(id)) invalidateYards(s);
  if (shelter(id)) settleHome(s, i, now);
  return "";
}
export function canDismantle(s, i) {
  const p = s.plots[i];
  return (
    !!buildings[p?.building] &&
    !expedition(s, i) &&
    !treeFor(p) &&
    p.finish === undefined &&
    !p.until &&
    !p.queue?.length &&
    !p.listing &&
    !p.bin &&
    !p.order &&
    !p.feed &&
    (p.building !== COTTAGE ||
      !Object.values(s.valley.workers).some(
        (w) => w.home === i || w.pendingHome === i,
      ))
  );
}
export function dismantle(s, i) {
  if (!canDismantle(s, i)) return false;
  const p = s.plots[i],
    b = buildings[p.building];
  if (p.starter) starterKit(s)[p.building]++;
  else {
    credit(s, 0, b.wood);
    credit(s, 1, b.stone);
    giveParts(s, refundParts(p));
  }
  if (shelter(p.building))
    for (const a of s.animals) if (a.home === i) delete a.home;
  clearWings(s, i);
  setPlot(s, i, null);
  waterChanged(s, p);
  if (p.building === FENCE || shelter(p.building)) invalidateYards(s);
  return true;
}
export function runMill(s, i, now = gameNow()) {
  const p = s.plots[i];
  if (p?.building !== 3 || p.route || p.until || p.queue?.length) return false;
  if (p.finish !== undefined) {
    if (p.finish > now || room(s, 2) < MILL_GOLD) return false;
    pay(s, MILL_GOLD, "Mill income");
    delete p.finish;
  } else {
    if (s.produce[1] < 3) return false;
    s.produce[1] -= 3;
    p.finish = now + MILL_TIME;
  }
  return true;
}
