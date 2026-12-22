import { districtColors, districtQuote, districts, zoneOf } from "./lines.js";
import { traceRoute, impact, runtime } from "./utilityplans.js";
import { retrofits, upgraded, retrofit, pumpRate } from "./utilitytech.js";
import { mark, serviceNeeds, connectionIssue } from "./guide.js";
import {
  power,
  capacity,
  electric,
  flow,
  priorities,
  irrigationHours,
  appliance,
  refreshGrid,
} from "./grid.js";
import { cablePreview, cableStatus } from "./cable.js";
import { pressureLeft, waterTip, waterPreview } from "./waterreach.js";
import { noSource, tools, closed, install, quoteLine } from "./lines.js";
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
  if (g.sleep.has(i)) return g.paused.get(i);
  if (g.faults.has(i)) return g.faults.get(i);
  if (id === 2)
    return (
      "Waters nearby land · " +
      (g.w[i] ? "Supplying " : "Optional pipe output ") +
      4 * (p.rank || 1) +
      " L/min"
    );
  if (id === 8) return "Gravity tank · " + 8 * (p.rank || 1) + " L/min";
  if (id === PUMP) return "Pumping · " + pumpRate(s) * (p.rank || 1) + " L/min";
  if (id === BACKUP)
    return p.standby === false
      ? "Backup disabled"
      : g.lit.has(i)
        ? "Backup connected"
        : "Standby · 1 timber/min";
  if (id === BATTERY)
    return (
      "Battery · " + percent(p.charge || 0, capacity(p, false)) + " charged"
    );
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
  if (q?.district) return null;
  return q?.layer === "c" ? cablePreview(s, g, q) : waterPreview(g, q);
}
export function utilityTip(s, i, m = {}) {
  const g = power(s),
    c = g.lines.c[i],
    w = g.lines.w[i];
  if (
    m.pending &&
    (m.pending.tool.startsWith("cut") ||
      ["switch", "valve"].includes(m.pending.tool)) &&
    m.pending.ids.includes(i)
  ) {
    const check = impact(s, g, m.pending);
    if (check?.lost.length)
      return (
        "Outage preview\n" +
        check.lost.length +
        (check.lost.length === 1 ? " building loses" : " buildings lose") +
        " service. Review the highlighted buildings before confirming."
      );
  }
  const cable = m.layerFilter !== "w" && c ? cableStatus(s, g, i) : null;
  if (
    m.layerFilter !== "w" &&
    m.pending?.tool === "cable" &&
    !m.pending.district &&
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
      const tip = waterTip(value, (preview?.dist ?? g.dist)[i], g.limit);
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
    w && m.layerFilter !== "c" ? waterTip(w, g.dist[i], g.limit) : "",
  ]
    .filter(Boolean)
    .join(" · ");
}
export function utilityHelp(id, fault) {
  if (fault === "Missing cable and pipe")
    return id === PUMP
      ? "Connect a generator, then run a main from the pump to a water user."
      : "Connect a generator by cable and a water source by pipe.";
  if (fault === "Missing cable")
    return [WIND, SOLAR, BACKUP].includes(id)
      ? "Drag a cable from here to a device."
      : "Drag a cable from a generator to this building.";
  if (fault === "Missing pipe" && id === TOWER)
    return "Connect the tower to a working source with a water main.";
  if (fault === "Missing pipe")
    return [8, PUMP, RAIN].includes(id)
      ? "Run a water main from here to a water user."
      : "Run a pipe from a well, tank or powered pump.";
  if (fault.includes("overload"))
    return "Add generation or lower another building’s priority.";
  if (fault.includes("pressure"))
    return "Upgrade the long section to a water main.";
  if (fault === "Switch off")
    return "Select Switch and tap the red switch to reconnect.";
  if (fault === "Valve closed")
    return "Select Valve and tap the closed valve to reopen it.";
  if (fault === "No active generator")
    return "Check the generator, its cable and any switches.";
  if (fault === "No water source")
    return "Connect a well or powered pump and check for closed valves.";
  if (fault.includes("reserve"))
    return "Add a water source or review the water reserve.";
  if (fault.includes("water main")) return "Upgrade the supply pipe to a main.";
  if (fault === "Connect outlet pipe")
    return "Run a pipe from this pump to a water user.";
  if (fault.includes("river"))
    return "Move the pump within two tiles of water.";
  return "Inspect the connection and supply on the utility map.";
}
function networkSummary(g, i) {
  const net = g.nets.get(i);
  return net
    ? net.used + " / " + net.generated + " L/min used / supplied"
    : "Disconnected";
}
function suggestedTool(fault) {
  if (fault?.startsWith("Missing cable") || fault === "No active generator")
    return "cable";
  if (
    ["Missing pipe", "Connect outlet pipe", "No water source"].includes(fault)
  )
    return "pipe";
  if (fault === "Switch off") return "switch";
  if (fault === "Valve closed") return "valve";
  if (fault?.includes("pressure") || fault?.includes("water main"))
    return "main";
}

