import { gameNow } from "./clock.js";
import { stockCode } from "./orchard.js";
export { stockCode } from "./orchard.js";
import * as plant from "./plantlist.js";
import { CONVEYOR } from "./sites.js";
export const extra = [
  ["Feed station", 1, 2, 0, "Stock wheat or feed for nearby animals."],
  [
    "Water trough",
    1,
    1,
    1,
    "Connect a pipe to supply drinking water automatically.",
  ],
  ["Water tank", 2, 2, 2, "Gravity supply of 8 L/min. Connect by pipe."],
  ["Channel", 2, 0, 1, "Connect a pipe to irrigate adjacent fields."],
  [
    "Sprinkler",
    2,
    2,
    2,
    "Waters a 7×7 area at level 1. Needs 4 L/min by pipe from a well, tank or pump. Supports schedules and smart watering.",
  ],
  ["Bakery", 3, 4, 2, "Bake bread with flour and eggs."],
  ["Dairy", 3, 3, 2, "Turn fresh milk into cheese."],
  ["Feed mill", 3, 2, 2, "Make nourishing feed from wheat and corn."],
  ["Preserves", 4, 3, 1, "Cook strawberries into jam."],
  [
    "Orchard",
    5,
    3,
    1,
    "First crop in 10 min, then every 5 min. Water for extra fruit.",
  ],
  ["Loom", 6, 4, 1, "Weave wool into fabric."],
  ["Sawmill", 3, 3, 3, "Saw timber into planks for bigger buildings."],
  ["Workshop", 6, 4, 4, "Craft building supplies for upgrades."],
  ["Roadside stall", 7, 5, 2, "Stock goods and watch visitors buy them."],
  [
    "Greenhouse",
    8,
    6,
    6,
    "Requires 4 kW and 6 L/min to irrigate and double nearby yields.",
  ],
  ["Dirt path", 1, 0, 0, "Warm, packed earth."],
  ["Gravel path", 1, 0, 1, "A fine pebble walkway."],
  ["Garden bench", 1, 2, 0, "A quiet spot under the trees."],
  ["Fountain", 2, 0, 3, "An animated stone fountain."],
  ["Streetlamp", 1, 1, 1, "Glows from dusk until dawn."],
  ["Flower garden", 1, 1, 0, "Blooms change with the seasons."],
  [
    "Worker cottage",
    4,
    5,
    3,
    "A home for one farmhand. Assign a worker or hire a resident here.",
  ],
  ["Flower arch", 2, 3, 1, "A rose-covered trellis that attracts visitors."],
  ["Picnic table", 1, 3, 0, "A place for a break and a bite to eat."],
  ["Garden statue", 2, 0, 4, "A carved stone rabbit for the garden."],
  ["Box hedge", 1, 1, 0, "A clipped hedge to mark a garden path."],
  ["Farm sign", 1, 1, 0, "A painted sign beside a lane."],
].map(([name, level, wood, stone, description]) => ({
  name,
  level,
  wood,
  stone,
  description,
}));
export const paths = [0, 21, 22, CONVEYOR];
export const products = [
  ["Flour", 75],
  ["Bread", 118],
  ["Cheese", 90],
  ["Feed", 26],
  ["Jam", 98],
  ["Apple", 34],
  ["Fabric", 112],
  ["Planks", 28],
  ["Building supplies", 65],
  ["River trout", 45],
  ["Golden egg", 36],
  ["Cream milk", 75],
  ["Fine wool", 94],
  ...plant.earlyTrees.slice(1).map((t) => [t.fruit, t.price]),
  // Slots are permanent. Add new goods at the end.
  ["Stone blocks", 34],
  ["Beams", 78],
  ["Masonry", 92],
  ["Iron ore", 14],
  ["Iron bars", 60],
  ["Glass", 52],
  ["Frames", 270],
  ["Machine parts", 230],
  ["Juice", 96],
  ["Smoked trout", 72],
  ["Farm dinner", 400],
  ["Candles", 56],
  ["Biofuel", 48],
  ["Beeswax", 18],
  ...plant.newTrees.map((t) => [t.fruit, t.price]),
  ["Olive oil", 128],
  ["Garden salad", 360],
  ["Vegetable soup", 310],
  ["Fruit tart", 262],
  ["Roasted coffee", 335],
  ["Scented candles", 138],
  ["Pickles", 108],
  ["Smoothie", 245],
  ["Dried fruit", 118],
].map(([name, price]) => ({ name, price }));
// Each ingredient points at its inventory bag, slot and amount.
export const recipes = {
  3: [0, 30, 1, [["produce", 1, 3]]],
  11: [
    1,
    40,
    1,
    [
      ["stock", 0, 1],
      ["goods", 0, 1],
    ],
  ],
  12: [2, 45, 1, [["goods", 1, 2]]],
  13: [
    3,
    18,
    3,
    [
      ["produce", 1, 1],
      ["produce", 6, 1],
    ],
  ],
  14: [4, 45, 1, [["produce", 2, 2]]],
  16: [6, 50, 1, [["goods", 2, 2]]],
  17: [7, 22, 1, [["materials", 0, 2]]],
  18: [
    8,
    35,
    1,
    [
      ["stock", 7, 1],
      ["materials", 1, 2],
    ],
  ],
  69: [18, 22, 1, [["materials", 1, 2]]],
  70: [19, 30, 1, [["stock", 7, 2]]],
  72: [
    22,
    35,
    1,
    [
      ["stock", 21, 2],
      ["materials", 0, 1],
    ],
  ],
  73: [23, 35, 1, [["materials", 1, 3]]],
  74: [
    25,
    50,
    1,
    [
      ["stock", 22, 2],
      ["stock", 23, 1],
    ],
  ],
  75: [26, 35, 1, [["stock", 5, 2]]],
  76: [
    27,
    45,
    2,
    [
      ["stock", 9, 2],
      ["materials", 0, 1],
    ],
  ],
  77: [29, 30, 1, [["stock", 31, 2]]],
  78: [
    28,
    60,
    1,
    [
      ["stock", 1, 1],
      ["stock", 2, 1],
      ["stock", 26, 1],
    ],
  ],
};
// A machine keeps its recipe until all queued batches finish or are refunded.
const crop = (id, n = 1) => ["produce", id, n];
const item = (id, n = 1) => ["stock", id, n];
const {
  OLIVE_OIL,
  SALAD,
  SOUP,
  TART,
  ROAST,
  SCENTED,
  PICKLES,
  SMOOTHIE,
  DRIED,
} = plant;
const FLOUR = 0,
  JAM = 4,
  JUICE = 26,
  BEESWAX = 31;
