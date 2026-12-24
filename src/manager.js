import { planConnection } from "./gridplanner.js";
import { townTabs, townPage, townEdit } from "./townpanel.js";

import { power as utilityGrid } from "./grid.js";
import { utilityTip, gridAction, lineForecast } from "./gridview.js";
import { quoteLine } from "./lines.js";
import { retryNow } from "./dispatch.js";
import { owned } from "./farm.js";
import { workerNames, workerType, professions } from "./catalog.js";
import { roams } from "./trades.js";
import {
  zones,
  assignZone,
  pause,
  label,
  bounds,
  contains,
  loadOf,
} from "./routines.js";
import { prepareRoutes } from "./navigation.js";
import { gameNow } from "./clock.js";
import { layers, survey, zoneReport, staffing } from "./survey.js";
import {
  paintPriority,
  priorityNames,
  priorityColors,
  rule,
  reconsider,
  rankAt,
} from "./policy.js";

const esc = (value) =>
  String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
const option = (id, name, selected) =>
  '<option value="' +
  id +
  '" ' +
  (selected === id ? "selected" : "") +
  ">" +
  esc(name) +
  "</option>";
const btn = (cmd, name, active = false) =>
  '<button data-manage="' +
  cmd +
  '" class="' +
  (active ? "chosen" : "") +
  '">' +
  esc(name) +
  "</button>";
const coords = (i) => (i % 100) + 1 + ", " + (Math.floor(i / 100) + 1);
const dot = (color) => '<i style="background:' + color + '"></i>';
const tabs = {
  map: "Map",
  areas: "Zones",
  team: "Team",
  paint: "Priority",
  rules: "Rules",
};

function diagnostic(s, w, actor, now) {
  const job = w.queue[0];
  if (w.leaving) return w.temporary ? "Contract ended" : "Leaving · no home";
  if (s.valley.paused && !job?.done) return "Farm paused";
  if (!job) return esc(w.note);
  const target = esc(job.action) + " · " + coords(job.i);
  let action = actor?.walking
    ? "Walking"
    : actor?.working
      ? "Working"
      : esc(w.note);
  if (job.wait > now)
    action =
      (job.blocked
        ? "Blocked · add a gate"
        : job.action === "Harvest"
          ? "Growing"
          : "Gold reserve") +
      " · retry " +
      Math.ceil((job.wait - now) / 1000) +
      "s";
  else if (w.note.startsWith("Going to ")) action = "Walking";
  return (
    target +
    " · " +
    action +
    "<br>" +
    priorityNames[rankAt(s, job.i)] +
    " · " +
    w.queue.length +
    " queued" +
    (w.cargo ? " · Carrying " + loadOf(w) : "")
  );
}
function crewRows(state) {
  const s = state.game;
  return (
    Object.entries(s.valley.workers)
      .map(([k, w]) => {
        const role = workerType(k, w);
        const choices = (s.valley.zones || [])
          .filter((z) => zones[z.kind][2] === role)
          .map((z) => option(z.id, label(z), w.on ? w.zone : null))
          .join("");
        return (
          '<article><div class="mgRow"><strong>' +
          workerNames[k] +
          " · " +
          professions[role].name +
          "</strong>" +
          btn("locate:" + k, "Find") +
          '</div><p data-hand="' +
          k +
          '"></p>' +
          (w.leaving
            ? ""
            : '<label>Deploy<select data-setting="deploy:' +
              k +
              '">' +
              (roams(role)
                ? option(
                    1,
                    role === 4 ? "Auto haul" : "On duty",
                    w.haulOff ? 0 : 1,
                  ) + option(0, "Paused", w.haulOff ? 0 : 1)
                : option(0, "No routine", w.on ? w.zone : 0) + choices) +
              '</select></label><label>Shift<select data-setting="shift:' +
              k +
              '">' +
              [
                ...(w.timetable ? [["custom", "Custom schedule"]] : []),
                ["auto", "Automatic"],
                ["day", "Day · 05:30–19:30"],
                ["night", "Night · 19:30–05:30"],
              ]
                .map(([i, n]) =>
                  option(i, n, w.timetable ? "custom" : w.shift || "auto"),
                )
                .join("") +
              '</select></label><div class="mgRow">' +
              btn("queue:" + k, "Tasks & queue") +
              btn("retry:" + k, "Retry now") +
              "</div>") +
          "</article>"
        );
      })
      .join("") || "<p>Hire a farmhand to start assigning work.</p>"
  );
}
function policyRows(s) {
  const v = s.valley;
  const toggle = (k, text) =>
    "<label>" +
    text +
    '<input type="checkbox" data-setting="flag:' +
    k +
    '" ' +
    ((Object.hasOwn({ assist: 1, refill: 1 }, k) ? v[k] : rule(s, k))
      ? "checked"
      : "") +
    "></label>";
  const number = (k, text) =>
    "<label>" +
    text +
    '<input type="number" min="0" max="99999" step="1" data-setting="amount:' +
    k +
    '" value="' +
    (k === "goldFloor" ? v.goldFloor || 0 : rule(s, k)) +
    '"></label>';
  return (
    "<h3>Fields & orchards</h3>" +
    toggle("plant", "Plow and replant") +
    toggle("waterFirst", "Water before harvesting") +
    number("seedFloor", "Keep seeds per crop") +
    "<h3>Animal care</h3>" +
    toggle("feed", "Allow rancher feeding") +
    toggle("breed", "Allow planned breeding") +
    toggle("refill", "Refill feed stations") +
    number("wheatFloor", "Keep wheat in barn") +
    "<h3>Work & spending</h3>" +
    toggle("assist", "Idle farmers help") +
    toggle("roads", "Prefer roads over crops") +
    number("goldFloor", "Keep gold in reserve") +
    "<p>Rules apply to routines. Direct orders take priority. Local breeding targets and higher wheat reserves still apply.</p>" +
    btn("automation", "Schedules & restocking")
  );
}

