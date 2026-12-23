import { products } from "./catalog.js";
import { maxLevel } from "./footprints.js";

// Workshop goods by their slot in valley.stock. Slots are permanent save keys.
export const PLANKS = 7,
  BLOCKS = 18,
  BEAMS = 19,
  MASONRY = 20,
  ORE = 21,
  BARS = 22,
  GLASS = 23,
  FRAMES = 24,
  PARTS = 25,
  JUICE = 26,
  SMOKED = 27,
  DINNER = 28,
  CANDLES = 29,
  FUEL = 30,
  WAX = 31;
// Materials of the four tiers, in the order a farm learns to make them.
export const refined = [
  PLANKS,
  BLOCKS,
  BEAMS,
  MASONRY,
  BARS,
  GLASS,
  FRAMES,
  PARTS,
];

// Later buildings need refined parts on top of their timber and stone.
const buildingParts = {
  15: [[PLANKS, 4]],
  16: [
    [PLANKS, 6],
    [BEAMS, 2],
  ],
  18: [
    [PLANKS, 6],
    [BLOCKS, 4],
  ],
  19: [
    [PLANKS, 8],
    [BEAMS, 3],
  ],
  20: [
    [BEAMS, 6],
    [GLASS, 8],
  ],
  47: [
    [PLANKS, 6],
    [BLOCKS, 4],
  ],
  55: [
    [PLANKS, 6],
    [BLOCKS, 4],
  ],
  63: [
    [PLANKS, 4],
    [BLOCKS, 4],
  ],
  70: [
    [PLANKS, 8],
    [BLOCKS, 4],
  ],
  71: [
    [PLANKS, 8],
    [BLOCKS, 6],
  ],
  72: [
    [PLANKS, 4],
    [BLOCKS, 12],
  ],
  73: [
    [PLANKS, 6],
    [BLOCKS, 10],
  ],
  74: [
    [BEAMS, 8],
    [MASONRY, 6],
    [BARS, 4],
  ],
  75: [[PLANKS, 4]],
  76: [
    [PLANKS, 4],
    [BLOCKS, 6],
  ],
  77: [
    [PLANKS, 6],
    [BLOCKS, 3],
  ],
  78: [
    [BEAMS, 8],
    [MASONRY, 6],
    [GLASS, 4],
  ],
  79: [
    [FRAMES, 4],
    [MASONRY, 10],
    [BARS, 6],
  ],
  80: [
    [FRAMES, 3],
    [MASONRY, 6],
    [GLASS, 6],
  ],
  81: [
    [BEAMS, 6],
    [MASONRY, 4],
    [PARTS, 2],
  ],
  82: [[BARS, 1]],
};
// Growing a building at levels 10, 20 and 30 uses one tier each.
const growthParts = {
  10: [
    [PLANKS, 8],
    [BLOCKS, 6],
  ],
  20: [
    [BEAMS, 8],
    [MASONRY, 6],
    [BARS, 4],
  ],
  30: [
    [FRAMES, 8],
    [MASONRY, 8],
    [PARTS, 6],
  ],
};
const none = [];
export const partsOf = (id) => buildingParts[id] ?? none;
// Buildings placed before refined costs existed never paid them, so they
// return only what they were built with.
export const refundParts = (p) => (p?.parts ? partsOf(p.building) : none);
export const improveParts = (p) =>
  maxLevel(p.building) === 30 ? (growthParts[(p.rank || 1) + 1] ?? none) : none;

export const lacking = (s, parts = none) =>
  parts
    .map(([n, q]) => [n, q - s.valley.stock[n]])
    .filter(([, short]) => short > 0);
export const hasParts = (s, parts = none) =>
  parts.every(([n, q]) => s.valley.stock[n] >= q);
export function takeParts(s, parts = none) {
  for (const [n, q] of parts) s.valley.stock[n] -= q;
}
export function giveParts(s, parts = none) {
  for (const [n, q] of parts) s.valley.stock[n] += q;
}
export function sumParts(lists) {
  const sum = new Map();
  for (const [n, q] of lists.flat()) sum.set(n, (sum.get(n) || 0) + q);
  return [...sum];
}
export const partNames = (parts = none) =>
  parts.map(([n, q]) => q + " " + products[n].name.toLowerCase());
export const costText = (wood, stone, parts) =>
  [wood && wood + " timber", stone && stone + " stone", ...partNames(parts)]
    .filter(Boolean)
    .join(" · ");
export const shortText = (s, wood, stone, parts) =>
  costText(
    Math.max(0, wood - s.materials[0]),
    Math.max(0, stone - s.materials[1]),
    lacking(s, parts),
  );
