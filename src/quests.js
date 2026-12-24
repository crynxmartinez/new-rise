import { coversHome } from "./breeding.js";
import { credit } from "./reserves.js";
import { power, automated } from "./grid.js";
import { gameNow } from "./clock.js";
import { upgrades } from "./farm.js";
import { buildings } from "./land.js";
import { treeFor } from "./orchard.js";
import { treeOf } from "./plantlist.js";
import { yards } from "./pastures.js";
import { calendar, unlocks } from "./seasons.js";
import { recipes, workerType, products } from "./catalog.js";

const goal = (key, target, title, hint, icon, label, action) => ({
  key,
  target,
  title,
  hint,
  icon,
  label,
  action,
});
function build(id, hint, n = 1) {
  const tab =
    id === 17 || id === 18 || (id >= 69 && !treeOf(id))
      ? "guideBuild:" + id
      : [3, 11, 12, 13, 14, 16, 19].includes(id)
        ? "workshops"
        : [0, 1, 4, 5].includes(id)
          ? "construct"
          : "facilities";
  return goal(
    "site" + id,
    n,
    n > 1
      ? "Build " + n + " worker cottages"
      : "Build a " + buildings[id].name.toLowerCase(),
    hint,
    "building" + id,
    "Build",
    tab,
  );
}
const field = (n) =>
  goal(
    "field",
    n,
    "Expand the fields",
    "Plow open grass. Planted and empty soil both count.",
    "plow",
    "Plow",
    "questPlow",
  );
const paths = (n) =>
  goal(
    "paths",
    n,
    "Lay paths across the farm",
    "Stone, gravel and dirt all count. Connect the barn to your workshops.",
    "building0",
    "Paths",
    "garden",
  );
const trees = (n) =>
  goal(
    "trees",
    n,
    "Plant fruit trees",
    "Choose saplings from Plant. Decorative trees do not bear fruit.",
    "sapling33",
    "Trees",
    "saplings",
  );
const yardsGoal = (n) =>
  goal(
    "fenced",
    n,
    "Enclose animal homes",
    "Surround each shelter with rails and close its gates.",
    "building1",
    "Fence",
    "construct",
  );
const animals = (n) =>
  goal(
    "housed",
    n,
    "House " + n + " animals",
    "Counts assigned animals. Empty beds do not count. Assign residents in a coop or pen.",
    "pet2",
    "Homes",
    "directory",
  );
const workers = (n) =>
  goal(
    "workers",
    n,
    "House your farmhands",
    "Build cottages and move in hired workers.",
    "worker0",
    "Housing",
    "housing",
  );
const zones = (n) =>
  goal(
    "zones",
    n,
    "Assign work zones",
    "Draw separate zones and give each to a worker.",
    "plant",
    "Zones",
    "zones",
  );
const auto = (n) =>
  goal(
    "auto",
    n,
    "Automate production",
    "Open a production building and set its automatic stock target.",
    "building3",
    "Machines",
    "directory",
  );
const young = (n) =>
  goal(
    "young",
    n,
    "Welcome farm-born animals",
    "Pair two adults in a fenced home, then welcome their offspring.",
    "pet0",
    "Breed",
    "nursery",
  );
const ranks = (n) =>
  goal(
    "ranks",
    n,
    "Upgrade buildings",
    "Raise individual buildings to level 2 or higher.",
    "building18",
    "Manage",
    "directory",
  );
const garden = (n) =>
  goal(
    "garden",
    n,
    "Decorate the farm",
    "Place decorations or build garden furniture and lights.",
    "building25",
    "Garden",
    "garden",
  );

const utility = (key, title, hint, id, n = 1) =>
  goal(key, n, title, hint, "building" + id, "Utilities", "utilities");