const districtChoices = districts.map((n, i) => [i, n]);
const layerName = (layer) => (layer === "c" ? "Power" : "Water");
function inspectNetwork(s, g, m, i, layer) {
  const mask = g.lines[layer],
    net = (layer === "c" ? g : g.water).nets.get(g[layer][i]);
  const id = s.plots[i]?.building;
  const consumer =
    layer === "c" ? electric[id] : flow[id] || id === FILTER || id === TOWER;
  if (!consumer && !mask[i]) return "";
  const zone = mask[i] ? zoneOf(mask[i]) : m.district || 0;
  const on = (layer === "c" ? g : g.water).lit.has(i);
  const tracing = m.trace === layer;
  let html =
    '<section class="networkLine"><b>' +
    mark(layer === "c" ? "power" : "water") +
    layerName(layer) +
    " · " +
    districts[zone] +
    "</b>";
  if (layer === "c" && net) html += powerGauge(net);
  if (layer === "w" && g.w[i]) html += pressureBar(g.dist[i], g.limit);
  if (net?.stores.length) {
    if (layer === "c" && (net.stores.length > 1 || net.stores[0] !== i))
      html += chargeBar(net.stored, net.capacity, "Circuit batteries");
    html += "<small>" + mark("time") + storageState(net, layer) + "</small>";
  }
  if (
    consumer &&
    !s.plots[i]?.until &&
    !on &&
    !closed(mask[i]) &&
    !g.sleep.has(i)
  )
    html += btn("smart:" + layer, mark("right") + "Smart connect", true);
  if (g[layer][i]) {
    html += btn(
      "trace:" + layer,
      mark("pin") + (tracing ? "Hide route" : "Trace route"),
      tracing,
    );
    if (tracing) {
      const source = m.route?.[0];
      html +=
        "<p>" +
        (source === undefined
          ? "No working source on this line."
          : source === i
            ? "This building supplies the line."
            : name(s, source) +
              " · " +
              coords(source) +
              " · " +
              m.route.length +
              " tiles") +
        "</p>";
    }
    html += choice("district:" + layer, "Move circuit", districtChoices, zone);
  }
  return html + "</section>";
}
function inspect(s, i, m) {
  const g = power(s),
    p = s.plots[i];
  const fault = connectionIssue(g, p?.building, i);
  let html =
    '<article class="utilitySite"><strong>' +
    name(s, i) +
    " · " +
    coords(i) +
    "</strong>" +
    serviceNeeds(p?.building, p?.until ? undefined : g, i) +
    (fault
      ? '<p class="fail">' +
        mark("alert") +
        fault +
        "</p><p>" +
        utilityHelp(p.building, fault) +
        "</p>"
      : "<p>" +
        (p?.building === BATTERY && !p.until
          ? ""
          : serviceStatus(s, i).replace(/^Online · .*$/, "Online")) +
        "</p>");
  if (p?.building === BATTERY && !p.until)
    html += chargeBar(p.charge || 0, capacity(p, false), "This battery");
  if (p) html += tank(p);
  html += inspectNetwork(s, g, m, i, "c") + inspectNetwork(s, g, m, i, "w");
  const fix = suggestedTool(fault);
  if (fix)
    html += btn("repair:" + fix, mark(fix) + "Use " + tools[fix][0], true);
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
    html += "<p>Water circuit · " + networkSummary(g.water, g.w[i]) + "</p>";
  if (g.lines.w[i])
    html +=
      '<p class="pressureInfo">' +
      waterTip(g.lines.w[i], g.dist[i], g.limit) +
      "</p>";
  if (appliance(p)) {
    const id = p.building;
    if (electric[id] || flow[id])
      html += choice(
        "priority",
        "Priority",
        Object.entries(priorities).map(([i, n]) => [+i, n]),
        p.priority ?? ([PUMP, 7].includes(id) ? 3 : 1),
      );
    if ([9, 10, 63].includes(id))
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
    if ([9, 10, 63].includes(id))
      html +=
        "<p>Smart pauses during rain or when no crops or fruit trees nearby need water.</p>";
    html += btn("detail", mark("build") + "Open building");
  }
  return html + "</article>";
}

