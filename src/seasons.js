import { inSeason } from "./orchard.js";
import { gameNow } from "./clock.js";
export const DAY = 30 * 60 * 1000;
export const seasons = ["Spring", "Summer", "Autumn", "Winter"];
export const unlocks = [
  "",
  "Husbandry · wells · grain mill · potato, onion, radish & spinach",
  "Underground utilities · wind generator · river pump · sprinklers · ducks · corn, cabbage, green beans & tulips · apple and lemon trees",
  "Sawmill · stonecutter · solar arrays · batteries · water towers · goats · dairy · bakery · feed mill · watermelon, broccoli & beetroot · peach and plum trees",
  "Contracts · juice press · rabbits · farmhands · zones · cottages · Seed Depot · preserves · rice, chili, zucchini & cauliflower · cherry and apricot trees",
  "Carpenter · iron mine · smelter · glassworks · smokehouse · builders and crafters · pigs · industrial sprinklers · managed orchards · fishing · blueberry, lavender, raspberry & cantaloupe · pear and fig trees",
  "Bees · candle maker · loom · workshop · cotton, sugarcane, roses & grapes · orange, banana and olive trees",
  "Machine shop · tractors · conveyors · mechanics · restaurant · horses · roadside stall · pineapple · mango and avocado trees",
  "Train station · research lab · greenhouse · rare livestock · coffee · almond and coconut trees",
  "Entire valley · dragon fruit · pomegranate trees",
];
export function calendar(s, now = gameNow()) {
  const elapsed = Math.max(0, now - s.merchant.start + (s.valley?.offset || 0)),
    day = Math.floor(elapsed / DAY);
  const hour = (8 + (24 * elapsed) / DAY) % 24;
  const season = Math.floor(day / 3) % 4;
  const forecast = ["Clear", "Breeze", "Rain", "Clouds", "Thunder", "Clear"];
  const slot = Math.floor(elapsed / (DAY / 6));
  const weather =
    hour >= 5 && hour < 7
      ? "Fog"
      : forecast[(slot + Math.floor(day / 2)) % forecast.length];
  return {
    day,
    hour,
    season,
    weather,
    wet: weather === "Rain" || weather === "Thunder",
    night: hour < 5.5 || hour >= 19.5,
    time:
      String(Math.floor(hour)).padStart(2, "0") +
      "∶" +
      String(Math.floor(hour * 60) % 60).padStart(2, "0"),
  };
}
export function price(s, base, id, now = gameNow()) {
  const { day, season } = calendar(s, now);
  const demand = (day * 3 + id * 7) % 5;
  const ratio = day === 0 ? 1 : [0.85, 1, 1.1, 1.25, 1.4][demand];
  const sold = s.valley?.sales;
  const glut =
    sold?.day === day
      ? Math.min(0.3, Math.floor((sold.counts[id] || 0) / 10) * 0.05)
      : 0;
  return Math.max(
    1,
    Math.round(base * (ratio - glut) * (inSeason(id, season) ? 1.15 : 1)),
  );
}
export function sale(s, id, qty, now = gameNow(), revenue) {
  if (!s.valley) return;
  const { day } = calendar(s, now);
  if (s.valley.sales?.day !== day) s.valley.sales = { day, counts: {} };
  const counts = s.valley.sales.counts;
  counts[id] = (counts[id] || 0) + qty;
  const book = s.valley.book;
  if (book?.day === day && Number.isFinite(revenue)) {
    const row = (book.sold[id] ??= { qty: 0, revenue: 0 });
    row.qty += qty;
    row.revenue += revenue;
  }
}
export const waterAt = (i) => {
  const x = i % 100,
    y = Math.floor(i / 100);
  if (i < 0 || i >= 10000) return false;
  return (
    (Math.abs(x - 29 - Math.round(3 * Math.sin(y / 6))) <= 1 &&
      ![22, 48, 49, 74].includes(y)) ||
    (x - 64) ** 2 / 12 + (y - 45) ** 2 / 7 <= 1 ||
    (x - 72) ** 2 / 25 + (y - 72) ** 2 / 12 <= 1
  );
};
export const bridgeAt = (i) =>
  [22, 48, 49, 74].includes(Math.floor(i / 100)) &&
  Math.abs(
    (i % 100) - 29 - Math.round(3 * Math.sin(Math.floor(i / 100) / 6)),
  ) <= 1;
export const sights = new Map([
  [4146, "Treasure chest"],
  [5648, "Old orchard"],
  [4660, "Fishing pier"],
  [6636, "Lost chest"],
  [7238, "Abandoned mill"],
  [3471, "Buried chest"],
  [5827, "River pier"],
]);
export const wildSite = (s, i) =>
  !s.plots[i] && i !== s.mailbox && sights.has(i) && !s.valley?.found[i];
export const wild = (s, i) => waterAt(i) || bridgeAt(i) || wildSite(s, i);