export const chapters = [
  null,
  [
    "First furrows",
    field(16),
    goal(
      "harvest",
      4,
      "Harvest your first crops",
      "Water new seeds first. Drag Harvest over ripe crops.",
      "harvest",
      "Harvest",
      "questHarvest",
    ),
    build(4, "Choose 5×5 yard to place the starter coop with rails."),
  ],
  [
    "A place for the herd",
    utility(
      "pump",
      "Power a river pump",
      "Build a wind generator anywhere and a river pump within two tiles of water. Drag a cable between their center dots and confirm.",
      57,
    ),
    utility(
      "spray",
      "Supply a sprinkler",
      "Build a sprinkler. Drag a main from the powered pump to its center. Small pipes reach eight tiles.",
      10,
    ),
    build(5, "Choose 5×5 yard to house cows and sheep together."),
    yardsGoal(2),
    animals(5),
    trees(3),
  ],
  [
    "From grain to bread",
    utility(
      "oven",
      "Connect a bakery",
      "Supply the bakery with both a cable and a water pipe to automate bread.",
      11,
    ),
    utility(
      "battery",
      "Store spare power",
      "Wire a battery into a circuit that generates more power than it uses.",
      54,
    ),
    field(30),
    build(3, "Mill wheat into flour."),
    build(11, "Turn flour and eggs into bread."),
    build(12, "Use milk to make cheese."),
    build(17, "Saw planks. The next barn needs them."),
    build(69, "Cut blocks. The next barn needs them."),
    young(1),
  ],
  [
    "A helping hand",
    utility(
      "homes",
      "Power the cottages",
      "Run cable under two worker cottages to improve rest.",
      27,
      2,
    ),
    utility(
      "tower",
      "Store emergency water",
      "Pipe surplus water into a water tower.",
      59,
    ),
    build(27, "One cottage per resident.", 2),
    workers(2),
    zones(2),
    build(39, "Keep seeds ready for replanting."),
    build(14, "Make preserves from strawberries."),
    auto(1),
  ],
  [
    "Orchard lanes",
    utility(
      "spray",
      "Irrigate the orchard",
      "Supply three sprinklers. Industrial sprinklers cover 11×11 tiles and need both water and power. Set hours under Inspect.",
      10,
      3,
    ),
    utility(
      "cold",
      "Power the cold store",
      "Wire a cold store to double its capacity.",
      47,
    ),
    trees(12),
    goal(
      "variety",
      4,
      "Grow different fruit varieties",
      "Plant four kinds of fruit trees.",
      "sapling35",
      "Trees",
      "saplings",
    ),
    goal(
      "orchard",
      1,
      "Staff an orchard zone",
      "Assign a farmer to an Orchard zone covering your trees.",
      "building15",
      "Zones",
      "zones",
    ),
    build(70, "Join planks into beams for the next barn."),
    paths(24),
    field(60),
    workers(3),
    garden(5),
  ],
  [
    "The makers’ yard",
    utility(
      "industry",
      "Power your workshops",
      "Connect three production buildings. Food processors also need water.",
      18,
      3,
    ),
    utility(
      "filter",
      "Filter your water",
      "Supply a treatment building with electricity and water.",
      61,
    ),
    build(16, "Weave wool at the loom."),
    build(77, "Pour the wax from your hives into candles."),
    build(18, "Turn materials into supplies."),
    workers(4),
    auto(3),
    ranks(3),
    animals(10),
    young(3),
  ],
  [
    "Market day",
    utility(
      "solar",
      "Wire a solar array",
      "Connect solar to a cable in daylight.",
      53,
    ),
    utility(
      "trough",
      "Fill two animal troughs",
      "Connect two troughs to a water main.",
      7,
      2,
    ),
    build(19, "Put farm products up for sale."),
    build(74, "Turn iron and glass into machine parts."),
    paths(48),
    garden(10),
    zones(4),
    workers(5),
    trees(20),
    field(100),
    auto(4),
    ranks(5),
  ],
  [
    "A thriving estate",
    utility(
      "glass",
      "Connect the greenhouse",
      "Supply electricity and water to double nearby crop yields.",
      20,
    ),
    utility(
      "industry",
      "Supply production",
      "Power five workshops. Connect food processors to water too.",
      18,
      5,
    ),
    build(20, "Add a greenhouse to your growing farm."),
    goal(
      "rare",
      1,
      "Welcome a rare animal",
      "Look for a starred animal in Add animals.",
      "pet1",
      "Animals",
      "adopt",
    ),
    young(5),
    animals(16),
    trees(30),
    workers(6),
    zones(6),
    auto(5),
    ranks(8),
    garden(15),
  ],
  [
    "Master of the valley",
    utility(
      "industry",
      "Supply the whole production line",
      "Keep seven workshops connected to their required utilities.",
      18,
      7,
    ),
    utility(
      "spray",
      "Automate irrigation",
      "Supply six active sprinklers.",
      10,
      6,
    ),
    field(200),
    paths(100),
    trees(50),
    garden(25),
    yardsGoal(5),
    animals(24),
    goal(
      "nurseries",
      3,
      "Automate three animal homes",
      "Fence three homes with residents. Set a breeding target, enable automatic welcoming and assign an active rancher to each.",
      "pet0",
      "Ranch care",
      "nursery",
    ),
    workers(8),
    zones(8),
    auto(7),
    ranks(12),
  ],
];