function percent(amount, total) {
  if (!amount) return "0%";
  if (amount >= total) return "100%";
  return amount * 100 < total
    ? "Under 1%"
    : Math.floor((amount * 100) / total) + "%";
}

function track(value, total, accent) {
  const fill = total ? Math.min(100, Math.max(0, (value * 100) / total)) : 0;
  return (
    '<span class="supplyTrack" aria-hidden="true" style="--fill:' +
    fill +
    "%;--tone:" +
    accent +
    '"></span>'
  );
}

function pressureBar(d, limit, label = "Pressure left") {
  if (d == null) return "";
  const left = pressureLeft(d, limit);
  const detail =
    d === noSource
      ? "No source"
      : d > limit
        ? "Beyond reach"
        : d === limit
          ? "At limit"
          : left + " more " + (left === 1 ? "tile" : "tiles");
  return chargeBar(left, limit, label + " · " + detail, true);
}
function waterBar(amount, max, label) {
  return chargeBar(
    amount,
    max,
    label + " · " + Number((amount / 60).toFixed(1)) + " / " + max / 60 + " L",
    true,
  );
}
function tank(p) {
  return [TOWER, RAIN].includes(p.building) && !p.until
    ? waterBar(
        p.volume || 0,
        capacity(p, true),
        p.building === TOWER ? "This tower" : "Rain tank",
      )
    : "";
}
function chargeBar(amount, max, label, water = false) {
  if (!max) return "";
  const tone =
    amount <= max * 0.1
      ? "#ff9678"
      : amount <= max * 0.25
        ? "#ffce70"
        : water
          ? "#6adfff"
          : "#74e2ae";
  return (
    '<span class="chargeGauge"><span>' +
    mark(water ? "water" : "battery") +
    label +
    "<strong>" +
    percent(amount, max) +
    "</strong></span>" +
    track(amount, max, tone) +
    "</span>"
  );
}
function powerGauge(net) {
  const { generated, used, demand, drawn } = net;
  const gap = demand - used;
  const status = gap
    ? gap + " kW unmet"
    : drawn
      ? drawn + " kW from batteries"
      : generated > used
        ? generated - used + " kW spare"
        : demand
          ? "At capacity"
          : "No demand";
  const tone = gap
    ? "#ff9678"
    : drawn || generated === used
      ? "#ffd06e"
      : "#74e2ae";
  return (
    '<span class="powerGauge"><strong>' +
    generated +
    " kW supply</strong>" +
    "<small>" +
    used +
    " / " +
    demand +
    " kW served</small>" +
    track(used, demand, tone) +
    '<small style="color:' +
    tone +
    '">' +
    status +
    "</small></span>"
  );
}

