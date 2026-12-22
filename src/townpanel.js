import {
  BARN,
  acceptsStock,
  bins,
  capacity,
  connect,
  freightNodes,
  needs,
  routeStatus,
  stored,
} from "./freight.js";
import {
  storageSite,
  techs,
  researchBlock,
  research,
  places,
  power,
  powered,
  offers,
  requestTrade,
  markets,
  POST,
  COLD,
  WIND,
  SOLAR,
  BATTERY,
  RELAY,
  PUMP,
  festival,
  reputation,
  villageLevel,
  contractLength,
} from "./town.js";
import { specialties, blocks, assignTraining } from "./workforce.js";
import { hireRole } from "./valley.js";
import { buildings } from "./land.js";
import { crops, supplies } from "./farm.js";
import { species } from "./livestock.js";
import {
  products,
  professions,
  workerType,
  workerNames,
  recipeFor,
} from "./catalog.js";
import { farmFacilities } from "./village.js";
import { priorityNames, rankAt } from "./policy.js";
import { calendar } from "./seasons.js";
export const townTabs = {
  freight: "Freight",
  life: "Staff",
  office: "Research",
  power: "Power",
  trade: "Trade",
};
const button = (id, label, disabled = false) =>
  '<button data-town="' +
  id +
  '" ' +
  (disabled ? "disabled" : "") +
  ">" +
  label +
  "</button>";
const select = (cmd, label, items, current) =>
  "<label>" +
  label +
  '<select data-town-set="' +
  cmd +
  '">' +
  items
    .map(
      ([v, name]) =>
        '<option value="' +
        v +
        '" ' +
        (String(current) === String(v) ? "selected" : "") +
        ">" +
        name +
        "</option>",
    )
    .join("") +
  "</select></label>";
const card = (title, html) =>
  "<article><strong>" + title + "</strong>" + html + "</article>";
const para = (text) => "<p>" + text + "</p>";
const row = (a, b) =>
  '<div class="mgRow"><span>' + a + "</span>" + b + "</div>";
const left = (t, now) => Math.ceil(Math.max(0, t - now) / 1000) + "s";
const siteName = (s, i) =>
  i === BARN
    ? "Main barn"
    : (buildings[s.plots[i]?.building]?.name || "Removed") +
      " · " +
      ((i % 100) + 1) +
      ", " +
      (Math.floor(i / 100) + 1);
const itemNames = () =>
  Object.entries({
    produce: crops,
    stock: products,
    materials: supplies,
    goods: species,
  }).flatMap(([bag, arr]) =>
    arr.map((v, i) => [bag + "." + i, bag === "goods" ? v.product : v.name]),
  );
const who = (s) =>
  Object.entries(s.valley.workers).filter(([, w]) => !w.leaving);
