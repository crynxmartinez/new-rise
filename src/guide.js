import { symbols, needsPipe } from "./utilityicons.js";
import { PUMP, FILTER, SHED } from "./sites.js";
import { crops } from "./farm.js";
import { trees } from "./orchard.js";
import { species } from "./livestock.js";
import { buildings } from "./land.js";
import { recipes, products, SEED_DEPOT } from "./catalog.js";
import { electric, flow } from "./grid.js";

// Both the guide and the Build tabs use the same catalog, including locked plans.
export const groups = {
  resources: [65, 64, 71, 66, 67, 68],
  utilityBuild: [52, 57, 10, 63, 8, 2, 60, 9, 7, 53, 54, 59, 61, 62, 56],
  makers: [17, 69, 70, 72, 73, 74, 82, 18, 80],
  workshops: [3, 11, 12, 13, 14, 75, 76, 77, 78, 16, 19, 79],
  construct: [4, 5, 1, 0, 2, 3, 40, 41, 42, 43, 44],
  facilities: [27, SEED_DEPOT, 6, 7, 2, 8, 9, 10, 63, 15, 20, 81],
  garden: [SHED, 21, 22, 23, 24, 25, 26, 28, 29, 30, 31, 32],
  villageBuild: Array.from({ length: 18 }, (_, n) => n + 45),
};
export const constructionTabs = [
  ["construct", "Farm"],
  ["facilities", "Fields"],
  ["makers", "Materials"],
  ["workshops", "Goods"],
  ["resources", "Resources"],
  ["garden", "Garden"],
  ["villageBuild", "Village"],
  ["utilityBuild", "Utilities"],
  ["directory", "My buildings"],
];
const routes = [
  [
    "seeds",
    "Buy seeds",
    "Market · Choose a crop and quantity",
    "seeds0",
    "carrot wheat vegetables plant planting",
  ],
  [
    "materials",
    "Get building materials",
    "Market · Buy timber and stone",
    "materials0",
    "wood rock lumber buy supplies",
  ],
  [
    "utilities",
    "Connect power & water",
    "Utilities · Drag cables and pipes between dots",
    "building52",
    "electricity wire underground mains irrigation valve switch pressure smart connect trace route districts daily usage battery upgrades",
  ],
  [
    "crew",
    "Hire a worker",
    "Workers · Hire someone, then choose their task",
    "worker0",
    "farmhands farmer miner rancher lumberjack hauler task jobs",
  ],
  [
    "directory",
    "Manage buildings",
    "Build · Find, move or upgrade a building",
    "building27",
    "dismantle remove house pen coop",
  ],
  [
    "quests",
    "What should I do next?",
    "Quests · Follow your goals",
    "barn",
    "goals guide missions progress level",
  ],
  [
    "construct",
    "Build on the farm",
    "Build · Homes, fences and roads",
    "building4",
    "chicken cows gate doorway",
  ],
  [
    "upgrade",
    "Expand the farm",
    "Barn · Check upgrade costs and unlocks",
    "barn",
    "land level up bigger tiles",
  ],
  [
    "barn",
    "Check storage",
    "Barn · See everything you own",
    "stock0",
    "inventory items produce",
  ],
  [
    "sell",
    "Sell goods",
    "Market · Trade produce and animal goods for gold",
    "sell",
    "money income",
  ],
  [
    "saplings",
    "Plant fruit trees",
    "Market · Pick a tree, then plant on grass",
    "sapling33",
    "orchard apple lemon peach",
  ],
  [
    "adopt",
    "Buy animals",
    "Market · Buy animals for your farm",
    "pet2",
    "adopt tame cattle sheep chicken",
  ],
  [
    "animals",
    "Care for animals",
    "Animals · Feed, pick up or collect",
    "pet0",
    "move eggs milk wool pet",
  ],
  [
    "nursery",
    "Breed animals",
    "Animals · Choose two animals to breed",
    "pet3",
    "breeding baby offspring genetics",
  ],
  [
    "housing",
    "House workers",
    "Workers · Match farmhands with cottages",
    "building27",
    "housing cottage resident homes shelter move in camping",
  ],
  [
    "zones",
    "Manage zones",
    "Workers · Assign a field or pasture routine",
    "plant",
    "zone farmer replant watering",
  ],
  [
    "automation",
    "Worker routines",
    "Farm tools · Review jobs and schedules",
    "worker1",
    "automation shifts pause",
  ],
  [
    "minimum",
    "Automatic seed orders",
    "Market · Set reserves for your crops",
    "building39",
    "restock depot minimum buy",
  ],
  [
    "workshops",
    "Make goods",
    "Build · Mills, bakery and workshops",
    "building3",
    "production craft recipes",
  ],
  [
    "mail",
    "Delivery orders",
    "Mailbox · Check requests and rewards",
    "mail",
    "tasks mail",
  ],
  [
    "landCare",
    "Prevent regrowth",
    "Build · Protect cleared land",
    "obstacle0",
    "rocks trees obstacles return",
  ],
  [
    "layouts",
    "Edit a whole area",
    "Farm tools · Move or copy a layout",
    "building1",
    "copy area move",
  ],
  [
    "shopping",
    "Shopping cart",
    "Farm tools · Buy several items together",
    "coin",
    "bulk order",
  ],
  [
    "accounts",
    "Check profits",
    "Farm tools · Review daily earnings",
    "coin",
    "profit report sales expenses",
  ],
  [
    "almanac",
    "Season and weather",
    "Today · Weather, festival and visitors",
    "building25",
    "journal festival calendar collection",
  ],
  [
    "settings",
    "Settings",
    "Sound, picture and farm backup",
    "building13",
    "export import backup fps clear view performance music graphics",
  ],
  [
    "autoSell",
    "Sell goods every night",
    "Barn · Choose what to sell and how much to keep",
    "sell",
    "automatic autosell excess surplus",
  ],
  [
    "farmTools",
    "Farm tools",
    "Works, trade, map, ledger and layouts",
    "building3",
    "explore contracts prices report",
  ],
  [
    "place",
    "Stored decorations",
    "Place what you put away",
    "place",
    "shed decor",
  ],
];
const tabs = Object.fromEntries(constructionTabs);
export function blueprintTab(id) {
  return Object.keys(groups).find((name) => groups[name].includes(id));
}
const plans = [...new Set(Object.values(groups).flat())].map((id) => {
  const b = buildings[id],
    recipe = recipes[id];
  return [
    "guideBuild:" + id,
    b.name,
    "Build → " + tabs[blueprintTab(id)],
    "building" + id,
    [
      b.description,
      recipe ? products[recipe[0]].name : "",
      id === 1 ? "gate doorway" : "",
      id === 27 ? "house housing" : "",
    ].join(" "),
  ];
});
const goods = [
  ...crops.map((c, i) => [
    "guideItem:seeds:" + i,
    c.name + " seeds",
    "Market → Seeds",
    "seeds" + i,
    "plant grow buy",
    c.level,
  ]),
  ...trees.map((t) => [
    "guideItem:saplings:" + t.building,
    t.name,
    "Market → Fruit trees",
    "sapling" + t.building,
    "plant orchard buy",
    t.level,
  ]),
  ...species.map((a, i) => [
    "guideItem:adopt:" + (i + 5),
    a.name,
    "Market → Animals",
    "pet" + (i + 5),
    a.product + " buy tame",
    a.level,
  ]),
];
function matches(row, words) {
  const text = [row[1], row[2], row[4]].join(" ").toLowerCase();
  return words.every((word) => text.includes(word));
}
export function destinations(query, level, portrait) {
  const words = query.split(/\s+/);
  const section = (title, rows) =>
    rows.length
      ? "<h2>" +
        title +
        '</h2><div class="guide-links">' +
        rows
          .map(([cmd, name, desc, icon, , required]) => {
            const need = cmd.startsWith("guideBuild:")
              ? buildings[+cmd.split(":")[1]].level
              : required;
            return (
              '<button data-do="' +
              cmd +
              '">' +
              portrait(icon) +
              "<span><b>" +
              name +
              "</b><small>" +
              desc +
              (need > level ? " · Barn Lv. " + need : "") +
              '</small></span><i aria-hidden="true">›</i></button>'
            );
          })
          .join("") +
        "</div>"
      : "";
  const actions = query
    ? routes.filter((r) => matches(r, words))
    : routes.slice(0, 6);
  const found = query ? plans.filter((r) => matches(r, words)) : [];
  const exact = found.filter((r) => r[1].toLowerCase().includes(query));
  const catalog =
    query.length > 1 ? goods.filter((row) => matches(row, words)) : [];
  return (
    section("Building plans", exact) +
    section("Seeds, trees & animals", catalog.slice(0, 6)) +
    section(query ? "Shortcuts" : "Common tasks", actions) +
    section(
      "Related plans",
      found.filter((r) => !exact.includes(r)),
    )
  );
}