export function buildingPower(s, i) {
  const p = s.plots[i];
  if (!p || p.until) return "";
  const g = power(s),
    net = g.nets.get(g.c[i]);
  const charge =
    tank(p) +
    (g.w[i] && (flow[p.building] || p.building === FILTER)
      ? pressureBar(g.dist[i], g.limit)
      : "") +
    (p.building === BATTERY
      ? chargeBar(p.charge || 0, capacity(p, false), "Battery charge")
      : "");
  if (
    !net ||
    !(
      electric[p.building] ||
      [BATTERY, WIND, SOLAR, BACKUP].includes(p.building)
    )
  )
    return charge;
  return (
    charge +
    '<span class="sitePower">Circuit power' +
    powerGauge(net) +
    "</span>"
  );
}

function storageState(net, layer) {
  if (layer === "c" && net.drawn)
    return "Supplying " + net.drawn + " kW · " + runtime(net);
  if (net.stored >= net.capacity) return "Full";
  if (net.generated > net.used) return layer === "c" ? "Charging" : "Filling";
  if (!net.stored) return "Empty";
  return runtime(net);
}

function meter(layer, net, filter) {
  const isPower = layer === "c",
    unit = " L/min";
  const unmet = net.demand - net.used;
  const title = isPower ? "Power" : "Water";
  return (
    '<button class="netMeter ' +
    layer +
    '" data-grid="layer:' +
    layer +
    '" aria-pressed="' +
    (layer === filter) +
    '" title="Show only ' +
    title.toLowerCase() +
    ' lines">' +
    "<b>" +
    mark(isPower ? "power" : "water") +
    title +
    "</b>" +
    (isPower
      ? powerGauge(net)
      : "<strong>" +
        net.generated +
        unit +
        " supply</strong>" +
        "<small>" +
        net.used +
        " / " +
        net.demand +
        unit +
        " served</small>" +
        track(net.used, net.demand, unmet ? "#ff9678" : "#85e6ff") +
        (unmet > 0
          ? '<small class="warn">' + unmet + unit + " unmet</small>"
          : "<small>" +
            (net.demand ? "Demand met" : "No demand") +
            "</small>")) +
    "</button>"
  );
}
const hints = {
  cable:
    "Drag from a generator dot to a building dot. Check the forecast before paying.",
  pipe: "Drag from a well, tank or powered pump. Small pipes reach 8 tiles.",
  main: "Drag a new main for 2 gold per tile or upgrade a pipe for 1. Mains preserve pressure.",
  switch:
    "Click a cable to fit a switch for 3 gold. Click it again to toggle for free.",
  valve:
    "Click a pipe to fit a valve for 3 gold. Click it again to toggle for free.",
  cutCable: "Drag over cables to remove them. Pipes stay in place.",
  cutPipe: "Drag over pipes to remove them. Cables stay in place.",
};
function toolCard(key, tool) {
  const [label, layer, price] = tools[key];
  const icon = price ? key : "remove";
  const sub =
    price === 3
      ? "3 gold to fit"
      : price === 0
        ? "Free"
        : price + " gold / tile";
  return (
    '<button class="toolCard ' +
    layer +
    (key === tool ? " chosen" : "") +
    '" data-grid="' +
    key +
    '" aria-pressed="' +
    (key === tool) +
    '">' +
    mark(icon) +
    "<b>" +
    label +
    "</b><small>" +
    sub +
    "</small></button>"
  );
}
function drawer(key, label, icon, open) {
  return (
    '<button class="netDrawer" data-grid="' +
    key +
    '" aria-expanded="' +
    !!open +
    '">' +
    mark(icon) +
    label +
    mark("down") +
    "</button>"
  );
}
function toolsPanel(m, tool) {
  const cards = (keys) => keys.map((k) => toolCard(k, tool)).join("");
  return (
    '<div class="connectHead"><h3>Connect buildings</h3>' +
    btn("build", mark("build") + "Build utilities") +
    "</div>" +
    '<div class="toolCards">' +
    cards(["cable", "pipe", "main"]) +
    "</div>" +
    drawer(
      "maintenance",
      "Switches, valves & removal",
      "settings",
      m.maintenance,
    ) +
    (m.maintenance
      ? '<div class="toolCards maintenance">' +
        cards(["switch", "valve", "cutCable", "cutPipe"]) +
        "</div>"
      : "")
  );
}
function guidePanel(limit) {
  return (
    '<section class="gridGuide"><h3>Read the power bar</h3><p>The bar shows how much demand is served. Green means spare power, gold means full load or battery use, and red means unmet demand. Select a cable to check its circuit. Batteries can only help buildings on the same circuit.</p><h3>Connect a sprinkler</h3>' +
    "<p><b>Water well</b> waters a 3×3 area at level 1 without pipes or power. It can also supply 4 L/min per level through a pipe.</p>" +
    "<p><b>Sprinkler</b> waters a 7×7 area on a schedule or when dry. It needs 4 L/min. Run a pipe from a well for the simplest setup.</p>" +
    "<h3>For larger fields</h3><p>At Barn 5, connect an <b>Industrial sprinkler</b> to both cable and pipe. It uses 3 kW and 10 L/min for 11×11 tiles. Each well or sprinkler upgrade extends reach one tile on every side.</p><ol><li>Build a wind generator, a river pump near water and a sprinkler.</li>" +
    "<li>" +
    mark("power") +
    "Drag <b>Cable</b> from the generator dot to the pump dot. Confirm when the pump has power.</li>" +
    "<li>" +
    mark("water") +
    "Drag <b>Pipe</b> from the pump to the sprinkler. Use <b>Main</b> beyond " +
    limit +
    " tiles.</li></ol>" +
    "<p>Select a building and choose Smart connect to preview a low-cost route. Trace route highlights an existing connection back to its source.</p><p>Lines cross underground. A check means the building will get power. A cross means it will lack power.</p>" +
    '<div class="netLegend">● Power <span>● Water</span> <b>● Overload</b> <em>● Fault</em></div>' +
    "<p>Hover a line for details. Totals cover the whole farm. Separate circuits have independent limits.</p></section>"
  );
}