function counts(s) {
  const v = s.valley,
    staff = Object.values(v.workers).filter((w) => !w.leaving);
  const assigned = new Set(
    staff.flatMap((w) => [w.zone, ...(w.extraZones || [])]),
  );
  const active = (v.zones || []).filter((z) => assigned.has(z.id));
  const tally = {
    field: 0,
    paths: 0,
    trees: 0,
    garden: 0,
    auto: 0,
    ranks: 0,
    workers: staff.filter((w) => w.home !== undefined).length,
    zones: active.length,
    orchard: active.filter((z) => z.kind === 5).length,
    harvest: v.harvests || 0,
    housed: 0,
    young: 0,
    rare: 0,
    fenced: 0,
  };
  const g = power(s);
  const add = (key) => (tally[key] = (tally[key] || 0) + 1);
  for (const i of g.sites) {
    const p = s.plots[i],
      id = p.building;
    if (p.until) continue;
    if (id === 57 && g.lit.has(i)) add("pump");
    if (id === 54 && p.charge > 0) add("battery");
    if (id === 59 && p.volume > 0) add("tower");
    if (id === 53 && g.lit.has(i) && !calendar(s).night) add("solar");
    if (!automated(s, i)) continue;
    if (recipes[id]) add("industry");
    const key = {
      7: "trough",
      10: "spray",
      63: "spray",
      11: "oven",
      20: "glass",
      27: "homes",
      47: "cold",
      61: "filter",
    }[id];
    if (key && (id !== 61 || g.water.lit.has(i))) add(key);
  }
  for (const a of s.animals) {
    if (a.home !== undefined) tally.housed++;
    if (a.parents) tally.young++;
    if (a.rare) tally.rare++;
  }
  for (const [i, region] of yards(s).homes)
    if (region) {
      tally.fenced++;
      const plan = s.plots[i].ranch;
      if (
        s.level === 9 &&
        plan?.target &&
        plan.welcome &&
        s.animals.some((a) => a.home === i) &&
        Object.entries(v.workers).some(
          ([k, w]) =>
            w.on && !w.leaving && workerType(k, w) === 3 && coversHome(s, w, i),
        )
      )
        add("nurseries");
    }
  const varieties = new Set();
  for (const p of s.plots) {
    if (!p || p.wing !== undefined || (p.until && !p.upgrading)) continue;
    const id = p.building;
    if (id === undefined) {
      if (p.item !== undefined) tally.garden++;
      else tally.field++;
      continue;
    }
    tally["site" + id] = (tally["site" + id] || 0) + 1;
    if (id === 0 || id === 21 || id === 22) tally.paths++;
    if ((id >= 23 && id <= 26) || (id >= 28 && id <= 32)) tally.garden++;
    if (treeFor(p)) {
      tally.trees++;
      varieties.add(id);
    }
    if ((p.auto || p.route) && recipes[id]) tally.auto++;
    if (p.rank >= 2) tally.ranks++;
  }
  tally.variety = varieties.size;
  return tally;
}

// A completed milestone stays checked if a worker harvests or a player moves a building.
export function questProgress(s) {
  const [title, ...goals] = chapters[s.level];
  if (s.valley.quest?.level !== s.level)
    s.valley.quest = { level: s.level, done: [], claimed: false };
  const record = s.valley.quest;
  if (
    s.level === 9 &&
    record.done.includes("young") &&
    !record.done.includes("nurseries")
  )
    record.done[record.done.indexOf("young")] = "nurseries";
  const values = goals.every((g) => record.done.includes(g.key))
    ? {}
    : counts(s);
  const rows = goals.map((g) => {
    const value = values[g.key] || 0;
    if (value >= g.target && !record.done.includes(g.key))
      record.done.push(g.key);
    const done = record.done.includes(g.key);
    return { ...g, done, value: done ? g.target : value };
  });
  return {
    title,
    rows,
    completed: rows.filter((g) => g.done).length,
    reward: 25 * s.level,
    claimed: record.claimed,
  };
}

