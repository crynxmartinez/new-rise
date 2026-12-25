import { needsBed } from "./residences.js";
import { hirePerson } from "./tasks.js";
import { GOLD_CHOICES, autoDefaults, switchUpgrades } from "./autopanel.js";
import {
  workerNames,
  workerType,
  professions,
  candidate,
  ready,
} from "./catalog.js";
import { crops, trade } from "./farm.js";
import { calendar, seasons } from "./seasons.js";
import {
  bounds,
  zones,
  zoneFor,
  label,
  assignZone,
  pause,
  setHome,
} from "./routines.js";
import { vacant } from "./village.js";
import { hireRole } from "./valley.js";

const images = [
  "seeds1",
  "obstacle0",
  "obstacle1",
  "pet2",
  "building11",
  "building15",
  "seeds0",
  "pet1",
  "pet0",
  "building11",
  "building19",
  "building27",
  "mail",
];
const group = (html) => '<div class="choices">' + html + "</div>";
const names = (s, z) =>
  Object.entries(s.valley.workers)
    .filter(([, w]) => w.zone === z.id || w.extraZones?.includes(z.id))
    .map(([k, w]) => workerNames[k] + (w.on ? "" : " (paused)"))
    .join(", ") || "Unassigned";
const growingZone = (z) => z && (z.kind === 0 || z.kind === 6);

function fieldSummary(s, z, b, width, height) {
  const c = crops[z.crop];
  const buy = (n) =>
    b(
      "Buy " + n + " · " + n * c.cost + "g",
      "fieldSeeds:" + n,
      s.coins < c.cost * n,
      n === 1,
    );
  const actions = c.exclusive
    ? "Traveling merchant only"
    : c.season !== undefined && calendar(s).season !== c.season
      ? "Sold in " + seasons[c.season]
      : buy(1) + b("Quantity…", "seedQuantity:" + z.crop, s.coins < c.cost);
  return `<div class="field-config">
 <div class="field-summary">
   <b>${width} × ${height} · ${width * height} tiles</b>
   <span>${zones[z.kind][3]}</span>
   <strong id="fieldGold">${s.coins.toLocaleString()} gold</strong>
 </div>
 <div class="field-crop">
   <canvas data-icon="seeds${z.crop}"></canvas>
   <div><b>${c.name}</b>
   <small><span id="fieldCount">${s.seeds[z.crop]} seeds</span> · ${c.seconds}s to grow</small></div>
   <div class="seed-orders">${actions}</div>
 </div>
 <div class="field-team">`;
}

function fieldOptions(s, z) {
  const choices = crops
    .map((c, i) => {
      if (c.level > s.level) return "";
      return `<button class="crop-option" aria-pressed="${i === z.crop}" data-do="cropFor:${i}">
     <canvas data-icon="produce${i}"></canvas>
     <span><b>${c.name}</b><small data-seeds="${i}">${s.seeds[i]} seeds</small></span>
   </button>`;
    })
    .join("");
  return `</div><h2>Choose a crop</h2>
 <div class="field-choices">${choices}</div></div>`;
}

// A farmer can use seeds while the player is choosing a crop or buying more.
export function refreshField(state, dialog) {
  const field = dialog.querySelector(".field-config");
  if (!field) return;
  const s = state.game,
    z = s.valley.zones.find((z) => z.id === state.zoneId);
  if (!growingZone(z)) return;
  field.querySelector("#fieldGold").textContent =
    s.coins.toLocaleString() + " gold";
  field.querySelector("#fieldCount").textContent = s.seeds[z.crop] + " seeds";
  for (const el of field.querySelectorAll("[data-seeds]")) {
    const qty = s.seeds[el.dataset.seeds] + " seeds";
    if (el.textContent !== qty) el.textContent = qty;
  }
  for (const el of field.querySelectorAll(".seed-orders button")) {
    el.disabled = s.coins < crops[z.crop].cost;
  }
}

