import { products } from "./catalog.js";
import { schedule } from "./merchant.js";
import { pay } from "./ledger.js";
import {
  PLANKS,
  BLOCKS,
  BEAMS,
  MASONRY,
  BARS,
  GLASS,
  FRAMES,
  PARTS,
} from "./costs.js";

// A few refined parts on every visit, at a steep price, so a farm that lacks
// one workshop can always finish its next upgrade.
const MARKUP = 2.2;
const tiers = [
  [3, [PLANKS, BLOCKS], 4],
  [5, [BEAMS, MASONRY, BARS, GLASS], 2],
  [7, [FRAMES, PARTS], 1],
];
export function importOffers(s, visit) {
  const got = s.valley.imports?.visit === visit ? s.valley.imports.got : [];
  const open = tiers.filter(([level]) => level <= s.level).slice(-2);
  return open
    .flatMap(([, goods, qty], tier) =>
      // The newest tier is always on the cart. Older goods take turns.
      tier === open.length - 1 && goods.length < 3
        ? goods.map((n) => [n, qty])
        : [0, 1].map((k) => [goods[(visit + k) % goods.length], qty]),
    )
    .map(([n, qty]) => ({
      n,
      qty,
      cost: Math.ceil(products[n].price * qty * MARKUP),
      sold: got.includes(n),
    }));
}
export function buyImport(s, visit, n, now) {
  const trip = schedule(s, now);
  if (trip.status !== "parked" || trip.visit !== visit) return false;
  const offer = importOffers(s, visit).find((o) => o.n === n);
  if (!offer || offer.sold || s.coins < offer.cost) return false;
  const got = s.valley.imports?.visit === visit ? s.valley.imports.got : [];
  pay(s, -offer.cost, "Traveling shop");
  s.valley.stock[n] += offer.qty;
  s.valley.imports = { visit, got: [...got, n] };
  return true;
}
export const validImports = (i) =>
  i === undefined ||
  (Number.isSafeInteger(i?.visit) &&
    i.visit >= 0 &&
    Array.isArray(i.got) &&
    i.got.length <= 8 &&
    i.got.every((n) => !!products[n]));