export function claimChapter(s) {
  const q = questProgress(s);
  if (q.claimed || q.completed !== q.rows.length) return 0;
  s.valley.quest.claimed = true;
  credit(s, 2, q.reward);
  return q.reward;
}

export function barnCountdown(s, now = gameNow()) {
  const seconds = Math.max(0, Math.ceil((s.barnUntil - now) / 1000));
  const pad = (n) => String(n).padStart(2, "0");
  return (
    Math.floor(seconds / 3600) +
    ":" +
    pad(Math.floor(seconds / 60) % 60) +
    ":" +
    pad(seconds % 60)
  );
}

export function barnProgress(s) {
  const duration = upgrades[s.level].hours * 3600000;
  const start = s.barnUntil - duration;
  const now = gameNow();
  return `<section class="barn-progress">
    <strong>Upgrading to level ${s.level + 1}</strong>
    <time data-barn-clock>${barnCountdown(s, now)}</time>
    <progress aria-label="Barn construction" data-began="${start}" data-endtime="${s.barnUntil}" value="${Math.max(0, (now - start) / duration)}"></progress>
    <small>Paid in full. Construction continues while minimized and pauses when you close the game.</small>
  </section>`;
}

import { instantBarn } from "./testing.js";
export function questPage(s, q, b, portrait) {
  const next = upgrades[s.level],
    complete = q.completed === q.rows.length;
  const parts = next
    ? [
        [s.coins, next.coins, "gold", "coin"],
        [s.materials[0], next.wood, "timber", "materials0"],
        [s.materials[1], next.stone, "stone", "materials1"],
        ...next.parts.map(([n, q]) => [
          s.valley.stock[n],
          q,
          products[n].name.toLowerCase(),
          "stock" + n,
        ]),
      ].filter(([, need]) => need)
    : [];
  const title = next
    ? "Barn " + s.level + " → " + (s.level + 1)
    : "Barn 9 · Final chapter";
  const html =
    '<section class="chapter"><div><small>' +
    title +
    "</small><h2>" +
    q.title +
    "</h2></div><b>" +
    q.completed +
    " / " +
    q.rows.length +
    '</b><progress aria-label="Chapter progress" value="' +
    q.completed +
    '" max="' +
    q.rows.length +
    '"></progress><span>' +
    (q.claimed
      ? "Chapter reward collected"
      : !next
        ? "Complete all goals to earn " + q.reward + " gold"
        : "Finish before the barn upgrade completes to earn " +
          q.reward +
          " gold") +
    "</span></section>" +
    (s.barnUntil
      ? barnProgress(s)
      : next
        ? '<div class="quest-cost">' +
          parts
            .map(
              ([have, need, label, icon]) =>
                '<span class="' +
                (have >= need ? "met" : "") +
                '">' +
                portrait(icon) +
                "<b>" +
                have +
                " / " +
                need +
                "</b>" +
                label +
                "</span>",
            )
            .join("") +
          "</div><p>Level " +
          (s.level + 1) +
          " unlocks " +
          unlocks[s.level + 1] +
          (instantBarn
            ? ". Instant construction for testing"
            : ". Construction takes " +
              next.hours +
              (next.hours === 1 ? " hour" : " hours")) +
          ". Quests are optional.</p>"
        : "<p>The entire valley is yours. Complete your final farm goals at your own pace.</p>") +
    (s.level === 1
      ? "<p>At Barn 2, build a generator and river pump. Open Utilities to lay underground cables and pipes.</p>"
      : "") +
    q.rows
      .map(
        (g) =>
          '<article class="objective ' +
          (g.done ? "met" : "") +
          '">' +
          portrait(g.icon) +
          "<div><strong>" +
          g.title +
          "</strong><small>" +
          g.hint +
          "</small></div><b>" +
          (g.done ? "✓ Done" : g.value + " / " + g.target) +
          "</b>" +
          (g.done ? "" : b(g.label, g.action)) +
          "</article>",
      )
      .join("");
  return {
    html,
    title: "Farm quests",
    foot:
      (next && !s.barnUntil
        ? b("Materials", s.level < 3 ? "materials" : "works")
        : "") +
      b("Breeding", "nursery") +
      (complete && !q.claimed
        ? b("Claim " + q.reward + " gold", "claimChapter", false, true)
        : next
          ? b("View upgrade", "upgrade", false, true)
          : b("Farm tools", "farmTools", false, true)),
  };
}