function storageTimes(s, g) {
  let html = "";
  for (const layer of ["c", "w"]) {
    const networks = layer === "c" ? g : g.water;
    let count = 0;
    for (const net of networks.nets.values()) {
      if (!net.stores.length) continue;
      const i = net.stores[0];
      html +=
        '<div class="mgRow"><span>' +
        mark(layer === "c" ? "power" : "water") +
        districts[zoneOf(g.lines[layer][i])] +
        " · " +
        coords(i) +
        "<br><b>" +
        storageState(net, layer) +
        "</b>" +
        (layer === "c"
          ? chargeBar(net.stored, net.capacity, "Charge")
          : waterBar(net.stored, net.capacity, "Water")) +
        "</span>" +
        btn("find:" + i, "Find") +
        "</div>";
      if (++count === 3) break;
    }
  }
  return html
    ? html +
        "<p>Estimates use current demand and generation. Inspect a line for its circuit time.</p>"
    : "<p>Connect a battery shed, water tower or rain collector to see time remaining.</p>";
}
function storagePanel(s, g, summary = false) {
  const stored = (net, unit) =>
    Number((net.charged / 60).toFixed(1)) +
    " / " +
    Math.floor(net.capacity / 60) +
    " " +
    unit;
  return (
    '<div class="gridGuide">' +
    (g.capacity
      ? (summary
          ? ""
          : chargeBar(g.charged, g.capacity, "Connected batteries")) +
        "<p>" +
        stored(g, "kW·min") +
        " stored"
      : "<p>Connect a battery shed by cable to store spare power.") +
    "</p><p>" +
    mark("water") +
    "Connected water stored · " +
    stored(g.water, "L") +
    "</p>" +
    (!summary
      ? waterBar(g.water.towerVolume, g.water.towerCapacity, "All towers")
      : "") +
    "<p>Pressure shows how much farther small pipes can run. Water mains preserve pressure. Flow shows how many litres per minute reach buildings.</p>" +
    storageTimes(s, g) +
    choice(
      "reserve",
      "Water reserve",
      [0, 10, 20, 30, 50, 75, 100].map((n) => [n, n + "%"]),
      s.valley.waterReserve ?? 20,
    ) +
    "<p>Only buildings with Essential priority can use this share of stored water.</p></div>"
  );
}

