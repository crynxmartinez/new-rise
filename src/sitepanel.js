import { resourcePerk, resourceSite } from "./resourcepanel.js";
import { expedition } from "./reserves.js";
import { mark, serviceNeeds, connectionIssue } from "./guide.js";
import { BATTERY, IRON_MINE, SHED } from "./sites.js";
import { ORE, WAX, costText, improveParts, shortText } from "./costs.js";
import { trees } from "./orchard.js";
import { utilityHelp, serviceStatus, buildingPower } from "./gridview.js";
import { maxLevel, nextGrowth, sizeLabel } from "./footprints.js";
import { shelter } from "./pastures.js";
import { expansionPlan } from "./expansion.js";
import { gameNow } from "./clock.js";
import { autoPanel, upgradePanel } from "./autopanel.js";
import { buildings, radius } from "./land.js";
import { crops, supplies } from "./farm.js";
import { species } from "./livestock.js";
import {
  SEED_DEPOT,
  COTTAGE,
  alternatives,
  buildTime,
  codeStock,
  products,
  rank,
  recipeChoices,
  recipeFor,
  recipes,
  stockCode,
} from "./catalog.js";
import {
  bag,
  batchDuration,
  batchSize,
  remainingTime,
  upgradeCost,
} from "./valley.js";
import { depotLevel } from "./operations.js";
import { freightSite, routeStatus } from "./freight.js";
import { appliance, power } from "./grid.js";
import { siteCare } from "./sitecare.js";

const names = {
  produce: crops,
  stock: products,
  goods: species.map((a) => ({ name: a.product })),
  materials: supplies,
};
const colors = ["Brick", "Lagoon", "Honey", "Berry"];
const clock = (end) =>
  '<span data-end="' + end + '">' + remainingTime(end) + "</span>";
const group = (content) => '<div class="choices">' + content + "</div>";
// The workshop that makes a good, by its standard or alternate recipe.
const makerOf = (n) =>
  Object.keys(recipes)
    .map(Number)
    .find((id) => recipeChoices(id).some((c) => c.recipe[0] === n));

