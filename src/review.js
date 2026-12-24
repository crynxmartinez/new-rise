import { boundsOf } from "./footprints.js";
import { tracked, applyLayout } from "./layout.js";
import { center } from "./farm.js";
import { ground, offset, tiles } from "./world.js";
import { buildings } from "./land.js";
import { rank } from "./catalog.js";
import { expansionPlan } from "./expansion.js";
import { canUpgrade, improve, upgradeCost } from "./valley.js";
import {
  applyDemolition,
  demolitionPlan,
  removalFilters,
} from "./demolition.js";
import { gameNow } from "./clock.js";
import { costText, improveParts, shortText } from "./costs.js";

export function removalChoices(filter) {
  const buttons = Object.entries(removalFilters).map(
    ([id, label]) =>
      '<button type="button" data-do="filterRemoval:' +
      id +
      '" aria-pressed="' +
      (id === filter) +
      '">' +
      label +
      "</button>",
  );
  return (
    '<div class="removal-choices" role="group" aria-label="What to dismantle">' +
    buttons.join("") +
    "</div>"
  );
}

const directions = {
  [-1]: ["↖", "Upper left"],
  [1]: ["↘", "Lower right"],
  [-tiles]: ["↗", "Upper right"],
  [tiles]: ["↙", "Lower left"],
  [-tiles - 1]: ["↑", "Top"],
  [tiles + 1]: ["↓", "Bottom"],
  [-tiles + 1]: ["→", "Right"],
  [tiles - 1]: ["←", "Left"],
};
const relative = (d) => {
  const y = Math.round(d / tiles);
  return offset(d - y * tiles, y);
};
const coords = (i) => (i % tiles) + 1 + ", " + (Math.floor(i / tiles) + 1);

function frameOf(p) {
  const { left, right, top, bottom, width, height } = boundsOf(p.wings);
  // Leave room above the footprint for the proposed roof and cupola.
  const roof = 68 + Math.floor(rank(p) / 10) * 24;
  const origin = offset((left + right) / 2, (top + bottom) / 2);
  return {
    x: origin.x,
    y: origin.y - roof / 2,
    width: (width + 2) * 48 + (height + 2) * 38 + 12,
    height: (width + 2) * 23 + (height + 2) * 29 + 12 + roof,
  };
}
function overlay(p, plan) {
  const { options, selected } = plan;
  const cells = new Map();
  for (const option of options) {
    for (const cell of option.cells) cells.set(cell.d, { ...cell, option });
  }
  let marks = "";
  for (const d of [0, ...(p.wings || []), ...cells.keys()]) {
    const { x, y } = relative(d),
      entry = cells.get(d);
    const active = entry?.option === selected;
    const kind = !entry
      ? "existing"
      : entry.reason
        ? "blocked"
        : active
          ? "new"
          : "possible";
    const symbol = !entry
      ? ""
      : entry.reason
        ? "×"
        : active
          ? "+"
          : directions[entry.option.id][0];
    const command = entry ? 'data-do="direction:' + entry.option.id + '"' : "";
    marks +=
      '<g class="' +
      kind +
      (active ? " chosen-side" : "") +
      '" transform="translate(' +
      x +
      " " +
      y +
      ')" ' +
      command +
      '><polygon points="-5,-26 43,-3 5,26 -43,3"/>' +
      (entry ? '<circle r="10"/><text y="5">' + symbol + "</text>" : "") +
      "</g>";
  }
  const { x, y, width, height } = frameOf(p);
  return (
    '<svg viewBox="' +
    [x - width / 2, y - height / 2, width, height].join(" ") +
    '" aria-hidden="true">' +
    marks +
    "</svg>"
  );
}

