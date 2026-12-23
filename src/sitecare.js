import { recipes } from "./catalog.js";
import { condition, needsTuning, TUNE_COST, TUNE_LEVEL } from "./machines.js";
import { growStatus, growing, growthNeeds } from "./plans.js";
import { maxLevel } from "./footprints.js";
import { tractorStatus, reachOf } from "./tractor.js";
import { lineAt, beltServes } from "./conveyor.js";
import { BARN } from "./freight.js";
import { buildings } from "./land.js";
import { gameNow } from "./clock.js";
import { CONVEYOR, LAB, STATION, TRACTOR_SHED } from "./sites.js";
import { FUEL } from "./costs.js";
import { canGrow } from "./worksdesk.js";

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
  if (recipes[id] && s.level >= TUNE_LEVEL)
    html += row(
      "worker7",
      "Machine · " + condition(p),
      "Machines slow down with use but never stop. A mechanic tunes them for free.",
      b("Tune · " + TUNE_COST + " gold", "tuneSite:" + i, !needsTuning(s, p)),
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
  if (canGrow(p)) html += growth(s, i, b);
  return html;
}
function growth(s, i, b) {
  const p = s.plots[i],
    lv = p.rank || 1,
    top = maxLevel(p.building);
  const marks = [...new Set([lv + 1, lv + 5, 10, 20, 30])]
    .filter((n) => n > lv && n <= top)
    .sort((x, y) => x - y)
    .slice(0, 4);
  const wait = growing(s, i) && growStatus(s, i, gameNow());
  return (
    "<h2>Automatic upgrades</h2>" +
    (growing(s, i)
      ? "<p>Upgrading to level " + p.grow + (wait ? " · " + wait : "") + "</p>"
      : "<p>Choose a level and this building upgrades itself. Set how much gold to keep under Works, Plans.</p>") +
    group(
      marks
        .map((n) =>
          b("To Lv. " + n, "growSite:" + i + ":" + n, false, p.grow === n),
        )
        .join("") +
        (growing(s, i) ? b("Stop", "growSite:" + i + ":0") : "") +
        (growing(s, i) && growthNeeds(s, i).length
          ? b("Make parts", "makeGrow:" + i)
          : ""),
    )
  );
}