const paths = {
  chart: "M3 3v18h18M8 16v-5m5 5V5m5 11V8",
  search: "M16 16l5 5 M18 10a8 8 0 1 1-16 0a8 8 0 1 1 16 0",
  back: "M20 12H4m7-7-7 7 7 7",
  pin: "M12 22S4 14 4 9a8 8 0 1 1 16 0c0 5-8 13-8 13M15 9a3 3 0 1 1-6 0a3 3 0 1 1 6 0",
  ...symbols,
  cable: "M3 6h3v5H3zM4.5 3v3M6 9h2v5a4 4 0 0 0 8 0V9h2M18 6h3v5h-3zM19.5 3v3",
  pipe: "M3 6h9a6 6 0 0 1 6 6v8h-5v-8a1 1 0 0 0-1-1H3ZM4 4v9m7 6h9",
  main: "M2 8h20v8H2ZM5 5v14m3-14v14m8-14v14m3-14v14",
  switch:
    "M7 6h10a6 6 0 1 1 0 12H7a6 6 0 0 1 0-12ZM10 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0",
  valve: "M2 9l20 10V9L2 19ZM12 14V5M7 5h10",
  guide: "M12 6Q8 3 2 4v15q6-1 10 2 4-3 10-2V4q-6-1-10 2v15",
  down: "m5 9 7 7 7-7",
  settings: "M3 7h6m4 0h8M3 17h10m4 0h4M9 4v6h4V4ZM13 14v6h4v-6Z",
  move: "M12 2v20M2 12h20M9 5l3-3 3 3M9 19l3 3 3-3M5 9l-3 3 3 3M19 9l3 3-3 3",
  upgrade: "M4 12l8-8 8 8M4 20l8-8 8 8",
  remove: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7M14 10v7",
  build: "m4 20 10-10m-2-5 4-3 6 6-3 4-2-2-2 2-5-5zM3 21l-1-1 9-10",
  check: "m4 12 5 5 11-11",
  time: "M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M12 6v6l4 2",
  paint: "m8 15 9-12q4-3 4 1L12 17M8 15c-5-1-3 5-6 6 8 1 10-1 10-4Z",
  battery: "M3 6h16v12H3zM22 10v4M7 10v4m4-4v4m4-4v4",
  box: "m3 7 9-5 9 5v10l-9 5-9-5Zm0 0 9 5 9-5m-9 5v10M8 4l9 5",
  right: "M3 12h18m-7-7 7 7-7 7",
  alert: "M12 3 2 21h20ZM12 10v4m0 3v.1",
};
export const mark = (key) =>
  '<svg aria-hidden="true" viewBox="0 0 24 24" class="sign ' +
  key +
  '" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" stroke-width="2"><path d="' +
  paths[key] +
  '"/></svg>';
