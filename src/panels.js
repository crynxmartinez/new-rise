import { goMining } from "./tasks.js";
import { credit, claimResources, expedition } from "./reserves.js";
import { groups as district, constructionTabs } from "./guide.js";
import { expansionPlan } from "./expansion.js";
import { gameNow } from "./clock.js";
import { zonePage, manageAction } from "./management.js";
import { crewAction, crewPage, crewViews } from "./crewpanel.js";
import { autoSellAction } from "./barnpanel.js";
import { settingsPage, todayPage } from "./settingspanel.js";
import { sitePanel } from "./sitepanel.js";
import { buildings } from "./land.js";
import { crops } from "./farm.js";
import { species } from "./livestock.js";
import { calendar, price, sights, DAY } from "./seasons.js";
import { buildTime, rank } from "./catalog.js";
import {
  changeRecipe,
  enqueue,
  fillQueue,
  cancelBatch,
  remainingTime,
  fill,
  stockStall,
  pickFruit,
  improve,
  sellProduct,
} from "./valley.js";
import { schedule, buyChest } from "./merchant.js";

export const views = [
  "makers",
  "resources",
  "utilityBuild",
  "villageBuild",
  "zones",
  "almanac",
  "settings",
  ...crewViews,
  "atlas",
  "workshops",
  "facilities",
  "garden",
  "dispatch",
];
const clock = (end) =>
  '<span data-end="' + end + '">' + remainingTime(end) + "</span>";
export function panels(state, ui) {
  const { button: b, row, portrait, blueprint } = ui;
  const management = sitePanel(state, ui);
  const s = state.game,
    v = s.valley;
  const balances = () =>
    '<div class="supplies">' +
    portrait("coin") +
    s.coins +
    " gold " +
    portrait("materials0") +
    s.materials[0] +
    " timber " +
    portrait("materials1") +
    s.materials[1] +
    " stone</div>";
  function page(view) {
    const c = calendar(s);
    let html = "",
      title = "",
      foot = b("Storage", "barn") + b("Construction", "construct");
    if (view === "zones") return zonePage(state, b, row);
    if (view === "almanac") return todayPage(state, ui);
    if (view === "settings") return settingsPage(state, ui);
    if (crewViews.includes(view)) return crewPage(state, view, ui);
    if (district[view]) {
      return {
        title: "Construction",
        tabs: constructionTabs,
        html:
          balances() +
          '<div class="blueprints">' +
          district[view].map((i) => blueprint(s, buildings[i], i)).join("") +
          "</div>",
        foot:
          b("Gather", "gather") +
          b("Buy materials", "materials") +
          b("Edit layout", "edit"),
      };
    }
    if (view === "atlas") {
      title = "Valley map";
      html =
        "<p>Find a site, then click it to interact. Expand your fence to claim treasure and restore buildings. Fish from a pier or click open water at level 5.</p>";
      for (const [i, name] of sights)
        if (!v.found[i])
          html += row(
            name.includes("pier") ? "building7" : "building15",
            name,
            "Tile " + ((i % 100) + 1) + ", " + (Math.floor(i / 100) + 1),
            b("Find", "locate:" + i),
          );
      html += "<h2>On your farm</h2>";
      s.plots.forEach((p, i) => {
        if (p && buildTime(p.building) && p.building !== undefined)
          html += row(
            "building" + p.building,
            buildings[p.building].name,
            p.until
              ? clock(p.until)
              : p.queue?.length
                ? p.queue.length + " queued"
                : "Level " + rank(p),
            b("Manage", "manageSite:" + i) + b("Find", "locate:" + i),
          );
      });
      foot = b("World view", "worldView") + b("Back to barn", "locate:4949");
    }
    if (view === "dispatch") {
      title = "Valley trade";
      const n = c.day % 5,
        qty = 4;
      html =
        "<p>Daily prices respond to demand. Selling ten of one item lowers its price. New contracts arrive each morning.</p>" +
        row(
          "produce" + n,
          "Inn delivery · " + qty + " " + crops[n].name,
          s.produce[n] + " in stock · " + crops[n].price * 8 + " gold",
          b(
            v.contract === c.day ? "Sent" : "Deliver",
            "contract:" + c.day,
            v.contract === c.day || s.produce[n] < qty,
            true,
          ),
        );
      html += row(
        schedule(s).ivy ? "ivy" : "milo",
        "Trade caravan",
        "Milo and Ivy bring different bargains every 2–4 farm days.",
        b("Shop", "merchant"),
      );
      html += row(
        "building19",
        "Roadside stall",
        "Customers pay a premium for stocked crops.",
        b("Build", "workshops"),
      );
      html +=
        "<h2>Today’s prices</h2>" +
        crops
          .filter((a, i) => a.level <= s.level)
          .map((a) => {
            const n = crops.indexOf(a);
            return row(
              "produce" + n,
              a.name,
              "Base " + a.price + " · " + s.produce[n] + " in storage",
              "<b>" + price(s, a.price, n) + " gold</b>",
            );
          })
          .join("");
      foot = b("Orders", "mail") + b("Sell goods", "sell", false, true);
    }
    return { html, title, tabs: [], foot };
  }
  return { page, management };
}

