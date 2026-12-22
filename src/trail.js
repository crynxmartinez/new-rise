import { mark, blueprintTab, groups } from "./guide.js";

// Only revisit stable pages. A review, unfinished order or active tool is never replayed.
const stable = new Set([
  ...Object.keys(groups),
  "worker",
  "zones",
  "directory",
  "manage",
  "barn",
  "upgrade",
  "finder",
  "quests",
  "farmTools",
  "crew",
  "animals",
  "adopt",
  "plant",
  "seeds",
  "saplings",
  "materials",
  "sell",
  "items",
  "place",
  "housing",
  "almanac",
  "atlas",
  "mail",
  "landCare",
  "automation",
  "layouts",
  "accounts",
  "dispatch",
  "herdDesk",
  "nursery",
  "minimum",
  "merchant",
]);
export function navigation(dialog, state, open) {
  const history = [];
  const back = dialog.querySelector("#returnPage"),
    guide = dialog.querySelector("#openGuide"),
    body = dialog.querySelector("#body");
  let restoring = false;
  back.innerHTML = mark("back");
  guide.innerHTML = mark("search") + "<span>Guide</span>";
  guide.onclick = () => open("finder");
  function remember(current) {
    history.push({
      view: current,
      title: dialog.querySelector("#title").textContent,
      y: body.scrollTop,
      search: dialog.querySelector("#farmSearch")?.value,
      worker: state.worker,
      workerTab: state.workerTab,
      zone: state.zoneId,
      selected: state.selected,
      tab: state.residenceTab,
      building: state.game.plots[state.selected]?.building,
    });
    if (history.length > 16) history.shift();
  }
  function refresh(current, view) {
    if (!dialog.open) history.length = 0;
    else if (!restoring && current !== view && stable.has(current))
      remember(current);
    const prev = history.at(-1);
    back.hidden = !prev || view === "review";
    back.title = prev ? "Back to " + prev.title : "Back";
    back.setAttribute("aria-label", back.title);
    guide.hidden =
      view === "finder" ||
      (!stable.has(view) &&
        ![
          "family",
          "fruitTree",
          "ranch",
          "schedule",
          "favors",
          "friend",
        ].includes(view));
  }
  back.onclick = () => {
    const item = history.pop();
    if (!item) return;
    restoring = true;
    try {
      if (item.view === "worker") {
        if (!state.game.valley.workers[item.worker]) return open("crew");
        state.worker = item.worker;
        state.workerTab = item.workerTab;
      }
      if (item.view === "zones") state.zoneId = item.zone;
      if (item.view === "manage") {
        if (state.game.plots[item.selected]?.building !== item.building)
          return open("directory");
        state.selected = item.selected;
      }
      open(item.view, item.view === "manage" ? item.tab : undefined);
      const search = dialog.querySelector("#farmSearch");
      if (search && item.search) {
        search.value = item.search;
        search.dispatchEvent(new Event("input"));
      }
      body.scrollTop = item.y;
    } finally {
      restoring = false;
    }
  };
  function highlight(card) {
    if (card) {
      card.classList.add("chosen-plan");
      card.tabIndex = -1;
      card.focus({ preventScroll: true });
      card.scrollIntoView({ block: "center" });
    }
  }
  function plan(id) {
    const tab = blueprintTab(id);
    if (!tab) return;
    open(tab);
    highlight(body.querySelector('[data-plan="' + id + '"]'));
  }
  function item(tab, id) {
    const prefix = { seeds: "seeds", saplings: "sapling", adopt: "pet" }[tab];
    if (!prefix) return;
    open(tab);
    highlight(
      body
        .querySelector('.goods canvas[data-icon="' + prefix + id + '"]')
        ?.closest(".goods"),
    );
  }
  function visitSite(i) {
    // Capture the original building before switching within the same dialog.
    remember("manage");
    state.selected = i;
    open("manage");
    body.scrollTop = 0;
  }
  return { refresh, plan, item, visitSite };
}