const actionMarks = {
  jumpUpgrade: "upgrade",
  findWorker: "pin",
  findZone: "pin",
  shift: "move",
  remove: "remove",
  storeDecor: "box",
  paint: "paint",
  build: "upgrade",
  improve: "upgrade",
  previewUpgrade: "upgrade",
  upgrade: "upgrade",
  design: "build",
  yard: "build",
  finder: "search",
  locate: "pin",
  batch: "box",
  porch: "upgrade",
  confirmUpgrade: "check",
  startClear: "check",
  machine: "power",
  goTile: "pin",
  landCare: "check",
  demolish: "remove",
  relocate: "move",
  edit: "move",
  gather: "build",
};
export function actionMark(action) {
  const key = actionMarks[action.split(":")[0]];
  return key ? mark(key) : "";
}
const tabArt = {
  shopping: "seeds1",
  minimum: "building39",
  accounts: "coin",
  housing: "building27",
  favors: "mail",
  construct: "building4",
  facilities: "building10",
  workshops: "building3",
  makers: "building17",
  works: "stock19",
  holdups: "building70",
  plans: "worker5",
  contracts: "mail",
  garden: "building26",
  resources: "building65",
  villageBuild: "building49",
  utilityBuild: "building52",
  directory: "building27",
  barn: "barn",
  upgrade: "building3",
  sell: "sell",
  seeds: "seeds0",
  saplings: "sapling33",
  materials: "materials0",
  items: "place",
  animals: "pet0",
  adopt: "pet2",
  nursery: "goods0",
  quests: "mail",
  farmTools: "building3",
  almanac: "building25",
  crew: "worker0",
  hireWorker: "building27",
  autoSell: "coin",
  atlas: "building15",
  dispatch: "coin",
  plant: "plant",
  "residence:residents": "barn",
  "residence:hire": "worker0",
  "residence:building": "building2",
};
export function tabIcon(id, portrait) {
  return tabArt[id] ? portrait(tabArt[id]) : "";
}
export function connectionIssue(grid, id, i) {
  const issue = grid.faults.get(i);
  if (issue === "Missing cable" && needsPipe(id) && !grid.lines.w[i])
    return "Missing cable and pipe";
  return issue;
}
export function serviceNeeds(id, grid, i) {
  if (!electric[id] && !needsPipe(id)) return "";
  function chip(kind, label, supplied) {
    const status = !grid
      ? ""
      : grid.sleep.has(i)
        ? "Paused"
        : supplied
          ? "On"
          : "Off";
    return (
      '<span class="needChip ' +
      kind +
      '" data-status="' +
      status +
      '">' +
      mark(kind) +
      label +
      (status ? " · " + status : "") +
      "</span>"
    );
  }
  const power = electric[id]
    ? chip("power", electric[id] + " kW", grid?.lit.has(i))
    : "";
  const water = needsPipe(id)
    ? chip(
        "water",
        id === PUMP
          ? "Outlet"
          : id === FILTER
            ? "Water pipe"
            : flow[id] + " L/min",
        grid?.water.lit.has(i),
      )
    : "";
  return (
    '<span class="needs">' +
    (recipes[id] ? "Automation" : "Needs") +
    power +
    water +
    "</span>"
  );
}