const [PLUM, APRICOT, FIG, BANANA, OLIVE, MANGO, AVOCADO, ALMOND, COCONUT] =
  plant.newTrees.map((t) => t.product);
const POMEGRANATE = plant.newTrees[plant.newTrees.length - 1].product;
export const alternatives = {
  11: [
    [
      "Raspberry tart",
      5,
      [TART, 50, 1, [item(FLOUR), crop(plant.RASPBERRY), item(PLUM)]],
    ],
    ["Almond tart", 8, [TART, 50, 1, [item(FLOUR), item(ALMOND)]]],
  ],
  76: [
    ["Roasted coffee", 8, [ROAST, 45, 1, [crop(plant.COFFEE, 2)]]],
    ["Dried figs", 5, [DRIED, 40, 1, [item(FIG)]]],
    ["Dried apricots", 5, [DRIED, 40, 1, [item(APRICOT)]]],
  ],
  77: [
    ["Rose candles", 6, [SCENTED, 35, 1, [item(BEESWAX), crop(plant.ROSE)]]],
    [
      "Tulip candles",
      6,
      [SCENTED, 35, 1, [item(BEESWAX), crop(plant.TULIP, 3)]],
    ],
  ],
  13: [
    ["Potato feed", 3, [3, 22, 3, [["produce", 11, 3]]]],
    ["Biofuel", 7, [30, 25, 2, [["produce", 6, 3]]]],
  ],
  69: [["Masonry", 5, [20, 32, 1, [["stock", 18, 2]]]]],
  70: [
    [
      "Frames",
      7,
      [
        24,
        45,
        1,
        [
          ["stock", 19, 2],
          ["stock", 22, 1],
        ],
      ],
    ],
  ],
  75: [
    ["Peach juice", 4, [26, 35, 1, [["stock", 14, 1]]]],
    ["Lemonade", 4, [26, 35, 1, [["stock", 13, 2]]]],
    ["Pear juice", 5, [26, 35, 1, [["stock", 16, 1]]]],
    ["Orange juice", 6, [26, 35, 1, [["stock", 17, 1]]]],
    ["Watermelon juice", 4, [JUICE, 30, 1, [crop(plant.WATERMELON)]]],
    ["Grape juice", 6, [JUICE, 45, 2, [crop(plant.GRAPES), item(5)]]],
    ["Pomegranate juice", 9, [JUICE, 45, 2, [item(POMEGRANATE)]]],
    ["Olive oil", 6, [OLIVE_OIL, 40, 1, [item(OLIVE)]]],
    [
      "Mango smoothie",
      7,
      [SMOOTHIE, 45, 1, [item(MANGO), crop(plant.RASPBERRY)]],
    ],
    ["Pineapple smoothie", 7, [SMOOTHIE, 45, 1, [crop(plant.PINEAPPLE)]]],
    ["Coconut smoothie", 8, [SMOOTHIE, 45, 1, [item(COCONUT), item(BANANA)]]],
    [
      "Dragon smoothie",
      9,
      [SMOOTHIE, 45, 1, [crop(plant.DRAGON_FRUIT), item(BANANA)]],
    ],
  ],
  78: [
    [
      "Fish supper",
      7,
      [
        28,
        60,
        1,
        [
          ["stock", 27, 2],
          ["stock", 1, 1],
          ["stock", 26, 1],
        ],
      ],
    ],
    [
      "Garden salad",
      7,
      [
        SALAD,
        50,
        1,
        [crop(plant.SPINACH, 3), crop(plant.BEETROOT, 2), item(OLIVE_OIL)],
      ],
    ],
    ["Avocado salad", 7, [SALAD, 50, 1, [item(AVOCADO, 2), crop(14, 2)]]],
    [
      "Fruit salad",
      7,
      [SALAD, 50, 1, [crop(plant.CANTALOUPE), crop(plant.GRAPES), crop(2, 2)]],
    ],
    [
      "Vegetable soup",
      7,
      [
        SOUP,
        55,
        1,
        [crop(plant.BROCCOLI, 2), crop(plant.CAULIFLOWER), crop(11, 2)],
      ],
    ],
    [
      "Bean soup",
      7,
      [
        SOUP,
        55,
        1,
        [crop(plant.BEANS, 4), crop(plant.ZUCCHINI, 2), crop(12, 2)],
      ],
    ],
  ],
  14: [
    ["Apple jam", 4, [4, 45, 1, [["stock", 5, 2]]]],
    [
      "Peach jam",
      4,
      [
        4,
        45,
        1,
        [
          ["stock", 14, 1],
          ["stock", 13, 1],
        ],
      ],
    ],
    [
      "Cherry jam",
      4,
      [
        4,
        50,
        1,
        [
          ["stock", 15, 1],
          ["produce", 2, 1],
        ],
      ],
    ],
    ["Blueberry jam", 5, [4, 40, 1, [["produce", 19, 1]]]],
    ["Pear jam", 5, [4, 45, 1, [["stock", 16, 1]]]],
    [
      "Marmalade",
      6,
      [
        4,
        60,
        3,
        [
          ["stock", 17, 1],
          ["produce", 22, 1],
        ],
      ],
    ],
    ["Plum jam", 4, [JAM, 45, 1, [item(PLUM)]]],
    ["Raspberry jam", 5, [JAM, 40, 1, [crop(plant.RASPBERRY)]]],
    [
      "Pickles",
      4,
      [PICKLES, 40, 1, [crop(plant.CABBAGE), crop(plant.RADISH, 3)]],
    ],
    ["Cucumber pickles", 4, [PICKLES, 40, 1, [crop(13, 4)]]],
  ],
  16: [["Cotton cloth", 6, [6, 60, 2, [["produce", 21, 1]]]]],
};
export function recipeFor(p) {
  return p?.variant
    ? alternatives[p.building]?.[p.variant - 1]?.[2]
    : recipes[p?.building];
}
// The recipe a building makes by default comes first.
export const recipeChoices = (id) =>
  recipes[id]
    ? [
        { variant: 0, level: 1, recipe: recipes[id] },
        ...(alternatives[id] ?? []).map(([name, level, recipe], n) => ({
          variant: n + 1,
          level,
          recipe,
          name,
        })),
      ]
    : [];
