import { gameNow } from "./clock.js";
import { products, recipes, buildTime } from "./catalog.js";
import { buildings } from "./land.js";
import { upgrades } from "./farm.js";
import { maxLevel } from "./footprints.js";
import { refined, partsOf, lacking } from "./costs.js";
import {
  orderGood,
  cancelOrder,
  firstOrder,
  trace,
  bottlenecks,
  describe,
  makersOf,
  canMake,
  workshops,
  MAX_GOODS_ORDERS,
} from "./chain.js";
import {
  dropPlan,
  planStatus,
  growList,
  growStatus,
  growthNeeds,
  setGrowth,
} from "./plans.js";
import { payTuning } from "./machines.js";
import { held } from "./village.js";
import { toggleTractor } from "./tractor.js";
import { buyImport } from "./imports.js";
import {
  contractOffers,
  acceptContract,
  cycleOf,
  supplyContract,
  dropContract,
  contractNeeds,
  contractRoom,
  stationReady,
  CONTRACT_LEVEL,
} from "./contracts.js";

const SIZE = 100;
const plural = (n, word) => n + " " + word + (n === 1 ? "" : "s");
const at = (i) => (i % SIZE) + 1 + ", " + (Math.floor(i / SIZE) + 1);
export const workViews = ["works", "holdups", "plans", "contracts"];
export function timeLeft(ms) {
  const minutes = Math.max(0, Math.ceil(ms / 60000));
  return minutes >= 60
    ? Math.floor(minutes / 60) + "h " + (minutes % 60) + "m"
    : minutes + "m";
}
// Orders every missing part, less whatever is already on order.
export function orderParts(s, parts) {
  let error = "",
    placed = 0;
  for (const [n, short] of lacking(s, parts)) {
    const already = s.valley.orders?.find((o) => o.n === n)?.left || 0;
    if (short <= already) continue;
    const problem = orderGood(s, n, short - already);
    if (problem) error ||= products[n].name + " · " + problem;
    else placed++;
  }
  return { error, placed };
}

