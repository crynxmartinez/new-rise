import { destinations } from "./guide.js";
import { occasions } from "./occasions.js";
import { claimChapter, questPage, questProgress } from "./quests.js";
import {
  breed,
  nurseryPage,
  welcome,
  ranchPage,
  saveRanch,
} from "./breeding.js";
import { buildings } from "./land.js";
import { foundation } from "./footprints.js";
import { buildingPlan } from "./expansion.js";
import { crops, owned } from "./farm.js";
import { workerNames, workerType, professions } from "./catalog.js";
import { report, setPriority, today } from "./operations.js";
import { label, zones, pause, assignZone } from "./routines.js";
import {
  fieldSteps,
  historyEdit,
  resizeZone,
  layoutSteps,
  selectLayout,
  preview,
} from "./layout.js";
import { treeFor } from "./orchard.js";
import { animalName, species, maturity } from "./livestock.js";
import { marketPanel } from "./market.js";
import { herdPanel } from "./animals.js";
import { gameNow } from "./clock.js";
const esc = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const at = (i) => (i % 100) + 1 + ", " + (Math.floor(i / 100) + 1);
function liveTask(w, now = gameNow()) {
  const job = w.queue[0];
  if (!job) return w.note;
  const location = job.action + " · " + at(job.i);
  if (job.wait > now) {
    const seconds = Math.ceil((job.wait - now) / 1000);
    const reason = job.blocked
      ? "Route blocked · clear a path or add a gate"
      : job.action === "Harvest"
        ? "Growing"
        : "Gold reserve";
    return location + " · " + reason + " · Retry in " + seconds + "s";
  }
  const activity =
    job.actAt || job.done
      ? "Working"
      : job.next !== undefined || w.note.startsWith("Going to ")
        ? "Walking"
        : w.note;
  return (
    location +
    " · " +
    activity +
    (w.queue.length > 1 ? " · " + (w.queue.length - 1) + " more" : "")
  );
}
const priorities = ["Low", "Normal", "Urgent"];
const $ = (id) => document.getElementById(id);
export function farmDesk(state, dialog, actions) {
  const { button: b, open, tool, refresh, say, commit, portrait } = actions;
  const s = state.game,
    v = s.valley,
    market = marketPanel(state, dialog, actions),
    animals = herdPanel(state, dialog, actions),
    events = occasions(state, actions);
  const deskViews = [
    "quests",
    "festival",
    "collection",
    "farmTools",
    "nursery",
    "automation",
    "layouts",
    "finder",
    "shopping",
    "minimum",
    "surplus",
    "accounts",
    "herdDesk",
  ];
  state.draft = [];
  let selectedWorker = 0,
    records = [],
    lastTeam = "";
  const line = (icon, name, desc, buttons = "") =>
    '<div class="desk-line">' +
    (icon ? portrait(icon) : "") +
    "<div><b>" +
    esc(name) +
    "</b><small>" +
    esc(desc) +
    "</small></div>" +
    buttons +
    "</div>";
  function page(view) {
    const other = market.page(view) || animals.page(view);
    if (other) return other;
    let html = "",
      title = "",
      foot = b("Farm tools", "farmTools"),
      tabs = [];
    if (view === "ranch") return ranchPage(s, state.ranchHome, b, line);
    if (view === "nursery") return nurseryPage(s, b, line);
    if (["quests", "festival", "collection", "farmTools"].includes(view)) {
      const alerts = report(s).issues.length;
      tabs = [
        ["quests", "Chapter"],
        ["festival", "Festival"],
        ["collection", "Collection"],
        ["farmTools", "Farm tools" + (alerts ? " · " + alerts : "")],
      ];
      if (view === "quests")
        return { ...questPage(s, updateBadge(), b, portrait), tabs };
      const special = events.page(view);
      if (special) return { ...special, tabs };
    }
    if (view === "farmTools") {
      const r = report(s),
        book = today(s),
        now = gameNow(),
        ready = s.animals.filter((a) => a.ready <= now).length;
      const fields = (v.zones || []).filter(
        (z) => z.kind === 0 || z.kind === 6,
      );
      const active = new Set(
        Object.values(v.workers)
          .filter((w) => w.on && !v.paused)
          .flatMap((w) => [w.zone, ...(w.extraZones || [])]),
      );
      title = "Farm tools";
      html =
        '<div class="desk-note">Day ' +
        (book.day + 1) +
        " · " +
        s.coins +
        " gold" +
        (v.paused ? " · Workers paused" : "") +
        '</div><div class="metrics">' +
        [
          ["Today’s net", book.income - book.spent],
          ["Busy hands", (v.paused ? 0 : r.working) + " / " + r.total],
          ["Animals ready", ready + " / " + s.animals.length],
          ["Income", book.income],
          ["Spent", book.spent],
          ["Can feed", s.animals.filter((a) => !a.fed && a.ready > now).length],
          [
            "Active fields",
            fields.filter((z) => active.has(z.id)).length +
              " / " +
              fields.length,
          ],
          ["Producing", r.running],
          ["Shortages", r.waiting],
        ]
          .map(
            ([label, value]) =>
              "<div><small>" + label + "</small><b>" + value + "</b></div>",
          )
          .join("") +
        "</div>" +
        "<h2>Needs attention</h2>" +
        (r.issues
          .map((item) => line("", item.text, "", b(item.label, item.action)))
          .join("") || "<p>All clear. No outstanding alerts.</p>") +
        '<h2>Farm tools</h2><div class="desk-grid">' +
        [
          ["Works", "works", "stock19", "Orders, plans and contracts"],
          ["Layouts", "layouts", "building1", "Move or copy an area"],
          ["Automation", "automation", "worker0", "Check worker routines"],
          ["Manage herd", "herdDesk", "pet2", "Care for groups"],
          ["Shopping cart", "shopping", "seeds1", "Buy in bulk"],
          ["Sell excess", "surplus", "sell", "Keep a reserve"],
          ["Profit report", "accounts", "coin", "Track earnings"],
        ]
          .map(([n, id, icon, detail]) =>
            b(
              portrait(icon) +
                "<span>" +
                n +
                "<small>" +
                detail +
                "</small></span>",
              id,
            ),
          )
          .join("") +
        "</div><p>Q · Quests &nbsp; / · Search &nbsp; H · Hide interface &nbsp; Alt · See through buildings<br>Shift + 1–9 saves a view. Press its number to return.</p>";
      foot =
        b("Search", "finder", false, true) +
        b("Workers", "crew") +
        b("Quests", "quests");
    } else if (view === "layouts") {
      title = "Farm layouts";
      html =
        line(
          "building2",
          "Move an area",
          "Drag around finished structures and empty soil, then click the new top corner.",
          b("Move area", "moveArea"),
        ) +
        line(
          "building4",
          "Copy a layout",
          "Build fresh level-one copies. Plants, loose decorations and residents are not copied.",
          b("Copy layout", "copyArea"),
        ) +
        "<h2>Blueprint · " +
        state.draft.length +
        ' marked</h2><p>Pick a design, then click tiles to add or remove markers. Change designs to combine them. Review the whole plan before spending materials.</p><div class="desk-grid">' +
        buildings
          .map((obj, id) =>
            !treeFor({ building: id }) && (obj.level || 1) <= s.level
              ? b(portrait("building" + id) + obj.name, "draftDesign:" + id)
              : "",
          )
          .join("") +
        "</div><p>Alt + drag with Plow or Plant for a box. Middle-click an object to reuse its design. Ctrl+Z undoes an edit and Ctrl+Y redoes it.</p>";
      foot =
        b("Undo", "undoEdit", !state.history?.past.length) +
        b("Redo", "redoEdit", !state.history?.future.length) +
        b("Clear plan", "clearDraft", !state.draft.length) +
        b("Review", "reviewDraft", !state.draft.length, true);
    } else if (view === "automation") {
      title = "Worker automation";
      html =
        '<div class="choices">' +
        b(
          v.paused ? "Resume workers" : "Pause all workers",
          "pauseHands",
          false,
          true,
        ) +
        b("Farmer help · " + (v.assist ? "On" : "Off"), "toggleHelp") +
        b("Refill stations · " + (v.refill ? "On" : "Off"), "toggleRefill") +
        "</div>" +
        "<p>Workers split tasks and retry blocked routes. Add a gate for access. Pause stops travel and new work. Paid timers keep running.</p>" +
        '<div class="desk-line"><div><b>Gold reserve</b><small>Workers and automatic purchases leave this amount untouched.</small></div><input id="goldFloor" type="number" min="0" max="999999" aria-label="Gold reserve" value="' +
        (v.goldFloor || 0) +
        '">' +
        b("Set", "setFloor") +
        "</div>" +
        "<h2>Schedules</h2>" +
        Object.entries(v.workers)
          .map(([k, w]) =>
            line(
              "worker" + workerType(k, w),
              workerNames[k] + " · " + professions[workerType(k, w)].name,
              liveTask(w),
              b("Follow", "followHand:" + k) + b("Schedule", "schedule:" + k),
            ),
          )
          .join("");
      foot += b("Seed restock", "minimum") + b("Zones", "zones", s.level < 4);
    } else if (view === "schedule") {
      const w = v.workers[selectedWorker];
      if (!w) return page("automation");
      title = workerNames[selectedWorker] + " · Schedule";
      const ids = [w.zone, ...(w.extraZones || [])].filter(Boolean);
      const allowed = (v.zones || []).filter(
        (z) => zones[z.kind][2] === workerType(selectedWorker, w),
      );
      html =
        b("Daily schedule & wellbeing", "staffHours:" + selectedWorker) +
        '<h2>New task priority</h2><div class="choices">' +
        priorities
          .map((name, id) =>
            b(name, "jobDefault:" + id, false, (w.newPriority ?? 1) === id),
          )
          .join("") +
        "</div><p>Set priority before dragging a work box. You can also click a priority in the worker queue to change it.</p><h2>Routine order</h2><p>Workers check each area from the top and move on when no jobs are ready.</p>";
      ids.forEach((id, n) => {
        const z = allowed.find((z) => z.id === id);
        if (z)
          html += line(
            "",
            n + 1 + ". " + label(z),
            w.on ? "Active" : "Paused",
            b("Earlier", "earlier:" + id, !n) + b("Remove", "detach:" + id),
          );
      });
      for (const z of allowed)
        if (!ids.includes(z.id))
          html += line(
            "",
            label(z),
            "Available",
            b("Add", "attach:" + z.id, false, true),
          );
      const role = workerType(selectedWorker, w);
      if (role >= 4)
        html =
          b("Daily schedule & wellbeing", "staffHours:" + selectedWorker) +
          (role === 4 ? b("Delivery rules", "townSite:freight") : "");
      else if (!allowed.length) html += "<p>Draw a matching zone first.</p>";
      foot =
        b("Automation", "automation") +
        b("Zones", "zones") +
        b("Tasks", "worker:" + selectedWorker);
    } else if (view === "finder") {
      title = "Farm guide";
      html =
        '<div class="guide-query"><input type="search" id="farmSearch" aria-label="Search farm" placeholder="Try sprinkler, hire, bread or a name…" autocomplete="off" maxlength="64"></div><div id="foundItems"></div>';
      foot =
        b("Quests", "quests") +
        b("Farm tools", "farmTools") +
        b("My buildings", "directory");
      records = [];
      const add = (name, detail, cmd, icon, site) =>
        records.push({ name, detail, cmd, icon, site });
      add("Barn", "Level " + s.level, "goTile:4949", "barn");
      if (s.mailbox >= 0)
        add("Mailbox", at(s.mailbox), "goTile:" + s.mailbox, "mail");
      for (const [k, w] of Object.entries(v.workers))
        add(
          workerNames[k] + " " + professions[workerType(k, w)].name,
          w.note,
          "followHand:" + k,
          "worker" + workerType(k, w),
        );
      s.animals.forEach((a, id) =>
        add(
          animalName(id, s) + " · " + species[a.kind].name,
          a.home === undefined ? "Free range" : "Home " + at(a.home),
          "findPet:" + id,
          "pet" + (5 + a.kind),
        ),
      );
      for (const z of v.zones || [])
        add(label(z), "Zone", "goTile:" + z.a, "plant");
      s.plots.forEach((p, i) => {
        if (p?.building !== undefined)
          add(
            buildings[p.building].name,
            at(i),
            "goTile:" + i,
            treeFor(p) ? "sapling" + p.building : "building" + p.building,
            treeFor(p) ? undefined : i,
          );
        if (p?.id !== undefined)
          add(crops[p.id].name, at(i), "goTile:" + i, "produce" + p.id);
      });
    } else return;
    return { title, html, tabs, foot };
  }
  function find() {
    const text = $("farmSearch").value.toLowerCase().trim();
    const words = text.split(/\s+/);
    const shortcuts = destinations(text, s.level, portrait);
    const results = records.filter((row) => {
      const entry = (row.name + " " + row.detail).toLowerCase();
      return words.every((word) => entry.includes(word));
    });
    $("foundItems").innerHTML =
      shortcuts +
      (!results.length
        ? shortcuts
          ? ""
          : "<p>No match. Try a shorter word, like water, seeds or animals.</p>"
        : "<h2>On your farm · " +
          results.length +
          "</h2><p>" +
          (results.length > 60
            ? "Showing the first 60. Add a name or tile number to narrow the list."
            : "") +
          "</p>" +
          results
            .slice(0, 60)
            .map((r) =>
              line(
                r.icon,
                r.name,
                r.detail,
                (r.site !== undefined
                  ? b("Manage", "manageSite:" + r.site)
                  : "") +
                  b(r.cmd.startsWith("follow") ? "Follow" : "Find", r.cmd),
              ),
            )
            .join(""));
    actions.drawIcons($("foundItems"));
    $("body").scrollTop = 0;
  }
  function mounted(view) {
    if (view === "finder") {
      $("farmSearch").oninput = find;
      find();
      $("farmSearch").focus();
    }
    if (view === "shopping" || view === "surplus" || view === "minimum")
      market.totals();
    if (view === "worker" || view === "crew" || view === "automation") {
      dialog.querySelectorAll('canvas[data-icon^="worker"]').forEach((el) => {
        const btn = el.parentElement.querySelector(
          '[data-do^="worker:"],[data-do^="followHand:"]',
        );
        const k =
          view === "worker"
            ? state.worker
            : btn
              ? +btn.dataset.do.split(":")[1]
              : null;
        if (k === null || !v.workers[k] || el.id === "headingIcon") return;
        el.classList.add("follow-portrait");
        el.title = "Double-click to follow";
        el.ondblclick = () => follow(k);
      });
    }
  }
  function follow(k) {
    if (!v.workers[k]) return;
    tool("");
    state.follow = k;
    say("Following " + workerNames[k] + " · Pan or press Esc to stop");
  }
  function updateBadge() {
    const q = questProgress(s);
    const label =
      q.completed === q.rows.length && !q.claimed
        ? "Claim"
        : q.completed + "/" + q.rows.length;
    if ($("questCount").textContent !== label)
      $("questCount").textContent = label;
    return q;
  }
  function tickDesk(now = gameNow()) {
    if (dialog.open && dialog.dataset.view === "minimum") market.totals();
    const q = updateBadge();
    events.tick(now, dialog.open || !!state.tool);
    if (!dialog.open) return;
    if (dialog.dataset.view === "automation") {
      for (const button of dialog.querySelectorAll(
        '[data-do^="followHand:"]',
      )) {
        const worker = v.workers[button.dataset.do.split(":")[1]];
        const status = button.closest(".desk-line")?.querySelector("small");
        const text = worker ? liveTask(worker, now) : "Left the farm";
        if (status && status.textContent !== text) status.textContent = text;
      }
    }
    if (
      dialog.dataset.view === "accounts" &&
      lastTeam !== "accounts" + s.coins
    ) {
      lastTeam = "accounts" + s.coins;
      open("accounts");
    }
    if (dialog.dataset.view === "quests" || dialog.dataset.view === "nursery") {
      const view = dialog.dataset.view;
      const key =
        view === "quests"
          ? JSON.stringify([
              view,
              s.level,
              q.completed,
              q.rows.map((g) => g.value),
              q.claimed,
              s.coins,
              s.materials,
            ])
          : JSON.stringify([
              view,
              s.produce[1],
              v.paused,
              Object.values(v.workers).map((w) => [
                w.on,
                w.queue[0]?.action,
                w.queue[0]?.i,
                w.queue[0]?.actAt,
                w.blocked,
              ]),
              Math.floor(now / 60000),
              s.animals.map((a) => [
                a.home,
                a.born + maturity > now,
                a.nest?.due > now,
                a.restUntil > now,
              ]),
            ]);
      if (key !== lastTeam) {
        lastTeam = key;
        open(view);
      }
    }
    if (dialog.dataset.view === "farmTools") {
      const r = report(s);
      const key = JSON.stringify([
        r,
        s.coins,
        v.paused,
        today(s).day,
        v.book.income,
        v.book.spent,
        s.animals.map((a) => (a.ready <= gameNow() ? 2 : Number(a.fed))),
      ]);
      if (key !== lastTeam) {
        lastTeam = key;
        open("farmTools");
      }
    }
  }
  function undo(redo) {
    const error = historyEdit(state, redo);
    if (!error) {
      commit();
      refresh();
    }
    say(error || (redo ? "Redone" : "Undone"));
  }
  function showPlan(steps, title, back) {
    const error = preview(state, steps, title, back);
    if (error) return say(error);
    open("review");
  }
  function refreshTools() {
    $("draftTools").hidden = state.tool !== "draft";
    $("reviewDraft").textContent = "Review · " + state.draft.length;
    $("reviewDraft").disabled = !state.draft.length;
  }
  function boxAction(a, b, screen) {
    if (a < 0 || b < 0) return say("Select two corners on the farm");
    if (state.tool === "resizeZone") {
      if (!owned(s, a) || !owned(s, b)) return say("Draw within your farm");
      const z = v.zones?.find((z) => z.id === state.zoneId);
      if (!z) return tool("");
      resizeZone(state, z, a, b);
      commit();
      tool("");
      return open("zones");
    }
    if (["copyArea", "moveArea"].includes(state.tool)) {
      const layout = selectLayout(s, a, b, state.tool === "copyArea", screen);
      if (layout.error) return say(layout.error);
      state.layout = layout;
      tool("layoutDrop");
      return say(
        layout.entries.length + " selected · Click the new top corner",
      );
    }
    const plant = ["plant", "boxPlant"].includes(state.tool);
    showPlan(
      fieldSteps(s, a, b, plant ? state.seed : undefined, gameNow(), screen),
      plant ? "Plant " + crops[state.seed].name : "Plow field",
      state.tool,
    );
  }
  function mapAction(i) {
    if (i < 0) return false;
    if (state.tool === "draft") {
      const marked = new Map();
      state.draft.forEach((p, n) => {
        for (const d of [0, ...foundation(p.id, p.rotated)])
          marked.set(p.i + d, n);
      });
      if (marked.has(i)) state.draft.splice(marked.get(i), 1);
      else {
        const plan = buildingPlan(s, i, state.design, state.rotated);
        if (
          plan.error ||
          plan.sites.length ||
          plan.cells.some((cell) => marked.has(cell.i))
        )
          say("Mark open grass for the whole building");
        else state.draft.push({ i, id: state.design, rotated: state.rotated });
      }
      refreshTools();
      return true;
    }
    if (state.tool === "layoutDrop") {
      const out = layoutSteps(s, state.layout, i);
      if (out.error) say(out.error);
      else
        showPlan(
          out.steps,
          state.layout.copy ? "Copy layout" : "Move area",
          "layoutDrop",
        );
      return true;
    }
    return false;
  }
  function sample(i) {
    const p = s.plots[s.plots[i]?.wing ?? i];
    if (p?.building !== undefined) {
      state.design = p.building;
      state.rotated = !!p.rotated;
      state.withYard = false;
      delete state.planOnly;
      tool(treeFor(p) ? "sapling" : "construct");
    } else if (p?.item !== undefined) {
      state.item = p.item;
      tool("place");
    } else if (p?.id !== undefined) {
      state.seed = p.id;
      tool("plant");
    } else if (p) tool("plow");
    else say("Middle-click a building, decoration or crop");
  }

  function handle(cmd, i, q) {
    const n = +i;
    if (market.handle(cmd, i) || animals.handle(cmd, n)) return true;
    if (events.handle(cmd, i)) return true;
    if (deskViews.includes(cmd)) {
      open(cmd);
      return true;
    }
    let view = dialog.dataset.view;
    switch (cmd) {
      case "ranch":
        state.ranchHome = n;
        open("ranch");
        return true;
      case "saveRanch":
        if (!saveRanch(s, n, dialog)) {
          alert(
            "Choose a whole number within home capacity and a wheat reserve between 0 and 9999.",
          );
          return true;
        }
        commit();
        refresh();
        open("nursery");
        return true;
      case "breed":
      case "welcome": {
        const ok = cmd === "breed" ? breed(s, n, +q) : welcome(s, n);
        if (ok) {
          commit();
          refresh();
        }
        open("nursery");
        return true;
      }
      case "claimChapter":
        if (claimChapter(s)) {
          commit();
          refresh();
        }
        open("quests");
        return true;
      case "utilities":
        state.showTown("power");
        return true;
      case "questPlow":
      case "questHarvest":
        tool(cmd === "questPlow" ? "plow" : "harvest");
        return true;
      case "revertZone":
        if (state.history?.past.at(-1)?.zone?.id === state.zoneId) {
          undo(false);
          open("zones");
        }
        return true;
      case "resizeZone":
        delete state.follow;
        tool(cmd);
        return true;
      case "moveArea":
      case "copyArea":
        tool(cmd);
        return true;
      case "undoEdit":
      case "redoEdit":
        tool("");
        undo(cmd === "redoEdit");
        return true;
      case "clearDraft":
        state.draft = [];
        refreshTools();
        open("layouts");
        return true;
      case "draftDesign":
        state.design = n;
        state.rotated = false;
        tool("draft");
        return true;
      case "reviewDraft":
        state.design = state.draft.at(-1)?.id;
        showPlan(state.draft, "Build blueprint", "draft");
        return true;
      case "toggleHelp":
        v.assist = !v.assist;
        break;
      case "toggleRefill":
        v.refill = !v.refill;
        break;
      case "pauseHands":
        v.paused = !v.paused;
        break;
      case "setFloor":
        v.goldFloor = Math.max(
          0,
          Math.min(999999, Math.trunc(+$("goldFloor").value) || 0),
        );
        break;
      case "priority": {
        const w = v.workers[state.worker],
          job = w?.queue[n];
        if (job) setPriority(w, n, ((job.priority ?? 1) + 1) % 3);
        break;
      }
      case "staffHours":
        state.showTown("life", undefined, String(n));
        return true;
      case "schedule":
        selectedWorker = n;
        open("schedule");
        return true;
      case "jobDefault":
        if (v.workers[selectedWorker])
          v.workers[selectedWorker].newPriority = n;
        break;
      case "attach":
      case "detach":
      case "earlier": {
        const w = v.workers[selectedWorker];
        if (!w) return true;
        const ids = [w.zone, ...(w.extraZones || [])].filter(Boolean);
        const idx = ids.indexOf(n);
        if (cmd === "attach" && idx < 0) ids.push(n);
        if (cmd === "detach" && idx >= 0) ids.splice(idx, 1);
        if (cmd === "earlier" && idx > 0)
          [ids[idx - 1], ids[idx]] = [ids[idx], ids[idx - 1]];
        const first = v.zones?.find((z) => z.id === ids[0]);
        if (first) {
          const wasPaused = w.zone !== undefined && !w.on;
          assignZone(s, selectedWorker, first);
          w.extraZones = ids.slice(1);

          if (wasPaused) pause(w);
        } else {
          pause(w);
          delete w.zone;
          delete w.extraZones;
        }
        break;
      }
      case "goTile":
        tool("");
        state.locate(n);
        return true;
      case "followHand":
        follow(n);
        return true;
      default:
        return false;
    }
    if (view === "automation" || view === "schedule")
      for (const w of Object.values(v.workers)) delete w.checkAt;
    commit();
    refresh();
    open(view);
    return true;
  }
  $("quests").onclick = () => open("quests");
  updateBadge();
  $("chooseDraft").onclick = () => open("layouts");
  $("reviewDraft").onclick = () =>
    showPlan(state.draft, "Build blueprint", "draft");
  return {
    page,
    handle,
    refreshTools,
    mapAction,
    boxAction,
    undo,
    sample,
    tickDesk,
    mounted,
  };
}
