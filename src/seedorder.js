import { crops, trade } from "./farm.js";
import { calendar } from "./seasons.js";

// Keep the editor separate so field and shop refreshes never replace the input.
export function seedOrder(s, icon, source, onBuy) {
  const el = (id) => document.getElementById(id);
  const dialog = el("seedOrder"),
    input = el("seedAmount"),
    buy = el("seedBuy"),
    bill = el("seedBill");
  const presets = dialog.querySelectorAll("[data-qty]");
  const fmt = (n) => n.toLocaleString();
  let id;
  function limit() {
    return Math.min(
      Math.floor(s.coins / crops[id].cost),
      Number.MAX_SAFE_INTEGER - s.seeds[id],
    );
  }
  function sync() {
    if (!dialog.open) return;
    const c = crops[id],
      n = input.valueAsNumber,
      max = limit();
    const available = source(c, calendar(s).season);
    const valid = Number.isSafeInteger(n) && n > 0;
    const error =
      available ||
      (max < 1
        ? "Not enough gold"
        : !valid
          ? "Enter a whole number of seeds"
          : n > max
            ? "You can afford " + fmt(max) + " seeds"
            : "");
    input.max = String(max);
    input.setAttribute("aria-invalid", String(!!error));
    el("seedStock").textContent =
      fmt(c.cost) + " gold each · " + fmt(s.seeds[id]) + " in stock";
    el("seedWallet").textContent = fmt(s.coins) + " gold";
    el("seedLess").disabled = !valid || n <= 1;
    el("seedMore").disabled = max === 0 || n >= max;
    for (const b of presets) {
      const amount = b.dataset.qty === "max" ? max : Number(b.dataset.qty);
      b.disabled = amount > max || max === 0;
    }
    buy.disabled = !!error;
    buy.textContent = error
      ? "Buy seeds"
      : "Buy " + fmt(n) + (n === 1 ? " seed" : " seeds");
    bill.textContent =
      error ||
      fmt(n * c.cost) + " gold total · " + fmt(s.coins - n * c.cost) + " left";
    bill.classList.toggle("invalid", !!error);
  }
  function set(amount) {
    input.value = String(amount);
    sync();
  }
  function show(crop) {
    if (!crops[crop] || crops[crop].level > s.level) return;
    id = crop;
    el("seedTitle").textContent = crops[id].name + " seeds";
    const pic = el("seedPicture");
    pic.dataset.icon = "seeds" + id;
    icon(pic, s.level);
    dialog.showModal();
    set(Math.min(5, Math.max(1, limit())));
    input.focus();
    input.select();
  }
  for (const b of presets)
    b.onclick = () =>
      set(b.dataset.qty === "max" ? limit() : Number(b.dataset.qty));
  el("seedMore").onclick = () =>
    set(
      Math.min(limit(), Math.max(1, Math.floor(input.valueAsNumber || 0) + 1)),
    );
  el("seedLess").onclick = () => set(Math.max(1, input.valueAsNumber - 1));
  input.oninput = sync;
  buy.onclick = () => {
    sync();
    if (buy.disabled) return;
    const n = input.valueAsNumber;
    if (!trade(s, "seeds", id, n)) return sync();
    onBuy();
    sync();
    bill.textContent =
      "Bought " +
      fmt(n) +
      " for " +
      fmt(n * crops[id].cost) +
      " gold · " +
      fmt(s.coins) +
      " left";
    bill.classList.remove("invalid");
  };
  el("seedClose").onclick = el("seedDone").onclick = () => dialog.close();
  dialog.onclick = (e) => {
    if (e.target !== dialog) return;
    const r = dialog.getBoundingClientRect();
    if (
      e.clientX < r.left ||
      e.clientX > r.right ||
      e.clientY < r.top ||
      e.clientY > r.bottom
    )
      dialog.close();
  };
  return { show, sync };
}
