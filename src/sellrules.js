// Shape of the saved auto sell plan. farm.js checks it while loading, so this
// file must not import any of the farm modules.
export const MAX_KEEP = 99999;
export const MAX_RULES = 80;
export const sellGroups = [
  ["all", "Everything"],
  ["crops", "All crops"],
  ["fruit", "All fruit"],
  ["animals", "All animal goods"],
  ["crafts", "All crafted goods"],
];
const whole = (n) => Number.isSafeInteger(n) && n >= 0;
export const validKeep = (n) => whole(n) && n <= MAX_KEEP;
export const validWhat = (what) =>
  typeof what === "string" &&
  (sellGroups.some(([id]) => id === what) ||
    /^(produce|goods|stock)-\d{1,3}$/.test(what));
export function validAutoSell(plan) {
  return (
    plan === undefined ||
    (!!plan &&
      typeof plan.on === "boolean" &&
      Array.isArray(plan.rules) &&
      plan.rules.length <= MAX_RULES &&
      plan.rules.every((r) => validWhat(r?.what) && validKeep(r.keep)) &&
      (plan.day === undefined || plan.day === -1 || whole(plan.day)) &&
      (plan.last === undefined ||
        (whole(plan.last?.count) && whole(plan.last.gold))))
  );
}
