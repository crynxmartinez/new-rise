import { pay } from "./ledger.js";
import { stockPanel } from "./resourcepanel.js";
import { limits, room, expedition } from "./reserves.js";
import { pumpRate, upgraded } from "./utilitytech.js";
import { utilityIcon } from "./utilityicons.js";
import { baseSize, foundation, sizeLabel } from "./footprints.js";
import { drawEstate, dimensions, millRotor } from "./architecture.js";
import { power } from "./grid.js";
import { buildingPower } from "./gridview.js";
import { navigation } from "./trail.js";
import {
  mark,
  actionMark,
  tabIcon,
  serviceNeeds,
  connectionIssue,
  constructionTabs,
  groups as buildingGroups,
} from "./guide.js";
import { seedOrder } from "./seedorder.js";
import { tracked, footprintIds } from "./layout.js";
import { barnCountdown, barnProgress } from "./quests.js";
import { farmDesk } from "./desk.js";
import { siteReview, removalChoices } from "./review.js";
import { residence, tickShelter } from "./residences.js";
import { COTTAGE, paths } from "./catalog.js";
import { plantTree, removeTree } from "./farm.js";
import { trees, treeFor, treeStage, inSeason } from "./orchard.js";
import { fruitTree, fruitIcon } from "./cropart.js";
import { treeWith, cropGroups, cropGroup } from "./plantlist.js";
import { community } from "./community.js";
import { garden } from "./village.js";
import { refreshField } from "./management.js";
import { gameNow } from "./clock.js";
import { panels, views, interact } from "./panels.js";
import { calendar, price, seasons, unlocks } from "./seasons.js";
import {
  buildTime,
  products,
  recipeFor,
  rank,
  stockCode,
  workerNames,
  workerType,
} from "./catalog.js";
import { costText, lacking, partsOf, refundParts, shortText } from "./costs.js";
import { adopt, scheduleSite, remainingTime } from "./valley.js";
import { happiness } from "./livestock.js";
import { facility, person, productIcon } from "./villageart.js";
import {
  assign,
  yards,
  starterKit,
  yardGates,
  links,
  setGate,
  shelter,
  homeCapacity,
  FENCE,
} from "./pastures.js";
import { animalArt, goodArt } from "./animalart.js";
import { ringBell, react } from "./herd.js";
import {
  animalName,
  species,
  herdCapacity,
  maturity,
  capacity as baseCapacity,
  collect,
  feed,
  sellGoods,
} from "./livestock.js";
import {
  schedule,
  offers,
  barter,
  clockText,
  tripTime,
  ivyChest,
} from "./merchant.js";
import { driver } from "./caravan.js";
import { mailbox, structure, tree, boulder } from "./models.js";
import { readyCount, order, completeOrder, refreshOrders } from "./orders.js";
import { buildings, obstacles } from "./land.js";
import {
  canBuild,
  canDismantle,
  dismantle,
  runMill,
  clearingPlan,
} from "./farm.js";
import { produceIcon, materialIcon } from "./portraits.js";
import {
  crops,
  PLOW_COST,
  supplies,
  decor,
  estate,
  trade,
  upgrade,
  affordable,
  upgrades,
} from "./farm.js";
import { barnModel, ornament, oval, sprig } from "./models.js";
export const $ = (s) => document.getElementById(s);
const total = (a) => a.reduce((x, y) => x + y, 0);
const compactNumber = new Intl.NumberFormat("en", {
  notation: "compact",
  maximumFractionDigits: 1,
});
function stockLabel(id, value) {
  const el = $(id);
  const text = id === "coins" ? value.toLocaleString() : String(value);
  if (el.textContent === text) return;
  el.textContent = text;
  if (value >= 10000) el.dataset.short = compactNumber.format(value);
  else delete el.dataset.short;
}
const MAX_ICONS = 512;
const barnLevels = new WeakMap();
function icon(canvas, level) {
  if (canvas.dataset.icon === "barn" && canvas.parentElement?.id === "home") {
    if (barnLevels.get(canvas) === level && barnLevels.has(canvas)) return;
    barnLevels.set(canvas, level);
  }
  canvas.width = canvas.height = 144;
  const g = canvas.getContext("2d", { willReadFrequently: true });
  g.scale(3, 3);
  g.translate(24, 24);
  const kind = canvas.dataset.icon;
  if (kind.startsWith("sapling")) {
    g.translate(0, 20);
    g.scale(0.55, 0.55);
    fruitTree(g, buildings[+kind.slice(7)], 1, false, 0);
  } else if (
    kind.startsWith("stock") &&
    +kind.slice(5) !== 5 &&
    treeWith(+kind.slice(5))
  )
    fruitIcon(g, treeWith(+kind.slice(5)));
  else if (kind.startsWith("stock")) productIcon(g, +kind.slice(5));
  else if (kind.startsWith("friend")) {
    g.translate(0, 21);
    g.scale(0.9, 0.9);
    person(g, { guest: +kind.at(-1), k: 5, step: 0, face: 1 });
  } else if (kind.startsWith("worker")) {
    g.translate(0, 20);
    g.scale(0.87, 0.87);
    person(g, { k: +kind.at(-1), step: 0, face: 1 });
  } else if (kind.startsWith("building") && foundation(+kind.slice(8)).length) {
    const id = +kind.slice(8),
      shape = dimensions({ wings: foundation(id) }),
      scale = 43 / (48 * shape.w + 38 * shape.d);
    g.translate(0, 8);
    g.scale(scale, scale);
    drawEstate(g, id, shape);
    if (id === 3) millRotor(g, shape, 0.25);
  } else if (kind.startsWith("building") && +kind.slice(8) >= 6) {
    g.translate(0, 11);
    g.scale(0.45, 0.45);
    facility(g, +kind.slice(8), 0, {});
  } else if (kind === "obstacle0") {
    g.translate(0, 18);
    g.scale(0.43, 0.43);
    tree(g, 0);
  } else if (kind === "obstacle1") {
    g.translate(0, 8);
    g.scale(0.74, 0.74);
    boulder(g);
  } else if (kind.startsWith("pet")) {
    const id = +kind.slice(3),
      type = id < 5 ? [0, 0, 1, 2, 2][id] : id - 5;
    const size = [1.17, 0.67, 0.86, 1, 0.78, 1, 0.78, 1, 0.6][type];
    g.translate(-2, 16);
    g.scale(size, size);
    animalArt(g, { id, kind: type, face: 1 }, 0.7);
  } else if (kind.startsWith("goods")) goodArt(g, +kind.at(-1));
  else if (kind === "milo" || kind === "ivy") {
    g.translate(2, 18);
    g.scale(0.84, 0.84);
    driver(g, 0, true, kind === "ivy");
  } else if (kind === "mail") {
    g.translate(0, 17);
    g.scale(0.51, 0.51);
    mailbox(g, true);
  } else if (kind.startsWith("building")) {
    const id = +kind.at(-1);
    g.translate(0, [0, 9, 13, 14, 13, 13][id]);
    const k = shelter(id) ? 0.39 : 0.45;
    g.scale(k, k);
    structure(g, id);
  } else if (kind === "barn") {
    g.translate(0, 12);
    g.scale(0.16, 0.16);
    barnModel(g, level);
  } else if (kind === "place" || kind.startsWith("items")) {
    const i = kind === "place" ? 1 : +kind.at(-1);
    g.translate(0, i ? 17 : 6);
    g.scale(0.5, 0.5);
    ornament(g, i);
  } else if (kind.startsWith("materials")) {
    materialIcon(g, +kind.at(-1));
  } else if (kind === "coin") {
    for (const [r, color] of [
      [17, "#c26a1c"],
      [15, "#ffe791"],
      [12, "#ef9b24"],
    ])
      oval(g, 0, 0, r, r, color);
    g.fillStyle = "#ffe588";
    g.rotate(0.785);
    g.fillRect(-6, -6, 12, 12);
  } else if (kind === "plant") {
    oval(g, 0, 13, 17, 6, "#b86b34");
    g.lineWidth = 3;
    g.strokeStyle = "#9acd46";
    g.beginPath();
    g.moveTo(0, 14);
    g.lineTo(0, -4);
    g.stroke();
    for (const d of [-1, 1]) {
      oval(
        g,
        d * 9,
        d === 1 ? -10 : -4,
        6,
        12,
        d === 1 ? "#b8ed54" : "#79c740",
        d * 0.84,
      );
    }
  } else if (kind === "demolish") {
    // Short iron sledge with a leather grip.
    g.rotate(-0.72);
    g.fillStyle = "#663526";
    g.fillRect(-3.5, -11, 7, 34);
    g.fillStyle = "#f1a446";
    g.fillRect(-2.5, -9, 5, 30);
    g.fillStyle = "#bd502b";
    g.fillRect(-3.5, 9, 7, 12);
    g.fillStyle = "#ffcb74";
    for (const y of [8, 18]) g.fillRect(-3.5, y, 7, 2);
    for (const [x, y, w, h, color] of [
      [-16, -17, 32, 14, "#324453"],
      [-15, -16, 30, 9, "#91acb9"],
      [-14, -16, 28, 3, "#edf5ec"],
      [-16, -17, 4, 13, "#c5dbe0"],
      [12, -17, 4, 13, "#658494"],
      [-5, -18, 10, 15, "#84432a"],
      [-4, -18, 8, 12, "#ec7439"],
      [-4, -18, 8, 3, "#ffd279"],
    ]) {
      g.fillStyle = color;
      g.fillRect(x, y, w, h);
    }
  } else if (kind === "utilities") {
    utilityIcon(g, "power", -8, -3, 33);
    utilityIcon(g, "water", 10, 6, 24);
  } else if (kind === "water") {
    // Enamel watering can for hand watering.
    g.lineWidth = 3;
    g.strokeStyle = "#9be4e8";
    g.beginPath();
    g.arc(-10, 2, 9, 1, 5);
    g.stroke();
    g.fillStyle = "#419fad";
    g.beginPath();
    g.moveTo(3, 4);
    g.lineTo(16, -7);
    g.lineTo(18, -4);
    g.lineTo(6, 11);
    g.fill();
    g.fillStyle = "#327787";
    g.beginPath();
    g.roundRect(-13, -6, 21, 21, 4);
    g.fill();
    g.fillStyle = "#6bd2d1";
    g.fillRect(-13, -4, 21, 15);
    g.fillStyle = "#c9fff1";
    g.fillRect(-13, -6, 21, 3);
    g.fillStyle = "#ffcd66";
    g.fillRect(13, -9, 7, 6);
    utilityIcon(g, "water", 16, 7, 11);
    utilityIcon(g, "water", -3, 4, 13);
  } else if (kind === "plow") {
    g.rotate(0.72);
    g.fillStyle = "#f8b454";
    g.fillRect(-2.5, -21, 5, 43);
    g.fillStyle = "#ffe299";
    g.fillRect(-2.5, -21, 2, 43);
    g.fillStyle = "#b5cbd6";
    g.fillRect(-14, -17, 19, 8);
    g.fillStyle = "#f2ffff";
    g.fillRect(-16, -17, 4, 8);
    g.fillStyle = "#874933";
    g.fillRect(-4, -17, 8, 8);
  } else if (kind === "sell") {
    g.fillStyle = "#cb833f";
    g.fillRect(-15, -8, 30, 25);
    g.fillStyle = "#633523";
    g.fillRect(-12, -4, 24, 13);
    for (let i = 0; i < 5; i++)
      oval(g, -9 + i * 5, 6, 3, 3, i % 2 ? "#bfd63e" : "#ff6849");
    g.fillStyle = "#ffcc69";
    g.fillRect(-18, 8, 36, 4);
    for (let i = 0; i < 5; i++) {
      g.fillStyle = i % 2 ? "#fff1bc" : "#f25737";
      g.fillRect(-20 + i * 8, -15, 8, 10);
      oval(g, -16 + i * 8, -5, 4, 4, g.fillStyle);
    }
  } else if (kind === "harvest") {
    for (let i = 0; i < 3; i++) {
      g.save();
      g.translate((i - 1) * 9, 5);
      sprig(g, [0, 1, 2][i], 1);
      g.restore();
    }
    g.fillStyle = "#c27531";
    g.fillRect(-15, 3, 30, 14);
    g.fillStyle = "#ffcb69";
    g.fillRect(-18, 2, 36, 4);
    g.fillRect(-15, 11, 30, 2);
  } else {
    const n = Number(kind.match(/\d+$/)?.[0] || 0);
    if (n >= 6) {
      g.translate(0, 15);
      g.scale(1.35, 1.35);
      sprig(g, n, 0);
    } else produceIcon(g, n, kind.startsWith("seeds"));
  }
}
const portrait = (name) => '<canvas data-icon="' + name + '"></canvas>';
const button = (label, act, disabled = false, primary = false) =>
  '<button class="action ' +
  (primary ? "primary" : "") +
  '" data-do="' +
  act +
  '" ' +
  (disabled ? "disabled" : "") +
  ">" +
  actionMark(act) +
  label +
  "</button>";