// The page of one building: what it makes, what it needs and its upgrades.
export function sitePanel(state, { button: b, row, portrait, stored }) {
  const s = state.game,
    v = s.valley;
  function ingredientSource(key, id) {
    if (key === "goods") return ["Animals", "animals"];
    if (key === "materials") return ["Market", "materials"];
    if (key === "produce") return ["Seeds", "guideItem:seeds:" + id];
    if (id === WAX) return ["Beehives", "guideBuild:43"];
    if (id === ORE) return ["Iron mine", "guideBuild:" + IRON_MINE];
    const tree = trees.find((t) => t.product === id);
    if (tree) return ["Fruit trees", "guideItem:saplings:" + tree.building];
    const maker = makerOf(id);
    if (!maker) return ["Production", "workshops"];
    const site = s.plots.findIndex((p) => p?.building === maker && !p.until);
    return [
      buildings[maker].name,
      site === -1 ? "guideBuild:" + maker : "manageSite:" + site,
    ];
  }
  function recipeSelect(p, id) {
    if (!alternatives[id]) return "";
    const choices = [[products[recipes[id][0]].name, 1], ...alternatives[id]];
    return (
      '<label class="pick">Recipe<select data-do="recipe">' +
      choices
        .map(
          ([name, level], n) =>
            '<option value="' +
            n +
            '"' +
            ((p.variant || 0) === n ? " selected" : "") +
            (level > s.level ? " disabled" : "") +
            ">" +
            name +
            (level > s.level ? " · Barn level " + level : "") +
            "</option>",
        )
        .join("") +
      "</select></label>"
    );
  }
  function ingredientList(needs) {
    return needs
      .map(([key, id, amount]) => {
        const count = bag(s, key)[id],
          enough = count >= amount;
        const [label, source] = enough ? [] : ingredientSource(key, id);
        return (
          '<div class="ingredient">' +
          portrait(key + id) +
          "<div><b>" +
          amount +
          " × " +
          names[key][id].name +
          '</b><small class="' +
          (enough ? "ready" : "missing") +
          '">' +
          count +
          " in barn</small></div>" +
          (enough ? mark("check") : b(label, source)) +
          "</div>"
        );
      })
      .join("");
  }
  function queueNote(p, missing) {
    const q = p.queue || [];
    if (p.finish) return "Finish milling before queuing a batch.";
    if (q.length) return q.map(clock).join(" → ");
    if (!missing.length) return "Finished goods go to barn storage.";
    return (
      "Missing " +
      missing
        .map(
          ([key, id, a]) =>
            a - bag(s, key)[id] + " " + names[key][id].name.toLowerCase(),
        )
        .join(", ")
    );
  }
  function recipePanel(i) {
    const p = s.plots[i],
      [n, , qty, needs] = recipeFor(p),
      q = p.queue || [];
    const missing = needs.filter(
      ([key, id, amount]) => bag(s, key)[id] < amount,
    );
    const blocked = !!p.finish || q.length >= batchSize(p) || !!missing.length;
    return (
      recipeSelect(p, p.building) +
      '<h2>Make a batch</h2><div class="recipe-flow"><div>' +
      ingredientList(needs) +
      "</div>" +
      mark("right") +
      '<div class="result">' +
      portrait("stock" + n) +
      "<div><b>" +
      qty +
      " × " +
      products[n].name +
      "</b><small>" +
      mark("time") +
      Math.ceil(batchDuration(s, i) / 1000) +
      "s per batch</small></div></div></div>" +
      '<div class="queue-info"><div><b>Queue ' +
      q.length +
      " / " +
      batchSize(p) +
      "</b><small>" +
      queueNote(p, missing) +
      "</small></div>" +
      b("Make 1", "batch", blocked, true) +
      b("Fill queue", "batch:all", blocked) +
      (q.length && !p.auto ? b("Undo last", "cancelBatch") : "") +
      "</div>"
    );
  }
  const moreOptions = (html) =>
    html
      ? '<details class="more"' +
        (state.moreOpen ? " open" : "") +
        "><summary>More options</summary>" +
        html +
        "</details>"
      : "";
  function stallPicker() {
    const options = [
      ...crops.map((c, n) => [n, c.name, s.produce[n]]),
      ...products.map((product, n) => [
        stockCode(n),
        product.name,
        n === 5 || n >= 13 ? v.stock[n] : 0,
      ]),
    ].filter(([, , have]) => have);
    if (!options.length)
      return "<p>Harvest crops or fruit to stock your stall.</p>";
    return (
      '<label class="pick">Put on sale<select data-do="list"><option value="">Choose…</option>' +
      options
        .map(
          ([code, name, have]) =>
            '<option value="' + code + '">' + name + " · " + have + "</option>",
        )
        .join("") +
      "</select></label>"
    );
  }
  function management(i) {
    const p = s.plots[i],
      id = p.building,
      r = recipeFor(p),
      lv = rank(p);
    if (p.until)
      return (
        serviceNeeds(id) +
        row(
          "building" + id,
          p.upgrading ? "Upgrading" : "Under construction",
          clock(p.until) + " until completion",
        ) +
        '<progress data-began="' +
        p.started +
        '" data-endtime="' +
        p.until +
        '" max="1"></progress>'
      );
    let html = resourceSite(s, i, b, row, clock);
    let services = "";
    if (appliance(p)) {
      const grid = power(s),
        fault = connectionIssue(grid, id, i);
      const note = grid.sleep.has(i)
        ? grid.paused.get(i)
        : fault ||
          (id === BATTERY ? "Battery shed" : serviceStatus(s, i)).replace(
            /^Online · .*$/,
            "Online",
          ) ||
          "Utility connection";
      const help = fault ? utilityHelp(id, fault) : "";
      services +=
        '<section class="service ' +
        (fault ? "warn" : "") +
        '">' +
        portrait(
          [2, 7, 8, 9, 10, 63, 59, 60].includes(id)
            ? "building10"
            : "building52",
        ) +
        "<div><b>" +
        note +
        "</b>" +
        serviceNeeds(id, grid, i) +
        ([2, 10, 63].includes(id)
          ? "<small>Watering area · " +
            (2 * radius(p) + 1) +
            " × " +
            (2 * radius(p) + 1) +
            " tiles</small>"
          : "") +
        (help ? "<small>" + help + "</small>" : "") +
        '<div data-site-power="' +
        i +
        '">' +
        buildingPower(s, i) +
        "</div>" +
        "</div>" +
        b("Utilities", "townSite:power", false, !!fault) +
        "</section>";
    }
    let deliveries = "";
    if (freightSite(p)) {
      deliveries = row(
        "building45",
        "Deliveries · " + routeStatus(s, i),
        p.route
          ? "Haulers move goods along this route."
          : "Set a route to use haulers instead of barn stock.",
        b("Delivery rules", "townSite:freight", false, !!p.route),
      );
    }
    if ([49, 50, 51, 55, 58].includes(id))
      html += b(
        id === 55 ? "Trade contracts" : "Manage village",
        "townSite:" +
          (id === 49
            ? "office"
            : id === 55 || id === 58
              ? "trade"
              : id < 52
                ? "life"
                : "power"),
      );
    if (id === SEED_DEPOT) {
      html += row(
        "seeds0",
        "Automatic seed orders",
        (v.seedRounds
          ? Math.min(v.seedRounds, depotLevel(s)) + " per field"
          : "Field restocking off") +
          " · " +
          Object.values(v.minimum || {}).filter((n) => n > 0).length +
          " manual targets",
        b("Seed orders", "minimum", false, true),
      );
    }
    if (id === COTTAGE) {
      html += row(
        "building27",
        [
          "",
          "Wooden cottage",
          "Country cottage",
          "Stone cottage",
          "Village house",
        ][lv],
        "Comfort · " +
          lv +
          "/4" +
          (lv < 4 ? " · " + lv * 2 + " timber and " + lv + " stone" : ""),
        lv < 4
          ? b(
              "Improve home",
              "porch",
              s.materials[0] < lv * 2 || s.materials[1] < lv,
            )
          : "",
      );
    }
    if (r && !p.route) html += recipePanel(i);
    if (id === 6 && !p.route)
      html +=
        row(
          "stock3",
          "Feed · " + (p.feed || 0) + "/" + lv * 9,
          "Wheat fills 1 · mixed feed fills 3",
        ) +
        group(
          b(
            "Add wheat",
            "fill:produce",
            !s.produce[1] || (p.feed || 0) >= lv * 9,
          ) +
            b(
              "Add feed",
              "fill:stock",
              !v.stock[3] || (p.feed || 0) > lv * 9 - 3,
            ),
        );
    if (id === 15)
      html += row(
        "stock5",
        "Apples",
        p.fruit > gameNow() ? clock(p.fruit) : "Ready",
        b("Pick fruit", "pickFruit", p.fruit > gameNow(), true),
      );
    if (id === 19 && !p.route)
      html += p.listing
        ? row(
            codeStock(p.listing.n) >= 0
              ? "stock" + codeStock(p.listing.n)
              : "produce" + p.listing.n,
            p.listing.qty + " for sale",
            p.listing.each + " gold each · " + clock(p.listing.next),
          )
        : stallPicker();
    const fault = power(s).faults.has(i);
    // A working connection needs no attention, so it stays out of the way.
    const quiet = r && !fault;
    if (p.route) services += deliveries;
    if (services && (!quiet || p.route))
      html += "<h2>Connections</h2>" + services;
    if (r && !p.route && fault)
      html +=
        "<p>You can make batches by hand. Automatic production needs the connections above.</p>";
    if (id === SHED) html += stored();
    html += autoPanel(p, b) + siteCare(s, i, b, row);
    let more =
      (quiet && !p.route ? services : "") + (p.route ? "" : deliveries);
    if (id === 3 && !p.route && !p.finish)
      more += row(
        "produce1",
        "Mill for a direct sale",
        "3 wheat earns 90 gold",
        b("Mill 3 wheat", "mill", s.produce[1] < 3 || !!p.queue?.length),
      );
    if (shelter(id)) more += group(b("Automatic breeding", "ranch:" + i));
    if (id === 1)
      html += group(
        ["Wood", "White", "Stone", "Forest"]
          .map((c, n) => b(c, "paint:" + n, p.color === n))
          .join(""),
      );
    if (buildTime(id)) {
      const reach = radius(p);
      const perk =
        resourcePerk(id) ||
        ([2, 10, 63].includes(id)
          ? "Expands watering to " +
            (2 * reach + 3) +
            " × " +
            (2 * reach + 3) +
            " tiles." +
            (id === 2 ? " Also adds 4 L/min of pipe supply." : "")
          : id >= 45 && id <= 48
            ? "Increases local storage capacity."
            : [8, 57, 59, 60].includes(id)
              ? "Increases water output or storage."
              : (id >= 52 && id <= 54) || id === 62
                ? "Increases power generation or storage."
                : id === SEED_DEPOT
                  ? "Unlock one more planting of seed reserves per field."
                  : r
                    ? "Adds a queue slot and speeds up production."
                    : shelter(id)
                      ? "Adds 2 animal spaces and boosts production here by 25%."
                      : id === 6
                        ? "Holds more feed and attracts animals from farther away."
                        : id === 7
                          ? "Attracts animals from farther away."
                          : id === 15
                            ? "Harvest one more apple each cycle."
                            : id === 19
                              ? "Stock three more items per load."
                              : id === COTTAGE ||
                                  id === 23 ||
                                  id === 24 ||
                                  id === 25 ||
                                  id === 26 ||
                                  id >= 28
                                ? ""
                                : "Increases water coverage by one tile.");
      if (perk) html += '<h2 class="site-upgrades" tabindex="-1">Upgrade</h2>';
      if (perk && lv < maxLevel(id)) html += "<p>" + perk + "</p>";
      const plan = expansionPlan(s, i);
      if (plan)
        html +=
          '<div class="expansion"><b>Size · ' +
          plan.current +
          (plan.next ? " → " + plan.next : "") +
          " tiles</b><small>" +
          (!plan.next
            ? "Fully expanded"
            : plan.blocked
              ? "All sides blocked. Preview to see what’s in the way."
              : "Choose the new tiles on your farm before paying.") +
          "</small></div>";
      else if (maxLevel(id) === 30)
        html +=
          '<div class="expansion"><b>' +
          sizeLabel(p.wings) +
          " tiles</b><small>" +
          (nextGrowth(p)
            ? "Next expansion and new design at Lv. " + nextGrowth(p) + "."
            : "Fully expanded") +
          "</small></div>";
      const parts = improveParts(p),
        missing = shortText(s, 0, 0, parts);
      const cost = [
        v.stock[8] ? "1 supply" : upgradeCost(p) + " gold",
        costText(0, 0, parts),
      ]
        .filter(Boolean)
        .join(" · ");
      if (perk && lv < maxLevel(id)) {
        if (p.finish || p.queue?.length || p.listing)
          html +=
            '<p class="missing">Finish the current work or sale before upgrading.</p>';
        else if (!v.stock[8] && s.coins < upgradeCost(p))
          html +=
            '<p class="missing">Need ' +
            (upgradeCost(p) - s.coins) +
            " more gold or one building supply.</p>";
        else if (missing)
          html += '<p class="missing">Need ' + missing + " more.</p>";
      }
      more += group(
        b(
          "Repaint · " + colors[(p.color || 0) % 4],
          "paint:" + (((p.color || 0) + 1) % 4),
        ),
      );
      html += group(
        "" +
          (expedition(s, i)
            ? "Wait for the miner before upgrading."
            : !perk
              ? ""
              : lv < maxLevel(id)
                ? plan
                  ? b("Preview · " + cost, "previewUpgrade", false, true)
                  : b(
                      "Upgrade to Lv. " + (lv + 1) + " · " + cost,
                      "improve",
                      !!p.finish ||
                        !!p.queue?.length ||
                        !!p.listing ||
                        !!missing ||
                        (!v.stock[8] && s.coins < upgradeCost(p)),
                    )
                : "Max level"),
      );
      html += upgradePanel(s, i, b);
    }
    return html + moreOptions(more);
  }
  return management;
}