// Production orders, bottlenecks, building plans and contracts.
export function worksDesk(
  state,
  { button: b, row, portrait, open, tool, commit, refresh, say },
) {
  const s = state.game,
    v = s.valley;
  const group = (html) => '<div class="choices">' + html + "</div>";
  const tabs = () => {
    const stuck = bottlenecks(s).length,
      plans = v.plans?.length || 0,
      jobs = v.contracts?.active.length || 0;
    const tag = (name, n) => name + (n ? " · " + n : "");
    return [
      ["works", tag("Orders", v.orders?.length)],
      ["holdups", tag("Holdups", stuck)],
      ["plans", tag("Plans", plans)],
      ["contracts", tag("Contracts", jobs)],
    ];
  };
  function orderRows(sites) {
    return (v.orders ?? [])
      .map(({ n, qty, left }, k) => {
        const t = trace(s, n, sites);
        return row(
          "stock" + n,
          products[n].name + " · " + (qty - left) + " / " + qty,
          '<progress max="' +
            qty +
            '" value="' +
            (qty - left) +
            '" aria-label="' +
            products[n].name +
            '"></progress><span class="' +
            (t.working ? "ready" : "missing") +
            '">' +
            describe(t) +
            "</span>",
          (t.action ? b(t.label, t.action, false, true) : "") +
            (k ? b("First", "firstGood:" + n) : "") +
            b("Cancel", "cancelGood:" + n),
        );
      })
      .join("");
  }
  function goodCard(n) {
    return (
      '<article class="goods" data-plan="good' +
      n +
      '"><div class="illustration">' +
      portrait("stock" + n) +
      "<span>× " +
      s.valley.stock[n] +
      "</span></div><h2>" +
      products[n].name +
      "</h2><small>Sells for " +
      products[n].price +
      ' gold</small><div class="choices">' +
      [1, 5, 10]
        .map((q) =>
          b(
            "+" + q + '<span class="unseen"> ' + products[n].name + "</span>",
            "orderGood:" + n + ":" + q,
          ),
        )
        .join("") +
      "</div></article>"
    );
  }
  function ordersPage() {
    const sites = workshops(s);
    const list = products
      .map((_, n) => n)
      .filter((n) => makersOf(n).length && canMake(s, n));
    const shelf = (title, goods) =>
      goods.length
        ? "<h2>" +
          title +
          '</h2><div class="catalog">' +
          goods.map(goodCard).join("") +
          "</div>"
        : "";
    const next = products
      .map((p, n) => [
        Math.min(...makersOf(n).map((m) => m.level), Infinity),
        p.name,
      ])
      .filter(([level]) => level > s.level && level < Infinity)
      .sort((x, y) => x[0] - y[0])[0];
    return (
      "<p>Ask for what you want. Connected workshops make every part along the way, using what is already in the barn.</p>" +
      (orderRows(sites) || "<p><b>No orders yet.</b> Choose goods below.</p>") +
      shelf(
        "Building materials",
        list.filter((n) => refined.includes(n)),
      ) +
      shelf(
        "Goods to sell",
        list.filter((n) => !refined.includes(n)),
      ) +
      (next
        ? "<p>Next · " + next[1] + " at barn level " + next[0] + "</p>"
        : "")
    );
  }
  function holdupsPage() {
    const found = bottlenecks(s);
    return (
      "<p>Each line shows the first missing step, so fixing it gets everything after it moving.</p>" +
      (found
        .map((t) =>
          row(
            "stock" + t.steps.at(-1),
            describe(t),
            [
              t.text,
              t.order ? "For an order" : "Automatic production",
              t.count > 1 ? plural(t.count, "workshop") : "",
            ]
              .filter(Boolean)
              .join(" · "),
            b(t.label, t.action, false, true),
          ),
        )
        .join("") ||
        row("barn", "Everything is flowing", "No workshop is waiting."))
    );
  }
  function planRows(now) {
    return (v.plans ?? [])
      .map((plan) => {
        const wait = planStatus(s, plan, now);
        return row(
          "building" + plan.id,
          buildings[plan.id].name + " · " + at(plan.i),
          wait
            ? '<span class="missing">' + wait + "</span>"
            : '<span class="ready">Ready for a builder</span>',
          (lacking(s, partsOf(plan.id)).length
            ? b("Make parts", "makeFor:" + plan.id, false, true)
            : "") +
            b("Find", "goTile:" + plan.i) +
            b("Remove", "dropPlan:" + plan.i),
        );
      })
      .join("");
  }
  function growRows(now) {
    return growList(s)
      .map((i) => {
        const p = s.plots[i];
        const wait = growStatus(s, i, now);
        return row(
          "building" + p.building,
          buildings[p.building].name +
            " · Lv. " +
            (p.rank || 1) +
            " → " +
            p.grow,
          '<span class="' +
            (wait ? "missing" : "ready") +
            '">' +
            (wait || "Upgrading next") +
            "</span>",
          (growthNeeds(s, i).length
            ? b("Make parts", "makeGrow:" + i, false, true)
            : "") +
            b("Manage", "manageSite:" + i) +
            b("Stop", "growSite:" + i + ":0"),
        );
      })
      .join("");
  }
  // One button per kind of workshop, so a busy farm needs few clicks.
  function kindRows() {
    const kinds = new Map();
    s.plots.forEach((p) => {
      if (!recipes[p?.building] || (p.rank || 1) >= maxLevel(p.building))
        return;
      const k = kinds.get(p.building) ?? { n: 0, low: Infinity };
      k.n++;
      k.low = Math.min(k.low, p.rank || 1);
      kinds.set(p.building, k);
    });
    return [...kinds]
      .map(([id, { n, low }]) =>
        row(
          "building" + id,
          buildings[id].name + " · " + n,
          "Lowest level " + low,
          [1, 5]
            .map((d) => Math.min(maxLevel(id), low + d))
            .filter((x, k, all) => all.indexOf(x) === k)
            .map((x) => b("To Lv. " + x, "growKind:" + id + ":" + x))
            .join(""),
        ),
      )
      .join("");
  }
  function plansPage(now) {
    const builders = Object.values(v.workers).some((w) => w.role === 5);
    return (
      "<h2>Building plans</h2><p>Open Build and press Plan to mark a site before you have the materials. A builder starts each plan as soon as its parts are in the barn.</p>" +
      (builders
        ? ""
        : row(
            "worker5",
            "No builder yet",
            "Plans need a builder. Hire one from barn level 4.",
            b("Hire", "crew", s.level < 4, true),
          )) +
      (planRows(now) || "<p>No plans yet.</p>") +
      "<h2>Automatic upgrades</h2><p>Chosen buildings upgrade by themselves while your gold stays above this amount.</p>" +
      '<div class="desk-line"><div><b>Always keep</b><small>Gold that upgrades never spend.</small></div><input id="growKeep" type="number" min="0" max="999999" aria-label="Gold to keep" value="' +
      (v.growKeep || 0) +
      '">' +
      b("Set", "setGrowKeep") +
      "</div>" +
      growRows(now) +
      (kindRows()
        ? "<h2>Choose workshops</h2>" + kindRows()
        : "<p>Build a workshop to upgrade it here. Other buildings have the same choice on their own page.</p>")
    );
  }
  const goodsList = (goods) =>
    goods
      .map(
        ([n, q, given]) =>
          '<div class="request">' +
          portrait("stock" + n) +
          "<span>" +
          products[n].name +
          '</span><b class="' +
          (given === undefined
            ? s.valley.stock[n] >= q
              ? "enough"
              : ""
            : given >= q
              ? "enough"
              : "") +
          '">' +
          (given === undefined ? "" : given + " / ") +
          q +
          "</b></div>",
      )
      .join("");
  const letter = (name, note, goods, gold, buttons) =>
    '<article class="letter"><h2>' +
    name +
    "</h2><small>" +
    note +
    '</small><div class="shopping">' +
    goodsList(goods) +
    '</div><div class="reward">' +
    portrait("coin") +
    gold.toLocaleString() +
    " gold</div>" +
    group(buttons) +
    "</article>";
  function contractsPage(now) {
    if (s.level < CONTRACT_LEVEL)
      return "<p>Contracts start at barn level " + CONTRACT_LEVEL + ".</p>";
    const active = v.contracts?.active ?? [],
      full = active.length >= contractRoom(s);
    return (
      "<p>Large orders with a deadline. Send goods in as many loads as you like. Late contracts cost nothing and return what you sent.</p>" +
      "<h2>Accepted · " +
      active.length +
      " / " +
      contractRoom(s) +
      '</h2><div class="letters">' +
      (active
        .map((c) =>
          letter(
            c.name,
            (c.rail ? "By train · " : "") + timeLeft(c.end - now) + " left",
            c.goods,
            c.gold,
            b(
              "Send goods",
              "supplyContract:" + c.id,
              !contractNeeds(c).some(
                ([n]) => s.valley.stock[n] > held(s, "stock", n),
              ),
              true,
            ) +
              b("Make what’s missing", "makeContract:" + c.id) +
              b("Give up", "dropContract:" + c.id),
          ),
        )
        .join("") || "<p>No contracts yet.</p>") +
      '</div><h2>On offer</h2><div class="letters">' +
      (contractOffers(s, now)
        .map((o) =>
          letter(
            o.name,
            (o.rail ? "By train · " : "") + o.days + " farm days",
            o.goods,
            o.gold,
            b(
              full ? "Finish one first" : "Accept",
              "takeContract:" + o.slot + ":" + o.cycle,
              full,
              true,
            ),
          ),
        )
        .join("") || "<p>New contracts arrive every two days.</p>") +
      "</div>" +
      (stationReady(s)
        ? ""
        : row(
            "building79",
            "Train station",
            "Adds two much larger contracts and room for two more.",
            b("Build", "guideBuild:79", s.level < 8),
          ))
    );
  }
  function page(view) {
    if (!workViews.includes(view)) return null;
    const now = gameNow();
    const html = {
      works: ordersPage,
      holdups: holdupsPage,
      plans: plansPage,
      contracts: contractsPage,
    }[view](now);
    return {
      title: "Works",
      html,
      tabs: tabs(),
      foot: b("Build", "makers") + b("Workers", "crew") + b("Storage", "barn"),
    };
  }

  function done(view, message) {
    commit();
    refresh();
    open(view);
    if (message) say(message);
  }
  function make(parts, view) {
    const { error, placed } = orderParts(s, parts);
    done(
      view,
      error ||
        (placed
          ? "Added to workshop orders"
          : "Everything is already on order"),
    );
  }
  const contract = (id) => v.contracts?.active.find((c) => c.id === +id);
  const commands = {
    orderGood(n, q) {
      const error = orderGood(s, +n, +q);
      if (error) return say(error);
      done("works", products[+n].name + " · +" + q + " ordered");
    },
    firstGood: (n) => firstOrder(s, +n) && done("works"),
    cancelGood: (n) => cancelOrder(s, +n) && done("works", "Order canceled"),
    makePart: (n, q) => make([[+n, +q]], "works"),
    makeBarn: () => make(upgrades[s.level]?.parts, "works"),
    makeFor: (id) => make(partsOf(+id), "works"),
    makeGrow: (i) => make(growthNeeds(s, +i), "works"),
    makeContract(id) {
      const c = contract(id);
      if (c) make(contractNeeds(c), "works");
    },
    planSite(id) {
      delete state.assignTo;
      state.withYard = false;
      state.design = +id;
      state.rotated = false;
      state.planOnly = true;
      tool("construct");
    },
    dropPlan: (i) => dropPlan(s, +i) && done("plans", "Plan removed"),
    growSite(i, level) {
      if (setGrowth(s, +i, +level))
        done(state.workView === "manage" ? "manage" : "plans");
    },
    growKind(id, level) {
      let n = 0;
      s.plots.forEach((p, i) => {
        if (p?.building !== +id || (p.rank || 1) >= +level) return;
        if (setGrowth(s, i, +level)) n++;
      });
      done("plans", plural(n, "building") + " will upgrade to level " + level);
    },
    setGrowKeep() {
      const input = document.getElementById("growKeep");
      const gold = Math.trunc(input.valueAsNumber);
      if (!(gold >= 0 && gold <= 999999)) return input.reportValidity();
      v.growKeep = gold;
      done("plans", "Upgrades always leave " + gold + " gold");
    },
    takeContract(slot, cycle) {
      const error =
        +cycle === cycleOf(s, gameNow())
          ? acceptContract(s, +slot, gameNow())
          : "New contracts have arrived";
      done("contracts", error || "Contract accepted");
    },
    supplyContract(id) {
      const result = supplyContract(s, +id);
      if (result.paid)
        state.celebrate?.("Contract · +" + result.paid + " gold");
      done(
        "contracts",
        result.error ||
          (result.paid
            ? "Contract complete · +" + result.paid + " gold"
            : plural(result.sent, "item") + " sent"),
      );
    },
    dropContract(id) {
      if (!confirm("Give up this contract? Goods you sent come back.")) return;
      if (dropContract(s, +id)) done("contracts", "Contract ended");
    },
    tuneSite(i) {
      done("manage", payTuning(s, +i) ? "Machine tuned" : "Not enough gold");
    },
    tractorSite: (i) => toggleTractor(s, +i) && done("manage"),
    buyImport(n, visit) {
      if (buyImport(s, +visit, +n, gameNow()))
        done("merchant", "+ " + products[+n].name);
    },
  };
  return {
    page,
    handle(cmd, i, q, view) {
      if (workViews.includes(cmd)) {
        open(cmd);
        return true;
      }
      if (!Object.hasOwn(commands, cmd)) return false;
      state.workView = view;
      commands[cmd](i, q);
      return true;
    },
  };
}
export const canGrow = (p) =>
  p?.building !== undefined &&
  !!buildTime(p.building) &&
  ![23, 24, 25, 26, 27].includes(p.building) &&
  (p.rank || 1) < maxLevel(p.building);
