import { credit } from "./reserves.js";
import { trees } from "./orchard.js";
import { treeWith } from "./plantlist.js";
import {
  neighbors,
  needs,
  available,
  favorAction,
  legacyHands,
  acknowledge,
  vacant,
  storeDecor,
  undoStore,
  held,
  bagFor,
} from "./village.js";
import { order } from "./orders.js";
import { gameNow } from "./clock.js";
import { DAY } from "./seasons.js";
import { invite } from "./social.js";
import {
  workerNames,
  workerType,
  professions,
  recipeFor,
  codeStock,
} from "./catalog.js";
import { buildings } from "./land.js";
import { decor, canBuild, mapRevision } from "./farm.js";
import { setHome } from "./routines.js";

export const duration = (at, now = gameNow()) => {
  const sec = Math.max(0, Math.ceil((at - now) / 1000));
  return Math.floor(sec / 60) + "m " + String(sec % 60).padStart(2, "0") + "s";
};
const timer = (at) =>
  '<span data-until="' + at + '">' + duration(at) + "</span>";
export const bed = (w) =>
  w.temporary
    ? "Contract · " + timer(w.temporary)
    : w.leaving
      ? "Leaving"
      : w.home !== undefined
        ? "Housed"
        : w.legacy
          ? "Housing review"
          : (w.pendingHome !== undefined ? "Building · " : "Camping · ") +
            timer(w.due);
