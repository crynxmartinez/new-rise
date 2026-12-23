import { maxLevel } from "./footprints.js";
import { penStats } from "./farm.js";
import {
  workerNames,
  workerType,
  professions,
  hireLevel,
  candidate,
  COTTAGE,
} from "./catalog.js";
import { yards, yardGates, accepts, homeCapacity } from "./pastures.js";
import { animalName, species } from "./livestock.js";
import { clockText } from "./merchant.js";

export function needsBed(worker) {
  return (
    !!worker &&
    !worker.leaving &&
    !worker.temporary &&
    worker.home === undefined &&
    worker.pendingHome === undefined
  );
}

function card(icon, name, detail, action) {
  return `<article class="resident"><canvas data-icon="${icon}"></canvas><div><b>${name}</b><small>${detail}</small></div>${action}</article>`;
}

export function hireOptions(s, home, b, cmd) {
  const hands = Object.entries(s.valley.workers);
  if (hands.length >= workerNames.length)
    return (
      "<p>All " +
      workerNames.length +
      " workers are hired. Change a job under Skills &amp; home.</p>"
    );
  if (candidate(s, 0, home) === undefined)
    return "<p>Returning workers need a vacant cottage first.</p>";
  return (
    '<div class="residents">' +
    professions
      .map(({ name, cost, tasks }, type) => {
        const count = hands.filter(
          ([id, w]) => workerType(id, w) === type,
        ).length;
        const next = candidate(s, type, home);
        const label =
          s.level < hireLevel(type) && hireLevel(type) > 4
            ? "Barn Lv. " + hireLevel(type)
            : s.valley.village?.departed[next]
              ? "Rehire " + workerNames[next]
              : "Hire";
        return card(
          "worker" + type,
          name + " · " + count + " hired",
          tasks.join(" · "),
          b(
            label + " · " + cost,
            cmd + ":" + type,
            s.level < hireLevel(type) || s.coins < cost,
            true,
          ),
        );
      })
      .join("") +
    "</div>"
  );
}
function cottage(s, i, page, b) {
  const workers = s.valley.workers;
  const resident = Object.keys(workers).find(
    (k) => workers[k].home === i || workers[k].pendingHome === i,
  );
  const candidates = Object.keys(workers).filter((k) => needsBed(workers[k]));
  const tabs = [
    [
      "residents",
      resident !== undefined
        ? "Resident"
        : "Needs housing · " + candidates.length,
    ],
  ];
  let content;
  if (resident !== undefined) {
    const w = workers[resident],
      name = workerNames[resident],
      role = professions[workerType(resident, w)].name;
    const job =
      w.note === "Sleeping"
        ? "Sleeping inside"
        : w.queue[0]?.action || w.note || "Off duty";
    content =
      `<div class="residence-summary"><b>Occupied · 1 of 1</b><strong>Comfort ${s.plots[i].rank || 1} / 4</strong></div>` +
      card(
        "worker" + workerType(resident, w),
        name + " · " + role,
        job,
        b("Tasks", "worker:" + resident, false, true),
      ) +
      '<div class="choices">' +
      b("Move out", "moveOut:" + resident) +
      "</div>";
  } else {
    tabs.push(["hire", "Hire"]);
    const hiring = page === "hire";
    content = `<div class="residence-summary"><b>1 vacant bed</b><strong>${s.coins.toLocaleString()} gold</strong></div>`;
    if (hiring) content += hireOptions(s, i, b, "resident");
    else if (!candidates.length)
      content +=
        "<p>No workers need a bed. Hire someone to live here or leave the cottage vacant.</p>";
    else
      content +=
        '<div class="residents">' +
        candidates
          .map((k) => {
            const type = workerType(k, workers[k]);
            return card(
              "worker" + type,
              workerNames[k],
              professions[type].name,
              b("Move in", "moveIn:" + k, false, true),
            );
          })
          .join("") +
        "</div>";
  }
  return { tabs, content };
}

export function tickShelter(s, i, dialog, now) {
  const basket = dialog.querySelector('[data-do="basket"]');
  if (!basket) return;
  let count = 0;
  for (const [id, a] of s.animals.entries()) {
    if (a.home !== i) continue;
    const product = species[a.kind].product,
      sec = Math.max(0, Math.ceil((a.ready - now) / 1000));
    if (!sec) count++;
    const label = dialog.querySelector("#yieldAt" + id);
    if (label)
      label.textContent = product + " · " + (sec ? clockText(sec) : "Ready");
  }
  basket.disabled = count === 0;
  basket.textContent = "Collect all · " + count;
}

function shelterPanel(s, i, b) {
  const p = s.plots[i],
    closed = yards(s).homes.get(i);
  const gates = yardGates(s, i);
  const gateOpen = gates.some((n) => s.plots[n].gate === "open");
  const gate = gates.length
    ? b(gateOpen ? "People only" : "Let animals out", "doors")
    : b("Build fence", "design:1");
  const residents = s.animals.filter((a) => a.home === i).length,
    slots = homeCapacity(p);
  const { count, space } = penStats(s, i);
  const crowded = closed && count >= space;
  const pending = s.animals.filter((a) => a.home === i && a.nest).length;
  const content = `<div class="residence-summary"><div><b>${closed ? "Fenced" : gateOpen ? "Gate open" : "Open range"} · ${residents} / ${slots} assigned</b><small>${count} / ${space} walking spaces · ${pending} pending</small><small>${(p.rank || 1) < maxLevel(p.building) ? "Upgrade for " + (slots + 2) + " beds. " : "Maximum beds. "}${crowded ? "Upgrades add beds only. Each clear grass or path tile inside the fence adds one walking space. One stays free. Build the outer fence first, then remove the inner rails." : closed ? (gates.length ? "People can walk through. Animals stay inside." : "Add a people-only gate to a rail for access.") : gateOpen ? "Close the gate to call animals home." : "Close the gaps in the fence to keep animals in."}</small></div>${gate}</div>
 <div class="choices">${b("Collect all · 0", "basket", true, true) + b("Ranch care", "ranch:" + i) + b("Find room", "herdDesk")}</div>
 <div class="residents">${s.animals
   .map((a, id) => {
     if (!accepts(p.building, a.kind)) return "";
     const here = a.home === i;
     const full =
       residents >= slots ||
       (crowded &&
         !yards(s)
           .homes.get(i)
           ?.has(a.home ?? a.pasture));
     return card(
       "pet" + (id < 5 ? id : 5 + a.kind),
       animalName(id, s),
       here
         ? '<span id="yieldAt' + id + '"></span>'
         : a.home === undefined
           ? "Free range"
           : "Other home",
       b(
         here ? "Release" : full ? "Full" : "Move in",
         "house:" + id,
         !here && full,
         !here,
       ),
     );
   })
   .join("")}</div>`;
  return { tabs: [["residents", "Animals"]], content };
}

export function residence(state, b) {
  const s = state.game,
    i = state.selected;
  const { tabs, content } =
    s.plots[i].building === COTTAGE
      ? cottage(s, i, state.residenceTab, b)
      : shelterPanel(s, i, b);
  tabs.push(["building", "Building & upgrades"]);
  const page = tabs.some(([id]) => id === state.residenceTab)
    ? state.residenceTab
    : "residents";
  return {
    html: content,
    building: page === "building",
    tabs: tabs.map(([id, label]) => ["residence:" + id, label, id === page]),
  };
}
