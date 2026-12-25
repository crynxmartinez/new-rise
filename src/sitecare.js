import { recipes } from "./catalog.js";
import { condition, needsTuning, TUNE_COST } from "./machines.js";
import { tractorStatus, reachOf } from "./tractor.js";
import { lineAt, beltServes } from "./conveyor.js";
import { BARN } from "./freight.js";
import { buildings } from "./land.js";
import { gameNow } from "./clock.js";
import { CONVEYOR, LAB, STATION, TRACTOR_SHED } from "./sites.js";
import { FUEL } from "./costs.js";

const group = (html) => '<div class="choices">' + html + "</div>";
function tractor(s, i, b, row) {
  const p = s.plots[i],
    size = 2 * reachOf(p) + 1;
  return row(
    "building81",
    tractorStatus(s, i, gameNow()),
    "Harvests, replants and waters fields within " +
      size +
      " × " +
      size +
      " tiles. Runs on power, or on biofuel · " +
      s.valley.stock[FUEL] +
      " in barn",
    b(p.tractor?.off ? "Start" : "Park", "tractorSite:" + i, false, true),
  );
}
function belt(s, i, row) {
  const line = lineAt(s, i);
  if (!line) return "";
  const names = [...line.serves].map((j) =>
    j === BARN ? "Barn" : buildings[s.plots[j].building].name,
  );
  return row(
    "building82",
    names.length > 1 ? "Linked · " + names.join(", ") : "Not linked yet",
    names.length > 1
      ? "Turn on deliveries at each building. The conveyor then moves goods without a hauler."
      : "Lay conveyors side by side until they touch two buildings, or a building and the barn.",
  );
}
// Extra controls for one building: care, upkeep and automatic upgrades.
export function siteCare(s, i, b, row) {
  const p = s.plots[i],
    id = p.building;
  let html = "";
  if (id === TRACTOR_SHED) html += tractor(s, i, b, row);
  if (id === CONVEYOR) html += belt(s, i, row);
  if (id === STATION)
    html += group(b("Open contracts", "contracts", false, true));
  if (id === LAB)
    html += group(b("Open research", "townSite:office", false, true));
  if (recipes[id] && needsTuning(s, p))
    html += row(
      "worker7",
      "Machine · " + condition(p),
      "Tuning makes it 20% faster for a while. A mechanic does it for free.",
      b("Tune · " + TUNE_COST + " gold", "tuneSite:" + i),
    );
  if (p.route && beltServes(s, i))
    html += row(
      "building82",
      "Conveyor linked",
      "Goods move without a hauler.",
    );
  if (p.was !== undefined)
    html +=
      "<p>Working on an order. Its own recipe returns when the order is done.</p>";
  return html;
}