export const codeStock = (code) =>
  code >= 100 ? code - 80 : code >= 40 && code < 60 ? code - 40 : -1;
export function selectRecipe(s, i, n) {
  const p = s.plots[i];
  if (
    !ready(p) ||
    p.route ||
    p.queue?.length ||
    !Number.isInteger(n) ||
    !(n === 0 || alternatives[p.building]?.[n - 1]?.[1] <= s.level)
  )
    return false;
  if (n) p.variant = n;
  else delete p.variant;
  delete p.was;
  return true;
}
export const MAX_ORDERS = 10000;
export const COTTAGE = 27;
export const SEED_DEPOT = 39;
export const workerNames = [
  "Rowan",
  "Fern",
  "Flint",
  "Nell",
  "Bram",
  "Jun",
  "Willow",
  "Jasper",
  "Hazel",
  "Kit",
];
export const professions = [
  {
    name: "Farmer",
    cost: 75,
    tasks: ["Plow", "Plant", "Water", "Harvest", "Deliver", "Pick"],
  },
  { name: "Lumberjack", cost: 60, tasks: ["Chop"] },
  { name: "Miner", cost: 65, tasks: ["Mine"] },
  {
    name: "Rancher",
    cost: 75,
    tasks: ["Feed", "Collect", "Refill", "Breed", "Welcome", "Deliver"],
  },
  { name: "Hauler", cost: 60, tasks: ["Load", "Unload"] },
  { name: "Builder", cost: 80, tasks: ["Fetch", "Build"] },
  { name: "Crafter", cost: 90, level: 5, tasks: ["Craft"] },
  { name: "Mechanic", cost: 110, level: 7, tasks: ["Tune"] },
];
export const hireLevel = (role) => professions[role]?.level ?? 4;
// Original worker IDs are permanent save keys. New hires store their job separately.
const defaults = [0, 1, 2, 3, 0, 0, 1, 2, 3, 0];
export const workerType = (id, worker) => worker?.role ?? defaults[id];
export function candidate(s, role, home) {
  const { workers, village } = s.valley;
  const eligible = (id) =>
    !workers[id] && (home !== undefined || !village?.departed[id]);
  const ids = workerNames.map((_, id) => id).filter(eligible);
  return (
    ids.find(
      (id) =>
        village?.departed[id] && workerType(id, village.departed[id]) === role,
    ) ??
    ids.find((id) => defaults[id] === role && !village?.departed[id]) ??
    ids.find((id) => !village?.departed[id]) ??
    ids[0]
  );
}
export const levelOf = (w) => 1 + Math.min(4, Math.floor((w.xp || 0) / 10));
export const capacityOf = (w, s, now = gameNow()) =>
  (s?.valley.cartUntil > now ? 2 : 0) +
  (w.specialty === "porter" ? 4 : 0) +
  4 +
  2 * (w.pack || 0) +
  levelOf(w) -
  1;
export const buildTime = (id) =>
  id === undefined || plant.treeOf(id) || [0, 1, 9, 21, 22].includes(id)
    ? 0
    : id === CONVEYOR
      ? 0
      : (id >= 11 && id <= 20) || id >= 69
        ? 24
        : 12;
export const rank = (p) => p?.rank || 1;
export const ready = (p) => p?.building !== undefined && !p.until;
export function expand(s) {
  if (!s.valley)
    s.valley = {
      stock: products.map(() => 0),
      workers: {},
      pending: [],
      found: {},
      sound: false,
    };
  return s;
}
