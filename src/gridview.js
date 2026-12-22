import {
  power,
  electric,
  flow,
  priorities,
  irrigationHours,
  appliance,
  refreshGrid,
} from "./grid.js";
import { cablePreview, cableStatus } from "./cable.js";
import { waterTip, waterPreview } from "./waterreach.js";
import { tools, closed, install, quoteLine } from "./lines.js";
import { buildings } from "./land.js";
import { owned } from "./farm.js";
import {
  WIND,
  SOLAR,
  PUMP,
  RAIN,
  BACKUP,
  TOWER,
  BATTERY,
  FILTER,
} from "./sites.js";
const name = (s, i) => buildings[s.plots[i]?.building]?.name || "Ground";
const coords = (i) => (i % 100) + 1 + ", " + (Math.floor(i / 100) + 1);
const btn = (cmd, text, active = false, disabled = false) =>
  '<button data-grid="' +
  cmd +
  '" class="' +
  (active ? "chosen" : "") +
  '" ' +
  (disabled ? "disabled" : "") +
  ">" +
  text +
  "</button>";
const choice = (cmd, title, options, current) =>
  "<label>" +
  title +
  '<select data-grid-set="' +
  cmd +
  '">' +
  options
    .map(
      ([n, t]) =>
        '<option value="' +
        n +
        '" ' +
        (current === n ? "selected" : "") +
        ">" +
        t +
        "</option>",
    )
    .join("") +
  "</select></label>";