// Forty kinds of seeds are easier to scan under a few headings.
const byGroup = (cards) =>
  cropGroups
    .map((name, group) => {
      const own = cards
        .map((card, id) => ({ card, id }))
        .filter(({ id }) => cropGroup(id) === group)
        .sort((a, b) => crops[a.id].level - crops[b.id].level)
        .map(({ card }) => card)
        .join("");
      return own && `<h2 class="crop-group">${name}</h2>${grid(own)}`;
    })
    .join("");
const cropInfo = (c) =>
  (c.regrow ? " · 3 picks, " + c.regrow + "s regrowth" : "") +
  (c.bonus !== undefined ? " · " + seasons[c.bonus] + " +15%" : "");
function seedSource(c, season) {
  if (c.exclusive) return "Traveling merchant only";
  if (c.season !== undefined && c.season !== season)
    return "Buy in " + seasons[c.season];
  return "";
}
const grid = (content) => '<div class="catalog">' + content + "</div>";
function card(pic, name, quantity, details, actions = "", locked = false) {
  return (
    '<article class="goods' +
    (locked ? " locked" : "") +
    '"><div class="illustration">' +
    portrait(pic) +
    "<span>" +
    (locked ? "Lv. " + locked : "× " + quantity) +
    "</span></div><h2>" +
    name +
    "</h2><small>" +
    details +
    '</small><div class="choices">' +
    actions +
    "</div></article>"
  );
}
const byproducts = [
  { key: "fertilizer", name: "Fertilizer", icon: "goods6", price: 12 },
];
function saleCard(icon, name, have, unit, action, space, bonus = false) {
  const qty = Math.min(have, Math.floor(space / unit));
  const limited = qty < have;
  const info = unit + " gold each" + (bonus ? " · +15%" : "");
  const summary = !qty
    ? "Spend " + (unit - space) + " gold or build a bank to sell 1"
    : qty === 1
      ? "Only 1 fits in gold storage"
      : (qty * unit).toLocaleString() +
        " gold · " +
        (limited
          ? (have - qty).toLocaleString() + " left in barn"
          : "Entire stack");
  return card(
    icon,
    name,
    have,
    info +
      (limited || qty > 1
        ? '<span class="sale-summary">' + summary + "</span>"
        : ""),
    button("Sell 1", action + ":1", !qty, qty === 1) +
      (qty > 1
        ? button(
            limited ? "Sell max · " + qty.toLocaleString() : "Sell all",
            action + ":" + qty,
            false,
            true,
          )
        : ""),
  );
}
const groups = [
  ["stock", "Fruit, crafts & special goods", products],
  ["produce", "Produce", crops],
  ["goods", "Animal goods", species.map((a) => ({ name: a.product }))],
  ["seeds", "Seeds", crops],
  ["materials", "Materials", supplies],
  ["items", "Decorations", decor],
];
function shelves(s) {
  return groups
    .map(([key, label, list]) => {
      const items = list
        .map((item, i) => {
          const count = (key === "stock" ? s.valley.stock : s[key])[i];
          if (!count) return "";
          const link = {
            stock: "sell",
            produce: "sell",
            goods: "sell",
            materials: "materials",
            seeds: "sow:" + i,
            items: "put:" + i,
          }[key];
          return (
            '<button class="stored" data-do="' +
            link +
            '">' +
            portrait(key + i) +
            "<span>" +
            item.name +
            "</span><b>× " +
            count +
            "</b></button>"
          );
        })
        .join("");
      return (
        "<section><h2>" +
        label +
        '</h2><div class="shelf">' +
        (items || "<small>Empty</small>") +
        "</div></section>"
      );
    })
    .join("");
}
const row = (pic, name, details, actions = "") =>
  '<div class="row">' +
  portrait(pic) +
  "<div><b>" +
  name +
  "</b><small>" +
  details +
  "</small></div>" +
  actions +
  "</div>";