function historyPanel(s) {
  const rows = s.valley.usage || [];
  if (!rows.length)
    return "<p>Daily usage starts when your first utility is running.</p>";
  const chart = (key, label, unit) => {
    const max = Math.max(1, ...rows.map((r) => r[key]));
    return (
      '<div class="utilityChart ' +
      key +
      '"><b>' +
      mark(key === "c" ? "power" : "water") +
      label +
      " · " +
      unit +
      "</b>" +
      rows
        .map(
          (row) =>
            "<div><span>Day " +
            (row.day + 1) +
            '</span><i style="--fill:' +
            (100 * row[key]) / max +
            '%"></i><span>' +
            Number((row[key] / 60).toFixed(1)) +
            "</span></div>",
        )
        .join("") +
      "</div>"
    );
  };
  return (
    '<section class="gridGuide">' +
    chart("c", "Power", "kW·min") +
    chart("w", "Water", "L") +
    "<p>Actual usage for up to seven farm days. Today is still in progress.</p></section>"
  );
}
function upgradePanel(s) {
  return (
    '<section class="gridGuide"><p>One purchase applies to your whole farm, including future buildings.</p>' +
    retrofits
      .map((item, k) => {
        const done = upgraded(s, k),
          locked = s.level < item.level;
        return (
          "<article><b>" +
          mark(item.icon) +
          item.name +
          "</b><p>" +
          item.effect +
          "</p>" +
          (done
            ? '<span class="pass">' + mark("check") + "Installed</span>"
            : locked
              ? "Unlock at Barn " + item.level
              : btn(
                  "retrofit:" + k,
                  "Install · " + item.cost + " gold",
                  true,
                  s.coins < item.cost,
                )) +
          "</article>"
        );
      })
      .join("") +
    "</section>"
  );
}
function impactPanel(s, g, q) {
  const forecast = impact(s, g, q);
  if (!forecast) return "";
  let html = "";
  if (q.district)
    html +=
      "<p>Move this whole open circuit to <b>" +
      districts[q.zone] +
      "</b>. Adjacent lines in that district will join.</p>";
  if (q.smart) {
    html +=
      "<p>" +
      mark("pin") +
      name(s, q.a) +
      " → " +
      name(s, q.b) +
      " · " +
      districts[q.zone] +
      (q.mains.size ? " · " + q.mains.size + " main tiles" : "") +
      "</p>";
    if (!forecast.served)
      html +=
        '<p class="netLoss">This route cannot supply the building right now. Check capacity and priorities.</p>';
  }
  const lost = forecast.lost;
  if (!lost.length)
    return (
      html +
      '<p class="netSafe">' +
      mark("check") +
      "No buildings lose service</p>"
    );
  const page = Math.min(q.lossPage || 0, Math.ceil(lost.length / 4) - 1);
  const nav =
    lost.length > 4
      ? '<div class="netButtons">' +
        btn("loss:" + (page - 1), "Previous", false, !page) +
        btn(
          "loss:" + (page + 1),
          "More",
          false,
          (page + 1) * 4 >= lost.length,
        ) +
        "</div>"
      : "";
  return (
    html +
    '<div class="netLoss">' +
    mark("alert") +
    lost.length +
    (lost.length === 1
      ? " building loses service"
      : " buildings lose service") +
    "<div>" +
    lost
      .slice(page * 4, page * 4 + 4)
      .map(
        ({ i, power, water }) =>
          "<span>" +
          (power ? mark("power") : "") +
          (water ? mark("water") : "") +
          name(s, i) +
          " · " +
          coords(i) +
          "</span>",
      )
      .join("") +
    "</div></div>" +
    nav
  );
}
function issues(s, m, g) {
  const count = g.faults.size;
  if (!count)
    return (
      '<p class="netClear">' +
      mark("check") +
      (g.sites.size ? "No building warnings" : "Start with Build utilities") +
      "</p>"
    );
  const page = Math.min(m.faultPage || 0, Math.ceil(count / 4) - 1);
  let html =
    '<section class="netIssues"><h3>' +
    mark("alert") +
    count +
    (count === 1 ? " building needs attention" : " buildings need attention") +
    "</h3>";
  let j = 0;
  for (const [i] of g.faults) {
    if (j++ < page * 4) continue;
    if (j > page * 4 + 4) break;
    const id = s.plots[i].building;
    html +=
      '<div class="mgRow"><span><b>' +
      name(s, i) +
      "</b> · " +
      coords(i) +
      "<small>" +
      connectionIssue(g, id, i) +
      "</small></span>" +
      btn("find:" + i, mark("pin") + "Find") +
      "</div>";
  }
  if (count > 4)
    html +=
      '<div class="mgRow">' +
      btn("page:" + (page - 1), "Previous", false, !page) +
      (page + 1) +
      " / " +
      Math.ceil(count / 4) +
      btn("page:" + (page + 1), "Next", false, (page + 1) * 4 >= count) +
      "</div>";
  return html + "</section>";
}
export function gridPage(s, m) {
  const g = power(s),
    tool = m.lineTool || "inspect",
    q = m.pending;
  const selected = m.site !== undefined && m.site >= 0;
  const all = tool === "inspect" && !m.layerFilter && !selected;
  const topStorage =
    !q &&
    (g.capacity > 0 || g.water.towerCapacity > 0) &&
    !selected &&
    tool === "inspect";
  let html = '<div class="utilityDesk">';
  if (!q && !selected && tool === "inspect")
    html +=
      '<div class="netTotals">' +
      meter("c", g, m.layerFilter) +
      meter("w", g.water, m.layerFilter) +
      "</div>" +
      pressureBar(g.water.furthest, g.limit, "Lowest pressure") +
      (topStorage
        ? '<button class="batteryLink" data-grid="storage" aria-expanded="' +
          !!m.storage +
          '">' +
          chargeBar(g.charged, g.capacity, "Battery storage") +
          waterBar(g.water.towerVolume, g.water.towerCapacity, "All towers") +
          mark("down") +
          "</button>"
        : "");
  if (topStorage && m.storage) html += storagePanel(s, g, true);
  html += '<div class="netControls">';
  if (m.routing)
    html += '<p role="status">Checking routes and available supply…</p>';
  if (q) {
    const remove = tools[q.tool][2] === 0;
    const plan = lineForecast(s, g, q);
    html +=
      '<div class="quote"><b>' +
      (q.error ||
        (q.district
          ? "Move circuit"
          : q.smart
            ? "Smart connection"
            : tools[q.tool][0]) +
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
      impactPanel(s, g, q) +
      '<div class="netButtons">' +
      btn("accept", remove ? "Remove" : "Confirm", true, !!q.error) +
      (!q.smart &&
      q.a % 100 !== q.b % 100 &&
      Math.floor(q.a / 100) !== Math.floor(q.b / 100)
        ? btn("flip", "Bend")
        : "") +
      btn("cancel", "Cancel") +
      "</div></div>";
  } else {
    html +=
      '<div class="netMode">' +
      btn(
        "inspect",
        mark(all ? "search" : "back") + (all ? "Inspect" : "All lines"),
        all,
      ) +
      (tool === "inspect" ? btn("tools", mark("build") + "Tools") : "") +
      (tool === "inspect"
        ? btn("help", mark("guide") + (m.help ? "Hide guide" : "Guide"), m.help)
        : "<strong>" +
          mark(m.layerFilter === "c" ? "power" : "water") +
          tools[tool][0] +
          "</strong>") +
      "</div>";
    html +=
      '<p id="netQuote">' +
      (tool !== "inspect"
        ? hints[tool].replace("8 tiles", g.limit + " tiles")
        : selected
          ? "Select another dot or line to inspect it."
          : m.layerFilter
            ? (m.layerFilter === "c" ? "Power" : "Water") +
              " only · Click a dot or line for details."
            : "Select a network above or click a dot on the map.") +
      "</p>";
  }
  html += "</div>";
  if (q) return html + "</div>";
  if (m.help && tool === "inspect") html += guidePanel(g.limit);
  if (selected) {
    if (m.trace && (m.routeGrid !== g || m.traceSite !== m.site)) {
      m.route = traceRoute(s, g, m.trace, m.site);
      m.routeGrid = g;
      m.traceSite = m.site;
    }
    html += inspect(s, m.site, m);
  }
  if (!selected && tool === "inspect") html += issues(s, m, g);
  html += toolsPanel(m, tool);
  html += drawer(
    "districts",
    "Utility districts · " + districts[m.district || 0],
    "box",
    m.districts,
  );
  if (m.districts)
    html +=
      '<div class="gridGuide"><div class="zoneKey">' +
      districts
        .map(
          (d, k) =>
            '<span style="color:' + districtColors[k] + '">● ' + d + "</span>",
        )
        .join("") +
      "</div>" +
      choice("district", "New lines", districtChoices, m.district || 0) +
      "<p>Only lines in the same district join. Each needs its own source. Inspect a line to move its entire open circuit. Closed switches and valves stay behind.</p></div>";
  if (!topStorage) {
    html += drawer("storage", "Storage & water reserve", "battery", m.storage);
    if (m.storage) html += storagePanel(s, g);
  }
  html += drawer("history", "Daily usage", "chart", m.history);
  if (m.history) html += historyPanel(s);
  html += drawer("retrofits", "Utility upgrades", "upgrade", m.retrofits);
  if (m.retrofits) html += upgradePanel(s);
  return html + "</div>";
}
export function gridAction(state, m, ui, id, value) {
  const s = state.game,
    [cmd, arg] = id.split(":"),
    p = s.plots[m.site];
  delete m.notice;
  if (cmd === "loss" && m.pending) {
    m.pending.lossPage = +arg;
    return false;
  }
  if (cmd === "trace") {
    m.trace = m.trace === arg ? null : arg;
    m.layerFilter = m.trace;
    delete m.routeGrid;
    return false;
  }
  if (cmd === "district") {
    if (!arg) {
      m.district = +value;
      return false;
    }
    const q = districtQuote(s, arg, m.site, +value);
    if (q.error) {
      m.notice = q.error;
      return false;
    }
    m.pending = q;
    m.layerFilter = arg;
    return false;
  }
  if (cmd === "retrofit") {
    const error = retrofit(s, +arg);
    if (error) {
      m.notice = error;
      return false;
    }
    refreshGrid(s);
    ui.say(retrofits[+arg].name + " installed");
    return true;
  }
  if (
    [
      "storage",
      "maintenance",
      "help",
      "history",
      "districts",
      "retrofits",
    ].includes(cmd)
  ) {
    m[cmd] = !m[cmd];
    return false;
  }
  m.help = false;
  delete m.trace;
  delete m.route;
  delete m.routeGrid;
  if (cmd === "repair" && Object.hasOwn(tools, arg)) {
    if (tools[arg][2] === 3) m.maintenance = true;
    return gridAction(state, m, ui, arg);
  }
  if (cmd === "layer") {
    delete m.site;
    m.layerFilter = m.layerFilter === arg ? null : arg;
    m.lineTool = "inspect";
    delete m.pending;
  } else if (cmd === "inspect" || Object.hasOwn(tools, cmd)) {
    m.lineTool = cmd;
    m.layerFilter = tools[cmd]?.[1];
    delete m.pending;
    delete m.site;
  } else if (cmd === "page") m.faultPage = +arg;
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
    if (q.district) m.district = q.zone;
    if (q.district || q.smart) delete m.layerFilter;
    ui.say(
      q.edits.length +
        (q.edits.length === 1 ? " tile · " : " tiles · ") +
        q.cost +
        " gold",
    );
    return true;
  } else if (cmd === "cancel") {
    if (m.pending?.smart || m.pending?.district) delete m.layerFilter;
    delete m.pending;
  } else if (cmd === "flip" && m.pending) {
    const q = m.pending;
    m.pending = quoteLine(s, q.tool, q.a, q.b, owned, !q.flip, q.zone);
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
