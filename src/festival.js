import { calendar, seasons } from "./seasons.js";
import { crops } from "./farm.js";
import { products } from "./catalog.js";
import { species } from "./livestock.js";
import { credit } from "./reserves.js";
import { gameNow } from "./clock.js";

export const SEASON_DAYS = 3;
export const tiers = ["Ribbon", "Silver cup", "Gold cup"];
// Needs are [bag, slot, amount]. The first entry always suits a new farm.
export const festivals = [
  {
    name: "Blossom Fair",
    color: "#f29ab4",
    story: "Neighbors fill the lane with flowers and spring baskets.",
    entries: [
      ["Spring carrot basket", 1, [["produce", 0, 10]], 160],
      ["Painted egg display", 1, [["goods", 0, 10]], 260],
      ["Baker's table", 3, [["stock", 1, 8]], 1500],
    ],
  },
  {
    name: "Summer Farm Show",
    color: "#f2b632",
    story: "Judges visit from all over the valley.",
    entries: [
      ["Golden wheat sheaf", 1, [["produce", 1, 10]], 320],
      ["Fresh milk stand", 1, [["goods", 1, 8]], 420],
      ["Prize cheese board", 3, [["stock", 2, 8]], 1200],
    ],
  },
  {
    name: "Harvest Market",
    color: "#e0713a",
    story: "The biggest market of the year, stacked with the autumn harvest.",
    entries: [
      [
        "Mixed harvest cart",
        1,
        [
          ["produce", 0, 8],
          ["produce", 1, 8],
        ],
        380,
      ],
      ["Giant pumpkin row", 3, [["produce", 3, 10]], 1100],
      ["Jam maker's stall", 4, [["stock", 4, 8]], 1300],
    ],
  },
  {
    name: "Lantern Night",
    color: "#6fa8d8",
    story: "Lanterns glow in the snow and everyone shares something warm.",
    entries: [
      ["Straw lanterns", 1, [["produce", 1, 10]], 320],
      ["Warm wool bundle", 1, [["goods", 2, 6]], 400],
      ["Winter quilts", 6, [["stock", 6, 8]], 1500],
    ],
  },
].map((f) => ({
  ...f,
  entries: f.entries.map(([name, level, needs, prize]) => ({
    name,
    level,
    needs,
    prize,
  })),
}));

const bagOf = (s, bag) => (bag === "stock" ? s.valley.stock : s[bag]);
const names = {
  produce: (n) => crops[n].name,
  goods: (n) => species[n].product,
  stock: (n) => products[n].name,
};
export const needName = ([bag, n]) => names[bag](n);
export const needHave = (s, [bag, n]) => bagOf(s, bag)[n] || 0;

export const festivalDay = (day) => day % SEASON_DAYS === SEASON_DAYS - 1;
export function festivalAt(s, now = gameNow()) {
  const { day, season } = calendar(s, now);
  const step = day % SEASON_DAYS;
  return {
    ...festivals[season],
    season,
    seasonName: seasons[season],
    cycle: Math.floor(day / SEASON_DAYS),
    phase: ["announced", "open", "today"][step],
    daysLeft: SEASON_DAYS - 1 - step,
  };
}
const emptyRibbons = () => festivals.map(() => tiers.map(() => 0));
export const ribbonsOf = (s) => s.valley.festival?.ribbons ?? emptyRibbons();

