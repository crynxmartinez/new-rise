import { ledgerLines } from "./ledger.js";
import { room } from "./reserves.js";
import {
  availableNow,
  seedQuote,
  depotLevel,
  cartQuote,
  checkout,
  surplus,
  sellSurplus,
  buyCatalog,
  sellCatalog,
  today,
} from "./operations.js";
import { crops, supplies } from "./farm.js";
import { bagFor, held } from "./village.js";
import { seasons } from "./seasons.js";
import { gameNow } from "./clock.js";
import { products, recipes, codeStock } from "./catalog.js";
import { species } from "./livestock.js";
import { makersOf } from "./chain.js";

function unitCost(id) {
  const crop = crops[id];
  if (crop) return (crop.cost || 0) / (crop.regrow ? 3 : 1);
  const stock = codeStock(+id);
  const recipe =
    Object.values(recipes).find((r) => r[0] === stock) ??
    makersOf(stock)?.[0]?.recipe;
  if (!recipe) return 0;
  return (
    recipe[3].reduce(
      (sum, [bag, i, qty]) =>
        sum +
        qty *
          (bag === "materials" ? supplies[i].cost : sellCatalog[bag][i].price),
      0,
    ) / recipe[2]
  );
}
export function marketPanel(
  state,
  dialog,
  { button: b, open, commit, refresh, portrait },
) {
  const s = state.game,
    v = s.valley;
  let cart = {},
    category = "seeds",
    approved = null,
    message = "";
  const tabs = [
    ["shopping", "Cart"],
    ["minimum", "Restock"],
    ["surplus", "Sell excess"],
    ["accounts", "Ledger"],
  ];
  const favorite = (key) => v.favorites?.includes(key);
  const number = (kind, key, value, name) =>
    '<input type="number" min="0" max="9999" step="1" inputmode="numeric" aria-label="' +
    name +
    '" data-amount="' +
    kind +
    '" data-key="' +
    key +
    '" value="' +
    value +
    '">';
  function readOrders() {
    const targets = { ...v.minimum };
    for (const input of dialog.querySelectorAll('[data-amount="minimum"]')) {
      targets[input.dataset.key] = Math.max(
        0,
        Math.min(9999, Math.trunc(input.valueAsNumber) || 0),
      );
    }
    const rounds = Number(dialog.querySelector("#seedRounds").value);
    const reserve = Math.max(
      0,
      Math.min(
        999999,
        Math.trunc(dialog.querySelector("#orderReserve").valueAsNumber) || 0,
      ),
    );
    return { targets, rounds, reserve };
  }
  function settings() {
    const level = depotLevel(s);
    const options = ["Off", "1 planting", "2 plantings", "3 plantings"]
      .slice(0, level + 1)
      .map(
        (name, n) =>
          '<option value="' +
          n +
          '"' +
          (n === Math.min(level, v.seedRounds || 0) ? " selected" : "") +
          ">" +
          name +
          "</option>",
      )
      .join("");
    return (
      '<div id="orderSettings"><label>Field stock<select id="seedRounds"' +
      (!level ? " disabled" : "") +
      ">" +
      options +
      "</select></label>" +
      '<label>Gold reserve<input id="orderReserve" type="number" min="0" max="999999" inputmode="numeric" value="' +
      (v.goldFloor || 0) +
      '"></label></div>' +
      "<p>" +
      (level
        ? "The depot counts field and garden tiles. It uses the larger of your field and manual targets."
        : "Build a Seed Depot under Build → Fields at Barn Lv. 4 to match field sizes automatically.") +
      " Set targets below for automatic refills. Zero turns a manual target off. Workers share the reserve.</p>" +
      '<div class="desk-note" id="orderQuote" role="status"></div>'
    );
  }
  function totals() {
    const quote = dialog.querySelector("#orderQuote");
    if (quote) {
      const { targets, rounds, reserve } = readOrders();
      const q = seedQuote(s, targets, rounds, reserve);
      let short = false;
      for (const el of dialog.querySelectorAll("[data-seed-stock]")) {
        const id = el.dataset.seedStock,
          field = q.fields[id] || 0;
        if (s.seeds[id] < Math.max(targets[id] || 0, field)) short = true;
        el.textContent =
          s.seeds[id] + " stored" + (field ? " · Field target " + field : "");
      }
      quote.textContent = q.cost
        ? "Next refill · " +
          q.rows.reduce((n, r) => n + r.qty, 0) +
          " seeds for " +
          q.cost +
          " gold · " +
          (s.coins - q.cost) +
          " left"
        : short
          ? "Waiting for funds or seasonal stock"
          : "No refill needed";
      return;
    }
    const out = dialog.querySelector("#marketTotal");
    if (!out) return;
    if (dialog.dataset.view === "shopping") {
      const q = cartQuote(s, cart);
      out.textContent =
        q.error || q.cost + " gold · " + (s.coins - q.cost) + " left";
      dialog.querySelector('[data-do="checkout"]').disabled = !!q.error;
    } else {
      approved = surplus(s, v.limits || {});
      out.textContent =
        approved.rows.reduce((n, r) => n + r.qty, 0) +
        " goods · +" +
        approved.total +
        " gold";
      dialog.querySelector('[data-do="sellExtra"]').disabled =
        !approved.rows.length;
    }
  }
  dialog.addEventListener("input", (e) => {
    const { amount, key } = e.target.dataset;
    if (e.target.id === "seedRounds" || e.target.id === "orderReserve")
      return totals();
    if (!amount) return;
    const n = Math.max(0, Math.min(9999, Math.trunc(+e.target.value) || 0));
    if (e.target.value !== "" && +e.target.value !== n) e.target.value = n;
    if (amount === "cart") cart[key] = n;
    else if (amount === "minimum") return totals();
    else if (amount === "limits") {
      const limits = (v.limits ??= {});
      if (e.target.value === "") delete limits[key];
      else limits[key] = n;
      commit();
    }
    totals();
  });
  function page(view) {
    if (!tabs.some((t) => t[0] === view)) return;
    const shop = view === "shopping",
      min = view === "minimum",
      now = gameNow();
    let title = "Supply cart",
      html = "",
      foot = b("Market", "sell");
    if (view === "accounts") {
      title = "Farm accounts";
      const book = today(s);
      html +=
        "<p>Hiring is a one-time cost. Workers spend gold on tasks such as plowing, clearing and buying seeds. There are no recurring wages or upkeep fees.</p>";
      for (const entry of [book, v.yesterday].filter(Boolean)) {
        html +=
          "<h2>Day " +
          (entry.day + 1) +
          '</h2><div class="metrics">' +
          ["Income", "Spent", "Net"]
            .map(
              (name, n) =>
                "<div><small>" +
                name +
                "</small><b>" +
                [entry.income, entry.spent, entry.income - entry.spent][n] +
                "</b></div>",
            )
            .join("") +
          "</div>";
        html += ledgerLines(entry) + "<h2>Sales by product</h2>";
        const sales = Object.entries(entry.sold)
          .map(([id, item]) => {
            const label =
              crops[id]?.name ||
              products[codeStock(+id)]?.name ||
              species[id - 60]?.product;
            const margin = Math.round(item.revenue - item.qty * unitCost(id));
            return { label, margin, ...item };
          })
          .sort((a, b) => b.margin - a.margin);
        html +=
          "<p>Estimated return deducts seed cost per harvest or the base value of standard recipe ingredients. Animal goods and fruit show gross sales. Alternate recipes, labor and buildings are excluded.</p>";
        html +=
          sales
            .map(
              (row) =>
                '<div class="desk-line"><b>' +
                row.label +
                " × " +
                row.qty +
                "</b><span>" +
                row.revenue +
                " gold · " +
                row.margin +
                " estimated return</span></div>",
            )
            .join("") || "<p>No market sales recorded.</p>";
      }
    } else if (shop || min) {
      if (min) title = "Seed buy orders";
      html += min
        ? settings()
        : '<div class="choices">' +
          ["seeds", "materials", "items", "favorites"]
            .map((kind, i) =>
              b(
                ["Seeds", "Materials", "Decor", "★ Favorites"][i],
                "category:" + kind,
                false,
                category === kind,
              ),
            )
            .join("") +
          "</div><p>Enter quantities across tabs. Checkout buys the whole cart together.</p>";
      let rows = "";
      for (const [kind, items] of Object.entries(buyCatalog)) {
        if (
          min ? kind !== "seeds" : category !== "favorites" && kind !== category
        )
          continue;
        items.forEach((item, id) => {
          const key = kind + "-" + id;
          if (
            shop &&
            category === "seeds" &&
            (item.exclusive || item.level > s.level)
          ) {
            rows +=
              '<div class="desk-line">' +
              portrait(kind + id) +
              "<div><b>" +
              item.name +
              "</b><small>" +
              (item.exclusive
                ? "Traveling merchant only"
                : "Barn level " + item.level) +
              "</small></div>" +
              b(
                item.exclusive ? "Merchant" : "Upgrade",
                item.exclusive ? "merchant" : "upgrade",
              ) +
              "</div>";
            return;
          }
          if (
            item.exclusive ||
            item.level > s.level ||
            (!min && category === "favorites" && !favorite(key))
          )
            return;
          const active = availableNow(s, item, now);
          const icon = portrait(kind + id);
          const qty = min ? v.minimum?.[id] || 0 : cart[key] || 0;
          rows +=
            '<div class="desk-line">' +
            icon +
            "<div><b>" +
            item.name +
            "</b><small>" +
            item.cost +
            " gold · " +
            (min
              ? '<span data-seed-stock="' + id + '"></span>'
              : s[kind][id] + " stored") +
            (!active && item.season !== undefined
              ? " · Buy in " + seasons[item.season]
              : "") +
            "</small></div>" +
            (min ? "" : b(favorite(key) ? "★" : "☆", "favorite:" + key)) +
            (min || active || qty
              ? number(
                  min ? "minimum" : "cart",
                  min ? id : key,
                  qty,
                  item.name + (min ? " minimum" : " quantity"),
                )
              : "") +
            "</div>";
        });
      }
      html += rows || "<p>Use ☆ beside any item to pin it here.</p>";
      if (shop)
        foot =
          b("Clear", "clearCart") +
          '<b id="marketTotal"></b>' +
          b("Checkout", "checkout", true, true);
      else
        foot +=
          b("Automation", "automation") +
          b("Save targets", "saveMinimum", false, true);
    } else {
      title = "Sell excess";
      html +=
        "<p>Enter how many to keep. A blank skips that item. Enter 0 to sell all available units. Visitor reservations are protected. Sales require confirmation.</p>";
      for (const [kind, items] of Object.entries(sellCatalog))
        items.forEach((item, id) => {
          const key = kind + "-" + id,
            qty = bagFor(s, kind)[id];
          if (!qty && v.limits?.[key] === undefined) return;
          const name = item.product || item.name;
          html +=
            '<div class="desk-line">' +
            portrait(kind + id) +
            "<div><b>" +
            name +
            "</b><small>" +
            qty +
            " stored · " +
            held(s, kind, id) +
            " reserved</small></div>Keep " +
            number("limits", key, v.limits?.[key] ?? "", name + " to keep") +
            "</div>";
        });
      foot =
        b("Clear", "clearLimits") +
        '<b id="marketTotal"></b>' +
        b("Sell excess", "sellExtra", true, true);
    }
    const note = message;
    message = "";
    return {
      title,
      tabs,
      html:
        '<div class="desk-note">' +
        (note || "Barn balance · " + s.coins + " gold") +
        "</div>" +
        html,
      foot,
    };
  }
  function handle(cmd, key) {
    switch (cmd) {
      case "saveMinimum": {
        const { targets, rounds, reserve } = readOrders();
        v.minimum = targets;
        v.seedRounds = rounds;
        v.goldFloor = reserve;
        message = "Seed orders saved · " + reserve + " gold reserved";
        break;
      }
      case "category":
        category = key;
        break;
      case "favorite":
        v.favorites = favorite(key)
          ? v.favorites.filter((k) => k !== key)
          : [...(v.favorites || []), key];
        break;
      case "clearCart":
        cart = {};
        break;
      case "clearLimits":
        v.limits = {};
        break;
      case "checkout": {
        const error = checkout(s, cart);
        if (!error) cart = {};
        message =
          error || "Purchase stored in barn · " + s.coins + " gold left";
        break;
      }
      case "sellExtra": {
        if (!approved || !approved.rows.length) return true;
        if (approved.total > room(s, 2)) {
          message =
            "Not enough gold storage. Sell fewer goods or build a bank.";
          break;
        }
        const names = approved.rows.map(
          (r) =>
            r.qty +
            " × " +
            (sellCatalog[r.kind][r.id].product ||
              sellCatalog[r.kind][r.id].name),
        );
        if (
          !confirm(
            "Sell " + names.join(", ") + " for " + approved.total + " gold?",
          )
        )
          return true;
        message = sellSurplus(s, v.limits || {}, approved)
          ? "Sold for " + approved.total + " gold"
          : "Stock or prices changed. Review the updated total.";
        break;
      }
      default:
        return false;
    }
    commit();
    refresh();
    open(dialog.dataset.view);
    return true;
  }
  return { page, handle, totals };
}
