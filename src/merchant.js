import { pay } from "./ledger.js";
import { credit, room } from "./reserves.js";
import { gameNow } from "./clock.js";
import { paths } from "./catalog.js";
import { ground, tiles } from "./world.js";
import { DAY } from "./seasons.js";
export const ARRIVE = 12000,
  CLOSE = 192000,
  LEAVE = 204000;
export const SUNFLOWER = 5,
  STAR = 3;
const center = tiles / 2;
export function newVisit(now = gameNow()) {
  return {
    calendarTrips: true,
    start: now,
    stockVisit: 0,
    sold: [false, false, false],
  };
}
export function validVisit(m) {
  return (
    Number.isSafeInteger(m?.start) &&
    m.start >= 0 &&
    Number.isSafeInteger(m.stockVisit) &&
    m.stockVisit >= 0 &&
    Array.isArray(m.sold) &&
    m.sold.length === 3 &&
    m.sold.every((b) => typeof b === "boolean")
  );
}
// Derive each trip from the farm's saved origin and trip number. Looking up
// the next date takes constant time, even after a long pause or calendar skip.
function roll(start, n, salt) {
  let x = ((start >>> 0) ^ Math.imul(n, 0x9e3779b1) ^ salt) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}
export function tripInfo(game, visit) {
  const seed = game.merchant.start;
  const day = visit === 0 ? 0 : visit * 3 - (roll(seed, visit, 19) % 2);
  const hour = visit === 0 ? 8 : 8 + (roll(seed, visit, 44) % 8);
  // Each pair contains both merchants, with their order randomized.
  const ivy =
    visit > 0 &&
    (visit + roll(seed, Math.floor((visit - 1) / 2), 70)) % 2 === 0;
  return {
    visit,
    day,
    hour,
    ivy,
    arrival: day * DAY + ((hour - 8) * DAY) / 24,
  };
}
export function schedule(game, now = gameNow()) {
  const elapsed = Math.max(
    0,
    now - game.merchant.start + (game.valley?.offset || 0),
  );
  let clock = tripInfo(game, Math.floor((elapsed + DAY) / (DAY * 3)));
  if (elapsed >= clock.arrival + LEAVE) clock = tripInfo(game, clock.visit + 1);
  const phase = elapsed - clock.arrival;
  const [status, end] =
    phase < 0
      ? ["away", 0]
      : phase < ARRIVE
        ? ["arriving", ARRIVE]
        : phase < CLOSE
          ? ["parked", CLOSE]
          : ["leaving", LEAVE];
  return { ...clock, phase, status, seconds: Math.ceil((end - phase) / 1000) };
}
export function tripTime(clock) {
  return clock.status === "away"
    ? "Day " +
        (clock.day + 1) +
        " · " +
        String(clock.hour).padStart(2, "0") +
        ":00"
    : clockText(clock.seconds);
}
// Inventory IDs, amounts and prices are fixed for a trip, including after a reload.
const seedDeals = [
  ["Sunflower", "seeds", 5, 3, 48],
  ["Wheat", "seeds", 1, 15, 70],
  ["Carrot", "seeds", 0, 30, 75],
  ["Potato", "seeds", 11, 20, 65],
  ["Onion", "seeds", 12, 20, 75],
  ["Sunflower", "seeds", 5, 6, 80],
];
const crates = [
  ["Star lantern", "items", 3, 1, 65],
  ["Timber", "materials", 0, 10, 50],
  ["Building supplies", "stock", 8, 2, 55],
  ["Stone", "materials", 1, 10, 65],
  ["Animal feed", "stock", 3, 5, 45],
  ["Star lantern", "items", 3, 2, 90],
];
// Ivy brings upgrade supplies plus a different bonus on each return.
export function ivyChest(visit) {
  const extras = [
    { bag: "materials", id: 0, qty: 4, label: "4 timber" },
    { bag: "stock", id: 3, qty: 3, label: "3 animal feed" },
    { bag: "materials", id: 1, qty: 4, label: "4 stone" },
    { bag: "seeds", id: SUNFLOWER, qty: 3, label: "3 sunflower seeds" },
  ];
  return extras[Math.floor((visit - 1) / 2) % extras.length];
}
export function buyChest(s, visit, now = gameNow()) {
  const current = schedule(s, now);
  if (
    current.status !== "parked" ||
    !current.ivy ||
    current.visit !== visit ||
    s.valley.ivy === visit ||
    s.coins < 30
  )
    return false;
  const extra = ivyChest(visit);
  const bag = extra.bag === "stock" ? s.valley.stock : s[extra.bag];
  pay(s, -30, "Merchant chest");
  s.valley.stock[8]++;
  if (extra.bag === "materials") credit(s, extra.id, extra.qty);
  else bag[extra.id] += extra.qty;
  s.valley.ivy = visit;
  return true;
}
function deal(game, [label, bag, id, amount, price]) {
  const inventory = bag === "stock" ? game.valley.stock : game[bag];
  const description =
    bag === "seeds"
      ? amount + " seeds · Plant in your fields"
      : bag === "items"
        ? amount + " glowing garden " + (amount === 1 ? "lantern" : "lanterns")
        : id === 8
          ? "2 supplies · Pay for upgrades"
          : bag === "stock"
            ? "5 feed · Stock feeding stations"
            : amount + " units · Building materials";
  return {
    label,
    bag,
    id,
    amount,
    price,
    icon: bag + id,
    description,
    count: inventory[id],
    canTrade:
      game.coins >= price && (bag !== "materials" || room(game, id) >= amount),
  };
}
export function offers(game, now = gameNow()) {
  const { visit } = schedule(game, now);
  const wheat = visit % 2 === 1;
  const amount = 4 + (Math.floor(visit / 2) % 4);
  // Rotate the two shelves independently. A different offset on each farm
  // preserves the introductory stock and prevents consecutive repeats.
  function pick(list, salt) {
    if (!visit) return list[0];
    const cycle = list.length - 1;
    const offset = roll(game.merchant.start, 0, salt) % (cycle - 1);
    return list[1 + ((visit - 1 + offset) % cycle)];
  }
  const crop = wheat ? 1 : 0,
    contractGold = Math.ceil(((wheat ? 150 : 75) * amount) / 4);
  return [
    deal(game, pick(seedDeals, 56)),
    deal(game, pick(crates, 90)),
    {
      label: wheat ? "Wheat contract" : "Carrot contract",
      icon: "produce" + crop,
      description: "Supply " + amount + (wheat ? " wheat" : " carrots"),
      crop,
      amount,
      count: game.produce[crop],
      price: contractGold,
      canTrade: game.produce[crop] >= amount && room(game, 2) >= contractGold,
    },
  ].map((item, i) => ({
    ...item,
    sold: game.merchant.stockVisit === visit && game.merchant.sold[i],
  }));
}
export function barter(s, slot, visit, now = gameNow()) {
  const current = schedule(s, now);
  if (
    !Number.isInteger(slot) ||
    visit !== current.visit ||
    current.status !== "parked" ||
    visit < s.merchant.stockVisit
  )
    return false;
  const item = offers(s, now)[slot];
  if (!item || item.sold || !item.canTrade) return false;
  if (visit !== s.merchant.stockVisit) {
    s.merchant.stockVisit = visit;
    s.merchant.sold.fill(false);
  }
  if (item.crop !== undefined) {
    s.produce[item.crop] -= item.amount;
    pay(s, item.price, "Merchant contract");
  } else {
    pay(s, -item.price, "Merchant purchases");
    const bag = item.bag === "stock" ? s.valley.stock : s[item.bag];
    bag[item.id] += item.amount;
  }
  s.merchant.sold[slot] = true;
  return true;
}