export function zonePage(state, b, row) {
  const s = state.game,
    v = s.valley,
    list = v.zones || [];
  const selected = list.find((z) => z.id === state.zoneId);
  let html = "",
    foot = b("Farmhands", "crew"),
    title = "Farm zones";
  if (!selected) {
    html =
      "<p>Choose a purpose, then drag between two corners of your land. Outlines hide when you leave zone management. Assigned workers keep working.</p>";
    for (const z of list)
      html += row(
        images[z.kind],
        label(z),
        names(s, z),
        b("Manage", "zone:" + z.id),
      );
    html +=
      "<h2>Draw a zone</h2>" +
      zones
        .map(([name, color, k, desc], kind) =>
          row(
            images[kind],
            name,
            (professions[k]?.name ?? "District") + " · " + desc,
            b("Draw", "draw:" + kind, s.level < (kind === 5 ? 5 : 4), true),
          ),
        )
        .join("");
  } else {
    const z = selected,
      k = zones[z.kind][2],
      { left, right, top, bottom } = bounds(z.a, z.b);
    title = label(z);
    const field = growingZone(z);
    const width = right - left + 1,
      height = bottom - top + 1;
    html = field
      ? fieldSummary(s, z, b, width, height)
      : '<div class="season-banner"><b>' +
        width +
        " × " +
        height +
        " tiles</b><strong>" +
        names(s, z) +
        "</strong></div><p>" +
        zones[z.kind][3] +
        "</p>";
    html += group(b("Inspect requirements", "inspectRequirements"));
    if (k !== null && !field)
      html += "<h2>Assign a " + professions[k].name.toLowerCase() + "</h2>";
    const type = professions[k],
      home = vacant(s)[0];
    for (const [key, w] of Object.entries(v.workers)) {
      const id = +key;
      if (workerType(id, w) !== k || w.leaving) continue;
      const current = w.extraZones?.includes(z.id) ? z : zoneFor(s, w);
      html += row(
        "worker" + k,
        workerNames[id] + (field ? " · Farmer" : ""),
        current
          ? label(current) + (w.on ? " · active" : " · paused")
          : "Available",
        current === z
          ? b(w.on ? "Pause" : "Resume", "routine:" + id) +
              b("Tasks", "worker:" + id)
          : b(current ? "Reassign" : "Assign", "assignZone:" + id, false, true),
      );
      if (current === z && (k === 1 || k === 2))
        html += group(
          [5, 10, 20, 50, 100]
            .map((q) =>
              b("Keep " + q, "goal:" + id + ":" + q, (w.goal ?? 10) === q),
            )
            .join(""),
        );
    }
    if (k !== null && candidate(s, k, home) !== undefined)
      html += row(
        "worker" + k,
        "Hire a " + type.name.toLowerCase(),
        home !== undefined
          ? "Moves into a vacant cottage and starts here."
          : "Starts here. Needs a cottage within 60 active minutes.",
        b("Hire · " + type.cost, "zoneHire:" + k, s.coins < type.cost),
      );
    if (field) html += fieldOptions(s, z);
    foot =
      b("All zones", "zones") +
      b("Find", "findZone") +
      b("Resize", "resizeZone") +
      (state.history?.past.at(-1)?.zone === z
        ? b("Undo resize", "revertZone")
        : "") +
      b("Delete zone", "dropZone");
  }
  return { title, html, foot, tabs: [] };
}
export function manageAction(
  state,
  cmd,
  i,
  q,
  { tool, commit, refresh, open, say },
  view,
) {
  const s = state.game,
    v = s.valley,
    n = +i,
    w = v.workers[n],
    z = v.zones?.find((z) => z.id === state.zoneId),
    p = s.plots[state.selected];
  const done = () => {
    commit();
    refresh();
    open(view);
  };
  switch (cmd) {
    case "inspectRequirements":
      if (z) state.inspectRequirements(z.id);
      break;
    case "zones":
      state.zoneId = null;
      open("zones");
      break;
    case "zone":
      state.zoneId = n;
      open("zones");
      break;
    case "draw":
      delete state.taskFor;
      state.zoneKind = n;
      tool("zone");
      break;
    case "findZone": {
      const r = bounds(z.a, z.b);
      tool("");
      state.locate(
        Math.floor((r.top + r.bottom) / 2) * 100 +
          Math.floor((r.left + r.right) / 2),
      );
      break;
    }
    case "dropZone":
      for (const person of Object.values(v.workers))
        if (person.zone === z.id) {
          if (person.extraZones?.length) {
            const running = person.on;
            pause(person);
            person.zone = person.extraZones.shift();
            if (running) {
              person.on = true;
              person.note = "Checking next zone";
            }
          } else {
            pause(person);
            delete person.zone;
            delete person.extraZones;
          }
        }
      for (const person of Object.values(v.workers)) {
        if (person.extraZones)
          person.extraZones = person.extraZones.filter((id) => id !== z.id);
        if (
          person.queue[0]?.auto &&
          person.queue[0].zoneId === z.id &&
          !person.queue[0].done
        )
          person.queue.shift();
      }
      v.zones = v.zones.filter((item) => item !== z);
      state.zoneId = null;
      done();
      break;
    case "fieldSeeds":
      if (growingZone(z) && n === 1 && trade(s, "seeds", z.crop, n)) {
        commit();
        refresh();
      }
      break;
    case "cropFor":
      if (
        !growingZone(z) ||
        !crops[n] ||
        crops[n].level > s.level ||
        z.crop === n
      )
        break;
      z.crop = n;
      for (const person of Object.values(v.workers)) {
        const job = person.queue[0];
        if (job?.auto && !job.done && (job.zoneId ?? person.zone) === z.id)
          person.queue.shift();
        delete person.checkAt;
      }
      done();
      document.getElementById("body").scrollTop = 0;
      break;
    case "zoneHire":
      if (!z || zones[z.kind]?.[2] !== n) break;
      {
        const id = hireRole(s, n, vacant(s)[0]);
        if (id !== null) assignZone(s, id, z);
      }
      done();
      break;
    case "assignZone":
      assignZone(s, n, z);
      done();
      break;
    case "routine":
      if (w.on) pause(w);
      else assignZone(s, n, zoneFor(s, w));
      done();
      break;
    case "goal":
      w.goal = +q;
      delete w.checkAt;
      done();
      break;
    case "moveIn":
      if (needsBed(w)) setHome(s, n, state.selected);
      done();
      break;
    case "resident":
      hirePerson(s, n, state.selected);
      done();
      break;
    case "machine":
      if (!ready(p)) break;
      if (p.auto) {
        p.settings = p.auto;
        delete p.auto;
      } else {
        p.auto = p.settings ?? autoDefaults();
        delete p.settings;
      }
      done();
      break;
    case "saleItem":
      (p.auto ?? (p.settings ??= autoDefaults())).product = n;
      done();
      break;
    case "keepBack":
      if (Number.isInteger(n) && n >= 0 && n <= 99)
        (p.auto ?? (p.settings ??= autoDefaults())).reserve = n;
      done();
      break;
    case "autoUpgrade":
      switchUpgrades(s, state.selected);
      done();
      break;
    case "keepGold":
      if (GOLD_CHOICES.includes(n)) v.growKeep = n;
      done();
      break;
    default:
      return false;
  }
  return true;
}