export function community(
  state,
  { button: b, row, portrait, open, tool, commit, refresh, say },
) {
  const s = state.game,
    v = s.valley,
    c = v.village;
  const live = () => (c.guest?.mode !== "exit" ? c.guest : null);
  const notice = (text, view) => {
    commit();
    refresh();
    if (view) {
      open(view);
      const el = document.createElement("div");
      el.className = "notice";
      el.setAttribute("role", "status");
      el.textContent = text;
      document.getElementById("body").prepend(el);
    } else {
      tool("");
      say(text);
    }
  };
  function page(view) {
    const g = live();
    let title = "",
      html = "",
      foot = "",
      tabs = [];
    if (view === "decoration") {
      const p = s.plots[state.selected];
      title = decor[p.item].name;
      html = row(
        "items" + p.item,
        "Decoration",
        "Moving and storing are free.",
      );
      if (p.item === 2) {
        const cost = trees[0].cost - decor[2].cost;
        html += row(
          "sapling33",
          "Grow apples",
          "Barn 2 · Starts again as a sapling.",
          b(
            "Convert · " + cost + " gold",
            "graft",
            s.level < 2 || s.coins < cost,
          ),
        );
      }
      foot =
        b("Move", "shift", false, true) +
        b("Store", "storeDecor") +
        b("Cancel", "later");
    } else if (view === "housing") {
      title = "Worker housing";
      const homes = vacant(s),
        legacy = legacyHands(s);
      tabs = [
        ["crew", "Workers"],
        ["housing", "Housing"],
        ["favors", "Visitors"],
      ];
      html =
        '<div class="season-banner"><b>' +
        homes.length +
        " vacant</b><strong>5 timber · 3 stone per cottage</strong></div>";
      if (legacy.length) {
        const count = Math.max(0, legacy.length - homes.length);
        html +=
          '<div class="notice"><b>Welcome back · ' +
          legacy.length +
          " need a home</b><p>Your existing team is safe until you start the timers. The first deadline is in 60 active minutes, then another every 30 minutes.</p><p>" +
          count +
          " cottages · " +
          5 * count +
          " timber and " +
          3 * count +
          " stone. Short by " +
          Math.max(0, 5 * count - s.materials[0]) +
          " timber and " +
          Math.max(0, 3 * count - s.materials[1]) +
          " stone.</p>" +
          b("Start housing timers", "ackHousing") +
          "</div>";
      }
      html +=
        "<p>New hires have 60 active minutes to move in. The clock keeps running while minimized and pauses when you close the farm. Keep a path to each door.</p>";
      for (const [k, w] of Object.entries(v.workers)) {
        html += row(
          "worker" + workerType(k, w),
          workerNames[k] + " · " + professions[workerType(k, w)].name,
          bed(w),
          w.leaving
            ? ""
            : w.home !== undefined
              ? b("Find home", "goHome:" + k)
              : w.pendingHome !== undefined
                ? b("Building…", "", true)
                : homes.length
                  ? b("Assign cottage", "assignBed:" + k, false, true)
                  : b(
                      "Build & assign",
                      "buildBed:" + k,
                      !canBuild(s, 27),
                      true,
                    ),
        );
      }
      foot = b("Hire staff", "crew") + b("Buy materials", "materials");
    } else if (view === "favors") {
      title = "Village visitors";
      tabs = [
        ["mail", "Orders"],
        ["favors", "Favors"],
        ["housing", "Housing"],
      ];
      if (g)
        html += row(
          "friend" + g.id,
          neighbors[g.id][0] + " · " + neighbors[g.id][1],
          (g.blocked
            ? "Path blocked · Meet at gate"
            : g.mode === "arrive"
              ? "Walking in"
              : state.visitor?.activity || "On the farm") +
            " · " +
            timer(g.end),
          b("Talk", "talk:" + g.id, false, true) + b("Find", "goGuest"),
        );
      else
        html += "<p>Next guest in " + timer(c.next) + " · No stall needed</p>";
      html += "<h2>Tracked favors · " + c.favors.length + "/3</h2>";
      if (!c.favors.length)
        html +=
          "<p>Accept a request to save it here. You can deliver from the mailbox even after your guest leaves.</p>";
      for (const f of c.favors) {
        const [name, key, n, q] = needs[f.type];
        html += row(
          key + n,
          neighbors[f.id][0] + " · " + name + " × " + q,
          timer(f.end) +
            " · " +
            (f.release ? "No reserve" : "Reserved") +
            " · " +
            available(s, f) +
            " available",
          b("View", "talk:" + f.id, false, true),
        );
      }
      for (const k of Object.keys(c.departed))
        html += row(
          "worker" + workerType(k, c.departed[k]),
          "Letter from " + workerNames[k],
          "I left because I needed a home. Have a cottage ready and I'll return with my experience and tools.",
          b("Rehire", "crew"),
        );
      html += "<h2>Friendships</h2>";
      neighbors.forEach(([name, role, , reward], k) => {
        html += row(
          "friend" + k,
          name + " · " + role,
          "♥ " +
            c.friends[k] +
            " · " +
            (c.friends[k] ? "Unlocked · " : "First favor · ") +
            reward,
        );
      });
      html += "<p>Three favors earn a flower box. Six earn a star lantern.</p>";
      if (c.friends[0])
        html += row(
          "produce2",
          "Bea’s berry pie",
          "2 strawberries + 1 flour · Sell fresh for 175 gold",
          b("Bake & sell", "pie", s.produce[2] < 2 || !v.stock[0]),
        );
      foot = b("Workers", "crew") + b("Close", "later");
    } else if (view === "friend") {
      const k = state.friend,
        track = c.favors.find((f) => f.id === k),
        f = track || (g?.id === k ? g : null);
      if (!f) return page("favors");
      const [name, role, line] = neighbors[k],
        [item, key, i, q, pay, hint] = needs[f.type];
      const stock = bagFor(s, key)[i],
        amount = available(s, f);
      const growing =
        key === "produce"
          ? s.plots.reduce((sum, p) => sum + Number(p?.id === i), 0)
          : 0;
      title = name + " · " + role;
      const dialogue =
        f.type >= 5
          ? "Could you bring me " +
            q +
            " × " +
            item.toLowerCase() +
            " for the village?"
          : line;
      html =
        '<div class="conversation">' +
        portrait("friend" + k) +
        "<div><b>♥ " +
        c.friends[k] +
        " · " +
        (track ? "Due in " : "Leaves in ") +
        timer(f.end) +
        "</b><p>“" +
        dialogue +
        "”</p></div></div>";
      html += row(
        key + i,
        item + " · " + amount + " / " + q,
        stock +
          " in barn" +
          (key === "produce" ? " · " + growing + " growing" : "") +
          " · " +
          Math.max(0, q - amount) +
          " missing",
      );
      html +=
        '<p class="bounty">+' +
        pay +
        " gold &nbsp; · &nbsp; +1 friendship</p><details><summary>How to get " +
        item.toLowerCase() +
        "</summary><p>" +
        hint +
        "</p>" +
        (key === "produce" && i !== 5
          ? b("Seed shop", "seeds")
          : key === "stock" && treeWith(i)
            ? b("Fruit trees", "saplings")
            : "") +
        "</details>";
      if (!track && k === 0 && !c.friends[0]) {
        html +=
          '<div class="notice">Empty barn? Accept for starter supplies if needed, or introduce yourself for friendship only. Which basket should I take? <div class="vactions">' +
          b("Willow", "intro:0") +
          b("Wicker", "intro:0") +
          "</div></div>";
      }
      if (track)
        html +=
          "<p>" +
          (f.release
            ? "Stock is available to machines."
            : "Protected from automatic production and stall sales. Earlier favors take priority.") +
          "</p>";
      html +=
        '<div class="vactions">' +
        (track
          ? b(f.release ? "Protect goods" : "Release goods", "release:" + k)
          : b("Accept & track", "accept:" + k, c.favors.length >= 3, true)) +
        b("Deliver", "giveFavor:" + k, amount < q, true) +
        (!g && track ? b("Call for pickup", "recall:" + k) : "") +
        b("Later", "later") +
        b(track ? "Cancel favor" : "Decline", "decline:" + k) +
        "</div>";
      foot =
        b("All visitors", "favors") +
        (g?.id === k ? b("Find on farm", "goGuest") : "");
    } else return;
    return { title, html, foot, tabs };
  }
  function handle(cmd, i, q, current) {
    const n = +i,
      w = v.workers[n];
    if (
      cmd === "deliver" &&
      order(s, n).goods.some(
        ({ id, quantity }) =>
          held(s, "produce", id) > 0 &&
          s.produce[id] - quantity < held(s, "produce", id),
      ) &&
      !confirm("This delivery uses crops reserved for a visitor. Continue?")
    )
      return true;
    switch (cmd) {
      case "talk":
        state.friend = n;
        open("friend");
        break;
      case "later":
        tool("");
        break;
      case "goGuest":
        if (live()) {
          tool("");
          state.locate(c.guest.cell);
        }
        break;
      case "recall":
        if (invite(s, gameNow(), n)) notice("On the way", "favors");
        break;
      case "accept":
      case "release":
      case "intro":
      case "giveFavor":
      case "decline": {
        const msg = favorAction(s, n, cmd === "giveFavor" ? "deliver" : cmd);
        notice(
          msg,
          cmd === "accept" || cmd === "release" ? "friend" : "favors",
        );
        break;
      }
      case "pie":
        if (c.friends[0] && s.produce[2] >= 2 && v.stock[0]) {
          s.produce[2] -= 2;
          v.stock[0]--;
          credit(s, 2, 175);
          notice("Pie sold · +175 gold", "favors");
        }
        break;
      case "ackHousing":
        acknowledge(s);
        notice("Housing timers started", "housing");
        break;
      case "goHome":
        if (w?.home !== undefined) {
          tool("");
          state.locate(w.home);
        }
        break;
      case "assignBed":
        if (w && setHome(s, n, vacant(s)[0]))
          notice("Cottage assigned", "housing");
        break;
      case "buildBed":
        if (w && w.home === undefined && !w.leaving) {
          state.assignTo = n;
          state.design = 27;
          state.withYard = false;
          delete state.planOnly;
          tool("construct");
        }
        break;
      case "moveOut":
        if (w?.home !== undefined) {
          if (
            !confirm(
              workerNames[n] +
                " will camp for " +
                duration(gameNow() + (w.left ?? 2 * DAY)) +
                " before leaving. Move out?",
            )
          )
            break;
          delete w.home;
          w.due = gameNow() + (w.left ?? 2 * DAY);
          w.queue = w.queue.filter((j) => j.action !== "Home");
          delete w.checkAt;
          w.note = "Camping";
          notice("Moved out", "housing");
        }
        break;
      case "storeDecor":
        if (storeDecor(state, state.selected))
          notice("Decoration stored", "place");
        break;
      case "undoDecor":
        notice(
          undoStore(state)
            ? "Returned to its original tile"
            : "The original tile is unavailable",
          "place",
        );
        break;
      case "restore":
        state.restore = c.garden[n];
        tool("restore");
        break;
      case "porch": {
        const p = s.plots[state.selected];
        if (!p || p.building !== 27 || p.until) break;
        const rank = p.rank || 1;
        if (rank >= 4 || s.materials[0] < rank * 2 || s.materials[1] < rank)
          break;
        s.materials[0] -= rank * 2;
        s.materials[1] -= rank;
        p.rank = rank + 1;
        notice("Home improved", "manage");
        break;
      }
      default: {
        const cost = {
          trade: current === "sell" ? ["produce", n, +q] : null,
          product: ["stock", n, +q],
          goods: ["goods", n, +q],
          fill: i === "produce" ? ["produce", 1, 1] : null,
          contract: ["produce", n % 5, 4],
          list: [
            codeStock(n) >= 0 ? "stock" : "produce",
            codeStock(n) >= 0 ? codeStock(n) : n,
            Math.min(
              codeStock(n) >= 0 ? s.valley.stock[codeStock(n)] : s.produce[n],
              3 * (s.plots[state.selected]?.rank || 1),
            ),
          ],
          mill: ["produce", 1, 3],
        }[cmd];
        const ingredients =
          cmd === "batch" ? recipeFor(s.plots[state.selected])?.[3] : null;
        const spending = ingredients || (cost ? [cost] : []);
        if (
          spending.some(
            ([key, id, count]) =>
              held(s, key, id) > 0 &&
              bagFor(s, key)[id] - count < held(s, key, id),
          ) &&
          !confirm("This uses goods protected for a favor. Continue?")
        )
          return true;
        return false;
      }
    }
    return true;
  }
  function stored() {
    let html = "";
    if (state.undoDecor?.revision === mapRevision(s))
      html +=
        '<div class="courier">Decoration stored' +
        b("Undo", "undoDecor") +
        "</div>";
    for (const [j, p] of c.garden.entries())
      html += row(
        "building" + p.building,
        buildings[p.building].name,
        "Stored · " + ["Original", "Lagoon", "Honey", "Berry"][p.color],
        b("Place", "restore:" + j),
      );
    return html;
  }
  function tick(dialog, now) {
    const g = live(),
      pending = legacyHands(s).length;
    const label = g
      ? neighbors[g.id][0] + " · Talk"
      : pending
        ? "Housing · " + pending
        : c.favors.length
          ? "Favors · " + c.favors.length
          : "Visitors";
    const el = document.getElementById("social");
    if (el.textContent !== label) el.textContent = label;
    el.classList.toggle("arrived", !!g);
    for (const span of dialog.querySelectorAll("[data-until]"))
      span.textContent = duration(+span.dataset.until, now);
  }
  return { page, handle, stored, tick };
}