// Pick a clear stopping place once per visit so editing the farm can't move the parked cart.
export function parkingRow(game) {
  let best = Infinity,
    row = center + 3;
  for (const v of [
    center + 3,
    center + 2,
    center + 4,
    center + 1,
    center + 5,
  ]) {
    let cost = 0;
    const mailboxRow = Math.floor(game.mailbox / tiles),
      mailboxCol = game.mailbox % tiles;
    if (
      Math.abs(mailboxRow - v) <= 1 &&
      mailboxCol >= center - 3 &&
      mailboxCol <= center + 2
    )
      cost += 15;
    for (let u = center - 11; u < center + 11; u++) {
      const i = v * tiles + u,
        p = game.plots[i];
      const obstruction =
        game.mailbox === i
          ? 10
          : paths.includes(p?.building)
            ? 0
            : p?.wing !== undefined ||
                p?.building !== undefined ||
                p?.item !== undefined
              ? 6
              : p
                ? 1
                : 0;
      cost += obstruction * (u >= center - 2 && u <= center + 1 ? 10 : 1);
    }
    if (cost < best) {
      best = cost;
      row = v;
    }
  }
  return row;
}
export function cartPosition(phase, row, route) {
  if (phase < 0 || phase >= LEAVE) return null;
  if (route?.length >= 2) return routedCart(phase, route);
  const moving = phase < ARRIVE || phase >= CLOSE;
  const progress =
    phase < ARRIVE
      ? phase / ARRIVE
      : phase < CLOSE
        ? 1
        : 1 + (phase - CLOSE) / (LEAVE - CLOSE);
  // Ease the last two seconds to a stop and take up speed again on departure.
  const fraction = Math.abs(progress - 1);
  const distance =
    (fraction < 0.18 ? (fraction * fraction) / 0.36 : fraction - 0.09) *
    Math.sign(progress - 1) *
    13;
  const u = center - 0.9 + distance;
  const v = row + 0.45;
  return {
    ...ground(u, v),
    u,
    v,
    moving,
    distance: distance * 53.23,
    phase,
  };
}
export function clockText(seconds) {
  return Math.floor(seconds / 60) + ":" + String(seconds % 60).padStart(2, "0");
}