export function siteReview(
  state,
  dialog,
  { button, open, tool, refresh, say, commit },
) {
  const s = state.game;
  const body = dialog.querySelector("#body");
  const observe =
    typeof ResizeObserver === "function" ? new ResizeObserver(layout) : null;
  if (!observe) window.addEventListener("resize", layout);
  function layout() {
    const r = state.review;
    if (!r || !dialog.open) return;
    const rect = body.getBoundingClientRect();
    const area = r.area;
    const frame = area ? null : frameOf(r.plot);
    const origin = area
      ? ground(
          (area.left + area.right + 1) / 2,
          (area.top + area.bottom + 1) / 2,
        )
      : { ...center(r.site) };
    if (frame) {
      origin.x += frame.x;
      origin.y += frame.y;
    }
    const w = area ? area.right - area.left + 1 : 0,
      h = area ? area.bottom - area.top + 1 : 0;
    const z = area
      ? Math.min(
          2.15,
          rect.width / (48 * w + 38 * h + 52),
          rect.height / (23 * w + 29 * h + 92),
        )
      : Math.min(3.1, rect.width / frame.width, rect.height / frame.height);
    if (z <= 0) return;
    const top = rect.top + rect.height / 2;
    r.camera = { x: origin.x, y: origin.y + (state.h / 2 - top) / z, z };
    body.style.setProperty("--map-width", (frame?.width ?? 272) * z + "px");
  }
  function clear() {
    observe?.disconnect();
    delete state.review;
  }
  function page() {
    const r = state.review;
    if (r.plan) {
      const p = r.plan;
      return {
        title: r.title,
        tabs: [],
        html: "",
        foot:
          '<div class="remove-summary"><b>' +
          p.targets.size +
          " tiles · " +
          p.price +
          "</b><small>" +
          (p.error || "Green tiles will change on confirmation.") +
          '</small></div><div class="site-actions">' +
          button("Back", "cancelReview") +
          button("Confirm", "confirmLayout", !!p.error, true) +
          "</div>",
      };
    }
    if (r.area) {
      const counts = Array.from(
        r.counts,
        ([id, n]) => n + " × " + buildings[id].name,
      ).join(" · ");
      const refund = [
        costText(r.wood, r.stone, r.parts),
        r.starter && r.starter + " starter pieces",
      ]
        .filter(Boolean)
        .join(" · ");
      return {
        title: "Dismantle area",
        tabs: [],
        html: "",
        foot:
          removalChoices(r.filter) +
          '<div class="remove-summary" aria-live="polite"><b>Red · ' +
          r.targets.length +
          " to remove" +
          (r.skipped ? " &nbsp; Yellow · " + r.skipped + " protected" : "") +
          "</b><small>" +
          (counts || "No matching structures to remove. Try another filter.") +
          "</small>" +
          (r.skipped
            ? "<small>Occupied, busy and partly selected buildings stay.</small>"
            : "") +
          (r.fences
            ? "<strong>Removing fences can let animals out.</strong>"
            : "") +
          '</div><div class="site-actions">' +
          button("Cancel", "cancelReview") +
          "<span>" +
          (refund ? "Return · " + refund : "No materials returned") +
          "</span>" +
          button(
            "Dismantle " + r.targets.length,
            "confirmRemoval",
            !r.targets.length,
            true,
          ) +
          "</div>",
      };
    }
    return {
      title: buildings[r.plot.building].name + " · Level " + (r.level + 1),
      html: "",
      tabs: [],
      foot:
        '<div class="side-choices"></div><div class="site-actions">' +
        button("Cancel", "cancelReview") +
        '<span id="siteHint" aria-live="polite"></span>' +
        button("Upgrade", "confirmUpgrade", true, true) +
        "</div>",
    };
  }
  function sync() {
    const r = state.review;
    if (!r || r.area) return;
    const p = s.plots[r.site];
    const confirm = dialog.querySelector('[data-do="confirmUpgrade"]'),
      hint = dialog.querySelector("#siteHint");
    if (p !== r.plot || rank(p) !== r.level || p.until) {
      confirm.disabled = true;
      hint.textContent = "Building changed. Reopen its upgrades.";
      return;
    }
    const plan = expansionPlan(s, r.site, gameNow(), r.direction);
    const active = plan.selected;
    const supply = s.valley.stock[8] > 0;
    const parts = improveParts(p),
      missing = shortText(s, 0, 0, parts);
    const cost = [
      supply ? "1 supply" : upgradeCost(p) + " gold",
      costText(0, 0, parts),
    ]
      .filter(Boolean)
      .join(" · ");
    const bad = active.cells.find((c) => c.reason);
    const issue = bad
      ? bad.reason === "Enlarge the pasture first"
        ? bad.reason
        : bad.reason + " in the way"
      : !canUpgrade(p)
        ? "Finish current work first"
        : !supply && s.coins < upgradeCost(p)
          ? "Not enough gold"
          : missing
            ? "Need " + missing
            : "";
    const key = JSON.stringify([plan.options, r.direction, issue, cost]);
    if (key === r.key) return;
    r.key = key;
    r.preview = active.blocked
      ? null
      : { ...p, wings: active.wings, rank: r.level + 1 };
    body.innerHTML = overlay(p, plan);
    const choices = dialog.querySelector(".side-choices");
    if (!choices.children.length)
      choices.innerHTML = plan.options
        .map(
          (o) =>
            '<button class="action" data-do="direction:' +
            o.id +
            '">' +
            directions[o.id].join(" ") +
            "</button>",
        )
        .join("");
    plan.options.forEach((option, n) => {
      const b = choices.children[n];
      b.setAttribute("aria-pressed", option === active);
      b.classList.toggle("unavailable", option.blocked);
      b.title = option.blocked ? "Blocked" : "Available";
    });
    hint.textContent =
      plan.current +
      " → " +
      plan.next +
      " · " +
      (issue ||
        "New " +
          (active.cells.length === 1 ? "tile" : "tiles") +
          " · " +
          active.cells.map((c) => coords(r.site + c.d)).join(" / "));
    confirm.textContent = "Upgrade · " + cost;
    confirm.disabled = !!issue;
    layout();
  }
  function start() {
    observe?.observe(body);
    sync();
    layout();
  }
  function handle(cmd, i) {
    if (cmd === "previewUpgrade") {
      const site = state.selected,
        p = s.plots[site],
        plan = expansionPlan(s, site);
      if (!plan?.selected || p.until) return true;
      state.review = {
        site,
        plot: p,
        level: rank(p),
        direction: plan.selected.id,
      };
      open("review");
      return true;
    }
    const r = state.review;
    if (!r) return false;
    if (cmd === "cancelReview") {
      const area = r.area;
      clear();
      if (r.plan) tool(r.back);
      else if (area) tool("demolish");
      else open("manage", "building");
    } else if (cmd === "confirmLayout" && r.plan) {
      const error = applyLayout(state, r.plan);
      if (error) {
        dialog.querySelector(".remove-summary small").textContent = error;
        return true;
      }
      if (r.back === "draft") state.draft = [];
      clear();
      commit();
      tool("");
      say(r.title + " complete · Ctrl+Z to undo");
    } else if (cmd === "direction" && !r.area) {
      if (expansionPlan(s, r.site)?.options?.some((o) => o.id === +i)) {
        r.direction = +i;
        sync();
      }
    } else if (cmd === "confirmUpgrade" && !r.area) {
      const oldKey = r.key;
      sync();
      if (
        r.key !== oldKey ||
        dialog.querySelector('[data-do="confirmUpgrade"]').disabled
      )
        return true;
      if (improve(s, r.site, gameNow(), r.direction)) {
        clear();
        commit();
        refresh();
        open("manage", "building");
      }
    } else if (
      cmd === "filterRemoval" &&
      r.area &&
      Object.hasOwn(removalFilters, i)
    ) {
      if (i === r.filter) return true;
      state.demolitionFilter = i;
      state.review = demolitionPlan(s, r.a, r.b, i);
      refresh();
      open("review");
      dialog
        .querySelector('[data-do="filterRemoval:' + i + '"]')
        .focus({ preventScroll: true });
    } else if (cmd === "confirmRemoval" && r.area) {
      if (!tracked(state, r.remove, () => applyDemolition(s, r))) {
        state.review = demolitionPlan(s, r.a, r.b, r.filter);
        open("review");
        dialog
          .querySelector(".remove-summary b")
          .prepend("Area changed. Review again. ");
      } else {
        clear();
        commit();
        tool("");
        say(r.targets.length + " dismantled · Refunds in barn");
      }
    }
    return true;
  }
  return { page, handle, start, sync, clear };
}
