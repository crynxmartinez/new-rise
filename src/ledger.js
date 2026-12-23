// Keep the transaction context outside saved games. Only numeric subtotals persist.
const reasons = new WeakMap();
export function pay(s, amount, reason) {
  reasons.set(s, reason);
  try {
    s.coins += amount;
  } finally {
    reasons.delete(s);
  }
}
export function logGold(s, book, delta) {
  const reason =
    reasons.get(s) ?? (delta > 0 ? "Rewards and refunds" : "Other spending");
  const rows = (book.entries ??= {});
  const item = (rows[reason] ??= { gold: 0, count: 0 });
  item.gold += delta;
  item.count++;
}
export function validEntries(rows) {
  return (
    rows === undefined ||
    (rows &&
      typeof rows === "object" &&
      !Array.isArray(rows) &&
      Object.keys(rows).length <= 64 &&
      Object.entries(rows).every(
        ([key, v]) =>
          /^[A-Za-z ]{1,42}$/.test(key) &&
          Number.isSafeInteger(v?.gold) &&
          Number.isSafeInteger(v?.count) &&
          v.count > 0,
      ))
  );
}
export function ledgerLines(book) {
  const rows = Object.entries(book.entries ?? {}).sort(
    (a, b) => a[1].gold - b[1].gold,
  );
  return (
    rows
      .map(
        ([key, row]) =>
          '<div class="desk-line"><div><b>' +
          key +
          "</b><small>" +
          row.count +
          (row.count === 1 ? " transaction" : " transactions") +
          "</small></div><b>" +
          (row.gold > 0 ? "+" : "") +
          row.gold +
          " gold</b></div>",
      )
      .join("") || "<p>No itemized transactions recorded yet.</p>"
  );
}