// Interpolate along actual tile edges. The mule leads the cart around bends.
function onRoute(route, position) {
  const n = Math.min(route.length - 2, Math.max(0, Math.floor(position)));
  const a = route[n],
    b = route[n + 1],
    f = position - n;
  const u = (a % tiles) + 0.5 + ((b % tiles) - (a % tiles)) * f;
  const v =
    Math.floor(a / tiles) +
    0.5 +
    (Math.floor(b / tiles) - Math.floor(a / tiles)) * f;
  return { ...ground(u, v), u, v };
}
function routedCart(phase, route) {
  const departing = phase >= CLOSE,
    moving = phase < ARRIVE || departing;
  const t = departing
    ? (LEAVE - phase) / (LEAVE - CLOSE)
    : Math.min(1, phase / ARRIVE);
  const length = route.length - 1;
  const hitch = Math.min(1.85, length * 0.65);
  const amount = 1 - (1 - t) * (1 - t * 0.35);
  const position = -2 + (length - hitch + 2) * amount;
  const body = onRoute(route, position);
  const lead = onRoute(route, position + (departing ? -hitch : hitch));
  // Use both ground axes. Mirroring screen X alone leaves the wheels
  // across the road on an uphill trip.
  const span = Math.hypot(lead.u - body.u, lead.v - body.v);
  const heading = { u: (lead.u - body.u) / span, v: (lead.v - body.v) / span };
  const ahead = onRoute(route, position + (departing ? -1 : 1) * (hitch + 0.2));
  return {
    ...body,
    lead,
    heading,
    muleFace: ahead.x < lead.x ? -1 : 1,
    uphill: ahead.y < lead.y,
    face: lead.x < body.x ? -1 : 1,
    phase,
    moving,
    distance: (position - (length - hitch)) * 53.23 * (departing ? -1 : 1),
  };
}