export function farmManager(state, ui, commit) {
  const s = state.game,
    v = s.valley,
    panel = document.getElementById("management"),
    toggle = document.getElementById("manager");
  const body = panel.querySelector(".mgBody"),
    nav = panel.querySelector(".mgTabs");
  let m,
    lastUpdate = 0,
    layout = "";
  const selected = () => v.zones?.find((z) => z.id === m.selected);
  function close() {
    if (!m) return;
    document.getElementById("utilities").setAttribute("aria-pressed", "false");
    state.management = m = null;
    panel.hidden = true;
    document.body.classList.remove("managing");
    toggle.setAttribute("aria-expanded", "false");
    if (["survey", "priority", "zone"].includes(state.tool)) state.tool = "";
    ui.refresh();
  }
  state.closeManager = close;
  function open() {
    if (m) return close();
    ui.tool("");
    delete state.follow;
    m = state.management = {
      tab: "map",
      layer: "workers",
      rank: 4,
      selected: v.zones?.[0]?.id,
      traffic: new Uint16Array(10000),
      positions: {},
    };
    panel.hidden = false;
    document.body.classList.add("managing");
    toggle.setAttribute("aria-expanded", "true");
    render();
    panel.querySelector("button").focus({ preventScroll: true });
  }
  toggle.onclick = open;
  document.getElementById("utilities").onclick = () =>
    m?.tab === "power" ? close() : state.showTown("power");
  state.showTown = (tab, i, hand) => {
    if (!m) open();
    if (tab === "power") {
      m.lineTool = "inspect";
      m.help = false;
      delete m.trace;
      delete m.route;
      delete m.routeGrid;
      delete m.pending;
      delete m.layerFilter;
    }
    m.hand = hand;
    m.tab = tab;
    m.site = i;
    m.drawing = false;
    delete m.notice;
    body.scrollTop = 0;
    render();
  };
  state.inspectRequirements = (id) => {
    open();
    m.selected = id;
    m.tab = "areas";
    render();
  };
  function zonesPage() {
    const z = selected();
    if (s.level < 4)
      return "<p>Zones unlock at barn level 4. You can inspect irrigation, crops and access on the map now.</p>";
    const add =
      '<h3>New zone</h3><div class="mgRow"><select aria-label="Zone type" id="areaType">' +
      zones
        .map(([n], i) =>
          i === 5 && s.level < 5 ? "" : option(i, n, m.kind || 0),
        )
        .join("") +
      "</select>" +
      btn("draw", m.drawing ? "Cancel" : "Draw", m.drawing) +
      "</div>";
    if (m.drawing)
      return (
        add + "<p>Drag between two corners on the farm. Pan with Shift or two fingers.</p>"
      );
    if (!z)
      return add + "<p>Draw your first zone to check its requirements.</p>";
    const type = zones[z.kind][2];
    return (
      add +
      '<h3>Inspect zone</h3><div class="mgRow"><select aria-label="Inspect zone" data-setting="zone">' +
      v.zones.map((q) => option(q.id, label(q), z.id)).join("") +
      "</select>" +
      btn("focus", "Find") +
      "</div><p>" +
      zones[z.kind][3] +
      '</p><div id="mgChecks"></div>' +
      ([0, 6].includes(z.kind)
        ? '<label>Planting<select data-setting="local">' +
          option("farm", "Farm rule", z.plant === undefined ? "farm" : "") +
          option("yes", "Replant", z.plant ? "yes" : "") +
          option("no", "Harvest only", z.plant === false ? "no" : "") +
          "</select></label>"
        : "") +
      (type !== null
        ? "<h3>Deployment</h3>" +
          Object.entries(v.workers)
            .filter(([k, w]) => !w.leaving && workerType(k, w) === type)
            .map(
              ([k, w]) =>
                '<div class="mgRow">' +
                workerNames[k] +
                btn(
                  "assign:" + k,
                  w.zone === z.id && w.on
                    ? "Pause"
                    : w.zone && w.on
                      ? "Reassign"
                      : "Assign",
                ) +
                "</div>",
            )
            .join("")
        : "") +
      btn("edit", "Zone details & resize")
    );
  }
  function render() {
    const saved = body.scrollTop;
    const village = !!townTabs[m.tab];
    document
      .getElementById("utilities")
      .setAttribute("aria-pressed", String(m.tab === "power"));
    if (m.tab !== "power") {
      delete m.routing;
      delete m.pending;
      delete m.preview;
      delete m.art;
      delete m.mini;
    }
    panel.querySelector("header strong").textContent = village
      ? m.tab === "power"
        ? "Utilities"
        : "Village"
      : "Farm management";
    document.getElementById("villageSwitch").textContent = village
      ? "‹ Farm"
      : "Village ›";
    if (village) m.layer = "workers";
    else if (m.tab !== "map")
      m.layer = {
        areas: "zones",
        team: "workers",
        paint: "priority",
        rules: "workers",
      }[m.tab];
    ui.tool(m.drawing ? "zone" : m.tab === "paint" ? "priority" : "survey");
    nav.innerHTML = Object.entries(village ? townTabs : tabs)
      .map(([key, name]) => btn("tab:" + key, name, m.tab === key))
      .join("");
    if (m.tab === "map")
      body.innerHTML =
        '<label>Overlay<select aria-label="Map overlay" data-setting="layer">' +
        Object.entries(layers)
          .map(([key, [name]]) => option(key, name, m.layer))
          .join("") +
        '</select></label><div id="mgLegend"></div><p id="mgHint"></p>' +
        btn("tab:team", "Worker diagnostics");
    if (m.tab === "areas") body.innerHTML = zonesPage();
    if (m.tab === "team") {
      layout = Object.keys(v.workers).join();
      body.innerHTML =
        '<div class="mgRow">' +
        btn("pause", v.paused ? "Resume crew" : "Pause crew", v.paused) +
        btn("crew", "Hire & housing") +
        "</div><p>Deploy sets a new primary zone. Use Tasks & queue to manage extra areas.</p>" +
        crewRows(state);
    }
    if (m.tab === "rules") body.innerHTML = policyRows(s);
    if (m.tab === "paint")
      body.innerHTML =
        "<p>Choose a priority and drag a box inside a work zone. Pan with Shift or two fingers.</p>" +
        [4, 3, 2, 1, 0]
          .map(
            (n) =>
              '<button class="mgBrush ' +
              (n === m.rank ? "chosen" : "") +
              '" data-manage="brush:' +
              n +
              '">' +
              dot(priorityColors[n]) +
              priorityNames[n] +
              "</button>",
          )
          .join("") +
        '<p>Critical calls qualified help. Normal clears the paint. Suspended stops routines on these tiles. Direct orders and work already underway are protected.</p><div class="mgRow">' +
        (m.undo ? btn("undo", "Undo paint") : "") +
        (v.priorities ? btn("clear", "Clear all") : "") +
        '</div><p id="mgPaint"></p>';
    if (village) {
      m.previous = townPage(s, m, gameNow());
      body.innerHTML = m.previous;
    }
    body.scrollTop = saved;
    lastUpdate = 0;
    tick(gameNow());
  }
  function tick(now) {
    if (!m) return;
    if (m.layer === "access" || m.tab === "areas")
      m.routes = prepareRoutes(s, now, 5149);
    for (const [id, w] of Object.entries(v.workers)) {
      if (m.positions[id] !== w.cell) {
        if (m.positions[id] !== undefined && m.traffic[w.cell] < 65535)
          m.traffic[w.cell]++;
        m.positions[id] = w.cell;
      }
    }
    if (now < lastUpdate) return;
    lastUpdate = now + 750;
    if (m.tab === "power" && m.preview) return;
    m.view = m.tab === "power" ? null : survey(state, m.layer, now, m.routes);
    if (
      townTabs[m.tab] &&
      !body.contains(document.activeElement) &&
      !body.matches(":active")
    ) {
      const scroll = body.scrollTop,
        content = townPage(s, m, now);
      if (m.previous !== content) {
        body.innerHTML = content;
        m.previous = content;
        body.scrollTop = scroll;
      }
    }
    if (m.tab === "team") {
      if (layout !== Object.keys(v.workers).join()) return render();
      for (const el of body.querySelectorAll("[data-hand]")) {
        const k = el.dataset.hand;
        const text = diagnostic(s, v.workers[k], state.people[k], now);
        if (el.innerHTML !== text) el.innerHTML = text;
      }
    }
    if (m.tab === "areas" && !m.drawing && selected()) {
      const z = selected(),
        checks = zoneReport(s, z, now, m.routes);
      const list = body.querySelector("#mgChecks");
      if (list) {
        const ok = checks.filter((c) => c.ok).length;
        const html =
          "<h3>" +
          ok +
          " / " +
          checks.length +
          " checks met</h3>" +
          checks
            .map(
              (c) =>
                '<div class="mgRow"><span class="' +
                (c.ok ? "pass" : c.optional ? "warn" : "fail") +
                '">' +
                (c.ok ? "✓ " : c.optional ? "○ " : "! ") +
                esc(c.label) +
                "</span>" +
                (!c.ok && c.fix
                  ? btn(
                      c.fix,
                      c.fix === "team"
                        ? "Deploy"
                        : c.fix === "build"
                          ? "Build"
                          : "Open",
                    )
                  : "") +
                "</div>",
            )
            .join("");
        if (list.innerHTML !== html) list.innerHTML = html;
      }
    }
    if (m.tab === "map") {
      const { counts, legend, palette } = m.view;
      body.querySelector("#mgLegend").innerHTML =
        m.layer === "zones"
          ? (v.zones || [])
              .map(
                (z) =>
                  '<div class="mgRow">' +
                  dot(zones[z.kind][1]) +
                  label(z) +
                  "<b>" +
                  staffing(s, z).length +
                  " assigned</b></div>",
              )
              .join("") || "<p>No zones yet.</p>"
          : legend
              .slice(1)
              .map((name, n) =>
                !name
                  ? ""
                  : '<div class="mgRow">' +
                    dot(palette[n]) +
                    name +
                    "<b>" +
                    (counts[n] || 0) +
                    "</b></div>",
              )
              .join("");
      body.querySelector("#mgHint").textContent =
        {
          workers:
            "Lines trace routes to current tasks. Counts show distinct target or idle tiles.",
          traffic:
            "Tile visits since opening management. Busy starts at 3 visits and heavy at 7.",
          access: m.routes
            ? "People can use closed gates. Red tiles have no walking route to the barn."
            : "Checking paths to the barn…",
          priority:
            "Normal tiles stay clear. Choose Priority to paint work zones.",
          market:
            "Stock value · " +
            s.plots.reduce(
              (n, p) => n + (p?.listing ? p.listing.qty * p.listing.each : 0),
              0,
            ) +
            " gold",
          animals: "A red shelter is full or has an opening.",
          water:
            "Irrigation includes wells, channels and connected sprinklers.",
        }[m.layer] || "Drag to pan. Scroll to zoom.";
    }
    if (m.tab === "paint")
      body.querySelector("#mgPaint").textContent =
        Object.keys(v.priorities || {}).length + " marked tiles";
  }
  function change() {
    commit();
    ui.refresh();
    render();
  }
  function setGrid(grid) {
    m.undo = { grid: v.priorities };
    if (grid) v.priorities = grid;
    else delete v.priorities;
    reconsider(s, true);
  }
  panel.onclick = (e) => {
    const actionGrid = e.target.closest("[data-grid]")?.dataset.grid;
    if (actionGrid) {
      if (actionGrid === "tools") {
        const first = body.querySelector('[data-grid="cable"]');
        first.focus({ preventScroll: true });
        body.scrollTop = body.scrollHeight;
        body.querySelector(".connectHead").scrollIntoView({ block: "nearest" });
        return;
      }
      if (m.routing && actionGrid.startsWith("smart:")) return;
      delete m.routing;
      if (actionGrid.startsWith("smart:")) {
        const layer = actionGrid.split(":")[1],
          site = m.site,
          zone = m.district,
          grid = utilityGrid(s);
        const request = (m.routing = {});
        delete m.notice;
        render();
        planConnection(s, grid, layer, site, zone).then((q) => {
          if (!m || m.routing !== request) return;
          delete m.routing;
          if (
            !q ||
            m.tab !== "power" ||
            m.site !== site ||
            m.pending ||
            m.district !== zone
          )
            return;
          const current = utilityGrid(s);
          if (current.lines !== grid.lines || current.visual !== grid.visual)
            m.notice = "Network changed. Try Smart connect again.";
          else if (q.error) m.notice = q.error;
          else {
            m.pending = q;
            m.layerFilter = layer;
          }
          body.scrollTop = 0;
          render();
        });
        return;
      }
      const saved = gridAction(state, m, ui, actionGrid);
      if (!m) return;
      const drawer = [
        "storage",
        "maintenance",
        "history",
        "retrofits",
        "districts",
      ].includes(actionGrid);
      if (
        !drawer &&
        !actionGrid.startsWith("page:") &&
        !actionGrid.startsWith("retrofit:")
      )
        body.scrollTop = 0;
      if (saved) change();
      else render();
      if (actionGrid === "storage" && body.querySelector(".batteryLink"))
        body.scrollTop = 0;
      else if (drawer && m[actionGrid]) {
        body.scrollTop = body.scrollHeight;
        body
          .querySelector('[data-grid="' + actionGrid + '"]')
          .scrollIntoView({ block: "nearest" });
      }
      if (actionGrid === "help" && m.help)
        body.querySelector(".gridGuide").scrollIntoView({ block: "nearest" });
      return;
    }
    const custom = e.target.closest("[data-town]")?.dataset.town;
    if (custom) {
      if (townEdit(s, m, custom, null, gameNow())) change();
      else render();
      return;
    }
    const action = e.target.closest("[data-manage]")?.dataset.manage;
    if (action === "switch") {
      m.tab = townTabs[m.tab] ? "map" : "freight";
      m.layer = "workers";
      m.drawing = false;
      delete m.notice;
      body.scrollTop = 0;
      return render();
    }
    if (!action) return;
    const [cmd, val] = action.split(":"),
      w = v.workers[val],
      z = selected();
    if (cmd === "close") {
      close();
      toggle.focus();
      return;
    }
    if (cmd === "team") {
      m.tab = "team";
      m.drawing = false;
      body.scrollTop = 0;
      return render();
    }
    if (cmd === "tab") {
      delete m.notice;
      m.tab = val;
      m.drawing = false;
      if (val === "power") return state.showTown("power");
      if (val === "map") m.layer = "workers";
      body.scrollTop = 0;
      return render();
    }
    if (cmd === "brush") {
      m.rank = +val;
      return render();
    }
    if (cmd === "clear") {
      setGrid();
      return change();
    }
    if (cmd === "undo") {
      setGrid(m.undo.grid);
      m.undo = null;
      return change();
    }
    if (cmd === "draw") {
      m.kind = +body.querySelector("#areaType").value;
      state.zoneKind = m.kind;
      m.drawing = !m.drawing;
      return render();
    }
    if (cmd === "focus") {
      const b = bounds(z.a, z.b);
      return state.locate(
        Math.floor((b.top + b.bottom) / 2) * 100 +
          Math.floor((b.left + b.right) / 2),
      );
    }
    if (cmd === "locate" && w) {
      state.locate(w.cell);
      state.follow = +val;
      return;
    }
    if (cmd === "retry" && w) {
      retryNow(w);
      return change();
    }
    if (cmd === "assign" && w) {
      if (w.on && w.zone === z.id) pause(w);
      else assignZone(s, +val, z);
      return change();
    }
    if (cmd === "pause") {
      v.paused = !v.paused;
      return change();
    }
    close();
    if (cmd === "edit") {
      state.zoneId = z.id;
      return ui.open("zones");
    }
    if (cmd === "queue") {
      state.worker = +val;
      state.workerTab = "queue";
      return ui.open("worker");
    }
    if (cmd === "water" || cmd === "plow") return ui.tool(cmd);
    ui.open({ shop: "sell", build: "construct" }[cmd] || cmd);
  };
  panel.onchange = (e) => {
    const el = e.target;
    if (el.dataset.gridSet) {
      if (gridAction(state, m, ui, el.dataset.gridSet, el.value)) change();
      else {
        if (m.pending || m.notice) body.scrollTop = 0;
        render();
      }
      return;
    }
    if (el.dataset.townSet) {
      if (townEdit(s, m, el.dataset.townSet, el.value, gameNow())) change();
      else render();
      return;
    }
    if (!el.dataset.setting) return;
    const [setting, k] = el.dataset.setting.split(":"),
      value = el.value,
      w = v.workers[k];
    const zone = v.zones?.find((z) => z.id === +value);
    if (setting === "layer") {
      m.layer = value;
      return render();
    }
    if (setting === "zone") {
      m.selected = +value;
      return render();
    }
    if (setting === "local") {
      if (value === "farm") delete selected().plant;
      else selected().plant = value === "yes";
      reconsider(s, true);
    }
    if (setting === "shift" && w) {
      delete w.timetable;
      if (value === "auto") delete w.shift;
      else w.shift = value;
      const j = w.queue[0];
      if (j?.auto && !j.done && !j.actAt) w.queue.shift();
      delete w.checkAt;
    }
    if (setting === "deploy" && w) {
      if (roams(w.role)) {
        w.haulOff = value === "0";
        delete w.checkAt;
      } else if (zone) assignZone(s, +k, zone);
      else pause(w);
    }
    if (setting === "flag" || setting === "amount") {
      if (
        setting === "amount" &&
        (!el.checkValidity() || !Number.isInteger(el.valueAsNumber))
      ) {
        el.reportValidity();
        return render();
      }
      const config = ["assist", "refill", "goldFloor"].includes(k)
        ? v
        : (v.policy ??= {});
      config[k] = setting === "flag" ? el.checked : +value;
      reconsider(s, true);
    }
    change();
  };
  function description(i) {
    if (m.tab === "power") return utilityTip(s, i, m);
    const view = m.view,
      n = view?.marks.get(i);
    if (m.layer === "zones")
      return (
        (v.zones || [])
          .filter((z) => contains(z, i))
          .map(label)
          .join(" · ") || "Outside work zones"
      );
    if (m.layer === "traffic") return m.traffic[i] + " worker visits";
    if (m.layer === "priority")
      return (
        priorityNames[rankAt(s, i)] +
        (m.tab === "paint" ? " · Drag to paint" : "")
      );
    if (m.layer === "workers") {
      const names = Object.entries(v.workers)
        .filter(([, w]) => (w.queue[0]?.i ?? w.cell) === i)
        .map(([k]) => workerNames[k]);
      if (names.length)
        return names.join(", ") + " · " + (view.legend[n + 1] || "Next stop");
    }
    return view?.legend[n + 1] || "No mark";
  }
  return {
    open,
    close,
    tick,
    description,
    // Pointer events can arrive several times per frame. Price and draw only the latest run.
    linePreview() {
      if (m?.tab !== "power" || !m.preview) return null;
      const q = m.preview,
        plan = lineForecast(s, utilityGrid(s), q);
      const label = document.getElementById("netQuote");
      if (label) {
        const text =
          (q.error ||
            q.edits.length +
              (q.edits.length === 1 ? " tile · " : " tiles · ") +
              q.cost +
              " gold") +
          (plan
            ? "\n" + (plan.tone ? plan.title + "\n" : "") + plan.summary
            : "");
        if (label.textContent !== text) label.textContent = text;
      }
      return plan;
    },
    line(a, b, end = false) {
      if (m?.tab !== "power") return;
      const tool = m.lineTool || "inspect";
      if (tool === "inspect") return;
      if (!end && m.preview?.a === a && m.preview?.b === b) return;
      const q = quoteLine(s, tool, a, b, owned, false, m.district);
      if (end) {
        delete m.preview;
        m.pending = q;
        delete m.site;
        delete m.notice;
        body.scrollTop = 0;
        render();
      } else {
        m.preview = q;
      }
    },
    inspect(i) {
      if (m.tab === "power") {
        if (m.pending) return;
        delete m.routing;
        if (m.trace) delete m.layerFilter;
        delete m.trace;
        delete m.route;
        delete m.routeGrid;
        m.site = i;
        m.help = false;
        body.scrollTop = 0;
        return render();
      }
      const z = v.zones?.find((q) => contains(q, i));
      if (z && m.layer === "zones") {
        m.tab = "areas";
        m.selected = z.id;
        return render();
      }
      ui.say("Tile " + coords(i) + " · " + description(i));
    },
    drawn(z) {
      m.drawing = false;
      m.selected = z.id;
      render();
    },
    paint(a, b) {
      const before = v.priorities;
      const count = paintPriority(s, a, b, m.rank, owned);
      if (!count) return ui.say("Choose different tiles inside your farm");
      m.undo = { grid: before };
      change();
      ui.say(priorityNames[m.rank] + " · " + count + " tiles");
    },
  };
}
