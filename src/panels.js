import { resourcePerk, resourceSite } from "./resourcepanel.js";
import { credit, claimResources, expedition } from "./reserves.js";
import {
  groups as district,
  constructionTabs,
  mark,
  serviceNeeds,
  connectionIssue,
} from "./guide.js";
import { BATTERY, IRON_MINE } from "./sites.js";
import { ORE, WAX } from "./costs.js";
import { trees } from "./orchard.js";
import { utilityHelp, serviceStatus, buildingPower } from "./gridview.js";
import { hireOptions } from "./residences.js";
import { bed } from "./community.js";
import { maxLevel, nextGrowth, sizeLabel } from "./footprints.js";
import { shelter } from "./pastures.js";
import { expansionPlan } from "./expansion.js";
import { vacant } from "./village.js";
import { gameNow } from "./clock.js";
import { musicVolume } from "./innmusic.js";
import {
  zonePage,
  workControls,
  autoPanel,
  manageAction,
} from "./management.js";
import { SEED_DEPOT, COTTAGE, workerType, professions } from "./catalog.js";
import { obstacles, buildings, radius } from "./land.js";
import { crops, supplies, index } from "./farm.js";
import { animalName, species } from "./livestock.js";
import { calendar, price, seasons, unlocks, sights, DAY } from "./seasons.js";
import {
  buildTime,
  rank,
  workerNames,
  recipeFor,
  recipes,
  recipeChoices,
  alternatives,
  selectRecipe,
  products,
  stockCode,
  codeStock,
} from "./catalog.js";
import { costText, improveParts, shortText } from "./costs.js";
import {
  bag,
  enqueue,
  cancelBatch,
  upgradeCost,
  remainingTime,
  batchSize,
  batchDuration,
  hireRole,
  command,
  fill,
  stockStall,
  pickFruit,
  improve,
  sellProduct,
  sendMiner,
  skipOrders,
} from "./valley.js";
import { depotLevel } from "./operations.js";
import { schedule, buyChest } from "./merchant.js";

import { freightSite, routeStatus } from "./freight.js";
import { appliance, power } from "./grid.js";
import { siteCare } from "./sitecare.js";
import { roams } from "./trades.js";
export const views = [
  "makers",
  "resources",
  "utilityBuild",
  "villageBuild",
  "zones",
  "almanac",
  "crew",
  "atlas",
  "worker",
  "workshops",
  "facilities",
  "garden",
  "dispatch",
];
const dayTabs = [
  ["almanac", "Today"],
  ["crew", "Workers"],
  ["atlas", "Explore"],
  ["dispatch", "Trade"],
];
const clock = (end) =>
  '<span data-end="' + end + '">' + remainingTime(end) + "</span>";
const petIcon = (a, i) => "pet" + (i < 5 ? i : 5 + a.kind);
const names = {
  produce: crops,
  stock: products,
  goods: species.map((a) => ({ name: a.product })),
  materials: supplies,
};
const colors = ["Brick", "Lagoon", "Honey", "Berry"];
// The workshop that makes a good, by its standard or alternate recipe.
const makerOf = (n) =>
  Object.keys(recipes)
    .map(Number)
    .find((id) => recipeChoices(id).some((c) => c.recipe[0] === n));
const safeNote = (w) =>
  w.note
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const jobName = (j) =>
  j.action + (j.action === "Plant" ? " " + crops[j.choice].name : "");