function letter(s, slot) {
  const o = order(s, slot);
  const lines = o.goods
    .map(
      ({ id, quantity }) =>
        '<div class="request">' +
        portrait("produce" + id) +
        "<span>" +
        crops[id].name +
        '</span><b class="' +
        (s.produce[id] >= quantity ? "enough" : "") +
        '">' +
        s.produce[id] +
        " / " +
        quantity +
        "</b></div>",
    )
    .join("");
  const key = slot + ":" + o.number;
  return (
    '<article class="letter"><h2>' +
    o.customer +
    '</h2><div class="shopping">' +
    lines +
    '</div><div class="reward">' +
    portrait("coin") +
    o.gold +
    " gold <b>+" +
    o.xp +
    ' XP</b></div><div class="choices">' +
    button("Deliver", "deliver:" + key, !o.ready, true) +
    button("Skip", "skip:" + key) +
    "</div></article>"
  );
}
const requirements = (b, parts) => costText(b.wood, b.stone, parts);
function buildingDescription(s, b, id) {
  if (id === 57)
    return b.description.replace("40 L/min", pumpRate(s) + " L/min");
  return [52, 53].includes(id) && upgraded(s, 2)
    ? b.description + " Tuning adds 3 kW per level while generating."
    : b.description;
}
function blueprint(s, b, i) {
  const kit = starterKit(s);
  const cost = kit[i]
    ? i === FENCE
      ? kit[i] + " free panels"
      : "Free starter home"
    : requirements(b, partsOf(i));
  const yardCost = (kit[i] ? 0 : b.wood) + Math.max(0, 16 - kit[FENCE]);
  const locked = b.level > s.level;
  const short = kit[i] ? "" : shortText(s, b.wood, b.stone, partsOf(i)),
    refinedShort = !kit[i] && lacking(s, partsOf(i)).length > 0;
  return (
    '<article class="goods" data-plan="' +
    i +
    '"><div class="illustration">' +
    portrait("building" + i) +
    "</div><div><h2>" +
    b.name +
    "</h2><small>" +
    buildingDescription(s, b, i) +
    "</small>" +
    serviceNeeds(i) +
    "<strong>" +
    baseSize(i).join(" × ") +
    " tiles · " +
    (cost || "Free") +
    (buildTime(i) ? " · " + buildTime(i) + "s" : "") +
    "</strong>" +
    (locked
      ? '<small class="missing">Unlock at Barn Lv. ' + b.level + "</small>"
      : short.length
        ? '<small class="missing">Need ' + short + " more</small>"
        : "") +
    '<div class="choices">' +
    (locked
      ? button("View upgrade", "upgrade")
      : shelter(i)
        ? button(
            "5×5 yard" + (yardCost ? " · " + yardCost + " timber" : ""),
            "yard:" + i,
            locked || s.materials[0] < yardCost,
            true,
          ) + button("Home only", "design:" + i, !canBuild(s, i))
        : button("Build", "design:" + i, !canBuild(s, i), true)) +
    (!locked && short
      ? refinedShort
        ? button("Make materials", "makeFor:" + i)
        : button("Get materials", "materials")
      : "") +
    (!locked && s.level >= 4 && !shelter(i) && i !== FENCE && short
      ? button("Plan", "planSite:" + i)
      : "") +
    "</div></div></article>"
  );
}
import { instantBarn } from "./testing.js";
import { touchBar, touchWords } from "./touchbar.js";
import { worksDesk } from "./worksdesk.js";
import { importOffers } from "./imports.js";
import { finishBarnUpgrade } from "./valley.js";
import { revealTools } from "./unlocks.js";
export function hud(state, commit) {
  const extra = panels(state, { button, row, portrait, blueprint });
  const s = state.game,
    dialog = document.querySelector("dialog");
  const social = community(state, {
    row,
    button,
    portrait,
    open,
    tool,
    commit,
    refresh,
    say,
  });
  const review = siteReview(state, dialog, {
    button,
    open,
    tool,
    refresh,
    say,
    commit,
  });
  // Reuse artwork in long lists and repeated search results without retaining detached DOM.
  // The limit must stay above the number of pictures on the longest page. Below
  // it every picture is redrawn each time that page refreshes.
  const art = new Map();
  function drawIcons(root) {
    for (const canvas of root.querySelectorAll("canvas[data-icon]")) {
      const kind = canvas.dataset.icon;
      const key = kind === "barn" ? kind + s.level : kind;
      let tile = art.get(key);
      if (!tile) {
        tile = document.createElement("canvas");
        tile.dataset.icon = kind;
        icon(tile, s.level);
        if (art.size >= MAX_ICONS) art.delete(art.keys().next().value);
        art.set(key, tile);
      }
      canvas.width = canvas.height = tile.width;
      canvas.getContext("2d").drawImage(tile, 0, 0);
    }
  }
  const desk = farmDesk(state, dialog, {
    drawIcons,
    button,
    portrait,
    open,
    tool,
    commit,
    refresh,
    say,
  });
  const works = worksDesk(state, {
    button,
    row,
    portrait,
    open,
    tool,
    commit,
    refresh,
    say,
  });
  let shownTrip;
  let current = "",
    timer;
  const order = seedOrder(s, icon, seedSource, () => {
    commit();
    refresh();
    if (current === "plant") open("plant");
  });
  const onPhone = () => !$("phoneTop").hidden;
  const strip = touchBar(state, { tool, open, refresh });
  function say(message) {
    clearTimeout(timer);
    $("status").textContent = onPhone() ? touchWords(message) : message;
    $("status").hidden = false;
    timer = setTimeout(() => ($("status").hidden = true), 2200);
  }
  // Keep the original buttons under the pointer during repeat purchases.
  const stock = {
    seeds: crops,
    materials: supplies,
    items: decor,
    adopt: species,
  };
  function updateShop() {
    if (!Object.hasOwn(stock, current)) return;
    const adopting = current === "adopt";
    const capacity = adopting ? herdCapacity(s) : 0;
    const full = adopting && s.animals.length >= capacity;
    $("shopGold").textContent = s.coins.toLocaleString() + " gold";
    if (adopting) {
      $("animalHomeSlots").textContent = capacity - baseCapacity;
      $("herdSize").textContent =
        s.animals.length +
        " / " +
        capacity +
        (full ? " animals · Full" : " animals");
    }
    for (const card of $("body").querySelectorAll(".goods:not(.locked)")) {
      const buttons = card.querySelectorAll(".choices button");
      if (
        !buttons.length ||
        !/^(trade|rare|adoptPet):/.test(buttons[0].dataset.do)
      )
        continue;
      const id = Number(buttons[0].dataset.do.split(":")[1]);
      const count = adopting
        ? s.animals.filter((a) => a.kind === id).length
        : s[current][id];
      card.querySelector(".illustration span").textContent = "× " + count;
      for (const button of buttons) {
        const [cmd, , amount] = button.dataset.do.split(":");
        const units = adopting
          ? cmd === "rare"
            ? 2
            : 1
          : cmd === "seedQuantity"
            ? 1
            : Number(amount);
        button.disabled =
          full ||
          (stock[current][id].level || 1) > s.level ||
          s.coins < stock[current][id].cost * units;
      }
    }
  }
  function barnLabel(now) {
    const n = estate(s).size;
    const label = state.saveError
      ? "Session only · Save unavailable"
      : s.barnUntil
        ? "Lv. " +
          s.level +
          " → " +
          (s.level + 1) +
          " · " +
          barnCountdown(s, now)
        : "Barn Lv. " + s.level + " · " + n + " × " + n;
    if ($("level").textContent !== label) {
      $("level").textContent = label;
      $("phoneLevel").textContent = state.saveError
        ? "Save!"
        : "Lv. " + s.level + (s.barnUntil ? " ↑" : "");
    }
  }
  function refresh() {
    order.sync();
    if (dialog.open) {
      updateShop();
      if (current === "zones") refreshField(state, dialog);
    }
    revealTools(s, $);
    barnLabel(gameNow());
    $("badge").textContent =
      "Lv. " + s.level + (s.barnUntil ? " → " + (s.level + 1) : "");
    stockLabel("coins", s.coins);
    $("coins").title = "Gold capacity · " + limits(s)[2].toLocaleString();
    stockLabel(
      "stock",
      total(s.produce) +
        total(s.goods) +
        total(s.valley.stock) +
        (s.fertilizer || 0),
    );
    state.ready = readyCount(s);
    $("mailCount").textContent = state.ready
      ? state.ready + " ready"
      : "Orders";
    $("mail").classList.toggle("ready", !!state.ready);
    const mode = $("mode");
    const phone = onPhone();
    const touchHarvest = phone && state.tool === "harvest";
    desk.refreshTools();
    mode.hidden = !state.tool || !!state.management;
    $("demolitionTools").hidden = state.tool !== "demolish";
    const placing = state.tool === "construct" && state.design !== FENCE;
    const rotate =
      phone &&
      state.tool === "construct" &&
      (state.design === FENCE ||
        (!state.withYard &&
          baseSize(state.design)[0] !== baseSize(state.design)[1]));
    $("rotateSite").hidden = !rotate;
    $("soilTools").hidden =
      !rotate &&
      !touchHarvest &&
      !placing &&
      !["plow", "plant", "unplow"].includes(state.tool);
    $("findLot").hidden = !placing;
    $("unplow").hidden =
      rotate || touchHarvest || placing || state.tool === "plant";
    $("fieldBox").hidden = rotate || placing || state.tool === "unplow";
    $("fieldBox").textContent =
      touchHarvest && state.harvestBox ? "Use brush" : "Select box";
    mode.textContent =
      state.boxText ||
      {
        work:
          state.job &&
          workerNames[state.worker] +
            " · " +
            state.job.action +
            " · Drag tile corner to corner",
        zone: "Draw a zone · Drag corner to corner",
        carry:
          "Carrying " +
          animalName(state.carry, s) +
          " · Click grass to put down · Esc to cancel",
        restore: "Place stored decoration · Select open grass",
        edit:
          state.moving == null
            ? "Edit layout · Choose an object"
            : "Move · Select open land",
        sapling:
          buildings[state.design]?.name +
          " · " +
          buildings[state.design]?.cost +
          " gold each · " +
          Math.floor(s.coins / buildings[state.design]?.cost) +
          " affordable · Esc to finish",
        plant:
          crops[state.seed]?.name +
          " seeds × " +
          s.seeds[state.seed] +
          " · Drag to plant",
        moveArea: "Move area · Drag around the structures",
        copyArea: "Copy layout · Drag around the structures",
        resizeZone:
          "Resize · Drag a corner or draw new bounds · Ctrl+Z to undo",
        layoutDrop: "Click the top corner of the new area",
        draft: "Blueprint · Click to add or remove",
        boxPlant: "Plant · Drag tile corner to corner",
        boxPlow: "Plow · Drag tile corner to corner",
        demolish: "Drag to preview",
        unplow: "Restore grass · Free · Drag over empty soil",
        plow: "Plow · " + PLOW_COST + " gold per tile · Drag across grass",
        water:
          "Water · Drag across dry crops and trees · Rain and sprinklers help",
        harvest: "Harvest · Alt + drag a tile box · Esc to finish",
        construct: paths.includes(state.design)
          ? buildings[state.design].name + " · Drag to build · Shift to pan"
          : state.design === FENCE
            ? "Fence · Drag a line or rectangle · R to rotate"
            : (state.planOnly ? "Plan · " : "") +
              buildings[state.design]?.name +
              (state.withYard
                ? " · Place 5×5 yard"
                : " · " +
                  baseSize(state.design, state.rotated).join(" × ") +
                  " · Click grass" +
                  (baseSize(state.design)[0] !== baseSize(state.design)[1]
                    ? " · R to rotate"
                    : "")),
        mailmove: "Move mailbox · Click open grass inside the fence",
        protect: "Keep clear · Drag a box to stop regrowth · Esc to finish",
        regrow: "Restore nature · Drag over green tiles · Esc to finish",
        gather: "Gather · Click a tree or rock to see the cost",
        place:
          state.item === -1
            ? "Select an item to store"
            : decor[state.item]?.name + " × " + s.items[state.item],
      }[state.tool] ||
      "";
    if (phone) strip.sync(mode.textContent);
    else strip.off();
    for (const b of document.querySelectorAll("nav button:not(#mode)"))
      b.setAttribute(
        "aria-pressed",
        b.dataset.do
          ? b.dataset.do === "filterRemoval:" + state.demolitionFilter
          : b.id === state.tool,
      );
    icon(document.querySelector("#home canvas"), s.level);
  }
  function tool(name) {
    if (state.management && !["survey", "priority", "zone"].includes(name))
      state.closeManager();
    if (name !== "carry") delete state.carry;
    if (name !== "construct") {
      delete state.assignTo;
      delete state.planOnly;
    }
    if (name !== "edit") state.moving = null;
    delete state.suggested;
    delete state.touchSite;
    state.panning = false;
    state.harvestBox = false;
    state.tool = name;
    dialog.close();
    refresh();
  }
  let millTimer,
    receipt = "";
  dialog.addEventListener("close", () => {
    if (!dialog.open) review.clear();
    clearTimeout(millTimer);
    receipt = "";
  });
  let lastAnimalTick = -1;
  function tickAnimals(now, force = false) {
    if (!force && lastAnimalTick === Math.floor(now / 500)) return;
    lastAnimalTick = Math.floor(now / 500);
    let ready = 0,
      babies = 0;
    for (const a of s.animals) {
      if (a.ready <= now) ready++;
      if (a.nest?.due <= now) babies++;
    }
    $("animalCount").textContent = babies
      ? babies + (babies === 1 ? " baby ready" : " babies ready")
      : ready
        ? ready + " ready"
        : s.animals.length + " on farm";
    if (!dialog.open) return;
    if (current === "manage") tickShelter(s, state.selected, dialog, now);
    if (current !== "animals") return;
    const nursery = dialog.querySelector('[data-do="nursery"]');
    if (nursery) nursery.textContent = babies ? "Breed · " + babies : "Breed";
    if (
      dialog.querySelectorAll(".animal-list article").length !==
      s.animals.length
    )
      return open("animals");
    $("wheatCount").textContent = s.produce[1] + " wheat in barn";
    for (const [i, data] of s.animals.entries()) {
      const sec = Math.max(0, Math.ceil((data.ready - now) / 1000));
      const spec = species[data.kind],
        action = state.herd[i]?.action || "Exploring";
      const enclosure =
        data.home === undefined
          ? state.herd[i]?.zone
            ? "Fenced"
            : "Free range"
          : yards(s).homes.get(data.home)
            ? "Fenced"
            : "Open";
      $("activity" + i).textContent = "♥ " + happiness(data) + " · " + action;
      $("yield" + i).textContent =
        enclosure +
        " · " +
        spec.product +
        (sec ? " in " + clockText(sec) : " ready");
      const btn = $("care" + i);
      btn.textContent = sec
        ? data.fed
          ? "Fed"
          : data.trait === 2
            ? "Forage"
            : "Feed wheat"
        : spec.action;
      btn.disabled =
        sec > 0 && (data.fed || (data.trait !== 2 && !s.produce[1]));
    }
  }
  function visitAnimal(id, quick = false) {
    if (quick && collect(s, id)) {
      react(state.herd, id);
      commit();
      refresh();
      return say(
        "+1 " + species[s.animals[id].kind].product + " stored in barn",
      );
    }
    open("animals");
    $("care" + id)
      .closest("article")
      .scrollIntoView({ block: "nearest" });
    $("care" + id)
      .closest("article")
      .classList.add("chosen");
  }
  const trail = navigation(dialog, state, open);
  let drawn = "";
  function open(view, initialTab, automatic = false) {
    trail.refresh(current, view);
    if (state.management) state.closeManager();
    clearTimeout(millTimer);
    if (view !== "review" && state.review) review.clear();
    const zoneKey = view === "zones" ? String(state.zoneId ?? "") : "";
    const changed =
      !dialog.open || current !== view || dialog.dataset.zone !== zoneKey;
    dialog.dataset.zone = zoneKey;
    const scrollTop = changed ? 0 : $("body").scrollTop;
    const highlighted = !changed
      ? $("body").querySelector(".chosen-plan canvas")?.dataset.icon
      : null;
    if (changed) receipt = "";
    current = view;
    $("status").hidden = true;
    state.hover = -1;
    $("tip").hidden = true;
    let title,
      html = "",
      foot = "",
      tabs = [];
    const n = estate(s).size;
    const page = works.page(view) || desk.page(view) || social.page(view);
    if (view === "review") ({ html, title, foot, tabs } = review.page());
    else if (page) ({ html, title, foot, tabs } = page);
    else if (views.includes(view)) {
      ({ html, title, foot, tabs } = extra.page(view));
    } else if (view === "clear") {
      const { counts, cost, jobs } = clearingPlan(s, state.clearSites);
      title =
        jobs.length > 1
          ? "Clear the site"
          : counts[0]
            ? "Chop tree"
            : "Mine rock";
      html =
        counts
          .map((count, id) => {
            if (!count) return "";
            const item = obstacles[id];
            return row(
              "obstacle" + id,
              count + " " + item.name.toLowerCase() + (count === 1 ? "" : "s"),
              item.seconds + "s · " + count * item.cost + " gold",
              '<strong class="clear-reward">' +
                portrait("materials" + id) +
                "+" +
                count * item.yield +
                " " +
                supplies[id].name.toLowerCase() +
                "</strong>",
            );
          })
          .join("") +
        (jobs.length && jobs.every((j) => s.kept?.[j.i])
          ? "<p>Protected land · No regrowth after clearing.</p>"
          : "<p>Wild trees and rocks return after 3 minutes. Use Build → Land care to keep an area clear.</p>") +
        "<p>Pay now. Materials go straight to your barn when the work finishes." +
        (jobs.length > 1 ? " All jobs run together." : "") +
        "</p>";
      if (state.tool === "construct")
        html +=
          "<p>Construction starts automatically when the site is clear. Keep the building materials in your barn.</p>";
      foot =
        '<b class="balance">' +
        portrait("coin") +
        s.coins +
        " gold</b>" +
        button(
          cost > s.coins
            ? "Need " + (cost - s.coins) + " more gold"
            : "Clear · " + cost + " gold",
          "startClear",
          cost > s.coins || !jobs.length,
          true,
        );
    } else if (view === "animals" || view === "adopt") {
      title = "Farm animals";
      tabs = [
        ["animals", "My animals"],
        ["adopt", "Add animals"],
        ["herdDesk", "Manage herd"],
        ["nursery", "Breed"],
        ["directory", "Buildings"],
      ];
      if (view === "animals") {
        html =
          '<div class="animal-list">' +
          s.animals
            .map((a, i) => {
              const spec = species[a.kind];
              return (
                "<article>" +
                portrait("pet" + (i < 5 ? i : 5 + a.kind)) +
                '<div><button class="family-link" title="Family, traits and rehoming" data-do="family:' +
                i +
                '"><b>' +
                (a.rare ? "★ " : "") +
                animalName(i, s) +
                (a.born && gameNow() - a.born < maturity ? " · Young" : "") +
                " · " +
                spec.name +
                '</b> ↗</button><small><span id="activity' +
                i +
                '"></span><span class="yield" id="yield' +
                i +
                '"></span></small></div><div class="care">' +
                button("Pick up", "carry:" + i) +
                button("Find", "find:" + i) +
                button("Pet", "pet:" + i) +
                '<button class="action primary" data-do="care:' +
                i +
                '" id="care' +
                i +
                '"></button></div></article>'
              );
            })
            .join("") +
          "</div>";
        foot =
          '<div class="feednote"><b id="wheatCount"></b><small>One wheat halves the time left.</small></div>' +
          button("Ring bell", "bell") +
          button("Sell goods", "sell");
      } else {
        const capacity = herdCapacity(s);
        html =
          '<div class="desk-note">' +
          species.length +
          " species · " +
          (s.level < 8
            ? "Rare variants unlock at barn level 8"
            : "Regular and rare variants available") +
          "</div>" +
          "<p>" +
          baseCapacity +
          ' base spaces + <b id="animalHomeSlots"></b> from animal homes. Each animal home adds 4 spaces, plus 2 per upgrade. Leave room for animals to walk.</p><div class="choices">' +
          button("Build animal homes", "construct") +
          button("Manage buildings", "directory") +
          "</div>" +
          grid(
            species
              .map((a, i) =>
                card(
                  "pet" + (5 + i),
                  a.name,
                  s.animals.filter((b) => b.kind === i).length,
                  (a.home ? buildings[a.home].name + " · " : "") +
                    a.product +
                    " every " +
                    a.seconds +
                    "s · " +
                    a.price +
                    " gold",
                  button(
                    a.level > s.level
                      ? "Barn Lv. " + a.level
                      : "Buy · " + a.cost + " gold",
                    "adoptPet:" + i,
                    a.level > s.level ||
                      s.coins < a.cost ||
                      s.animals.length >= capacity,
                    true,
                  ) +
                    (s.level >= 8
                      ? button(
                          "Rare · " + 2 * a.cost,
                          "rare:" + i,
                          s.coins < a.cost * 2 || s.animals.length >= capacity,
                        )
                      : ""),
                ),
              )
              .join(""),
          );
        foot =
          '<b id="shopGold"></b><span id="herdSize" aria-live="polite"></span>';
      }
    } else if (view === "merchant") {
      title = "Milo’s traveling shop";
      const now = gameNow(),
        clock = schedule(s, now);
      const parked = clock.status === "parked";
      if (shownTrip !== clock.visit) receipt = "";
      shownTrip = clock.visit;
      if (clock.ivy) title = "Ivy’s caravan";
      const status = {
        parked: "Leaving in ",
        away: "Next stop · ",
        arriving: "Arriving in ",
        leaving: "On the road · ",
      }[clock.status];
      html =
        '<div class="courier"><span>Visit ' +
        (clock.visit + 1) +
        " · One of each per trip</span><span>" +
        status +
        '<b id="shopTime">' +
        tripTime(clock) +
        '</b></span></div><p role="status">' +
        (receipt ||
          (parked
            ? "Fresh from the valley! I’m buying a crop for the journey home."
            : "You can preview the goods here. Trade when the cart stops.")) +
        "</p>";
      html += grid(
        offers(s, now)
          .map((o, i) => {
            const count = o.count;
            const label = o.sold
              ? i === 2
                ? "Delivered"
                : "Sold out"
              : (i === 2 ? "Deliver · +" : "Buy · ") + o.price + " gold";
            return card(
              o.icon,
              o.label,
              count,
              o.description,
              button(
                label,
                "barter:" + i + ":" + clock.visit,
                !parked || !o.canTrade || o.sold,
                true,
              ),
            );
          })
          .join(""),
      );
      const parts = importOffers(s, clock.visit);
      if (parts.length)
        html +=
          "<h2>Building materials</h2><p>A few refined parts each visit, for when a workshop is missing. Making your own is far cheaper.</p>" +
          parts
            .map((o) =>
              row(
                "stock" + o.n,
                o.qty + " × " + products[o.n].name,
                s.valley.stock[o.n] + " in barn",
                button(
                  o.sold ? "Sold out" : "Buy · " + o.cost + " gold",
                  "buyImport:" + o.n + ":" + clock.visit,
                  !parked || o.sold || s.coins < o.cost,
                ),
              ),
            )
            .join("");
      const n = clock.visit % 3;
      html += row(
        "goods" + n,
        "Premium request",
        "2 × " + species[n].product + " · " + species[n].price * 4 + " gold",
        button(
          s.valley.premium === clock.visit ? "Sold" : "Supply",
          "premium:" + clock.visit,
          !parked || s.goods[n] < 2 || s.valley.premium === clock.visit,
          true,
        ),
      );
      if (clock.ivy)
        html += row(
          "stock8",
          "Ivy’s supply chest",
          "1 building supply + " + ivyChest(clock.visit).label + " · 30 gold",
          button(
            s.valley.ivy === clock.visit ? "Sold out" : "Buy",
            "ivy:" + clock.visit,
            !parked || s.coins < 30 || s.valley.ivy === clock.visit,
          ),
        );
      foot =
        '<b class="balance">' +
        portrait("coin") +
        s.coins +
        " gold</b>" +
        (clock.status === "away" || clock.status === "leaving"
          ? button("Seed orders", "minimum")
          : button("Watch arrival", "watch"));
    } else if (view === "mail") {
      title = "Delivery orders · Day " + (calendar(s).day + 1);
      tabs = [
        ["mail", "Orders"],
        ["favors", "Favors"],
        ["dispatch", "Special delivery"],
      ];
      html =
        '<div class="courier"><span>' +
        s.delivered +
        " delivered · " +
        s.xp +
        " XP</span><span>" +
        (50 - (s.xp % 50)) +
        ' XP to 25 bonus gold</span></div><progress max="50" value="' +
        (s.xp % 50) +
        '"></progress><p role="status">' +
        (receipt ||
          "New requests every day at 08:00. Unfinished orders expire without a penalty.") +
        "</p>" +
        grid(s.orders.map((_, i) => letter(s, i)).join(""));
      foot =
        button("Move mailbox", "relocate") +
        button(schedule(s).ivy ? "Ivy’s cart" : "Milo’s cart", "merchant") +
        button("Plant seeds", "plant", false, true);
    } else if (view === "landCare") {
      title = "Land care";
      html =
        "<p>Keep grass open for your village, yards and paths. This is free and never affects your planted crops or fruit trees.</p>" +
        row(
          "plow",
          "Restore grass",
          "Drag over empty plowed soil. Farmers skip restored tiles until you plow again.",
          button("Restore grass", "unplow"),
        ) +
        row(
          "obstacle0",
          "Keep clear",
          "Drag a box over your farm. Existing trees and rocks still need clearing once.",
          button("Mark land", "protect", false, true),
        ) +
        row(
          "obstacle1",
          "Restore nature",
          "Undo protection to let wild trees and stone return. Leave woodlots and quarries unmarked for workers.",
          button("Restore", "regrow"),
        ) +
        "<p>Green tiles show protected land while either tool is active. Press Esc when finished.</p>";
      foot = button("Construction", "construct") + button("Gather", "gather");
    } else if (view === "directory") {
      title = "My buildings";
      tabs = constructionTabs;
      const groups = ["Homes & shelters", "Production & facilities"];
      const lists = ["", ""];
      const grid = power(s);
      s.plots.forEach((p, i) => {
        if (!p || !buildTime(p.building) || garden(p)) return;
        const home = p.building === COTTAGE || shelter(p.building);
        const place =
          "Tile " +
          ((i % 100) + 1) +
          ", " +
          (Math.floor(i / 100) + 1) +
          " · " +
          sizeLabel(p.wings) +
          " tiles";
        const status = p.until
          ? "Building"
          : p.building === COTTAGE
            ? (Object.entries(s.valley.workers).find(
                ([, w]) => w.home === i,
              )?.[0] ?? null)
            : null;
        const resident = p.until
          ? p.upgrading
            ? "Upgrading"
            : "Under construction"
          : p.building === COTTAGE && !p.until
            ? status === null
              ? "Vacant"
              : workerNames[status]
            : shelter(p.building)
              ? s.animals.filter((a) => a.home === i).length +
                " / " +
                homeCapacity(p) +
                " assigned"
              : "";
        const fault = connectionIssue(grid, p.building, i);
        lists[home ? 0 : 1] += row(
          "building" + p.building,
          buildings[p.building].name + " · Lv. " + rank(p),
          place +
            (resident ? " · " + resident : "") +
            serviceNeeds(p.building, p.until ? undefined : grid, i) +
            (!p.until && fault
              ? '<span class="issue">' + mark("alert") + fault + "</span>"
              : ""),
          button("Manage", "manageSite:" + i) +
            (home && !p.until
              ? button("Upgrades", "manageSite:" + i + ":building", false, true)
              : button("Find", "locate:" + i)),
        );
      });
      html =
        lists
          .map((list, n) => (list ? "<h2>" + groups[n] + "</h2>" + list : ""))
          .join("") || "<p>Your buildings will appear here.</p>";
      foot =
        button("Animals", "animals") +
        button("Build homes", "construct", false, true);
    } else if (view === "construct") {
      title = "Construction";
      tabs = constructionTabs;
      html =
        '<div class="supplies">' +
        portrait("materials0") +
        s.materials[0] +
        " timber" +
        portrait("materials1") +
        s.materials[1] +
        ' stone</div><div class="blueprints">' +
        buildingGroups.construct
          .map((i) => blueprint(s, buildings[i], i))
          .join("") +
        "</div>";
      foot =
        button("Layouts", "layouts") +
        button("Dismantle area", "demolish") +
        button("Land care", "landCare", false, true) +
        button("Gather", "gather") +
        button("Buy materials", "materials") +
        button("Move mailbox", "relocate");
    } else if (view === "manage") {
      const p = s.plots[state.selected],
        b = buildings[p.building];
      title = b.name + (buildTime(p.building) ? " · Lv. " + rank(p) : "");
      const location =
        "Tile " +
        ((state.selected % 100) + 1) +
        ", " +
        (Math.floor(state.selected / 100) + 1) +
        " · " +
        sizeLabel(p.wings) +
        " tiles";
      html =
        '<div class="site-intro">' +
        portrait("building" + p.building) +
        "<div><b>" +
        location +
        "</b><small>" +
        buildingDescription(s, b, p.building) +
        "</small></div>" +
        button("Find", "locate:" + state.selected) +
        "</div>";
      if (!p.until && recipeFor(p))
        html +=
          '<div class="quick-jump">' +
          button("Building & upgrades", "jumpUpgrade") +
          "</div>";
      if (p.building === 3 && !p.route) {
        const left = p.finish
          ? Math.max(0, Math.ceil((p.finish - gameNow()) / 1000))
          : 0;
        html += row(
          "produce1",
          "Mill for a direct sale",
          s.produce[1] + " wheat in barn · 3 wheat earns 90 gold",
          button(
            !p.finish
              ? "Mill 3 wheat"
              : left
                ? "Milling · " + left + "s"
                : "Sell flour · 90 gold",
            "mill",
            p.finish ? left > 0 : s.produce[1] < 3 || !!p.queue?.length,
            true,
          ),
        );
        if (left)
          millTimer = setTimeout(() => {
            if (dialog.open && current === "manage") open("manage");
          }, 1000);
      }
      if (p.building === FENCE) {
        title = p.gate ? "Farm gate" : "Rail fence";
        html = row(
          "building1",
          p.gate
            ? p.gate === "closed"
              ? "People only"
              : "Open to everyone"
            : "Rail fence",
          p.gate === "open"
            ? "Animals can wander. Close the gate to bring them back."
            : p.gate
              ? "Workers and visitors can walk through. Animals stay in a fully fenced yard."
              : "Make a doorway for workers and visitors. Animals stay inside when the fence forms a complete loop.",
        );
        html +=
          '<div class="choices">' +
          (p.gate
            ? button(
                p.gate === "open" ? "People only" : "Let animals through",
                "gate:" + (p.gate === "open" ? "closed" : "open"),
                false,
                true,
              ) + button("Make rail", "gate:rail")
            : button("Add people-only gate", "gate:closed", false, true) +
              button(
                "Rotate fence",
                "rotate",
                links(s.plots, state.selected).some(Boolean),
              )) +
          button("Extend", "design:1", !canBuild(s, 1)) +
          "</div>";
      }
      const home = shelter(p.building) || p.building === COTTAGE;
      let overview = false;
      if (p.until) html = extra.management(state.selected);
      else if (home) {
        if (changed) state.residenceTab = initialTab || "residents";
        const panel = residence(state, button);
        tabs = panel.tabs;
        overview = !panel.building;
        html = overview ? panel.html : html + extra.management(state.selected);
      } else html += extra.management(state.selected);
      foot = overview
        ? button(
            p.building === COTTAGE ? "Housing overview" : "Add animals",
            p.building === COTTAGE ? "housing" : "adopt",
          ) +
          (shelter(p.building)
            ? button("Ranch care", "ranch:" + state.selected)
            : "") +
          button("Move", "shift")
        : p.until
          ? button("Farm journal", "almanac")
          : button("Move", "shift", !!expedition(s, state.selected)) +
            (garden(p) ? button("Store", "storeDecor") : "") +
            '<small class="refund">' +
            (p.starter
              ? "Refund · Starter kit"
              : requirements(b, refundParts(p))
                ? "Refund · " + requirements(b, refundParts(p))
                : "No materials to refund") +
            "</small>" +
            button("Dismantle", "remove", !canDismantle(s, state.selected));
    } else if (view === "barn" || view === "upgrade") {
      title = "Barn · Level " + s.level;
      tabs = [
        ["barn", "Storage"],
        ["works", "Works"],
        ["upgrade", s.barnUntil ? "Upgrading" : "Upgrade"],
      ];
      if (view === "barn") {
        html =
          (s.barnUntil ? barnProgress(s) : "") +
          "<p>Goods count includes produce, animal goods and workshop stock. Workers use these in recipes, deliveries and animal care.</p>" +
          '<div class="choices">' +
          button("Gold ledger", "accounts") +
          button("Export backup", "exportFarm") +
          (state.backup
            ? button(
                state.backup.active ? "Stop file backup" : "Back up to file",
                "fileBackup",
              )
            : "") +
          (state.importFarm ? button("Import backup", "importFarm") : "") +
          "</div>" +
          (state.backup
            ? "<p>File backup updates every two minutes in this tab. Export a copy before changing devices.</p>"
            : "") +
          stockPanel(s, button, row) +
          shelves(s);
        foot =
          button("Place items", "place") +
          button("Open market", "sell", false, true);
      } else {
        const next = upgrades[s.level];
        html = row(
          "barn",
          "Level " + s.level + " barn",
          n + " × " + n + " land · " + (n * n - 9) + " usable tiles",
        );
        if (next) {
          html += "<p>Unlocks · " + unlocks[s.level + 1] + "</p>";
          const crop = crops.find((c) => c.level === s.level + 1);
          html +=
            '<div class="expansion"><div><h2>Level ' +
            (s.level + 1) +
            " · " +
            (n + 10) +
            " × " +
            (n + 10) +
            "</h2><small>" +
            ((n + 10) ** 2 - n * n).toLocaleString() +
            " more tiles" +
            (crop ? " · Unlock " + crop.name.toLowerCase() + " seeds" : "") +
            "</small></div>" +
            (crop ? portrait("seeds" + crops.indexOf(crop)) : "") +
            "</div>";
          if (s.barnUntil) {
            html += barnProgress(s);
            foot =
              button("Quests", "quests") +
              button("Open storage", "barn", false, true);
          } else {
            html +=
              "<h2>Upgrade materials</h2>" +
              [
                ["coin", "Gold", s.coins, next.coins, "sell", "Sell goods"],
                [
                  "materials0",
                  "Timber",
                  s.materials[0],
                  next.wood,
                  "materials",
                  "Buy",
                ],
                [
                  "materials1",
                  "Stone",
                  s.materials[1],
                  next.stone,
                  "materials",
                  "Buy",
                ],
                ...next.parts.map(([n, q]) => [
                  "stock" + n,
                  products[n].name,
                  s.valley.stock[n],
                  q,
                  "makePart:" + n + ":" + q,
                  "Make",
                ]),
              ]
                .filter(([, , , need]) => need)
                .map(([icon, name, have, need, cmd, label]) =>
                  row(
                    icon,
                    name + " · " + have + " / " + need,
                    '<progress max="' +
                      need +
                      '" value="' +
                      Math.min(have, need) +
                      '" aria-label="' +
                      name +
                      '"></progress>',
                    have >= need
                      ? '<span class="ready">' + mark("check") + "Ready</span>"
                      : button(label + " · " + (need - have) + " short", cmd),
                  ),
                )
                .join("");
            foot =
              button("Quests", "quests") +
              (next.parts.length
                ? button(
                    "Make what’s missing",
                    "makeBarn",
                    !lacking(s, next.parts).length,
                  )
                : button("Buy materials", "materials")) +
              button(
                instantBarn
                  ? "Upgrade · Instant"
                  : "Upgrade · " +
                      next.hours +
                      (next.hours === 1 ? " hour" : " hours"),
                "build",
                !affordable(s),
                true,
              );
          }
        } else
          html +=
            "<p>Your barn is fully upgraded. The entire world is yours.</p>";
      }
    } else if (view === "fruitTree") {
      const p = s.plots[state.selected],
        tree = treeFor(p);
      title = tree.name;
      html =
        grid(
          card(
            "sapling" + tree.building,
            tree.fruit + " in the barn",
            s.valley.stock[tree.product],
            '<b id="fruitStage">' +
              treeStage(p, gameNow()) +
              "</b> · " +
              tree.description,
            button("Pick fruit", "pickFruit", p.fruit > gameNow(), true),
          ),
        ) +
        "<p>Water once per cycle for 50% more fruit over time. Orchard farmers water and pick automatically.</p>";
      foot = button("Move", "shift") + button("Remove tree", "removeTree");
    } else if (view === "saplings") {
      title = "Fruit trees";
      tabs = [
        ["plant", "All seeds"],
        ["saplings", "Fruit trees"],
      ];
      html =
        "<p>Choose once, then click each open spot. Pay per tree. Press Esc to finish.</p>" +
        grid(
          trees
            .map((t) =>
              card(
                "sapling" + t.building,
                t.name,
                1,
                t.seconds +
                  "s between crops · " +
                  t.first +
                  "s first harvest · " +
                  price(s, t.price, stockCode(t.product)) +
                  " gold per fruit<br>" +
                  seasons[t.bonus] +
                  " +15%",
                t.level > s.level
                  ? button("View upgrade", "upgrade")
                  : button(
                      "Plant · " + t.cost + " gold",
                      "sapling:" + t.building,
                      s.coins < t.cost,
                      true,
                    ),
                t.level > s.level ? t.level : false,
              ),
            )
            .join(""),
        );
      foot = button("Buy seeds", "seeds") + button("Sell", "sell");
    } else if (view === "plant") {
      tabs = [
        ["plant", "All seeds"],
        ["saplings", "Fruit trees"],
      ];
      title = "Plant seeds";
      const season = calendar(s).season;
      html =
        '<div class="desk-note">' +
        total(s.seeds) +
        " seeds in storage · " +
        crops.length +
        " varieties · " +
        s.coins.toLocaleString() +
        " gold</div><p>Plant on plowed soil. Use Water after planting and after each picking. Dry seeds wait until watered.</p>" +
        byGroup(
          crops.map((c, i) => {
            const have = s.seeds[i],
              locked = s.level < c.level;
            const source = seedSource(c, season);
            const canBuy = !locked && !source;
            const details =
              c.seconds +
              "s to grow · " +
              price(s, c.price, i) +
              " gold at sale" +
              cropInfo(c) +
              (source ? "<br>" + source : "");
            let actions = have ? button("Plant", "sow:" + i, false, true) : "";
            if (locked) actions = button("View upgrade", "upgrade");
            else if (canBuy)
              actions +=
                button(
                  "Buy · " + c.cost + "g",
                  "buySeed:" + i + ":1",
                  s.coins < c.cost,
                  !have,
                ) + button("Qty…", "seedQuantity:" + i, s.coins < c.cost);
            else if (c.exclusive) actions += button("Merchant", "merchant");
            return card(
              "seeds" + i,
              c.name,
              have,
              details,
              actions,
              locked ? c.level : false,
            );
          }),
        );
      foot = button("Seed orders", "minimum") + button("Buy seeds", "seeds");
    } else if (view === "place") {
      title = "Stored decorations";
      html =
        social.stored() +
        grid(
          decor
            .map((d, i) =>
              card(
                "items" + i,
                d.name,
                s.items[i],
                "Decoration",
                button("Place", "put:" + i, !s.items[i], true),
              ),
            )
            .join(""),
        );
      html += row(
        "mail",
        "Mailbox",
        "Free to move",
        button("Move", "relocate"),
      );
      foot = button("Put away", "put:-1") + button("Buy decorations", "items");
    } else {
      title = "Farm market";
      tabs = [
        ["sell", "Sell"],
        ["seeds", "Seeds"],
        ["saplings", "Fruit trees"],
        ["materials", "Materials"],
        ["items", "Decor"],
      ];
      const selling = view === "sell";
      const goldSpace = selling ? room(s, 2) : 0;
      const list =
        view === "materials" ? supplies : view === "items" ? decor : crops;
      const cards = list.map((c, i) => {
        const have = s[selling ? "produce" : view][i],
          unitPrice = selling ? price(s, c.price, i) : c.cost;
        if ((selling && !have) || (view === "items" && c.exclusive)) return "";
        if (view === "seeds") {
          const source = seedSource(c, calendar(s).season);
          if (source)
            return card(
              "seeds" + i,
              c.name,
              have,
              source,
              c.exclusive
                ? button("Merchant", "merchant")
                : have
                  ? button("Plant", "sow:" + i)
                  : "",
            );
        }
        const action = "trade:" + i + ":";
        const locked = c.level > s.level;
        if (selling && !locked)
          return saleCard(
            view + i,
            c.name,
            have,
            unitPrice,
            "trade:" + i,
            goldSpace,
            inSeason(i, calendar(s).season),
          );
        const details =
          unitPrice +
          " gold" +
          (view === "seeds"
            ? " · " + c.seconds + "s to grow" + cropInfo(c)
            : " each");
        const actions = locked
          ? button("View upgrade", "upgrade")
          : button(
              "Buy 1",
              action + 1,
              s.coins < unitPrice || (view === "materials" && !room(s, i)),
              true,
            ) +
            (view === "seeds"
              ? button("Qty…", "seedQuantity:" + i, s.coins < unitPrice)
              : button(
                  "×5",
                  action + 5,
                  s.coins < unitPrice * 5 ||
                    (view === "materials" && room(s, i) < 5),
                ));
        return card(
          view + i,
          c.name,
          have,
          details,
          actions,
          locked ? c.level : false,
        );
      });
      html = view === "seeds" ? byGroup(cards) : grid(cards.join(""));
      if (selling && total(s.goods)) {
        html +=
          "<h2>Animal goods</h2>" +
          grid(
            species
              .map((a, i) => {
                const quantity = s.goods[i];
                return !quantity
                  ? ""
                  : saleCard(
                      "goods" + i,
                      a.product,
                      quantity,
                      price(s, a.price, 60 + i),
                      "goods:" + i,
                      goldSpace,
                    );
              })
              .join(""),
          );
      }
      if (selling && total(s.valley.stock))
        html +=
          "<h2>Fruit, crafts & special goods</h2>" +
          grid(
            products
              .map((a, n) => {
                const q = s.valley.stock[n],
                  unit = price(s, a.price, stockCode(n));
                return q
                  ? saleCard(
                      "stock" + n,
                      a.name,
                      q,
                      unit,
                      "product:" + n,
                      goldSpace,
                      inSeason(stockCode(n), calendar(s).season),
                    )
                  : "";
              })
              .join(""),
          );
      if (
        selling &&
        !total(s.produce) &&
        !total(s.goods) &&
        !s.fertilizer &&
        !total(s.valley.stock)
      )
        html =
          '<div class="empty">' +
          portrait("harvest") +
          "<h2>No produce to sell</h2><small>Harvest a crop or collect goods from an animal.</small></div>";
      if (selling && s.fertilizer)
        html +=
          "<h2>Byproducts</h2>" +
          grid(
            byproducts
              .filter(({ key }) => s[key])
              .map(({ key, name, icon, price }) =>
                saleCard(
                  icon,
                  name,
                  s[key],
                  price,
                  "byproduct:" + key,
                  goldSpace,
                ),
              )
              .join(""),
          );
      if (selling)
        html =
          '<div class="courier">' +
          (goldSpace
            ? goldSpace.toLocaleString() + " gold space left"
            : "Gold storage full · Spend gold or build a bank") +
          button("Build bank", "guideBuild:68") +
          "</div>" +
          '<div class="courier">Daily prices · ' +
          seasons[calendar(s).season] +
          button("Add animals", "adopt") +
          button("Ledger", "accounts") +
          button("Demand & contracts", "dispatch") +
          "</div>" +
          html;
      if (view === "materials")
        html =
          '<div class="courier">Space left · ' +
          room(s, 0) +
          " timber · " +
          room(s, 1) +
          " stone" +
          button("Storage", "barn") +
          "</div>" +
          html;
      foot =
        '<b class="balance">' +
        portrait("coin") +
        '<span id="shopGold">' +
        s.coins.toLocaleString() +
        " gold</span></b>" +
        button("Cart", "shopping") +
        (view === "seeds"
          ? button("Seed orders", "minimum")
          : button("Sell excess", "surplus")) +
        button(
          view === "materials" ? "Upgrade barn" : "Storage",
          view === "materials" ? "upgrade" : "barn",
        );
    }
    dialog.dataset.view = view;
    $("headingIcon").dataset.icon =
      {
        clear:
          "obstacle" +
          (view === "clear"
            ? clearingPlan(s, state.clearSites).jobs[0]?.id
            : 0),
        friend: "friend" + (state.friend ?? 0),
        favors: "mail",
        housing: "building27",
        decoration: "items" + (s.plots[state.selected]?.item ?? 0),
        crew: "worker0",
        zones: "plant",
        worker:
          "worker" +
          workerType(state.worker ?? 0, s.valley.workers[state.worker]),
        almanac: "barn",
        atlas: "building15",
        garden: "building26",
        facilities: "building10",
        workshops: "building3",
        animals: "pet2",
        adopt: "pet2",
        merchant: schedule(s).ivy ? "ivy" : "milo",
        mail: "mail",
        landCare: "obstacle0",
        quests: "barn",
        farmTools: "building3",
        nursery: "pet0",
        family: "pet2",
        ranch: "pet2",
        layouts: "building2",
        finder: "mail",
        resources: "building65",
        utilityBuild: "building52",
        villageBuild: "building49",
        automation: "worker0",
        schedule: "worker0",
        herdDesk: "pet2",
        accounts: "coin",
        minimum: "seeds1",
        review: state.review?.plan
          ? "building2"
          : state.review?.area
            ? "demolish"
            : "building" + state.review?.plot?.building,
        directory: "barn",
        construct: "building2",
        manage: "building" + s.plots[state.selected]?.building,
        makers: "building17",
        works: "stock19",
        holdups: "building70",
        plans: "worker5",
        contracts: "mail",
        barn: "barn",
        upgrade: "barn",
        plant: "plant",
        saplings: "sapling33",
        fruitTree: "sapling" + s.plots[state.selected]?.building,
        place: "place",
      }[view] || "sell";
    // The farm refreshes open pages many times a minute. Leave one alone when
    // nothing on it changed, so buttons stay put while they are being pressed.
    const markup = JSON.stringify([s.level, title, tabs, html, foot]);
    const unchanged = !changed && markup === drawn;
    drawn = markup;
    if (automatic && unchanged) return updateShop();
    $("title").textContent = title;
    $("tabs").innerHTML = tabs
      .map(
        ([id, label, active]) =>
          '<button data-do="' +
          id +
          '" aria-pressed="' +
          (active ?? id === view) +
          '">' +
          tabIcon(id, portrait) +
          label +
          "</button>",
      )
      .join("");
    dialog.classList.toggle(
      "plans",
      !!buildingGroups[view] || view === "directory",
    );
    $("body").innerHTML = onPhone() ? touchWords(html) : html;
    if (highlighted)
      $("body")
        .querySelector('.goods canvas[data-icon="' + highlighted + '"]')
        ?.closest(".goods")
        ?.classList.add("chosen-plan");
    $("foot").innerHTML = foot;
    drawIcons(dialog);
    if (!dialog.open) dialog.showModal();
    if (changed) {
      const tabs = $("tabs"),
        active = tabs.querySelector('[aria-pressed="true"]');
      if (active)
        tabs.scrollLeft =
          active.offsetLeft -
          tabs.offsetLeft -
          (tabs.clientWidth - active.offsetWidth) / 2;
    }
    if (view === "review") review.start();
    if (view === "animals" || view === "manage") tickAnimals(gameNow(), true);
    updateShop();
    desk.mounted(view);
    $("body").scrollTop = scrollTop;
  }
  dialog.onclick = (e) => {
    if (e.target === dialog && !e.target.closest("button")) {
      const r = dialog.getBoundingClientRect();
      if (
        e.clientX < r.left ||
        e.clientX > r.right ||
        e.clientY < r.top ||
        e.clientY > r.bottom
      )
        dialog.close();
    }
    const act = e.target.closest("[data-do]")?.dataset.do;
    if (!act) return;
    const [cmd, i, q] = act.split(":");
    if (cmd === "guideBuild") return trail.plan(+i);
    if (cmd === "guideItem") return trail.item(i, +q);
    if (cmd === "jumpUpgrade") {
      const section = $("body").querySelector(".site-upgrades");
      section?.focus({ preventScroll: true });
      section?.scrollIntoView({ block: "start" });
      return;
    }
    if (cmd === "manageSite" && current === "manage") {
      if (s.plots[+i]?.building === undefined) return open("directory");
      trail.visitSite(+i);
      return;
    }
    if (cmd === "seedQuantity") return order.show(+i);
    if (review.handle(cmd, i)) return;
    if (works.handle(cmd, i, q, current)) return;
    if (desk.handle(cmd, i, q)) return;
    if (cmd === "demolish") return tool("demolish");
    if (social.handle(cmd, i, q, current)) return;
    if (
      interact(state, cmd, i, q, { tool, commit, refresh, open, say }, current)
    )
      return;
    if (cmd === "manageSite") {
      if (s.plots[+i]?.building === undefined) return open("directory");
      state.selected = +i;
      return open("manage", q);
    }
    if (cmd === "residence") {
      state.residenceTab = i;
      open("manage");
      $("body").scrollTop = 0;
      return;
    }
    if (cmd === "sapling") {
      state.design = +i;
      return tool("sapling");
    }
    if (cmd === "removeTree") {
      if (
        confirm(
          "Remove this fruit tree permanently? Its fruit and planting cost will be lost.",
        ) &&
        removeTree(s, state.selected, true)
      ) {
        commit();
        tool("");
        say("Tree removed");
      }
      return;
    }
    if (cmd === "graft") {
      if (
        !confirm(
          "Convert the decoration into a permanent apple tree? It will start as a new sapling.",
        )
      )
        return;
      const error = plantTree(s, state.selected, trees[0].building, true);
      if (error) return say(error);
      commit();
      refresh();
      return open("fruitTree");
    }
    if (cmd === "fileBackup") {
      state.backup?.toggle().then(() => {
        if (current === "barn" && dialog.open) open("barn");
      });
      return;
    }
    if (cmd === "startClear") {
      const { cost, jobs } = clearingPlan(s, state.clearSites);
      if (scheduleSite(s, state.site, state.clearSites)) {
        commit();
        refresh();
        if (state.site) tool("");
        else dialog.close();
        say(
          "Clearing " +
            jobs.length +
            " " +
            (jobs.length === 1 ? "tile" : "tiles") +
            " · −" +
            cost +
            " gold",
        );
      }
      return;
    }
    if (cmd === "bell") {
      ringBell(state.herd);
      tool("");
      say("The animals are coming home");
      return;
    }
    if (cmd === "carry") {
      state.carry = +i;
      tool("carry");
      return;
    }
    if (cmd === "find") {
      tool("");
      state.locateAnimal(+i);
      return;
    }
    if (cmd === "care" || cmd === "pet") {
      if (cmd === "pet") {
        s.animals[+i].pet = gameNow() + 180000;
        if (state.herd[+i]) state.herd[+i].reaction = 2;
      } else {
        if (!collect(s, +i) && !feed(s, +i)) return;
        react(state.herd, +i);
      }
      commit();
      refresh();
      tickAnimals(gameNow(), true);
      return;
    }
    if (cmd === "adoptPet" || cmd === "rare") {
      if (adopt(s, +i, cmd === "rare")) {
        commit();
        refresh();
        tickAnimals(gameNow(), true);
      }
      return;
    }
    if (cmd === "byproduct") {
      const item = byproducts.find(({ key }) => key === i);
      const qty = Number(q);
      if (!item || !Number.isSafeInteger(qty) || qty < 1) return;
      const gold = qty * item.price;
      if (qty > (s[i] || 0) || room(s, 2) < gold) {
        open("sell");
        return say("Stock or gold space changed. Check the updated amounts.");
      }
      pay(s, gold, "Byproduct sales");
      s[i] -= qty;
      commit();
      refresh();
      open("sell");
      return;
    }
    if (cmd === "goods") {
      if (sellGoods(s, +i, +q)) {
        commit();
        refresh();
        open("sell");
      } else {
        open("sell");
        say("Stock or gold space changed. Check the updated amounts.");
      }
      return;
    }
    if (cmd === "watch") {
      state.watchCart();
      return;
    }
    if (cmd === "barter") {
      const item = offers(s)[+i];
      const success = barter(s, +i, +q);
      receipt = success
        ? item.crop !== undefined
          ? "Contract filled · +" + item.price + " gold"
          : item.label +
            " × " +
            item.amount +
            " purchased · " +
            item.price +
            " gold"
        : "This offer is unavailable.";
      if (success) {
        commit();
        refresh();
      }
      open("merchant");
      return;
    }
    if (cmd === "deliver" || cmd === "skip") {
      if (refreshOrders(s, calendar(s).day)) {
        commit();
        refresh();
        open("mail");
        return;
      }
      const previous = s.coins,
        response = completeOrder(s, +i, +q, cmd === "skip");
      if (response) {
        receipt =
          cmd === "skip"
            ? "Request replaced. You kept your goods."
            : "Delivered to " +
              response.customer +
              " · +" +
              (s.coins - previous) +
              " gold · +" +
              response.xp +
              " XP";
        commit();
        refresh();
        open("mail");
      }
    } else if (cmd === "relocate") tool("mailmove");
    else if (["gather", "protect", "regrow", "unplow"].includes(cmd)) tool(cmd);
    else if (cmd === "doors") {
      const gates = yardGates(s, state.selected);
      if (gates.some((i) => s.plots[i].gate === "open"))
        for (const g of gates) setGate(s, g, "closed");
      else if (gates.length) setGate(s, gates[0], "open");
      commit();
      tool("");
    } else if (cmd === "gate") {
      if (setGate(s, state.selected, i)) {
        commit();
        tool("");
        say(
          i === "open"
            ? "Gate open · Free range"
            : i === "closed"
              ? "People only · Animals stay inside"
              : "Fence restored",
        );
      }
    } else if (cmd === "house") {
      if (assign(s, +i, state.selected)) {
        commit();
        open("manage");
      }
    } else if (cmd === "basket") {
      let n = 0;
      s.animals.forEach((a, id) => {
        if (a.home === state.selected && collect(s, id)) {
          react(state.herd, id);
          n++;
        }
      });
      if (n) {
        commit();
        tool("");
        say(n + " collected · Stored in barn");
      }
    } else if (cmd === "design" || cmd === "yard") {
      delete state.assignTo;
      delete state.planOnly;
      state.withYard = cmd === "yard";
      state.design = +i;
      state.rotated = false;
      tool("construct");
    } else if (cmd === "rotate") {
      const p = s.plots[state.selected];
      p.rotated = !p.rotated;
      commit();
      tool("");
    } else if (cmd === "remove") {
      if (
        tracked(state, footprintIds(s, state.selected), () =>
          dismantle(s, state.selected),
        )
      ) {
        commit();
        tool("");
        say("Materials returned to your barn");
      }
    } else if (cmd === "mill") {
      if (runMill(s, state.selected)) {
        commit();
        tool("");
        say(
          s.plots[state.selected].finish
            ? "Milling wheat · 30s"
            : "Flour sold · +90 gold",
        );
      }
    } else if (cmd === "buySeed" && current === "plant") {
      if (trade(s, "seeds", +i, +q)) {
        commit();
        refresh();
      }
      open("plant");
    } else if (cmd === "sow") {
      state.seed = +i;
      tool("plant");
    } else if (cmd === "put") {
      state.item = +i;
      tool("place");
    } else if (cmd === "trade") {
      if (trade(s, current, +i, +q)) {
        commit();
        refresh();
        if (current === "sell") open(current);
      } else if (current === "sell") {
        open("sell");
        say("Stock, price or gold space changed. Check the updated amounts.");
      } else say("Check your balance and storage in the barn");
    } else if (cmd === "build") {
      if (upgrade(s)) {
        if (instantBarn) finishBarnUpgrade(s);
        commit();
        refresh();
        open("upgrade");
      }
    } else open(cmd);
  };
  function updateMusic(event) {
    if (event.target.id !== "musicVolume") return;
    const value = event.target.valueAsNumber;
    if (!Number.isInteger(value) || value < 0 || value > 100) return;
    s.valley.musicVolume = value;
    $("musicLevel").value = value + "%";
    event.target.setAttribute("aria-valuetext", value + "%");
    state.adjustMusic();
    if (event.type === "change") commit();
  }
  dialog.addEventListener("input", updateMusic);
  dialog.addEventListener("change", updateMusic);
  $("close").onclick = () => dialog.close();
  for (const id of ["home", "storage", "barn"])
    $(id).onclick = () => open("barn");
  $("plow").title = "Plow for " + PLOW_COST + " gold per new tile";
  $("mode").onclick = () => tool("");
  $("fieldBox").onclick = () => {
    if (state.tool === "harvest") {
      state.harvestBox = !state.harvestBox;
      refresh();
    } else tool(state.tool === "plant" ? "boxPlant" : "boxPlow");
  };
  $("rotateSite").onclick = () => {
    state.rotated = !state.rotated;
    delete state.suggested;
    refresh();
  };
  $("unplow").onclick = () => tool(state.tool === "unplow" ? "plow" : "unplow");
  $("mail").onclick = () => open("mail");
  $("demolitionTools").innerHTML = removalChoices(state.demolitionFilter);
  $("demolitionTools").onclick = (e) => {
    const choice = e.target.closest("button[data-do]");
    if (!choice) return;
    state.demolitionFilter = choice.dataset.do.split(":")[1];
    refresh();
  };
  $("construct").onclick = () => {
    tool("");
    open("construct");
  };
  $("journal").onclick = () => open("almanac");
  $("social").onclick = () => {
    const g = s.valley.village.guest;
    if (g && g.mode !== "exit") {
      state.friend = g.id;
      open("friend");
    } else
      open(
        Object.values(s.valley.workers).some((w) => w.legacy)
          ? "housing"
          : "favors",
      );
  };
  $("farmGuide").innerHTML = mark("search") + "Guide";
  $("farmGuide").onclick = () => open("finder");
  $("crew").onclick = () => open("crew");
  $("animals").onclick = () => open("animals");
  $("bank").onclick = () => open("sell");
  for (const id of [
    "plant",
    "plow",
    "water",
    "harvest",
    "sell",
    "place",
    "demolish",
  ])
    $(id).onclick = () => {
      if (id === "harvest") return tool("harvest");
      if (state.tool === id) {
        tool("");
        if (id === "plant" || id === "place") open(id);
      } else if (["plow", "water", "demolish"].includes(id)) tool(id);
      else open(id);
    };
  document.querySelectorAll("[data-icon]").forEach((c) => icon(c, s.level));
  refresh();
  let lastClock = -1,
    lastDay = state.sky.day;
  function tickValley(now, changed) {
    if (!changed && lastClock === Math.floor(now / 500)) return;
    lastClock = Math.floor(now / 500);
    social.tick(dialog, now);
    if (
      dialog.open &&
      current === "worker" &&
      (!s.valley.workers[state.worker] ||
        s.valley.workers[state.worker].leaving)
    )
      open("crew");
    const c = state.sky;
    const newDay = lastDay !== c.day;
    if (newDay) {
      order.sync();
      if (current === "mail") receipt = "";
    }
    lastDay = c.day;
    $("weather").textContent = seasons[c.season] + " · " + c.weather;
    $("hour").textContent =
      (state.tour ? "Preview · " : "Day " + (c.day + 1) + " · ") + c.time;
    $("jobs").textContent =
      s.level < 4
        ? "Barn Lv. 4"
        : Object.values(s.valley.workers).reduce(
            (n, w) => n + w.queue.length,
            0,
          ) + " queued";
    if (changed) refresh();
    else if (s.barnUntil) barnLabel(now);
    if (!dialog.open) return;
    const supply = dialog.querySelector("[data-site-power]");
    if (supply) {
      const content = buildingPower(s, +supply.dataset.sitePower);
      if (supply.innerHTML !== content) supply.innerHTML = content;
    }
    const timer = dialog.querySelector("[data-barn-clock]");
    if (timer) {
      if (!s.barnUntil) return open(current);
      const value = barnCountdown(s, now);
      if (timer.textContent !== value) timer.textContent = value;
    }
    if (current === "review") return review.sync();
    if (
      (newDay &&
        (current === "almanac" ||
          current === "mail" ||
          current === "seeds" ||
          current === "festival" ||
          current === "zones")) ||
      ((changed || newDay) &&
        [
          "works",
          "holdups",
          "contracts",
          ...(document.activeElement?.id === "growKeep" ? [] : ["plans"]),
          "makers",
          "upgrade",
          "worker",
          "friend",
          "favors",
          "housing",
          "crew",
          "dispatch",
          "manage",
          "barn",
          "sell",
          "plant",
          "saplings",
          "fruitTree",
          "atlas",
          "construct",
          "facilities",
          "workshops",
          "garden",
          "resources",
          "utilityBuild",
          "villageBuild",
        ].includes(current))
    ) {
      open(current, undefined, true);
    }
    for (const el of dialog.querySelectorAll("[data-end]"))
      el.textContent = remainingTime(+el.dataset.end, now);
    for (const el of dialog.querySelectorAll("[data-began]"))
      el.value =
        1 -
        (+el.dataset.endtime - now) / (+el.dataset.endtime - el.dataset.began);
    const fruit = dialog.querySelector('[data-do="pickFruit"]');
    if (current === "fruitTree" && $("fruitStage")) {
      const p = s.plots[state.selected];
      $("fruitStage").textContent =
        treeStage(p, now) +
        (p.fruit > now ? " · " + remainingTime(p.fruit) : "");
    }
    if (fruit) fruit.disabled = s.plots[state.selected].fruit > now;
  }
  function materialsArrived(rewards) {
    refresh();
    if (dialog.open) {
      if (["construct", "upgrade", "barn", "sell"].includes(current)) {
        open(current);
      }
    } else
      say(
        rewards
          .map((qty, id) =>
            qty ? "+" + qty + " " + supplies[id].name.toLowerCase() : "",
          )
          .filter(Boolean)
          .join(" · ") + " stored in barn",
      );
  }
  // Live measurements while a box is being dragged.
  function toolText(text) {
    if (onPhone()) strip.sync(text);
    else $("mode").textContent = text;
  }
  return {
    refresh,
    say,
    tool,
    toolText,
    open,
    ...desk,
    tickAnimals,
    visitAnimal,
    materialsArrived,
    tickValley,
    guest(name) {
      $("guest").textContent = name;
      const portrait = $("trader").querySelector("canvas");
      portrait.dataset.icon = name.toLowerCase();
      icon(portrait, s.level);
    },
  };
}
