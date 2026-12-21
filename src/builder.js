import { buildings } from "./land.js";
import { starterKit } from "./pastures.js";
export function buildQuote(s, id, n = 1) {
  const free = Math.min(n, starterKit(s)[id] || 0);
  const wood = (n - free) * buildings[id].wood,
    stone = (n - free) * buildings[id].stone;
  const cost =
    [
      free && free + " free",
      wood && wood + " timber",
      stone && stone + " stone",
    ]
      .filter(Boolean)
      .join(" · ") || "Free";
  return { cost, short: wood > s.materials[0] || stone > s.materials[1] };
}
