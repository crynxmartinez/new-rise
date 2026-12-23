import { buildings } from "./land.js";
import { starterKit } from "./pastures.js";
import { costText, partsOf, shortText } from "./costs.js";
export function buildQuote(s, id, n = 1) {
  const free = Math.min(n, starterKit(s)[id] || 0);
  const wood = (n - free) * buildings[id].wood,
    stone = (n - free) * buildings[id].stone,
    parts = partsOf(id).map(([k, q]) => [k, q * (n - free)]);
  const cost =
    [free && free + " free", costText(wood, stone, parts)]
      .filter(Boolean)
      .join(" · ") || "Free";
  return { cost, short: !!shortText(s, wood, stone, parts) };
}