function freight(s, m) {
  const names = new Map(itemNames()),
    nodes = freightNodes(s),
    staff = who(s).filter(([, w]) => w.role === 4);
  let html = card(
    "Haulers · " + staff.length + " on staff",
    staff
      .map(([k, w]) =>
        row(
          workerNames[k] +
            " · " +
            (w.freight
              ? w.freight.n +
                " " +
                names.get(w.freight.key) +
                " → " +
                siteName(s, w.freight.to)
              : w.haulOff
                ? "Paused"
                : w.queue[0]?.action || "Waiting"),
          button("pause:" + k, w.haulOff ? "Start" : "Pause"),
        ),
      )
      .join("") +
      row(
        "Automatic delivery",
        button("hire:4", "Hire · 60g", s.level < 4 || s.coins < 60),
      ),
  );
  if (!nodes.length)
    return (
      html +
      para("Build a store or workshop first. Workers unlock at barn level 4.")
    );
  if (!nodes.includes(m.site)) m.site = nodes[0];
  const i = m.site,
    p = s.plots[i],
    r = p.route,
    store = storageSite(p.building);
  html += select(
    "site",
    "Building",
    nodes.map((j) => [j, siteName(s, j)]),
    i,
  );
  if (!r)
    return (
      html +
      card(
        "Barn supply",
        para(
          "Finish or refund batches and wait for any sale to end. Connecting turns off direct barn production and uses deliveries.",
        ) +
          button(
            "connect",
            "Connect haulers",
            !!(p.queue?.length || p.listing || p.finish),
          ),
      )
    );
  const choices = [
    ["", "Auto"],
    [BARN, "Main barn"],
    ...nodes
      .filter((j) => j !== i && s.plots[j].route && !s.plots[j].route.drain)
      .map((j) => [j, siteName(s, j)]),
  ];
  for (const tile of [r.from, r.to])
    if (tile !== undefined && !choices.some(([key]) => key === tile))
      choices.push([tile, "Disconnected"]);
  const need = needs(s, i),
    recipe = recipeFor(p);
  const inventory =
    bins(p)
      .map(([key, n]) => n + " " + names.get(key))
      .join(" · ") || "Empty";
  const missing = need
    .filter(([key, n]) => (p.bin?.[key] || 0) < n)
    .map(([key, n]) => n - (p.bin?.[key] || 0) + " " + names.get(key));
  html += card(
    routeStatus(s, i),
    para(
      priorityNames[rankAt(s, i)] +
        " priority · " +
        stored(p) +
        "/" +
        capacity(s, i) +
        " stored",
    ) +
      para(inventory) +
      (missing.length ? para("Requested · " + missing.join(" · ")) : "") +
      (recipe
        ? para(
            "Makes " +
              products[recipe[0]].name +
              (p.queue?.length ? " in " + left(p.queue[0], m.now) : ""),
          )
        : ""),
  );
  if (r.drain) return html + button("resume", "Keep connected");
  let controls = select("from", "Supply from", choices, r.from ?? "");
  if (store || recipe)
    controls += select(
      "to",
      "Send to",
      store ? choices.filter(([id]) => id !== BARN) : choices,
      r.to ?? "",
    );
  if (store || p.building === 19)
    controls += select(
      "key",
      store ? "Accept" : "Sell",
      store
        ? [
            ["", "All eligible goods"],
            ...Array.from(names).filter(([k]) => acceptsStock(p.building, k)),
          ]
        : Array.from(names).filter(([k]) => k.startsWith("stock.")),
      r.key ?? "",
    );
  const numbers = Array.from({ length: 25 }, (_, j) => [j, j]);
  if (p.building !== POST && p.building !== 6)
    controls += select(
      "target",
      recipe ? "Output target" : "Keep in stock",
      numbers.slice(1),
      r.target,
    );
  controls += select("reserve", "Leave in barn", numbers, r.reserve);
  return (
    html +
    card(
      "Delivery rules",
      controls +
        para(
          "Auto uses local supplies first. Use Priority on the farm map to move urgent deliveries up.",
        ) +
        button(
          "drain",
          p.order ? "Finish export to disconnect" : "Return goods & disconnect",
          !!p.order,
        ),
    )
  );
}
function staff(s, m) {
  const hands = who(s);
  let html = card(
    "One-day contracts",
    para(
      "30 minutes of farm time. No cottage required. Use Team to deploy workers to a zone.",
    ) +
      professions
        .map(({ name, cost }, id) =>
          row(
            name,
            button(
              "temp:" + id,
              "Hire · " + Math.ceil(cost / 2) + "g",
              s.level < 4 || s.coins < Math.ceil(cost / 2),
            ),
          ),
        )
        .join(""),
  );
  if (!hands.length) return html;
  if (!hands.some(([k]) => k === m.hand)) m.hand = hands[0][0];
  const k = m.hand,
    w = s.valley.workers[k];
  const bar = (label, n) =>
    row(label + " " + n, '<meter min="0" max="100" value="' + n + '"></meter>');
  const timetable = w.timetable;
  const id = m.specialty ?? "swift";
  return (
    select(
      "hand",
      "Worker",
      hands.map(([key, v]) => [
        key,
        workerNames[key] + " · " + professions[workerType(key, v)].name,
      ]),
      k,
    ) +
    card(
      w.temporary ? "Contract · " + left(w.temporary, m.now) : "Wellbeing",
      bar("Energy", w.energy ?? 100) +
        bar("Hunger", w.hunger ?? 0) +
        bar("Morale", w.morale ?? 80) +
        para(
          "The kitchen uses 1 wheat per meal. A lounge or cottage restores energy.",
        ) +
        (!w.temporary
          ? para(w.specialty ? specialties[w.specialty] : "No specialty") +
            select("specialty", "Train", Object.entries(specialties), id) +
            button("train", "Train · 80g", w.specialty === id || s.coins < 80)
          : ""),
    ) +
    card(
      "Daily routine",
      para(
        "Direct orders and deliveries finish first. A scheduled break reserves the entire block.",
      ) +
        (timetable
          ? timetable
              .map((v, index) =>
                select(
                  "block:" + index,
                  String(index * 4).padStart(2, "0") +
                    ":00 – " +
                    String(index * 4 + 4).padStart(2, "0") +
                    ":00",
                  blocks.map((name, j) => [j, name]),
                  v,
                ),
              )
              .join("")
          : "") +
        button(
          "schedule",
          timetable ? "Use normal shift" : "Customize schedule",
        ),
    ) +
    html
  );
}
function office(s, m) {
  const project = s.valley.town?.project;
  return (
    para(
      "Build a Farm office. Research one project at a time. Costs include timber and stone.",
    ) +
    techs
      .map(([name, , gold, wood, stone, seconds, pre, perk], i) => {
        const reason = researchBlock(s, i);
        return card(
          name,
          para(perk) +
            (pre != null ? para("After " + techs[pre][0]) : "") +
            (project?.id === i
              ? para("In progress · " + left(project.end, m.now))
              : reason
                ? para(reason)
                : button(
                    "research:" + i,
                    gold +
                      "g · " +
                      wood +
                      " timber · " +
                      stone +
                      " stone · " +
                      seconds +
                      "s",
                  )),
        );
      })
      .join("")
  );
}
function utilities(s) {
  const grid = power(s);
  const list = [...places(s), ...farmFacilities(s).work].filter(
    (i) =>
      [COLD, WIND, SOLAR, BATTERY, RELAY, PUMP].includes(s.plots[i].building) ||
      recipeFor(s.plots[i]),
  );
  return (
    card(
      "Village grid",
      para(grid.generated + " generated · " + grid.demand + " demand") +
        para(grid.charged + " / " + grid.capacity + " stored power-seconds") +
        para(
          "Generators and relays reach six tiles. Power speeds up connected workshops by 20% and doubles cold storage. Solar stops at night.",
        ),
    ) +
    list
      .map((i) =>
        row(
          siteName(s, i),
          "<b>" +
            (s.plots[i].building === PUMP
              ? "Irrigation"
              : powered(s, i)
                ? "Online"
                : "Offline") +
            "</b>",
        ),
      )
      .join("")
  );
}
function trade(s, m) {
  const day = calendar(s, m.now).day,
    t = s.valley.town || {},
    posts = places(s, POST);
  return (
    card(
      "Village Lv. " + villageLevel(s),
      para(
        reputation(s) +
          " reputation · " +
          (t.exports || 0) +
          " exports · " +
          (t.loads || 0) +
          " deliveries",
      ) +
        para(
          "Every 3 reputation earns another 5% on exports up to level 5. Festivals restore morale and energy.",
        ) +
        button(
          "festival",
          t.festival === day
            ? "Festival held"
            : "Host festival · 30g + 2 bread",
          t.festival === day,
        ) +
        para("Requires the Village square and bread in the barn."),
    ) +
    para(
      "Build a trading post and hire a hauler. Complete one contract per post each day. Unfinished orders stay active.",
    ) +
    posts
      .map((i) => {
        const p = s.plots[i];
        const order = (id) => {
          const [label, , n, q, g] = markets[id];
          return para(
            label + " · " + q + " " + products[n].name + " · " + g + "g base",
          );
        };
        return card(
          siteName(s, i),
          !p.route || p.route.drain
            ? para("Connect in Freight first")
            : p.order
              ? order(p.order - 1) +
                para("Awaiting delivery") +
                button("cancel:" + i, "Cancel & return stock")
              : p.lastTrade === day
                ? para("New offers tomorrow")
                : offers(s, m.now)
                    .map(
                      (id) =>
                        order(id) + button("order:" + i + ":" + id, "Accept"),
                    )
                    .join(""),
        );
      })
      .join("")
  );
}
export function townPage(s, m, now) {
  m.now = now;
  return (
    '<div class="villagePanel">' +
    (m.notice ? '<p role="status">' + m.notice + "</p>" : "") +
    { freight, life: staff, office, power: utilities, trade }[m.tab](s, m) +
    "</div>"
  );
}
export function townEdit(s, m, action, value, now) {
  const [cmd, a, b] = action.split(":"),
    p = s.plots[m.site],
    w = s.valley.workers[m.hand],
    r = p?.route;
  delete m.notice;
  const report = (ok, msg, reason) => {
    m.notice = ok ? msg : reason;
    return ok;
  };
  if (cmd === "site" || cmd === "hand" || cmd === "specialty") {
    m[cmd] = cmd === "site" ? +value : value;
    return false;
  }
  if (cmd === "hire" || cmd === "temp") {
    const cost = professions[a].cost,
      discount = cmd === "temp" ? Math.floor(cost / 2) : 0;
    if (s.coins >= cost - discount + (s.valley.goldFloor || 0)) {
      const id = hireRole(
        s,
        +a,
        undefined,
        discount ? now + contractLength : undefined,
      );
      if (id != null) {
        m.hand = String(id);
        m.notice =
          workerNames[id] +
          (discount
            ? " joined for one day"
            : " joined · provide a cottage within two days");
        return true;
      }
    }
    return report(
      false,
      "",
      "Need barn level 4, available workers and gold above reserves.",
    );
  }
  if (cmd === "pause") {
    const h = s.valley.workers[a];
    if (!h) return false;
    h.haulOff = !h.haulOff;
    delete h.checkAt;
    return true;
  }
  if (cmd === "train")
    return report(
      assignTraining(s, w, m.specialty ?? "swift"),
      "Training complete",
      "Check available gold and worker.",
    );
  if (cmd === "research")
    return report(
      research(s, +a, now),
      "Research started",
      "Check requirements.",
    );
  if (cmd === "order")
    return report(
      requestTrade(s, +a, +b, now),
      "Export requested",
      "Offer expired.",
    );
  if (cmd === "cancel" && s.plots[a]?.order) {
    delete s.plots[a].order;
    s.plots[a].route.drain = true;
    return true;
  }
  if (cmd === "festival")
    return report(
      festival(s, now),
      "Festival held · +1 reputation",
      "Need a square, 2 bread and 30 gold above reserves.",
    );
  if (cmd === "connect") return connect(s, m.site);
  if (cmd === "schedule" && w) {
    if (w.timetable) delete w.timetable;
    else w.timetable = [4, 0, 0, 1, 0, 4];
    delete w.checkAt;
    return true;
  }
  if (cmd === "block" && w?.timetable) {
    w.timetable[a] = +value;
    delete w.checkAt;
    return true;
  }
  if (!r) return false;
  if (cmd === "drain" && !p.order) r.drain = true;
  else if (cmd === "resume") delete r.drain;
  else if (["from", "to", "reserve", "target", "key"].includes(cmd)) {
    if (value === "") delete r[cmd];
    else r[cmd] = cmd === "key" ? value : +value;
  } else return false;
  for (const hand of who(s).map(([, h]) => h))
    if (hand.role === 4) delete hand.checkAt;
  return true;
}