export function serviceStatus(s, i) {
  const g = power(s),
    p = s.plots[i],
    id = p?.building;
  if (p?.until) return "Under construction";
  if (g.sleep.has(i)) return "Off schedule";
  if (g.faults.has(i)) return g.faults.get(i);
  if (id === 2) return "Hand well · " + 4 * (p.rank || 1) + " L/min";
  if (id === 8) return "Gravity tank · " + 8 * (p.rank || 1) + " L/min";
  if (id === PUMP) return "Pumping · " + 40 * (p.rank || 1) + " L/min";
  if (id === BACKUP)
    return p.standby === false
      ? "Backup disabled"
      : g.lit.has(i)
        ? "Backup connected"
        : "Standby · 1 timber/min";
  if (id === BATTERY)
    return Math.floor((p.charge || 0) / 60) + " kW·min stored";
  if (id === RAIN || id === TOWER)
    return Math.floor((p.volume || 0) / 60) + " L stored";
  if (id === FILTER)
    return g.water.lit.has(i) ? "Treated water" : "Check supply";
  if (id === SOLAR || id === WIND)
    return g.lit.has(i) ? "Connected" : "No generation";
  const demand = [
    electric[id] ? electric[id] + " kW" : "",
    flow[id] ? flow[id] + " L/min" : "",
  ].filter(Boolean);
  return demand.length ? "Online · " + demand.join(" + ") : "";
}
export function lineForecast(s, g, q) {
  return q?.layer === "c" ? cablePreview(s, g, q) : waterPreview(g, q);
}
export function utilityTip(s, i, m = {}) {
  const g = power(s),
    c = g.lines.c[i],
    w = g.lines.w[i];
  const cable = m.layerFilter !== "w" && c ? cableStatus(s, g, i) : null;
  if (
    m.layerFilter !== "w" &&
    m.pending?.tool === "cable" &&
    m.pending.ids.includes(i)
  ) {
    const plan = cablePreview(s, g, m.pending);
    if (plan) return plan.title + "\n" + plan.summary;
  }
  if (cable && closed(c)) return cable.title + "\n" + cable.summary;
  if (
    m.layerFilter !== "w" &&
    g.faults.get(i) === "Missing cable" &&
    (!w || !closed(w))
  )
    return (
      name(s, i) +
      " · Missing cable\nUse Cable to connect this dot to a working generator."
    );
  if (cable && (cable.tone !== "good" || m.layerFilter === "c" || !w)) {
    const building = s.plots[i]?.building,
      need = electric[building];
    const status =
      need && !s.plots[i]?.until
        ? name(s, i) +
          " (" +
          need +
          " kW) " +
          (g.lit.has(i) ? "has power. " : "has no power. ")
        : "";
    return cable.title + "\n" + status + cable.summary;
  }
  if (m.layerFilter !== "c") {
    const preview = waterPreview(g, m.pending);
    const value = preview?.mask[i] ?? w;
    if (value) {
      const tip = waterTip(value, (preview?.dist ?? g.dist)[i]);
      if (closed(value)) return tip;
      if (s.plots[i]?.building === PUMP && g.faults.get(i) === "Missing cable")
        return "Pump needs power\nUse Cable to connect the pump to a generator.";
      if (tip.includes("\n") || preview) return tip;
      if (!appliance(s.plots[i]) && !c) return tip;
    }
  }
  return [
    name(s, i) + " · " + coords(i),
    serviceStatus(s, i),
    c && m.layerFilter !== "w" ? (closed(c) ? "Switch off" : "Cable") : "",
    w && m.layerFilter !== "c" ? waterTip(w, g.dist[i]) : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
function networkSummary(g, i) {
  const net = g.nets.get(i);
  return net ? net.used + " / " + net.generated : "Disconnected";
}
function inspect(s, i) {
  const g = power(s),
    p = s.plots[i];
  let html =
    "<article><strong>" +
    name(s, i) +
    " · " +
    coords(i) +
    "</strong><p>" +
    serviceStatus(s, i) +
    "</p>";
  if (g.lines.c[i]) {
    const status = cableStatus(s, g, i);
    html +=
      '<p class="circuitInfo ' +
      status.tone +
      '"><b>' +
      status.title +
      "</b><br>" +
      status.summary +
      "</p>";
  }
  if (g.lines.w[i])
    html +=
      "<p>Water circuit · " +
      networkSummary(g.water, g.w[i]) +
      " L/min used / supplied</p>";
  if (g.lines.w[i])
    html +=
      '<p class="pressureInfo">' + waterTip(g.lines.w[i], g.dist[i]) + "</p>";
  if (appliance(p)) {
    const id = p.building;
    if (electric[id] || flow[id])
      html += choice(
        "priority",
        "Priority",
        Object.entries(priorities).map(([i, n]) => [+i, n]),
        p.priority ?? ([PUMP, 7].includes(id) ? 3 : 1),
      );
    if ([9, 10].includes(id))
      html += choice(
        "hours",
        "Irrigation",
        irrigationHours.map((n, i) => [i, n]),
        p.hours || 0,
      );
    if (id === BACKUP)
      html += btn(
        "standby",
        p.standby === false
          ? "Enable automatic backup"
          : "Disable automatic backup",
      );
    html += btn("detail", "Open building");
  }
  return html + "</article>";
}
function meter(title, net, unit) {
  const ratio = net.generated
    ? Math.min(100, (100 * net.used) / net.generated)
    : 0;
  return (
    '<div class="netMeter"><b>' +
    title +
    "</b><span>" +
    net.used +
    " / " +
    net.generated +
    " " +
    unit +
    '</span><i style="--fill:' +
    ratio +
    '%"></i></div>'
  );
}
export function gridPage(s, m) {
  const g = power(s),
    tool = m.lineTool || "inspect",
    q = m.pending;
  let html =
    '<div class="netControls"><div class="netButtons">' +
    btn("inspect", "Inspect", tool === "inspect") +
    btn("layer:c", "Power", m.layerFilter === "c") +
    btn("layer:w", "Water", m.layerFilter === "w") +
    "</div>";
  for (const layer of ["c", "w"])
    html +=
      '<div class="netButtons ' +
      layer +
      '">' +
      Object.entries(tools)
        .filter(([, a]) => a[1] === layer)
        .map(([key, [label]]) => btn(key, label, tool === key))
        .join("") +
      "</div>";
  if (q) {
    const remove = tools[q.tool][2] === 0;
    const plan = lineForecast(s, g, q);
    html +=
      '<div class="quote"><b>' +
      (q.error ||
        tools[q.tool][0] +
          " · " +
          q.edits.length +
          (q.edits.length === 1 ? " tile · " : " tiles · ") +
          q.cost +
          " gold") +
      "</b>" +
      (plan?.tone
        ? '<p class="circuitInfo ' +
          plan.tone +
          '"><b>' +
          plan.title +
          "</b><br>" +
          plan.summary +
          "</p>"
        : plan
          ? '<p class="pressureInfo">' + plan.summary + "</p>"
          : "") +
      '<div class="netButtons">' +
      btn("accept", remove ? "Remove" : "Confirm", true, !!q.error) +
      (q.a % 100 !== q.b % 100 &&
      Math.floor(q.a / 100) !== Math.floor(q.b / 100)
        ? btn("flip", "Bend")
        : "") +
      btn("cancel", "Cancel") +
      "</div></div>";
  } else
    html +=
      '<p id="netQuote">' +
      (tool === "inspect"
        ? "Click a building or line to inspect. Drag to pan."
        : tools[tool][2] === 3
          ? "Click a line to fit a control or toggle it."
          : tool === "cable"
            ? "Drag between building dots. Check available power and affected buildings before paying 1 gold per new tile."
            : tool === "pipe"
              ? "Drag from a water source. Small pipes reach 8 tiles. Red marks low pressure."
              : tool === "main"
                ? "Drag over a pipe to upgrade it for 1 gold per tile. Mains preserve pressure."
                : "Drag between building centers. " +
                  tools[tool][2] +
                  " gold per new tile.") +
      "</p>";
  html += "</div>";
  if (m.site !== undefined && m.site >= 0) html += inspect(s, m.site);
  html +=
    '<div class="mgRow">' +
    btn("build", "Build utilities") +
    btn("help", m.help ? "Hide guide" : "How to connect") +
    "</div>";
  if (m.help)
    html +=
      "<p>Build a wind generator and river pump. Drag a cable from the generator dot to the pump dot. A check means the building will receive power. A cross marks a building that will lack power. Check the forecast before confirming. Drag a water main from the pump to a sprinkler. Simple pipes reach eight tiles. Cables and pipes can cross on the same tile.</p><p>Click Power or Water to isolate it, then click again to show both. Remove tools affect one layer only. Switches and valves cost 3 gold to fit and are free to toggle.</p>";
  html +=
    '<div class="totals">' +
    meter("Power", g, "kW") +
    meter("Water", g.water, "L/min") +
    "</div><p>Used / generated · Total demand " +
    g.demand +
    " kW and " +
    g.water.demand +
    " L/min. Separate circuits have independent limits.</p><p>Battery " +
    Math.floor(g.charged / 60) +
    " / " +
    Math.floor(g.capacity / 60) +
    " kW·min · Water " +
    Math.floor(g.water.charged / 60) +
    " / " +
    Math.floor(g.water.capacity / 60) +
    " L</p>";
  html += choice(
    "reserve",
    "Water reserve",
    [0, 10, 20, 30, 50, 75, 100].map((n) => [n, n + "%"]),
    s.valley.waterReserve ?? 20,
  );
  html +=
    '<p>Only essential consumers can draw on the reserve.</p><div class="netLegend">● Power <span>● Water</span> <b>● Overload</b> <em>● Fault</em></div>';
  const faults = [...g.faults];
  html += "<h3>" + faults.length + " warnings</h3>";
  const page = Math.min(
    m.faultPage || 0,
    Math.max(0, Math.ceil(faults.length / 6) - 1),
  );
  for (const [i, why] of faults.slice(page * 6, page * 6 + 6))
    html +=
      '<div class="mgRow"><span>' +
      name(s, i) +
      " · " +
      coords(i) +
      "<br><small>" +
      why +
      "</small></span>" +
      btn("find:" + i, "Find") +
      "</div>";
  if (faults.length > 6)
    html +=
      '<div class="mgRow">' +
      btn("page:" + (page - 1), "Previous", false, !page) +
      btn(
        "page:" + (page + 1),
        "More",
        false,
        (page + 1) * 6 >= faults.length,
      ) +
      "</div>";
  return html;
}
export function gridAction(state, m, ui, id, value) {
  const s = state.game,
    [cmd, arg] = id.split(":"),
    p = s.plots[m.site];
  delete m.notice;
  if (cmd === "layer") {
    m.layerFilter = m.layerFilter === arg ? null : arg;
    m.lineTool = "inspect";
    delete m.pending;
  } else if (cmd === "inspect" || Object.hasOwn(tools, cmd)) {
    m.lineTool = cmd;
    m.layerFilter = tools[cmd]?.[1];
    delete m.pending;
    delete m.site;
  } else if (cmd === "help") m.help = !m.help;
  else if (cmd === "page") m.faultPage = +arg;
  else if (cmd === "find") {
    m.site = +arg;
    m.lineTool = "inspect";
    delete m.pending;
    delete m.layerFilter;
    state.locate(m.site);
  } else if (cmd === "build") {
    ui.open("utilityBuild");
    return;
  } else if (cmd === "detail" && p) {
    state.selected = m.site;
    ui.open("manage");
    return;
  } else if (cmd === "accept" && m.pending) {
    const q = m.pending,
      err = install(s, q, owned);
    if (err) {
      m.notice = err;
      return false;
    }
    delete m.pending;
    ui.say(
      q.edits.length +
        (q.edits.length === 1 ? " tile · " : " tiles · ") +
        q.cost +
        " gold",
    );
    return true;
  } else if (cmd === "cancel") delete m.pending;
  else if (cmd === "flip" && m.pending) {
    const q = m.pending;
    m.pending = quoteLine(s, q.tool, q.a, q.b, owned, !q.flip);
  } else {
    if (cmd === "reserve") s.valley.waterReserve = +value;
    else if (cmd === "standby" && p) p.standby = p.standby === false;
    else if (["hours", "priority"].includes(cmd) && p) p[cmd] = +value;
    else return false;
    refreshGrid(s);
    return true;
  }
  return false;
}