export function interact(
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
    site = state.selected;
  if (
    manageAction(state, cmd, i, q, { tool, commit, refresh, open, say }, view)
  )
    return true;
  const back = () => {
    commit();
    refresh();
    open(view);
  };
  if (crewAction(state, cmd, i, { tool, commit, refresh, open, say }))
    return true;
  if (autoSellAction(state, cmd, i, { commit, refresh, open, say }))
    return true;
  switch (cmd) {
    case "mineTrip":
      if (goMining(s, n, site, q === "repeat")) back();
      else say("Check the miner’s queue and gold storage");
      return true;
    case "stopTrip": {
      const active = expedition(s, site);
      if (active) {
        active.job.repeat = false;
        back();
      }
      return true;
    }
    case "collectOverflow": {
      const claimed = claimResources(s);
      back();
      say(claimed + " claimed");
      return true;
    }
    case "townSite":
      state.showTown(i, site);
      return true;
    case "worldView":
      tool("");
      document.getElementById("map").click();
      break;
    case "locate":
      tool("");
      state.locate(n);
      break;
    case "frameLimit":
      v.frameLimit = v.frameLimit === 60 ? 120 : 60;
      state.graphics.reset();
      back();
      break;
    case "exportFarm":
      state.exportFarm();
      return true;
    case "importFarm":
      state.importFarm?.();
      return true;
    case "graphics":
      v.lightweight = !v.lightweight;
      back();
      break;
    case "clearView":
      v.clearView = !v.clearView;
      back();
      break;
    case "audio":
      v.sound = !v.sound;
      state.audio();
      back();
      break;
    case "skip":
      if (state.tour) {
        const c = calendar(s);
        let ticks = n;
        if (n < 24) {
          const targetHour = (8 + n) % 24;
          ticks = (targetHour - c.hour + 24) % 24;
          if (n === 8)
            while (
              !calendar(s, gameNow() + Math.ceil((ticks * DAY) / 24) + 10)
                .wet &&
              ticks < 120
            )
              ticks += 4;
        }
        v.offset = (v.offset || 0) + Math.ceil((DAY * ticks) / 24);
        back();
      }
      break;
    case "edit":
      state.moving = null;
      tool("edit");
      break;
    case "shift":
      state.moving = site;
      tool("edit");
      break;
    case "paint":
      s.plots[site].color = n;
      back();
      break;
    case "improve":
      if (!expansionPlan(s, site)) improve(s, site);
      back();
      break;
    case "recipe":
      if (changeRecipe(s, site, n)) back();
      else open(view);
      break;
    case "batch":
      if (i === "all") fillQueue(s, site);
      else enqueue(s, site);
      back();
      break;
    case "cancelBatch":
      cancelBatch(s, site);
      back();
      break;
    case "fill":
      fill(s, site, i);
      back();
      break;
    case "pickFruit":
      pickFruit(s, site);
      back();
      break;
    case "list":
      if (i) stockStall(s, site, n);
      back();
      break;
    case "product":
      if (sellProduct(s, n, +q)) back();
      else {
        open(view);
        say("Stock, price or gold space changed. Check the updated amounts.");
      }
      break;
    case "contract": {
      const id = n % 5;
      if (n === calendar(s).day && v.contract !== n && s.produce[id] >= 4) {
        s.produce[id] -= 4;
        credit(s, 2, crops[id].price * 8);
        v.contract = n;
      }
      back();
      break;
    }
    case "ivy": {
      buyChest(s, n);
      back();
      break;
    }
    case "premium": {
      const now = schedule(s);
      if (
        now.visit === n &&
        now.status === "parked" &&
        v.premium !== n &&
        s.goods[n % 3] >= 2
      ) {
        s.goods[n % 3] -= 2;
        credit(s, 2, species[n % 3].price * 4);
        v.premium = n;
      }
      back();
      break;
    }
    default:
      return false;
  }
  return true;
}
