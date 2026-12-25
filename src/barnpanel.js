import { crops } from "./farm.js";
import { products } from "./catalog.js";
import { species } from "./livestock.js";
import {
  addRule,
  autoSelling,
  buildingParts,
  dropRule,
  sellName,
  sellNow,
  sellPreview,
  sellRules,
  setSelling,
} from "./autosell.js";
import { MAX_KEEP, sellGroups } from "./sellrules.js";
import { room } from "./reserves.js";
import { toggle } from "./autopanel.js";

const DEFAULT_KEEP = 1000;
export const barnTabs = (s) => [
  ["barn", "Storage"],
  ["autoSell", "Auto sell"],
  ["upgrade", s.barnUntil ? "Upgrading" : "Upgrade"],
];
const ruleText = (r) =>
  r.keep ? "Sells everything above " + r.keep.toLocaleString() : "Sells all";
const pictures = {
  all: "sell",
  crops: "produce0",
  fruit: "stock5",
  animals: "goods0",
  crafts: "stock1",
};
const picture = (what) => pictures[what] ?? what.replace("-", "");

function itemOptions(s, chosen) {
  const option = ([value, name]) =>
    '<option value="' +
    value +
    '"' +
    (value === chosen ? " selected" : "") +
    ">" +
    name +
    "</option>";
  const list = (label, items) =>
    items.length
      ? '<optgroup label="' +
        label +
        '">' +
        items.map(option).join("") +
        "</optgroup>"
      : "";
  const named = (kind, all, bag, level) =>
    all.flatMap((item, i) =>
      bag[i] || (level && item.level <= s.level)
        ? [[kind + "-" + i, item.product ?? item.name]]
        : [],
    );
  return (
    sellGroups.map(option).join("") +
    list("One crop", named("produce", crops, s.produce, true)) +
    list("One animal good", named("goods", species, s.goods, true)) +
    list("Fruit and crafted goods", named("stock", products, s.valley.stock))
  );
}
function ruleForm(state) {
  const draft = (state.sellDraft ??= {
    what: "crops",
    mode: "above",
    keep: DEFAULT_KEEP,
  });
  const part = buildingParts.has(+draft.what.split("-")[1]);
  return (
    '<h2>Add a rule</h2><div class="sell-form"><label class="pick">What<select data-do="sellWhat">' +
    itemOptions(state.game, draft.what) +
    '</select></label><label class="pick">How much<select data-do="sellMode"><option value="above"' +
    (draft.mode === "above" ? " selected" : "") +
    '>Sell above a number</option><option value="all"' +
    (draft.mode === "all" ? " selected" : "") +
    ">Sell all</option></select></label>" +
    (draft.mode === "above"
      ? '<label class="pick">Sell above<input id="sellKeep" type="number" inputmode="numeric" min="0" max="' +
        MAX_KEEP +
        '" value="' +
        draft.keep +
        '"></label>'
      : "") +
    "</div>" +
    (draft.what.startsWith("stock-") && part
      ? '<p class="missing">Upgrades and workshops use this. Keep enough of it.</p>'
      : "")
  );
}
export function autoSellPage(state, { button: b, row }) {
  const s = state.game,
    on = autoSelling(s),
    rules = sellRules(s),
    { rows, total: gold } = sellPreview(s),
    count = rows.reduce((n, r) => n + r.qty, 0),
    last = s.valley.autoSell?.last;
  const html =
    toggle(
      "Sell every night",
      "At 11 PM the goods below are sold, then the farm saves.",
      on,
      "sellNightly",
    ) +
    "<h2>What to sell</h2>" +
    (rules
      .map((r) =>
        row(
          picture(r.what),
          sellName(r.what) || "Unknown goods",
          ruleText(r),
          b("Remove", "sellDrop:" + r.what),
        ),
      )
      .join("") || "<p>Nothing yet. Add your first rule below.</p>") +
    ruleForm(state) +
    '<div class="choices">' +
    b("Add rule", "sellAdd", false, !rules.length) +
    "</div>" +
    (rules.length
      ? "<p>" +
        (count
          ? "Right now this would sell " +
            count.toLocaleString() +
            " goods for " +
            gold.toLocaleString() +
            " gold."
          : "Right now there is nothing to sell.") +
        (gold > room(s, 2)
          ? ' <span class="missing">Your gold storage is nearly full. What doesn’t fit is sold another night.</span>'
          : "") +
        "</p>"
      : "") +
    (last?.count
      ? "<p>Last sale · " +
        last.count.toLocaleString() +
        " goods for " +
        last.gold.toLocaleString() +
        " gold</p>"
      : "") +
    "<p>A rule for one item beats a rule for its group. Goods promised to visitors are never sold, and “Everything” leaves out building parts.</p>";
  return {
    title: "Barn · Level " + s.level,
    tabs: barnTabs(s),
    html,
    foot: b("Sell now", "sellNow", !count, !!count),
  };
}
export function autoSellAction(state, cmd, i, { commit, refresh, open, say }) {
  const s = state.game,
    draft = state.sellDraft;
  const typed = document.getElementById("sellKeep")?.valueAsNumber;
  if (draft && Number.isInteger(typed) && typed >= 0)
    draft.keep = Math.min(MAX_KEEP, typed);
  const done = (message) => {
    commit();
    refresh();
    open("autoSell");
    if (message) say(message);
  };
  const commands = {
    sellNightly() {
      const on = !autoSelling(s);
      setSelling(s, on);
      done(
        on && !sellRules(s).length ? "On · Now add a rule below" : undefined,
      );
    },
    sellWhat() {
      state.sellDraft = { ...draft, what: i };
      open("autoSell");
    },
    sellMode() {
      state.sellDraft = { ...draft, mode: i };
      open("autoSell");
    },
    sellAdd() {
      if (draft.mode === "above" && !Number.isInteger(typed))
        return say("Type how many to keep");
      if (addRule(s, draft.what, draft.mode === "all" ? 0 : draft.keep))
        done(
          autoSelling(s)
            ? "Rule added"
            : "Rule added · Turn on Sell every night",
        );
    },
    sellDrop() {
      dropRule(s, i);
      done();
    },
    sellNow() {
      const { count, gold } = sellNow(s);
      done(
        count
          ? "Sold " + count + " goods · +" + gold + " gold"
          : "Gold storage is full · Build a bank",
      );
    },
  };
  if (!Object.hasOwn(commands, cmd)) return false;
  commands[cmd]();
  return true;
}