export function panels(state, { button: b, row, portrait, blueprint }) {
  const s = state.game,
    v = s.valley;
  const tabs = dayTabs;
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
  const group = (content) => '<div class="choices">' + content + "</div>";
  function page(view) {
    const c = calendar(s);
    let html = "",
      title = "",
      foot = b("Storage", "barn") + b("Construction", "construct");
    if (view === "zones") return zonePage(state, b, row);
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
    if (view === "almanac") {
      title = "Farm journal";
      html =
        '<div class="season-banner"><b>' +
        seasons[c.season] +
        " · Day " +
        (c.day + 1) +
        "</b><strong>" +
        c.time +
        " · " +
        c.weather +
        "</strong></div>" +
        "<p>Each day lasts 30 minutes. Seasons change every three days. Rain waters fields and evening brings animals home.</p>" +
        row(
          "building25",
          "Clear View",
          "Keep the farm bright and hide weather effects. Rain still waters crops.",
          b(
            v.clearView ? "Turn off" : "Turn on",
            "clearView",
            false,
            !v.clearView,
          ),
        ) +
        row(
          "barn",
          "Farm save",
          state.importFarm
            ? "Saved in this browser. Export a copy before clearing site data."
            : "Export a copy to play on the hosted site.",
          b("Export farm", "exportFarm") +
            (state.importFarm ? b("Import farm", "importFarm") : ""),
        ) +
        row(
          "building13",
          "Graphics",
          '<span id="graphicsStats">' + state.graphics.describe() + "</span>",
          state.graphics.guarded
            ? "Protected"
            : b(v.lightweight ? "Use Auto" : "Use Lightweight", "graphics"),
        ) +
        (state.graphics.guarded || v.lightweight
          ? ""
          : row(
              "building10",
              "Frame limit",
              "Up to " +
                (v.frameLimit || 120) +
                " FPS · Depends on your display and farm size",
              b(
                v.frameLimit === 60 ? "Allow 120 FPS" : "Limit to 60 FPS",
                "frameLimit",
              ),
            )) +
        row(
          "seeds" + (7 + c.season),
          crops[7 + c.season].name + " season",
          "Buy seasonal seeds at barn level 2.",
          b("Seeds", "seeds"),
        ) +
        row(
          "barn",
          "Barn level " + s.level,
          s.level === 9 ? unlocks[9] : "Next · " + unlocks[s.level + 1],
          b("Upgrade", "upgrade", s.level === 9),
        ) +
        row(
          "building1",
          "Edit layout",
          "Move buildings and decorations for free. Click a fence to change its style.",
          b("Edit", "edit"),
        ) +
        row(
          "building25",
          "Farm sounds",
          "Master sound controls the music and all effects.",
          b(v.sound ? "Sound on" : "Sound off", "audio"),
        ) +
        row(
          "building25",
          "Background music",
          "0% silences the theme without changing sound effects.",
          '<div class="music-volume"><label for="musicVolume">Music volume</label>' +
            '<input type="range" id="musicVolume" min="0" max="100" step="1" value="' +
            musicVolume(v.musicVolume) +
            '" aria-valuetext="' +
            musicVolume(v.musicVolume) +
            '%"><output id="musicLevel" for="musicVolume">' +
            musicVolume(v.musicVolume) +
            "%</output></div>",
        );
      if (state.tour)
        html +=
          "<p>Preview farm · The following controls only change the preview sky and seasons.</p>" +
          group(
            b("Morning", "skip:0") +
              b("Rain", "skip:8") +
              b("Sunset", "skip:10") +
              b("Night", "skip:14") +
              b("Next day", "skip:24") +
              b("Next season", "skip:72"),
          );
      html +=
        "<h2>Farm milestones</h2>" +
        unlocks
          .slice(1)
          .map(
            (label, i) =>
              '<p class="milestone"><b>Lv. ' +
              (i + 1) +
              "</b> " +
              label +
              (i < s.level ? " ✓" : "") +
              "</p>",
          )
          .join("");
      foot =
        b("Workers", "crew") +
        b("Edit layout", "edit") +
        b("Market", "sell", false, true);
    }
    if (view === "crew") {
      title = "Farmhands";
      html =
        "<p>" +
        (s.level < 4
          ? "Upgrade your barn to level 4 to hire workers."
          : "Choose a role to hire. Open Tasks on your team to assign work.") +
        "</p>";
      html += group(
        b(
          portrait("building27") + "Housing · " + vacant(s).length + " vacant",
          "housing",
        ) +
          b(portrait("building3") + "Automation", "automation") +
          b(
            portrait("plant") + "Zones & routines",
            "zones",
            s.level < 4,
            true,
          ) +
          b(
            "Build cottage",
            "design:27",
            s.level < 4 || s.materials[0] < 5 || s.materials[1] < 3,
          ),
      );
      const hands = Object.entries(v.workers);
      const home = vacant(s)[0];
      html +=
        "<h2>Hire by role · " +
        hands.length +
        " / " +
        workerNames.length +
        "</h2>";
      if (hands.length < workerNames.length)
        html +=
          "<p>" +
          (home === undefined
            ? "Build a cottage within 60 active minutes for each hire."
            : "Your next hire moves into a vacant cottage.") +
          "</p>";
      html += hireOptions(s, home, b, "hire");
      if (hands.length) html += "<h2>Your team</h2>";
      for (const [k, w] of hands) {
        const role = workerType(k, w);
        html += row(
          "worker" + role,
          workerNames[k] + " · " + professions[role].name + " · " + bed(w),
          w.queue.length
            ? w.queue.length + " queued · " + jobName(w.queue[0])
            : state.people[k]?.activity || safeNote(w),
          b("Tasks", "worker:" + k, !!w.leaving, true),
        );
      }
      foot =
        balances() + b("Zones", "zones", s.level < 4) + b("Barn", "upgrade");
    }
    if (view === "worker") {
      const k = state.worker,
        w = v.workers[k],
        role = workerType(k, w),
        tab = state.workerTab || "tasks";
      const current = w.queue[0];
      const status = current
        ? safeNote(w).startsWith(jobName(current))
          ? safeNote(w)
          : jobName(current) + " · " + safeNote(w)
        : w.note === "Sleeping"
          ? "Sleeping inside"
          : state.people[k]?.activity || safeNote(w);
      title = workerNames[k] + " · " + professions[role].name;
      const sections = [
        ["tasks", "Tasks"],
        ["queue", "Queue (" + w.queue.length + ")"],
        ["routine", "Routine"],
        ["profile", "Skills & home"],
      ];
      html =
        '<div class="hand-status">' +
        portrait("worker" + role) +
        "<div><b>" +
        status +
        "</b><small>" +
        bed(w) +
        " · " +
        (roams(role)
          ? w.haulOff
            ? "Paused"
            : role === 4
              ? "Auto haul"
              : "Works on its own"
          : w.on
            ? "Routine on"
            : "Manual orders") +
        "</small></div>" +
        b("Find", "findWorker") +
        "</div>";
      foot = b("All workers", "crew") + b("Schedule", "schedule:" + k);
      if (role === 4) {
        foot += b("Freight setup", "townSite:freight", false, true);
        html +=
          "<p>Open Village → Freight. Choose a store or workshop, enable deliveries and set its supply rules.</p>";
      }
      if (w.queue[0]?.blocked)
        html +=
          "<p>Route blocked. Open a people gate and leave a walkable tile by the destination. Skip returns carried goods to the barn.</p>";
      if (tab === "profile") {
        html +=
          workControls(s, k, b, tab) +
          row("building27", "Housing", bed(w), b("Manage", "housing"));
      } else if (tab === "routine") {
        if (!roams(role)) html += workControls(s, k, b, tab);
        else if (role > 4) html += tradeCard(role, w);
      } else if (tab === "queue") {
        html +=
          (w.queue.length
            ? "<p>Blocked orders retry once. Failed loads return to the barn. Crops wait until ripe.</p>"
            : "<p>No queued jobs. Choose a task or set up a routine.</p>") +
          w.queue
            .slice(0, state.jobLimit || 40)
            .map((j, n) =>
              row(
                "worker" + role,
                n + 1 + ". " + jobName(j),
                "Tile " +
                  ((j.i % 100) + 1) +
                  ", " +
                  (Math.floor(j.i / 100) + 1) +
                  (j.done
                    ? " · " + clock(j.done)
                    : j.wait > gameNow()
                      ? (j.blocked
                          ? " · Route blocked · Retry in "
                          : j.action === "Harvest"
                            ? " · Growing · "
                            : " · Retry in ") + clock(j.wait)
                      : ""),
                b(
                  ["Low", "Normal", "Urgent"][j.priority ?? 1],
                  "priority:" + n,
                  !!j.done || j.action === "Deliver" || j.auto,
                ) + b("Skip", "skipJob:" + n, !!j.done),
              ),
            )
            .join("");
        if (w.queue.length > (state.jobLimit || 40))
          html += b("Show 40 more", "showJobs");

        foot += b("Clear waiting", "emptyQueue", !w.queue.some((j) => !j.done));
      } else {
        const task = (action, n = 0, text = action) => {
          const image = {
            Plow: "plow",
            Water: "water",
            Harvest: "harvest",
            Pick: "stock5",
            Deliver: "barn",
            Feed: "produce1",
            Collect: "goods0",
            Plant: "seeds" + n,
          };
          return b(
            (image[action] ? portrait(image[action]) : "") + text,
            "order:" + action + ":" + n,
            false,
            true,
          );
        };
        if (role <= 4)
          html +=
            "<p>Choose a task, then click a tile or drag a box. Press Esc to finish assigning.</p>";
        if (role === 0) {
          html +=
            group(
              task("Plow", 0, "Plow · 1 gold") +
                task("Water", 0, "Water") +
                task("Harvest") +
                task("Pick", 0, "Pick fruit") +
                task("Deliver", 0, "Deliver to barn"),
            ) +
            "<h2>Plant on plowed land</h2>" +
            group(
              crops
                .map((c, n) =>
                  s.seeds[n]
                    ? task("Plant", n, c.name + " ×" + s.seeds[n])
                    : "",
                )
                .join("") + b("Buy seeds", "seeds"),
            );
        } else if (role === 3) {
          html +=
            group(
              task("Feed", "box", "Feed in area") +
                task("Collect", "box", "Collect in area"),
            ) +
            "<h2>Send to one animal</h2>" +
            s.animals
              .map((a, id) =>
                row(
                  petIcon(a, id),
                  animalName(id, s),
                  a.ready <= gameNow() ? "Ready" : remainingTime(a.ready),
                  b(
                    "Feed",
                    "order:Feed:" + id,
                    a.fed || a.ready <= gameNow() || !s.produce[1],
                  ) + b("Collect", "order:Collect:" + id, a.ready > gameNow()),
                ),
              )
              .join("");
        } else if (role === 4) {
          html += row(
            "worker4",
            "Freight deliveries",
            "Haulers find work automatically. Connect buildings, then choose supply rules.",
            b("Freight", "townSite:freight"),
          );
        } else if (role > 4) {
          html += tradeCard(role, w);
        } else {
          const job = obstacles[role - 1];
          html += row(
            "obstacle" + (role - 1),
            job.action + " " + job.name.toLowerCase() + "s",
            job.cost +
              " gold · " +
              job.seconds +
              "s · +" +
              job.yield +
              " " +
              supplies[role - 1].name,
            task(job.action),
          );
        }
      }
      return {
        title,
        html,
        foot,
        tabs: sections.map(([id, name]) => [
          "workerTab:" + id,
          name,
          id === tab,
        ]),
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
    return { html, title, tabs, foot };
  }
  function tradeCard(role, w) {
    const [text, label, cmd] = {
      5: [
        "Builders fetch materials from the barn, start planned buildings and speed up every site.",
        "Building plans",
        "plans",
      ],
      6: [
        "Crafters help at busy workshops, building materials first, so batches finish sooner.",
        "Workshop orders",
        "works",
      ],
      7: [
        "Mechanics tune worn machines. Tuned workshops run 20% faster for 20 batches.",
        "Holdups",
        "holdups",
      ],
    }[role];
    return row(
      "worker" + role,
      w.haulOff ? "Paused" : "Finds work on its own",
      text,
      b(w.haulOff ? "Resume" : "Pause", "restHand", false, w.haulOff) +
        b(label, cmd),
    );
  }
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
    if (freightSite(p)) {
      services += row(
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
    if (r && !p.route) {
      const [n, , qty, needs] = r;
      const q = p.queue || [];
      if (alternatives[id]) {
        html +=
          "<h2>Recipe</h2>" +
          group(
            b(
              products[recipes[id][0]].name,
              "recipe:0",
              !!q.length,
              !p.variant,
            ) +
              alternatives[id]
                .map(([name, level], i) =>
                  s.level >= level
                    ? b(
                        name,
                        "recipe:" + (i + 1),
                        !!q.length,
                        p.variant === i + 1,
                      )
                    : "",
                )
                .join(""),
          );
        if (q.length)
          html += "<p>Finish or refund the queue to switch recipes.</p>";
      }
      const missing = needs.filter(
        ([key, id, amount]) => bag(s, key)[id] < amount,
      );
      const full = q.length >= batchSize(p);
      const inputs = needs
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
      html +=
        '<h2>Make a batch</h2><div class="recipe-flow"><div>' +
        inputs +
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
        (p.finish
          ? "Finish milling before queuing a batch."
          : full
            ? "Queue full · " + q.map(clock).join(" → ")
            : missing.length
              ? "Missing " +
                missing
                  .map(
                    ([key, id, a]) =>
                      a -
                      bag(s, key)[id] +
                      " " +
                      names[key][id].name.toLowerCase(),
                  )
                  .join(", ")
              : q.length
                ? q.map(clock).join(" → ")
                : "Finished goods go to barn storage.") +
        "</small></div>" +
        b("Queue", "batch", !!p.finish || full || !!missing.length, true) +
        "</div>";
      if (q.length)
        html += p.auto
          ? "<p>Turn off automatic production to refund a batch.</p>"
          : b("Refund last batch", "cancelBatch");
    }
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
        : group(
            crops
              .map((c, n) =>
                s.produce[n] ? b("Stock " + c.name, "list:" + n) : "",
              )
              .join("") +
              products
                .map((product, n) =>
                  s.valley.stock[n] && (n === 5 || n >= 13)
                    ? b("Stock " + product.name, "list:" + stockCode(n))
                    : "",
                )
                .join("") || "Harvest crops or fruit to stock your stall.",
          );
    if (services) html += "<h2>Connections</h2>" + services;
    if (r && !p.route && power(s).faults.has(i))
      html +=
        "<p>You can queue batches by hand. Automatic production needs the connections above.</p>";
    html += autoPanel(p, b) + siteCare(s, i, b, row);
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
      html +=
        '<h2 class="site-upgrades" tabindex="-1">' +
        (perk ? "Building & upgrades" : "Appearance") +
        "</h2>";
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
      html += group(
        b(
          "Repaint · " + colors[(p.color || 0) % 4],
          "paint:" + (((p.color || 0) + 1) % 4),
        ) +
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
    }
    return html;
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
  const w = v.workers[state.worker];
  const back = () => {
    commit();
    refresh();
    open(view);
  };
  switch (cmd) {
    case "mineTrip":
      if (sendMiner(s, n, site, q === "repeat")) back();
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
    case "workerTab":
      state.workerTab = i;
      open("worker");
      document.getElementById("body").scrollTop = 0;
      break;
    case "hire": {
      const id = hireRole(s, n, vacant(s)[0]);
      if (id !== null) {
        state.worker = id;
        state.workerTab = "tasks";
        if (state.tool === "work") state.tool = "";
        commit();
        refresh();
        open("crew");
        say(workerNames[id] + " joined as " + professions[n].name);
      }
      break;
    }
    case "showJobs":
      state.jobLimit = (state.jobLimit || 40) + 40;
      open(view);
      break;
    case "worker":
      state.jobLimit = 40;
      if (state.tool === "work") state.tool = "";
      state.workerTab = "tasks";

      state.worker = n;
      refresh();
      open("worker");
      break;
    case "restHand":
      if (w.haulOff) delete w.haulOff;
      else w.haulOff = true;
      delete w.checkAt;
      back();
      break;
    case "findWorker":
      tool("");
      state.locate(w.cell);
      break;
    case "skipJob":
      skipOrders(s, w, n);
      back();
      break;
    case "emptyQueue":
      skipOrders(s, w);
      back();
      break;
    case "order": {
      if (q !== "box" && ["Feed", "Collect", "Deliver"].includes(i)) {
        command(
          s,
          state.worker,
          i,
          i === "Deliver"
            ? index(49, 51)
            : state.herd[+q]?.cell >= 0
              ? state.herd[+q].cell
              : index(49, 51),
          +q,
        );
        back();
      } else {
        state.job = { action: i, choice: q === "box" ? 0 : +q };
        tool("work");
      }
      break;
    }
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
      if (selectRecipe(s, site, n)) back();
      break;
    case "batch":
      enqueue(s, site);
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
      stockStall(s, site, n);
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