export function enterFestival(s, choice, now = gameNow()) {
  const event = festivalAt(s, now),
    entry = event.entries[choice],
    record = s.valley.festival;
  if (!entry) return "Choose one of the festival entries";
  if (record?.entry !== undefined && record.cycle !== event.cycle)
    return "Collect your last festival prize first";
  if (record?.cycle === event.cycle) return "You already entered this festival";
  if (event.phase === "announced") return "Entries open tomorrow";
  if (s.level < entry.level) return "Needs barn level " + entry.level;
  const short = entry.needs.find((need) => needHave(s, need) < need[2]);
  if (short) return "You need " + short[2] + " " + needName(short);
  for (const [bag, n, amount] of entry.needs) bagOf(s, bag)[n] -= amount;
  s.valley.festival = {
    cycle: event.cycle,
    season: event.season,
    entry: choice,
    ribbons: ribbonsOf(s),
  };
  return "";
}
export function prizeReady(s, now = gameNow()) {
  const record = s.valley.festival;
  if (record?.entry === undefined) return false;
  const event = festivalAt(s, now);
  return event.cycle > record.cycle || event.phase === "today";
}
// The entry is cleared in the same step that pays, and its cycle stays on
// record, so neither a reload nor a new season can pay it twice.
export function claimPrize(s, now = gameNow()) {
  if (!prizeReady(s, now)) return 0;
  const { cycle, season, entry, ribbons } = s.valley.festival;
  const { prize } = festivals[season].entries[entry];
  s.valley.festival = {
    cycle,
    ribbons: ribbons.map((row, i) =>
      i === season ? row.map((n, k) => n + Number(k === entry)) : row,
    ),
  };
  credit(s, 2, prize, "Festival prizes");
  return prize;
}
const count = (n) => Number.isSafeInteger(n) && n >= 0;
export const validFestival = (f) =>
  f === undefined ||
  (!!f &&
    count(f.cycle) &&
    Array.isArray(f.ribbons) &&
    f.ribbons.length === festivals.length &&
    f.ribbons.every(
      (row) =>
        Array.isArray(row) && row.length === tiers.length && row.every(count),
    ) &&
    (f.entry === undefined
      ? f.season === undefined
      : !!festivals[f.season]?.entries[f.entry]));

function status(s, event, now) {
  if (prizeReady(s, now)) return "Your prize is ready to collect.";
  if (s.valley.festival?.cycle === event.cycle)
    return s.valley.festival.entry === undefined
      ? "Prize collected. See you next season."
      : "Entry accepted. Prizes are handed out tomorrow.";
  return {
    announced: "Entries open tomorrow. Choose what to prepare.",
    open: "Entries are open. Bring yours in early or on festival day.",
    today: "Today is the day. Enter one display before midnight.",
  }[event.phase];
}
export function festivalPage(s, b, portrait, now = gameNow()) {
  const event = festivalAt(s, now),
    entered = s.valley.festival?.cycle === event.cycle,
    ready = prizeReady(s, now);
  const icon = ([bag, n]) =>
    ({ produce: "seeds", goods: "goods", stock: "stock" })[bag] + n;
  const rows = event.entries.map((entry, i) => {
    const mine = entered && s.valley.festival.entry === i;
    const locked = s.level < entry.level;
    const short = entry.needs.some((need) => needHave(s, need) < need[2]);
    return (
      `<article class="objective ${mine ? "met" : ""}">` +
      portrait(icon(entry.needs[0])) +
      `<div><strong>${entry.name}</strong><small>` +
      entry.needs
        .map((need) => `${needName(need)} ${needHave(s, need)} / ${need[2]}`)
        .join(" · ") +
      `</small></div><b>${tiers[i]}<small>${entry.prize} gold</small></b>` +
      (mine
        ? "<b>✓ Entered</b>"
        : b(
            locked ? "Barn " + entry.level : "Enter",
            "enterFestival:" + i,
            entered || locked || short || event.phase === "announced",
          )) +
      "</article>"
    );
  });
  const won = ribbonsOf(s)
    .flat()
    .reduce((a, n) => a + n, 0);
  return {
    title: event.name,
    html:
      `<section class="chapter festival"><div><small>${event.seasonName} festival · ` +
      (event.daysLeft
        ? `in ${event.daysLeft} day${event.daysLeft > 1 ? "s" : ""}`
        : "today") +
      `</small><h2>${event.name}</h2></div><b>${won ? won + " won" : ""}</b><span>${event.story}</span></section>` +
      `<p>${status(s, event, now)}</p>` +
      rows.join("") +
      "<p>Enter one display each season. A prize you have earned waits until you collect it.</p>",
    foot: ready
      ? b("Collect prize", "claimPrize", false, true)
      : b("Collection", "collection"),
  };
}
