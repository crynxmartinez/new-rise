import {
  stores,
  balance,
  limits,
  stockNames,
  bonus,
  goldYield,
  expedition,
  room,
  goldJob,
  oreLimit,
} from "./reserves.js";
import { GOLD_MINE, STONE_MINE, IRON_MINE } from "./sites.js";
import { ORE } from "./costs.js";
import { workerNames } from "./catalog.js";
import { canMine } from "./tasks.js";
import { buildings } from "./land.js";

function stockRow(s, k, cap, b, row) {
  const n = balance(s, k),
    pct = Math.min(100, (n * 100) / cap);
  const label = n > cap ? " · Over limit" : n === cap ? " · Full" : "";
  const pending = s.pendingResources?.[k] || 0;
  return row(
    k === 2 ? "coin" : "materials" + k,
    stockNames[k] +
      " · " +
      n.toLocaleString() +
      " / " +
      cap.toLocaleString() +
      label,
    '<span class="supplyTrack" aria-hidden="true" style="--fill:' +
      pct +
      "%;--tone:" +
      (pct === 100 ? "#ff9b73" : k === 2 ? "#f8ca59" : "#8adaba") +
      '"></span>' +
      (pending ? pending.toLocaleString() + " waiting in the barn" : ""),
    b(
      "Build " + buildings[stores[k]].name.toLowerCase(),
      "guideBuild:" + stores[k],
    ),
  );
}
export function stockPanel(s, b, row) {
  const caps = limits(s);
  let html =
    "<h2>Farm capacity</h2>" +
    caps.map((cap, k) => stockRow(s, k, cap, b, row)).join("");
  if (caps.some((cap, k) => balance(s, k) >= cap))
    html +=
      "<p>Spend resources or expand storage to resume deposits. Your existing stock is safe.</p>";
  if (s.pendingResources?.some(Boolean))
    html += b(
      "Claim waiting resources",
      "collectOverflow",
      !s.pendingResources.some((v, k) => v && room(s, k)),
      true,
    );
  return html;
}
export function resourcePerk(id) {
  if (id === GOLD_MINE) return "Each upgrade adds 30 gold per trip.";
  if (id === STONE_MINE) return "Each upgrade adds 2 stone per minute.";
  if (id === IRON_MINE)
    return "Each upgrade adds 2 ore per minute and room for 20 more ore.";
  const k = stores.indexOf(id);
  return k < 0
    ? ""
    : "Each level adds room for " +
        bonus[k].toLocaleString() +
        " " +
        stockNames[k].toLowerCase() +
        ". Capacity stacks across buildings.";
}
export function resourceSite(s, i, b, row, clock) {
  const p = s.plots[i],
    id = p.building,
    k = stores.indexOf(id);
  if (k >= 0)
    return (
      "<h2>+" +
      (bonus[k] * (p.rank || 1)).toLocaleString() +
      " " +
      stockNames[k].toLowerCase() +
      " capacity</h2>" +
      stockRow(s, k, limits(s)[k], b, row) +
      b("View barn", "barn")
    );
  if (id === STONE_MINE)
    return (
      row(
        "materials1",
        2 * (p.rank || 1) + " stone per minute",
        room(s, 1)
          ? "Next deposit in " + clock(p.nextStone) + " · Automatic"
          : "Paused · Stone storage full",
        b("View barn", "barn"),
      ) + stockRow(s, 1, limits(s)[1], b, row)
    );
  if (id === IRON_MINE)
    return row(
      "stock" + ORE,
      2 * (p.rank || 1) + " iron ore per minute",
      s.valley.stock[ORE] < oreLimit(p)
        ? "Next deposit in " + clock(p.nextStone) + " · Automatic"
        : "Paused · The barn holds " + s.valley.stock[ORE] + " ore",
      b("View barn", "barn"),
    );
  if (id !== GOLD_MINE) return "";
  const active = expedition(s, i),
    full = room(s, 2) < goldYield(p);
  let html =
    row(
      "coin",
      goldYield(p) + " gold per trip",
      "15 seconds digging, plus the walk there and back. Gold arrives at the barn.",
      b("Workers", "crew"),
    ) + stockRow(s, 2, limits(s)[2], b, row);
  if (active) {
    const { k, w, job } = active;
    const status =
      w.queue[0] !== job
        ? "Queued"
        : job.blocked
          ? "Path blocked"
          : job.action === "Return gold"
            ? "Taking gold to the barn"
            : job.actAt
              ? "Digging · " + clock(job.actAt)
              : "Heading to the mine";
    return (
      html +
      row(
        "worker2",
        workerNames[k] + " · " + (job.repeat ? "Repeat trips" : "One trip"),
        status,
        job.repeat ? b("Stop after trip", "stopTrip") : "",
      )
    );
  }
  const miners = Object.entries(s.valley.workers).filter(
    ([key, w]) => !w.leaving && canMine(s, key),
  );
  if (!miners.length)
    return (
      html + "<p>Everyone is busy. Hire a worker, or stop someone’s task.</p>"
    );
  if (full)
    html += "<p>Make room for a full delivery before sending a miner.</p>";
  for (const [key, w] of miners) {
    const busy = w.queue.some(goldJob);
    html += row(
      "worker2",
      workerNames[key],
      busy
        ? "On another trip"
        : w.queue.some((j) => !j.auto)
          ? "Joins the work queue"
          : "Available",
      '<div class="choices">' +
        b("Send once", "mineTrip:" + key + ":once", busy || full, true) +
        b("Repeat trips", "mineTrip:" + key + ":repeat", busy || full) +
        "</div>",
    );
  }
  return (
    html +
    "<p>Repeat trips stop when there’s no space for another delivery.</p>"
  );
}
