// Every plant after the first eleven crops. Saves refer to plants by their
// place in these lists, so add new ones at the end.
// name, barn level, seconds, seed cost, price, bonus season, seconds to regrow
const first = [
  ["Potato", 1, 30, 5, 14, 2],
  ["Onion", 1, 40, 6, 18, 0],
  ["Cucumber", 2, 60, 16, 20, 1, 30],
  ["Lettuce", 2, 35, 8, 20, 0],
  ["Garlic", 3, 85, 14, 47, 3],
  ["Bell pepper", 3, 90, 23, 32, 1, 42],
  ["Rice", 4, 135, 24, 83, 2],
  ["Chili", 4, 115, 29, 44, 1, 55],
  ["Blueberry", 5, 145, 36, 59, 1, 65],
  ["Lavender", 5, 170, 32, 119, 0],
  ["Cotton", 6, 200, 39, 149, 2],
  ["Sugarcane", 6, 230, 45, 176, 3],
];
const later = [
  ["Radish", 1, 15, 3, 9, 0],
  ["Spinach", 1, 50, 7, 20, 3],
  ["Green beans", 2, 45, 14, 18, 1, 25],
  ["Cabbage", 2, 80, 13, 37, 3],
  ["Tulip", 2, 55, 10, 29, 0],
  ["Broccoli", 3, 95, 15, 52, 2],
  ["Watermelon", 3, 150, 26, 80, 1],
  ["Beetroot", 3, 60, 11, 38, 2],
  ["Zucchini", 4, 80, 28, 43, 1, 45],
  ["Cauliflower", 4, 140, 25, 87, 3],
  ["Raspberry", 5, 130, 35, 65, 1, 60],
  ["Cantaloupe", 5, 160, 30, 114, 1],
  ["Rose", 6, 140, 44, 82, 0, 70],
  ["Grapes", 6, 180, 50, 93, 2, 80],
  ["Pineapple", 7, 240, 52, 196, 1],
  ["Coffee", 8, 220, 70, 126, 3, 100],
  ["Dragon fruit", 9, 250, 80, 144, 1, 110],
];
export const RADISH = 23,
  SPINACH = 24,
  BEANS = 25,
  CABBAGE = 26,
  TULIP = 27,
  BROCCOLI = 28,
  WATERMELON = 29,
  BEETROOT = 30,
  ZUCCHINI = 31,
  CAULIFLOWER = 32,
  RASPBERRY = 33,
  CANTALOUPE = 34,
  ROSE = 35,
  GRAPES = 36,
  PINEAPPLE = 37,
  COFFEE = 38,
  DRAGON_FRUIT = 39;
export const fieldCrops = [...first, ...later].map(
  ([name, level, seconds, cost, price, bonus, regrow], i) => ({
    id: 11 + i,
    name,
    level,
    seconds,
    cost,
    price,
    bonus,
    regrow,
  }),
);
export const FIRST_CROPS = first.length;
// The number of crops farms had before the later ones arrived.
export const EARLY_CROPS = 11 + first.length;
// Market records number crops below 40, so the crop list ends here.
export const MAX_CROPS = 40;

const fruits = new Set([
  2,
  19,
  WATERMELON,
  RASPBERRY,
  CANTALOUPE,
  GRAPES,
  PINEAPPLE,
  DRAGON_FRUIT,
]);
const flowers = new Set([5, 20, TULIP, ROSE]);
const fields = new Set([1, 6, 17, 21, 22, COFFEE]);
export const cropGroups = ["Vegetables", "Fruits", "Field crops", "Flowers"];
export const cropGroup = (id) =>
  fruits.has(id) ? 1 : fields.has(id) ? 2 : flowers.has(id) ? 3 : 0;

// fruit, stock slot, barn level, sapling cost, seconds, price, bonus, color
const firstTrees = [
  ["Apple", 5, 2, 85, 300, 34, 2, "#e44432"],
  ["Lemon", 13, 2, 95, 330, 38, 3, "#ffdb32"],
  ["Peach", 14, 3, 115, 370, 48, 1, "#ff9468"],
  ["Cherry", 15, 4, 145, 405, 57, 0, "#ce1748"],
  ["Pear", 16, 5, 175, 440, 68, 2, "#c2de45"],
  ["Orange", 17, 6, 210, 480, 82, 3, "#ff891b"],
];
const laterTrees = [
  ["Plum", 32, 3, 125, 390, 52, 2, "#7b3fa0"],
  ["Apricot", 33, 4, 150, 420, 61, 1, "#ffab3d"],
  ["Fig", 34, 5, 185, 460, 72, 2, "#6a3f78"],
  ["Banana", 35, 6, 195, 400, 70, 1, "#ffd93b"],
  ["Olive", 36, 6, 230, 520, 90, 3, "#7f9438"],
  ["Mango", 37, 7, 265, 560, 108, 1, "#ff9d2e"],
  ["Avocado", 38, 7, 290, 600, 118, 0, "#4f7a34"],
  ["Almond", 39, 8, 320, 640, 134, 0, "#c98d4f"],
  ["Coconut", 40, 8, 350, 680, 146, 1, "#8a5a35"],
  ["Pomegranate", 41, 9, 390, 720, 165, 2, "#d3263f"],
];
// Stock slots of the goods made from the later plants.
export const OLIVE_OIL = 42,
  SALAD = 43,
  SOUP = 44,
  TART = 45,
  ROAST = 46,
  SCENTED = 47,
  PICKLES = 48,
  SMOOTHIE = 49,
  DRIED = 50;
const FIRST_TREE = 33,
  LATER_TREE = 83;
const grow =
  (from) =>
  ([fruit, product, level, cost, seconds, price, bonus, color], i) => ({
    building: from + i,
    name: fruit + " tree",
    fruit,
    product,
    level,
    cost,
    seconds,
    first: seconds + 300,
    price,
    bonus,
    color,
    description:
      "Water each cycle for an extra fruit every second watered harvest.",
  });
export const earlyTrees = firstTrees.map(grow(FIRST_TREE));
export const newTrees = laterTrees.map(grow(LATER_TREE));
export const trees = [...earlyTrees, ...newTrees];
const byBuilding = [];
for (const t of trees) byBuilding[t.building] = t;
const byProduct = new Map(trees.map((t) => [t.product, t]));
export const treeOf = (building) => byBuilding[building];
export const treeWith = (product) => byProduct.get(product);
