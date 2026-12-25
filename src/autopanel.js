import {
  codeStock,
  products,
  recipeFor,
  recipes,
  stockCode,
} from "./catalog.js";
import { crops } from "./farm.js";
import { maxLevel } from "./footprints.js";
import { gameNow } from "./clock.js";
import { growStatus, growing, growthNeeds, setGrowth } from "./plans.js";
import { canGrow } from "./worksdesk.js";

const STALL = 19;
const KEEP_CHOICES = [0, 10, 20, 50, 99];
export const GOLD_CHOICES = [0, 500, 1000, 2500, 5000, 10000];
const DEFAULT_GOLD = 500;
export const autoDefaults = () => ({ target: 5, reserve: 0, product: 41 });

export const toggle = (label, detail, on, act) =>
  '<button class="switch" role="switch" aria-checked="' +
  !!on +
  '" data-do="' +
  act +
  '"><span><b>' +
  label +
  "</b><small>" +
  detail +
  '</small></span><i aria-hidden="true"></i></button>';
export const choose = (label, act, options, chosen) =>
  '<label class="pick">' +
  label +
  '<select data-do="' +
  act +
  '">' +
  options
    .map(
      ([value, name]) =>
        '<option value="' +
        value +
        '"' +
        (value === chosen ? " selected" : "") +
        ">" +
        name +
        "</option>",
    )
    .join("") +
  "</select></label>";
// Shows a saved amount even when it is not one of the usual choices.
export const amounts = (list, current, name) =>
  [...new Set([...list, current])]
    .sort((a, b) => a - b)
    .map((n) => [n, name(n)]);

export function autoPanel(p) {
  if (p.route || (!recipes[p.building] && p.building !== STALL)) return "";
  const plan = p.auto ?? p.settings ?? autoDefaults();
  const keep = (unit) =>
    choose(
      "Always keep",
      "keepBack",
      amounts(KEEP_CHOICES, plan.reserve, (n) => n + unit),
      plan.reserve,
    );
  // Only farms that set an amount in an older version still see it here.
  if (p.building !== STALL)
    return (
      toggle(
        "Make automatically",
        "Keeps making " +
          products[recipeFor(p)[0]].name.toLowerCase() +
          " while there are ingredients.",
        p.auto,
        "machine",
      ) + (p.auto && plan.reserve ? keep(" of each ingredient") : "")
    );
  const goods = [
    ...crops.map((c, n) => [n, c.name]),
    ...products.map((item, n) => [stockCode(n), item.name]),
  ];
  const item = (products[codeStock(plan.product)] ?? crops[plan.product]).name;
  return (
    toggle(
      "Sell automatically",
      "Keeps the stall stocked with " + item.toLowerCase() + ".",
      p.auto,
      "machine",
    ) +
    (p.auto
      ? choose("Sell", "saleItem", goods, plan.product) + keep(" in the barn")
      : "")
  );
}
export function upgradePanel(s, i, b) {
  const p = s.plots[i];
  if (!canGrow(p)) return "";
  const on = growing(s, i),
    wait = on && growStatus(s, i, gameNow());
  return (
    toggle(
      "Upgrade automatically",
      on
        ? "Next · Level " + ((p.rank || 1) + 1) + (wait ? " · " + wait : "")
        : "Upgrades by itself when you can afford it.",
      on,
      "autoUpgrade",
    ) +
    (on
      ? choose(
          "Always keep",
          "keepGold",
          amounts(
            GOLD_CHOICES,
            s.valley.growKeep || 0,
            (n) => n.toLocaleString() + " gold",
          ),
          s.valley.growKeep || 0,
        ) +
        (growthNeeds(s, i).length
          ? '<div class="choices">' +
            b("Make missing parts", "makeGrow:" + i) +
            "</div>"
          : "")
      : "")
  );
}
export function switchUpgrades(s, i) {
  if (growing(s, i)) return setGrowth(s, i, 0);
  s.valley.growKeep ??= DEFAULT_GOLD;
  return setGrowth(s, i, maxLevel(s.plots[i].building));
}
