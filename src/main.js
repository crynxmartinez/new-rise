import { claimCottage } from "./residences.js";
import { queueEffect } from "./effects.js";
import { phoneControls, touchCamera } from "./phone.js";
import { fileBackup } from "./filebackup.js";
import { findLot } from "./placement.js";
import { crossedTiles } from "./stroke.js";
import { refreshOrders } from "./orders.js";
import { roadEntrance } from "./navigation.js";
import { advanceBackground, backgroundTimer } from "./background.js";
import { tracked, recordPlow } from "./layout.js";
import { watchMoney, restock } from "./operations.js";
import { demolitionPlan } from "./demolition.js";
import { pickings, plantTree } from "./farm.js";
import { treeFor, treeStage } from "./orchard.js";
import { layerBytes } from "./layers.js";
import { gameNow, freezeClock, resumeClock } from "./clock.js";
import { initVillage, neighbors, restoreGarden } from "./village.js";
import { graphicsMonitor, framePacer, activeFrameLimit } from "./view.js";
import { cacheBytes } from "./sprites.js";
import { workBox, boxLabel, submitBox } from "./workbox.js";
import { farmManager } from "./manager.js";
import { createZone } from "./routines.js";
import { drawnTask } from "./crewpanel.js";
import { nightlySale } from "./autosell.js";
import { browserMode, protectStorage } from "./browserstore.js";
import { farmTransfer } from "./transfer.js";
import { openFarm, SAVE_INTERVAL } from "./storage.js";
import { claimFarm, startupMarker } from "./startup.js";
import { showRecovery, showStopped } from "./recovery.js";
import { frameGuard } from "./frameguard.js";
import {
  startProject,
  stepWorkers,
  updateValley,
  relocate,
  explore,
  remainingTime,
} from "./valley.js";
import { calendar, sights, wildSite, waterAt } from "./seasons.js";
import { buildTime, paths } from "./catalog.js";
import { soundEngine } from "./ambience.js";
import { yardPlan } from "./yard.js";
import { FENCE, shelter } from "./pastures.js";
import {
  moveAnimal,
  dropError,
  stepHerd,
  describeAnimal,
  animalAt,
  onProductBadge,
} from "./herd.js";
import {
  schedule,
  cartPosition,
  parkingRow,
  ARRIVE,
  tripTime,
} from "./merchant.js";
import { resource, buildings, obstacles } from "./land.js";
import { startStroke, harvestBox } from "./stroke.js";
import { aim, ownTouches, touchStroke } from "./touchaim.js";
import {
  tiles,
  moveCamera,
  width,
  height,
  limits,
  zoomAt,
  constrain,
  project,
  tileAt,
} from "./world.js";
import {
  center,
  supplies,
  moveMailbox,
  finishClearing,
  maintainLand,
  canBuild,
  PLOW_COST,
  barn,
  crops,
  decor,
  place,
  tend,
  inside,
  owned,
  index,
  reserved,
  remaining,
  recovery,
} from "./farm.js";
import { paint, miniMap, primeOverview } from "./paint.js";
import { hud, $ } from "./hud.js";
import { buildingPlan } from "./expansion.js";
import { addPlan } from "./plans.js";
import { foundation, baseSize } from "./footprints.js";
import { legacyTouch } from "./legacytouch.js";

async function bootGame() {
  const canvas = $("world"),
    mini = $("mini").getContext("2d");
  const buildingDemo = new URLSearchParams(location.search).has("buildings");
  const utilityDemo = new URLSearchParams(location.search).has("utilities");
  const supply = new URLSearchParams(location.search).has("supply");
  const worksDemo = new URLSearchParams(location.search).has("works");
  const tour =
    worksDemo ||
    buildingDemo ||
    utilityDemo ||
    supply ||
    new URLSearchParams(location.search).has("tour");
  const key = worksDemo
    ? "new-rise.works.1"
    : buildingDemo
      ? "new-rise.buildings.1"
      : utilityDemo
        ? "new-rise.utilities.1"
        : supply
          ? "new-rise.supply.1"
          : tour
            ? "new-rise.preview.6"
            : "new-rise.homestead.6";
  $("recovery").addEventListener("cancel", (event) => event.preventDefault());
  window.newRiseOpening?.stage("Opening browser lock");
  const onTransfer = await claimFarm(key);
  if (onTransfer === false) {
    window.newRiseOpening?.stop();
    return;
  }
  const boot = startupMarker(key);
  boot.start();
  const g = canvas.getContext("2d", {
    alpha: false,
    willReadFrequently: boot.guarded,
  });
  const sound = soundEngine(() => {
    ui.say(
      "Audio unavailable · Check sound permissions and enable it again in the journal",
    );
  });
  let storage;
  try {
    window.newRiseOpening?.stage("Opening browser save");
    storage = await openFarm(key, tour);
    freezeClock(storage.clock);
    if (storage.initial) await storage.flush();
  } catch (error) {
    showRecovery(error, key, tour);
    window.newRiseOpening?.stop();
    return;
  }
  window.newRiseOpening?.stage("Drawing the farm");
  if (browserMode && !tour) protectStorage();
  const { game } = storage;
  sound.configure(game.valley);
  initVillage(game, gameNow());
  watchMoney(game);
  const graphics = graphicsMonitor(game, boot.guarded);
  const state = {
    game,
    tour,
    ...farmTransfer(storage, browserMode && !tour),
    graphics,
    lowPower: graphics.light,
    stressed: graphics.stressed,
    sky: calendar(game),
    people: {},
    effects: [],
    audio: () => {
      sound.configure(game.valley);
      sound.unlock();
    },
    adjustMusic: () => sound.configure(game.valley),
    herd: storage.herd,
    tool: "",
    demolitionFilter: "all",
    seed: 0,
    item: 0,
    hover: -1,
  };
  let target,
    drag,
    pointer,
    last = 0;
  function effect(i, text = "", dust = false, kind) {
    if (state.background || state.management?.tab === "power") return;
    queueEffect(state, { ...center(i), text, dust, kind, start: gameNow() });
  }
  // Confetti over the barn for barn levels, prizes and finished album pages.
  state.celebrate = (message) => {
    if (state.background) return;
    sound.play("level");
    queueEffect(state, {
      x: barn.x,
      y: barn.y - 40,
      text: "",
      kind: "party",
      start: gameNow(),
    });
    if (message) ui.say(message);
  };
  let celebratedLevel = game.level;
  let gold = game.coins;
  function commit() {
    if (!state.background && game.coins > gold) {
      sound.play("gold");
      fly("coin", game.coins - gold);
    }
    gold = game.coins;
    if (recovery(game)) game.seeds[0]++;
    // Mutations stay in memory until a checkpoint.
  }
  function sellTonight(now) {
    const sold = nightlySale(game, now);
    if (!sold) return;
    game.valley.dirty = true;
    if (sold.count && !state.background)
      ui.say(
        "Sold " +
          sold.count.toLocaleString() +
          " goods tonight · +" +
          sold.gold.toLocaleString() +
          " gold",
      );
    void saveFarm();
  }
  async function saveFarm(manual = false, closing = false) {
    if (closed && !closing) return false;
    const button = $("saveFarm");
    if (manual) button.disabled = true;
    try {
      for (const a of state.herd)
        if (a.cell >= 0) game.animals[a.id].lastCell = a.cell;
      await storage.flush(closing);
      if (!closing && !closed) void state.backup?.write(manual);
      if (state.saveError) {
        state.saveError = false;
        ui.refresh();
      }
      button.title =
        "Saved at " + new Date().toLocaleTimeString() + " · Save now (Ctrl+S)";
      if (manual) ui.say("Farm saved");
      return true;
    } catch (error) {
      state.saveError = true;
      button.title = "Save failed · Click to retry";
      ui.refresh();
      ui.say(
        error.code === "invalid-farm"
          ? "This farm state can't be saved. Your last good save is safe. Reload to return to it."
          : browserMode
            ? "Save failed. Check site storage or export your farm."
            : "Save failed. Check the local server and retry.",
      );
      return false;
    } finally {
      if (manual) button.disabled = false;
    }
  }
  const quietMotion = matchMedia("(prefers-reduced-motion: reduce)");
  const pickups = new Map();
  function fly(kind, n) {
    if (quietMotion.matches || !Element.prototype.animate || state.management)
      return;
    // Combine quick successive sales without repeated layout reads and animations.
    const active = pickups.get(kind);
    const label = (kind === "coin" ? "● " : "✦ ") + "+";
    if (active) {
      active.total += n;
      active.dot.textContent = label + active.total;
      return;
    }
    const goal = $(
      kind === "coin" ? "bank" : "storage",
    ).getBoundingClientRect();
    const dot = document.createElement("span");
    dot.className = "pickup";
    dot.textContent = label + n;
    pickups.set(kind, { dot, total: n });
    const x = state.w / 2 || innerWidth / 2,
      y = state.h / 2 || innerHeight / 2;
    dot.style.left = x + "px";
    dot.style.top = y + "px";
    document.body.appendChild(dot);
    if (!dot.animate) {
      dot.remove();
      pickups.delete(kind);
      return;
    }
    const animation = dot.animate(
      [
        { transform: "translateY(0)" },
        { transform: "translateY(-56px)" },
        {
          transform:
            "translate(" +
            (goal.x - x + 12) +
            "px," +
            (goal.y - y + 2) +
            "px) scale(.6)",
          opacity: 0.3,
        },
      ],
      { duration: 850, easing: "ease-in-out" },
    );
    animation.onfinish = animation.oncancel = () => {
      dot.remove();
      pickups.delete(kind);
    };
  }
  function activateSound(event) {
    if (!event.isTrusted || (event.type === "touchend" && window.PointerEvent))
      return;
    if (event.type === "keydown") {
      const onControl = event.target.closest?.("button, [role=button]");
      const slider = event.target.id === "musicVolume";
      if (
        event.repeat ||
        ((!onControl || !["Enter", " "].includes(event.key)) &&
          (!slider ||
            ![
              "ArrowLeft",
              "ArrowRight",
              "ArrowUp",
              "ArrowDown",
              "Home",
              "End",
            ].includes(event.key)))
      )
        return;
    } else if (event.type === "pointerdown" && event.pointerType !== "mouse")
      return;
    sound.unlock();
  }
  for (const type of ["pointerdown", "pointerup", "touchend", "keydown"])
    window.addEventListener(type, activateSound, { capture: true });
  const ui = hud(state, commit);
  phoneControls(() => {
    state.harvestBox = false;
    ui.refresh();
  });
  if (!tour) state.backup = fileBackup(storage, (msg) => ui.say(msg));
  const manager = farmManager(state, ui, commit);
  state.notice = (message) => {
    if (!state.background && !modal.open) ui.say(message);
  };
  $("saveFarm").onclick = () => saveFarm(true);
  if (storage.source === "previous" || storage.source === "backup")
    ui.say("Recovered the farm from the " + storage.source + " checkpoint.");
  else if (storage.dropped)
    ui.say("The last few seconds of play could not be recovered.");
  function focus() {
    const { w, h } = state;
    target = {
      x: barn.x + (w < 500 ? 63 : 35),
      y: barn.y - 32,
      z: limits(w, h).start * (tour ? 0.64 : 1),
    };
  }
  function sizeCanvas() {
    document.body.classList.toggle("reduced-detail", state.lowPower);
    // Bound the canvas backing store on high-DPI and ultrawide screens.
    // A small high-DPI phone can keep crisp art within the same pixel budget.
    const small = canvas.clientWidth * canvas.clientHeight < 450000;
    const dpr = Math.min(
      state.stressed ? 0.75 : state.lowPower ? (small ? 1.25 : 0.85) : 2,
      devicePixelRatio,
      Math.sqrt(
        (state.stressed ? 900000 : state.lowPower ? 1600000 : 4500000) /
          Math.max(1, canvas.clientWidth * canvas.clientHeight),
      ),
    );
    Object.assign(state, {
      w: canvas.clientWidth,
      h: canvas.clientHeight,
      dpr,
    });
    canvas.width = state.w * dpr;
    canvas.height = state.h * dpr;
  }
  function resize() {
    finishDrag();
    sizeCanvas();
    if (!target) {
      focus();
      state.camera = { ...target };
    } else
      target = zoomAt(
        target,
        state.w,
        state.h,
        state.w / 2,
        state.h / 2,
        target.z,
      );
  }
  resize();
  window.addEventListener("resize", resize);
  legacyTouch(canvas);
  ownTouches(canvas);
  touchCamera(canvas, finishDrag, (from, to, scale) => {
    delete state.follow;
    const { w, h, camera } = state;
    target = zoomAt(camera, w, h, from.x, from.y, camera.z * scale);
    target.x -= (to.x - from.x) / target.z;
    target.y -= (to.y - from.y) / target.z;
    Object.assign(camera, constrain(target, w, h));
  });
  function zoom(factor, x = state.w / 2, y = state.h / 2) {
    target = zoomAt(target, state.w, state.h, x, y, target.z * factor);
  }
  $("plus").onclick = () => zoom(1.35);
  $("minus").onclick = () => zoom(1 / 1.35);
  $("focus").onclick = focus;
  $("map").onclick = () => {
    const min = limits(state.w, state.h).min;
    if (target.z <= min + 0.002) focus();
    else target = { x: width / 2, y: height / 2, z: min };
  };
  $("mini").onclick = (e) => {
    const r = e.target.getBoundingClientRect();
    target = constrain(
      {
        x: ((e.clientX - r.left) / r.width) * width,
        y: ((e.clientY - r.top) / r.height) * height,
        z: Math.max(target.z, limits(state.w, state.h).start),
      },
      state.w,
      state.h,
    );
  };
  canvas.onwheel = (e) => {
    e.preventDefault();
    if (drag) return;
    zoom(Math.exp(-Math.sign(e.deltaY) * 0.18), e.clientX, e.clientY);
  };
  function pick(x, y, buildingOnly = false) {
    const p = project(state.camera, state.w, state.h, x, y);
    const a = tileAt(p),
      u = Math.floor(a.u),
      v = Math.floor(a.v);
    const tile = inside(u, v) ? index(u, v) : -1;
    if ((!state.tool || state.tool === "gather") && !state.peek) {
      const guest = state.visitor;
      if (
        !state.tool &&
        !buildingOnly &&
        guest &&
        guest.unit.mode !== "exit" &&
        Math.abs(p.x - guest.x) < 22 &&
        p.y < guest.y + 6 &&
        p.y > guest.y - 85
      )
        return -3;
      // Keep a small click target at the building's base, even in a crowded yard.
      const lot = game.plots[tile];
      const roadUnderCart =
        !state.tool &&
        !buildingOnly &&
        state.cart &&
        !state.cart.moving &&
        paths.includes(lot?.building);
      if (
        !state.tool &&
        !roadUnderCart &&
        (lot?.building !== undefined || lot?.wing !== undefined)
      ) {
        const base = center(tile);
        if (Math.hypot(base.x - p.x, base.y - p.y) < 7) return tile;
      }
      // Floating product bubbles take priority over the surrounding ground.
      const animal =
        state.tool || buildingOnly
          ? null
          : animalAt(state.herd, p, game, gameNow());
      if (
        animal &&
        game.animals[animal.id].ready <= gameNow() &&
        onProductBadge(animal, p)
      )
        return -10 - animal.id;
      if (game.mailbox >= 0) {
        const mail = center(game.mailbox);
        if (
          Math.abs(mail.x - p.x) < 22 &&
          mail.y - p.y >= 0 &&
          mail.y - p.y < 50
        )
          return game.mailbox;
      }
      if (
        tile >= 0 &&
        (tile === game.mailbox ||
          game.plots[tile]?.wing !== undefined ||
          (game.plots[tile]?.building !== undefined && !roadUnderCart) ||
          game.plots[tile]?.item !== undefined ||
          resource(game, tile) !== -1)
      ) {
        const base = center(tile);
        if (Math.abs(base.y - p.y) < 12 && Math.abs(base.x - p.x) < 18)
          return tile;
      }
      // The parked cart is drawn over the road. Allow opening it even at a paving tile center.
      if (!state.tool && !buildingOnly && state.cart && !state.cart.moving) {
        const lead = state.cart.lead;
        if (
          lead &&
          Math.abs(p.x - lead.x) < 38 &&
          p.y >= lead.y - 75 &&
          p.y <= lead.y + 14
        )
          return -2;
        const dx = (p.x - state.cart.x) * (state.cart.face ?? 1),
          dy = p.y - state.cart.y;
        if (
          dx >= -77 &&
          dx <= 140 &&
          dy >= dx * 0.48 - (dx < 20 ? 111 : 83) &&
          dy <= dx * 0.48 + 25
        )
          return -2;
      }
      if (animal) return -10 - animal.id;
      // A tree canopy, mailbox, or roof can extend over the next tile.
      let front = -Infinity,
        hit = -1;
      for (let x = u; x <= u + 3; x++)
        for (let y = v; y <= v + 3; y++) {
          if (!inside(x, y)) continue;
          const i = index(x, y);
          const root = game.plots[game.plots[i]?.wing ?? i],
            building = root?.building;
          const height =
            i === game.mailbox
              ? 58
              : root?.wings
                ? 86 + Math.floor((root.rank || 1) / 10) * 15
                : building !== undefined
                  ? ([4, 29, 69, 83, 74, 78][building] ??
                    (building === 28 ? 85 : paths.includes(building) ? 4 : 55))
                  : ([24, 76, 110, 76][game.plots[i]?.item] ??
                    [75, 25][resource(game, i)]);
          if (!height) continue;
          const pos = center(i);
          if (
            pos.y >= p.y &&
            pos.y - p.y < height &&
            Math.abs(pos.x - p.x) < (root?.wings ? 25 : 22) &&
            pos.y > front
          ) {
            hit = i;
            front = pos.y;
          }
        }
      if (hit >= 0) return hit;
    }
    if (
      !state.tool &&
      !state.peek &&
      Math.abs(p.x - barn.x) < 68 &&
      p.y <= barn.y &&
      p.y >= barn.y - 132
    )
      return index(barn.u, barn.v);
    return tile;
  }
  function details(i) {
    if (i === -3) return "Talk to " + neighbors[state.visitor.guest][0];
    if (i <= -10) return describeAnimal(game, state.herd[-10 - i]);
    if (i === -2) return $("guest").textContent + " · Open the traveling shop";
    if (i < 0) return "";
    if (reserved(i)) return "Barn · Storage & upgrades";
    if (["protect", "regrow"].includes(state.tool))
      return game.kept?.[i] ? "Protected · No regrowth" : "Natural land";
    if (wildSite(game, i)) return sights.get(i) + " · Explore";
    if (waterAt(i) && !game.plots[i]) return "Fishing · Barn Lv. 5";
    if (game.plots[i]?.wing !== undefined) return details(game.plots[i].wing);
    if (game.plots[i]?.until)
      return (
        buildings[game.plots[i].building].name +
        " · " +
        remainingTime(game.plots[i].until)
      );
    if (!owned(game, i)) return "Outside farm · Upgrade the barn";
    if (i === game.mailbox) return "Mailbox · Click for orders or drag to move";
    const p = game.plots[i];
    if (treeFor(p))
      return (
        treeFor(p).name +
        " · " +
        treeStage(p, gameNow()) +
        (p.watered ? " · Watered +50%" : "") +
        (p.fruit > gameNow() ? " · " + remainingTime(p.fruit) : "")
      );
    if (p?.building !== undefined)
      return p.gate
        ? (p.gate === "closed"
            ? "People-only gate"
            : "Open gate · Animals can pass") + " · Manage"
        : buildings[p.building].name + " · Manage";
    const node = resource(game, i);
    if (node !== -1) {
      const spec = obstacles[node],
        finish = game.clearing?.[i];
      if (finish)
        return (
          "Clearing · " +
          Math.max(0, Math.ceil((finish - gameNow()) / 1000)) +
          "s · +" +
          spec.yield +
          " " +
          supplies[node].name
        );
      return (
        spec.action +
        " · " +
        spec.cost +
        " gold · " +
        spec.seconds +
        "s · +" +
        spec.yield +
        " " +
        supplies[node].name
      );
    }
    if (!p)
      return (
        "Grass · " + ((i % tiles) + 1) + ", " + (Math.floor(i / tiles) + 1)
      );
    if (p.item !== undefined) return decor[p.item].name;
    if (p.id === undefined) return "Plowed · Ready to plant";
    if (p.dry) return crops[p.id].name + " · Needs water to grow";
    const left = remaining(p);
    return (
      crops[p.id].name +
      (crops[p.id].regrow
        ? " · " +
          pickings(p) +
          (pickings(p) === 1 ? " pick left" : " picks left")
        : "") +
      (p.watered ? " · Watered" : "") +
      " · " +
      (left ? left + "s left" : "Ready to harvest")
    );
  }
  $("findLot").onclick = () => {
    const spot = findLot(
      game,
      pick(state.w / 2, state.h / 2),
      state.design,
      state.rotated,
      state.withYard,
    );
    if (!spot)
      return ui.say(
        state.withYard
          ? "No open 5×5 yard · Clear obstacles or build just the home"
          : "No suitable lot · Clear land or expand your barn",
      );
    state.locate(spot.i);
    state.suggested = spot.i;
    if (!$("phoneTop").hidden) {
      // Only show the spot. Finding it twice must never build by itself.
      state.touchSite = spot.i;
      delete state.suggested;
      ui.refresh();
      return;
    }
    ui.say(
      (spot.clear ? "Open site" : "Clear obstacles first") +
        " · " +
        (1 + (spot.i % 100)) +
        ", " +
        (1 + Math.floor(spot.i / 100)) +
        " · Click the marked tile",
    );
  };
  const FIELD_TOOLS = ["harvest", "water", "plant", "unplow"];
  // Without a mouse there is no hover, so the first tap shows where a building
  // will stand and a second tap on the same tile (or Build here) places it.
  function previewsTouch() {
    // Build here only exists in the phone layout.
    if ($("phoneTop").hidden) return false;
    if (state.tool === "construct")
      return state.design !== FENCE && !paths.includes(state.design);
    return (
      state.tool === "mailmove" ||
      (state.tool === "edit" && state.moving != null)
    );
  }
  function previewTouch(i) {
    if (i < 0) return;
    if (state.touchSite === i) return state.placeTouch();
    state.touchSite = i;
    delete state.suggested;
    ui.refresh();
  }
  state.placeTouch = () => {
    const i = state.touchSite;
    if (i === undefined) return;
    if (state.planOnly || state.tool === "edit") delete state.touchSite;
    act(i);
    ui.refresh();
  };
  function planning() {
    return (
      state.tool === "construct" && (state.design === FENCE || state.withYard)
    );
  }
  function offerClearing(sites, site = null) {
    state.site = site;
    state.clearSites = sites;
    ui.open("clear");
  }
  function placeYard(from, to) {
    if (!planning()) return;
    const result = yardPlan(game, state.design, from, to, state.rotated);
    const site = {
      id: state.design,
      i: from,
      to,
      rotated: state.rotated,
      yard: true,
    };
    if (result.sites?.length) return offerClearing(result.sites, site);
    if (result.error) return ui.say(result.error);
    const error = tracked(
      state,
      result.pieces.flatMap((p) => [
        p.i,
        ...foundation(p.id, p.rotated).map((d) => p.i + d),
      ]),
      () => startProject(game, site),
    );
    if (error) return ui.say(error);
    commit();
    ui.tool("");
    if (result.home !== undefined) {
      state.selected = result.home;
      ui.open("manage");
    } else
      ui.say(result.rails + " fence panels built · Click a rail to manage");
  }
  function act(i) {
    if (ui.mapAction(i)) return;
    if (!state.tool || (state.tool === "edit" && state.moving == null))
      i = game.plots[i]?.wing ?? i;
    if (state.tool === "carry") {
      const id = state.carry;
      const message = moveAnimal(game, state.herd, id, i, state.stopRow);
      if (message) return ui.say(message);
      commit();
      ui.tool("");
      return ui.say(
        game.animals[id].home !== undefined
          ? "Moved in · Home assigned"
          : state.herd[id].zone
            ? "Placed inside the fence"
            : "Placed on open grass",
      );
    }
    if (i === -3 && state.visitor) {
      state.friend = state.visitor.guest;
      return ui.open("friend");
    }
    if (!state.tool && game.plots[i]?.item !== undefined) {
      state.selected = i;
      return ui.open("decoration");
    }
    if (state.tool === "sapling" && i >= 0) {
      const tree = buildings[state.design];
      const error = plantTree(game, i, state.design);
      if (error) {
        if (game.coins < tree.cost) ui.tool("");
        return ui.say(error);
      }
      commit();
      effect(i, "−" + tree.cost + " gold");
      if (game.coins < tree.cost) {
        ui.tool("");
        return ui.say(tree.name + " planted · Not enough gold for another");
      }
      ui.refresh();
      return;
    }
    if (state.tool === "restore" && i >= 0) {
      if (!restoreGarden(game, state.restore, i))
        return ui.say("Choose open grass");
      commit();
      return ui.tool("");
    }
    if (i <= -10) return ui.visitAnimal(-10 - i);
    if (i === -2) return ui.open("merchant");
    if (i < 0) return;
    if (!state.tool && (wildSite(game, i) || (waterAt(i) && !game.plots[i]))) {
      ui.say(explore(game, i));
      commit();
      ui.refresh();
      return;
    }
    if (state.tool === "edit") {
      if (state.moving == null) {
        if (
          game.plots[i]?.building === undefined &&
          game.plots[i]?.item === undefined
        )
          return ui.say("Choose a building or decoration");
        if (game.plots[i].until)
          return ui.say("Wait for construction to finish");
        state.moving = i;
        return ui.refresh();
      }
      if (relocate(game, state.moving, i)) {
        state.moving = null;
        commit();
        ui.refresh();
        return ui.say("Moved");
      }
      return ui.say(
        "Choose clear ground for the whole building inside the fence",
      );
    }
    let sitePlan;
    if (state.tool === "construct") delete state.suggested;
    if (state.tool === "construct" && !planning()) {
      const id = state.design,
        rotated = state.rotated;
      if (state.planOnly) {
        const error = addPlan(game, { id, i, rotated }, gameNow());
        if (error) return ui.say(error);
        commit();
        ui.refresh();
        return ui.say(buildings[id].name + " planned · Click to add another");
      }
      sitePlan = buildingPlan(game, i, id, rotated);
      if (sitePlan.error) {
        const blocked = sitePlan.cells.find((c) => c.reason && !c.removable);
        return ui.say(
          sitePlan.error +
            " at " +
            (1 + (blocked.i % 100)) +
            ", " +
            (1 + Math.floor(blocked.i / 100)) +
            " · Try Find space",
        );
      }
      if (sitePlan.sites.length) {
        if (state.assignTo !== undefined)
          return ui.say("Choose open grass for the whole cottage");
        return offerClearing(sitePlan.sites, { id, i, rotated });
      }
    }
    if (
      owned(game, i) &&
      !reserved(i) &&
      resource(game, i) >= 0 &&
      ["", "gather", "plow", "construct", "place", "mailmove"].includes(
        state.tool,
      )
    ) {
      if (game.clearing?.[i]) return ui.say(details(i));
      if (state.assignTo !== undefined)
        return ui.say("Choose open grass for this cottage");
      if (!planning() && !(state.tool === "place" && state.item === -1))
        return offerClearing(
          [i],
          state.tool === "construct"
            ? { id: state.design, i, rotated: state.rotated }
            : null,
        );
    }
    if (state.tool === "mailmove") {
      const error = moveMailbox(game, i);
      if (error) return ui.say(error);
      commit();
      ui.tool("");
      return ui.say("Mailbox moved");
    }
    if (state.tool === "construct") {
      if (planning()) return placeYard(i, i);
      const error = tracked(
        state,
        sitePlan.cells.map((c) => c.i),
        () =>
          startProject(game, {
            i,
            id: state.design,
            rotated: state.rotated,
          }),
      );
      if (error) return ui.say(error);
      if (state.design === 27) claimCottage(game, i, state.assignTo);
      commit();
      if (!paths.includes(state.design) || !canBuild(game, state.design))
        ui.tool("");
      else ui.refresh();
      if (shelter(state.design)) {
        state.selected = i;
        return ui.open("manage");
      }
      return ui.say(
        buildings[state.design].name +
          (buildTime(state.design) ? " · Building" : " built"),
      );
    }
    if (i === game.mailbox) return ui.open("mail");
    if (reserved(i)) return ui.open("barn");
    if (state.tool === "water") {
      const error = tend(game, i, "water");
      if (error) return ui.say(error);
      commit();
      sound.play("water");
      effect(i, "Watered", false, "water");
      return;
    }
    if (
      state.tool === "harvest" &&
      (treeFor(game.plots[i]) || game.plots[i]?.building === 15)
    ) {
      const error = tend(game, i, "harvest");
      if (error) return ui.say(error);
      commit();
      ui.refresh();
      sound.play("harvest");
      effect(i, "+ Fruit", false, "harvest");
      return ui.say("Fruit stored in barn");
    }
    if (game.plots[i]?.building !== undefined) {
      state.selected = i;
      return ui.open(treeFor(game.plots[i]) ? "fruitTree" : "manage");
    }
    if (!state.tool || state.tool === "gather") return ui.say(details(i));
    const p = game.plots[i];
    const err =
      state.tool === "place"
        ? place(game, i, state.item)
        : state.tool === "plow"
          ? tracked(state, [i], () => tend(game, i, "plow", state.seed))
          : tend(game, i, state.tool, state.seed);
    if (err) return ui.say(err);
    if (state.tool === "harvest") {
      effect(i, "+" + crops[p.id].name, false, "harvest");
      fly("crop", 1);
      sound.play("harvest");
      ui.say(crops[p.id].name + " stored in barn");
    } else if (state.tool === "plow") {
      effect(i, "", true);
      sound.play("dig");
      ui.say("Plowed 1 tile · −" + PLOW_COST + " gold");
    } else $("status").hidden = true;
    if (
      (state.tool === "plant" && !game.seeds[state.seed]) ||
      (state.tool === "place" && game.items[state.item] === 0)
    )
      ui.tool("");
    ui.refresh();
    commit();
  }
  canvas.oncontextmenu = (e) => {
    e.preventDefault();
    ui.say(details(pick(e.clientX, e.clientY)));
  };
  function pointOnGrid(x, y) {
    return tileAt(project(state.camera, state.w, state.h, x, y));
  }

  function workerBox(end) {
    const job = state.job;
    return workBox(
      game,
      state.worker,
      job,
      drag.work.start,
      end,
      state.herd,
      gameNow(),
    );
  }
  function resizeOrigin(i) {
    if (state.tool !== "resizeZone") return i;
    const z = game.valley.zones?.find((z) => z.id === state.zoneId);
    if (!z) return i;
    const x = i % 100,
      y = Math.floor(i / 100);
    if (
      [z.a % 100, z.b % 100].includes(x) &&
      [Math.floor(z.a / 100), Math.floor(z.b / 100)].includes(y)
    )
      return z.a + z.b - i;
    return i;
  }
  canvas.addEventListener("pointerdown", (e) => {
    if (e.button === 1 && !drag) {
      e.preventDefault();
      ui.sample(pick(e.clientX, e.clientY, true));
      return;
    }
    if (e.button !== 0 || drag || !e.isPrimary) return;
    if (window.PointerEvent) canvas.setPointerCapture?.(e.pointerId);
    const x = e.clientX,
      y = e.clientY;
    const touch = e.pointerType !== "mouse";
    if (touch) pointer = null;
    const panOnly = e.shiftKey || (touch && !!state.panning);
    const customBox =
      !panOnly &&
      (["moveArea", "copyArea", "resizeZone", "boxPlant", "boxPlow"].includes(
        state.tool,
      ) ||
        (e.altKey && ["plant", "plow"].includes(state.tool)));
    const harvestArea =
      state.tool === "harvest" && (e.altKey || state.harvestBox) && !panOnly;
    const start = pointOnGrid(x, y);
    const stroke =
      panOnly || harvestArea || customBox
        ? null
        : touch
          ? touchStroke(game, state.tool, state.seed, start, gameNow())
          : startStroke(game, state.tool, state.seed, start);
    const movingMail =
      !panOnly &&
      !state.tool &&
      game.mailbox >= 0 &&
      pick(x, y) === game.mailbox;
    const fenceStart =
      !panOnly && planning() && state.design === FENCE ? pick(x, y) : null;
    const marking =
      customBox ||
      harvestArea ||
      (!panOnly &&
        ["zone", "priority", "work", "protect", "regrow", "demolish"].includes(
          state.tool,
        ));
    const line =
      state.management?.tab === "power" &&
      state.management.lineTool &&
      state.management.lineTool !== "inspect" &&
      !panOnly;
    const road =
      !panOnly &&
      !state.planOnly &&
      state.tool === "construct" &&
      paths.includes(state.design);
    if (line || road || marking || stroke || movingMail || fenceStart !== null)
      target = { ...state.camera };
    drag = {
      id: e.pointerId,
      road: road
        ? {
            previous: pointOnGrid(x, y),
            tiles: (state.roadTiles = new Set()),
            id: state.design,
          }
        : null,
      line: line ? pick(x, y) : null,
      x,
      y,
      cam: { ...state.camera },
      moved: false,
      touch,
      stroke,
      work: marking
        ? {
            start: resizeOrigin(pick(x, y)),
            harvestArea,
            customBox,
          }
        : null,
      movingMail,
      fenceStart,
      panOnly,
      buildingOnly: e.altKey && !state.tool,
      animal: panOnly ? null : pick(x, y),
    };
  });
  // A fingertip rolls a little during an ordinary tap.
  const TOUCH_SLOP = 9;
  function moveDrag(e) {
    if (drag.line !== null) {
      manager.line(drag.line, pick(e.clientX, e.clientY));
      return;
    }
    const dx = e.clientX - drag.x,
      dy = e.clientY - drag.y;
    if (!drag.moved && Math.hypot(dx, dy) <= (drag.touch ? TOUCH_SLOP : 5))
      return;
    drag.moved = true;
    if (drag.road) {
      const point = pointOnGrid(e.clientX, e.clientY);
      for (const i of crossedTiles(drag.road.previous, point))
        drag.road.tiles.add(i);
      drag.road.previous = point;
      return;
    }
    if (drag.work) {
      const end = pick(e.clientX, e.clientY);
      if (
        ["zone", "priority", "protect", "regrow", "demolish"].includes(
          state.tool,
        ) ||
        drag.work.harvestArea ||
        drag.work.customBox
      ) {
        state.zoneDrag = {
          a: drag.work.start,
          b: end,
          demolish: state.tool === "demolish",
        };
        return;
      }
      if (state.selection?.b !== end) {
        state.selection = workerBox(end);
        state.boxText =
          end < 0 || drag.work.start < 0
            ? "Choose two corners inside the map"
            : boxLabel(game, state.selection);
        ui.toolText(state.boxText);
      }
      return;
    }
    if (drag.fenceStart !== null) {
      state.fenceEnd = pick(e.clientX, e.clientY);
      return;
    }
    if (drag.movingMail) {
      const point = pointOnGrid(e.clientX, e.clientY);
      const u = Math.floor(point.u),
        v = Math.floor(point.v);
      state.mailDrop =
        inside(u, v) &&
        e.clientX >= 0 &&
        e.clientY >= 0 &&
        e.clientX < state.w &&
        e.clientY < state.h
          ? index(u, v)
          : -1;
      return;
    }
    const { stroke, cam: c } = drag;
    if (stroke) {
      const count = stroke.count;
      stroke.extend(pointOnGrid(e.clientX, e.clientY));
      if (stroke.count !== count) {
        const i = pick(e.clientX, e.clientY);
        if (i >= 0)
          effect(
            i,
            stroke.tool === "harvest" ? "+1" : "",
            stroke.tool === "plow",
            stroke.tool,
          );
        $("status").hidden = true;
        ui.refresh();
      }
      return;
    }
    target = constrain(
      { x: c.x - dx / c.z, y: c.y - dy / c.z, z: c.z },
      state.w,
      state.h,
    );
    Object.assign(state.camera, target);
  }
  canvas.addEventListener("pointermove", (e) => {
    if (e.pointerType === "mouse") pointer = { x: e.clientX, y: e.clientY };
    if (drag?.id !== e.pointerId) return;
    if (drag.line !== null || drag.work) return moveDrag(e);
    const samples = e.getCoalescedEvents?.();
    if (samples?.length) for (const sample of samples) moveDrag(sample);
    else moveDrag(e);
  });
  function finishDrag() {
    if (state.management) delete state.management.preview;
    state.zoneDrag = null;
    delete state.roadTiles;
    if (state.selection) {
      state.selection = null;
      state.boxText = null;
      ui.refresh();
    }
    state.fenceEnd = null;
    state.mailDrop = null;
    const stroke = drag?.stroke;
    drag = null;
    if (!stroke) return;
    if (!stroke.count) {
      if (stroke.error) ui.say(stroke.error);
      return;
    }
    recordPlow(state, stroke);
    commit();
    const action = {
      plant: "Planted",
      plow: "Plowed",
      unplow: "Restored",
      harvest: "Harvested",
      water: "Watered",
    }[stroke.tool];
    let message =
      action + " " + stroke.count + (stroke.count === 1 ? " tile" : " tiles");
    if (stroke.tool === "plow")
      message += " · −" + stroke.count * PLOW_COST + " gold";
    if (stroke.tool === "harvest") {
      message += " · Stored in barn";
      fly("crop", stroke.count);
      sound.play("harvest");
    }
    if (stroke.tool === "plow") sound.play("dig");
    if (stroke.empty) {
      message +=
        stroke.tool === "plow"
          ? " · Not enough gold to continue"
          : " · Out of " + crops[state.seed].name.toLowerCase() + " seeds";
      ui.tool("");
    }
    ui.say(message);
  }
  canvas.addEventListener("pointerup", (e) => {
    if (drag?.id !== e.pointerId) return;
    if (drag.line !== null) {
      const a = drag.line;
      finishDrag();
      manager.line(a, pick(e.clientX, e.clientY), true);
      return;
    }
    moveDrag(e);
    if (drag.road && drag.moved) {
      const { tiles, id } = drag.road;
      finishDrag();
      let count = 0;
      tracked(state, tiles, () => {
        for (const i of tiles) {
          if (!canBuild(game, id)) break;
          if (!startProject(game, { i, id })) count++;
        }
      });
      if (count) {
        commit();
        ui.refresh();
      }
      return ui.say(
        count +
          " path tiles built · " +
          (tiles.size - count) +
          " skipped (occupied or short of materials)",
      );
    }
    if (drag.work) {
      if (drag.work.customBox) {
        if (state.tool === "resizeZone" && !drag.moved) {
          finishDrag();
          return ui.say("Drag a corner to resize the zone");
        }
        const a = drag.work.start,
          b = pick(e.clientX, e.clientY);
        finishDrag();
        return ui.boxAction(a, b);
      }
      if (state.tool === "priority") {
        const a = drag.work.start,
          b = pick(e.clientX, e.clientY);
        finishDrag();
        return manager.paint(a, b);
      }
      if (state.tool === "demolish") {
        const plan = demolitionPlan(
          game,
          drag.work.start,
          pick(e.clientX, e.clientY),
          state.demolitionFilter,
        );
        finishDrag();
        if (!plan) return ui.say("Choose two corners inside the world");
        if (plan.filter === "all" && !plan.targets.length && !plan.skipped)
          return ui.say("No structures in this area");
        state.review = plan;
        return ui.open("review");
      }
      if (["protect", "regrow"].includes(state.tool)) {
        const protect = state.tool === "protect";
        const count = maintainLand(
          game,
          drag.work.start,
          pick(e.clientX, e.clientY),
          protect,
        );
        finishDrag();
        if (!count) return ui.say("No changes · Choose land inside your farm");
        commit();
        return ui.say(
          count +
            " tiles · " +
            (protect
              ? "Keep clear · Remove existing trees and rocks normally"
              : "Natural regrowth restored"),
        );
      }
      if (drag.work.harvestArea) {
        const count = harvestBox(
          game,
          drag.work.start,
          pick(e.clientX, e.clientY),
          gameNow(),
        );
        finishDrag();
        if (!count) return ui.say("No ripe crops or fruit inside this box");
        commit();
        ui.refresh();
        sound.play("harvest");
        fly("crop", count);
        return ui.say("Harvested " + count + " tiles · Stored in barn");
      }
      if (state.tool === "zone" && state.taskFor) {
        const { error, message } = drawnTask(
          state,
          drag.work.start,
          pick(e.clientX, e.clientY),
        );
        finishDrag();
        if (error) return ui.say(error);
        delete state.taskPick;
        commit();
        ui.tool("");
        return ui.say(message);
      }
      if (state.tool === "zone") {
        const z = createZone(
          game,
          state.zoneKind,
          drag.work.start,
          pick(e.clientX, e.clientY),
          state.zoneKind === 0 ? 1 : 0,
        );
        finishDrag();
        if (!z) return ui.say("Draw inside the farm boundary");
        state.zoneId = z.id;
        commit();
        if (state.management) return manager.drawn(z);
        ui.tool("");
        ui.open("zones");
        return;
      }
      const box = workerBox(
        drag.moved ? pick(e.clientX, e.clientY) : drag.work.start,
      );
      const count = submitBox(game, state.worker, box);
      finishDrag();
      if (count) commit();
      const empty = {
        Mine: "No available rocks",
        Chop: "No available trees",
        Collect: "No animals ready",
        Feed: "No animals need feeding",
        Harvest: "No crops to harvest",
        Water: "No dry crops or growing trees here",
        Plant: "Select plowed land",
        Plow: "Select open grass",
        Pick: "No ripe fruit",
      };
      ui.say(
        count
          ? count + " tasks queued" + (box.full ? " · Queue full" : "")
          : box.full
            ? "Queue full"
            : empty[box.action],
      );
      return;
    }
    if (drag.fenceStart !== null) {
      const start = drag.fenceStart,
        end = drag.moved ? pick(e.clientX, e.clientY) : start;
      finishDrag();
      return placeYard(start, end);
    }
    if (drag.movingMail && drag.moved) {
      const dest = state.mailDrop;
      finishDrag();
      const error = moveMailbox(game, dest);
      if (error) return ui.say(error);
      commit();
      return ui.say("Mailbox moved");
    }
    const tap = !drag.moved && !drag.panOnly,
      touch = drag.touch;
    const capturedAnimal = drag.animal;
    const buildingOnly = drag.buildingOnly;
    finishDrag();
    if (tap && state.management) {
      const i = pick(e.clientX, e.clientY);
      if (i >= 0) manager.inspect(i);
      return;
    }
    if (tap && buildingOnly) return act(pick(e.clientX, e.clientY, true));
    if (tap && capturedAnimal <= -10) {
      const id = -10 - capturedAnimal;
      const point = project(
        state.camera,
        state.w,
        state.h,
        e.clientX,
        e.clientY,
      );
      return ui.visitAnimal(id, onProductBadge(state.herd[id], point));
    }
    if (!tap) return;
    if (touch && FIELD_TOOLS.includes(state.tool))
      return act(
        aim(game, state.tool, pointOnGrid(e.clientX, e.clientY), gameNow()),
      );
    if (touch && previewsTouch())
      return previewTouch(pick(e.clientX, e.clientY));
    act(capturedAnimal === -3 ? capturedAnimal : pick(e.clientX, e.clientY));
  });
  for (const type of ["pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(type, (e) => {
      if (drag?.id === e.pointerId) finishDrag();
    });
  }
  window.addEventListener("blur", finishDrag);
  // Only pagehide ends a session. Visibility changes switch simulation drivers.
  let closed = false,
    inactive = false,
    needsRefresh = false;
  let autosave, frame, stopBackground, backgroundAt, saveAt;
  function simulate(now, dt) {
    updateMerchant(now);
    settleClearing(now);
    stepHerd(
      game,
      state.herd,
      dt,
      now,
      state.stopRow,
      Math.random,
      state.tool === "carry" ? state.carry : undefined,
    );
    updateWorld(now, dt);
  }
  function backgroundStep() {
    if (closed || !inactive) return;
    const now = gameNow();
    // Some windows stop sending frames before reporting a hidden document.
    // Use the last simulated time so a late frame and a pulse cannot double work.
    if (state.background || now - backgroundAt >= 125) {
      const hidden = state.background;
      state.background = true;
      try {
        backgroundAt = advanceBackground(backgroundAt, now, simulate);
      } finally {
        state.background = hidden;
      }
      needsRefresh = true;
    }
    if (now >= saveAt) {
      saveAt = now + SAVE_INTERVAL;
      saveFarm();
    }
  }
  function switchMode() {
    if (closed) return;
    const idle = document.hidden || !document.hasFocus();
    if (idle !== inactive || state.background === undefined) {
      inactive = idle;
      graphics.reset();
      clearInterval(autosave);
      stopBackground?.();
      stopBackground = undefined;
      if (idle) {
        saveAt = gameNow() + SAVE_INTERVAL;
        backgroundAt ??= gameNow();
        stopBackground = backgroundTimer(backgroundStep);
      } else autosave = setInterval(() => saveFarm(), SAVE_INTERVAL);
    }
    if (state.background === document.hidden) return;
    cancelAnimationFrame(frame);
    const returning = state.background;
    if (returning)
      backgroundAt = advanceBackground(backgroundAt, gameNow(), simulate);
    state.background = document.hidden;
    if (state.background) {
      finishDrag();
      keys.clear();
      pointer = null;
      state.peek = false;
      backgroundAt = gameNow();
      saveAt = backgroundAt + SAVE_INTERVAL;
      saveFarm(false, true);
    } else {
      last = performance.now();
      graphics.reset();
      if (returning) {
        needsRefresh = true;
      }
      frame = requestAnimationFrame(loop);
    }
  }
  function closeFarm() {
    if (closed) return;
    closed = true;
    cancelAnimationFrame(frame);
    clearInterval(autosave);
    stopBackground?.();
    freezeClock();
    finishDrag();
    keys.clear();
    boot.ready();
    return saveFarm(false, true);
  }
  onTransfer?.(async () => {
    if (closed) return false;
    const main = document.querySelector("main");
    main.inert = true;
    main.setAttribute("inert", "");
    if (await closeFarm()) {
      $("farmDrawer").hidePopover?.();
      for (const dialog of document.querySelectorAll("dialog[open]"))
        dialog.close();
      return true;
    }
    main.inert = false;
    main.removeAttribute("inert");
    closed = false;
    resumeClock();
    state.background = undefined;
    inactive = undefined;
    switchMode();
    return false;
  });
  window.addEventListener("pagehide", closeFarm);
  document.addEventListener("visibilitychange", switchMode);
  document.addEventListener("visibilitychange", () =>
    sound.foreground(!document.hidden),
  );
  window.addEventListener("pagehide", () => sound.foreground(false));
  window.addEventListener("pageshow", () => sound.foreground(!document.hidden));
  sound.foreground(!document.hidden);
  window.addEventListener("blur", switchMode);
  window.addEventListener("focus", switchMode);
  // The browser can suspend script execution independently of tab visibility.
  // Checkpoint before suspension without subtracting that time from open timers.
  document.addEventListener("freeze", () => {
    if (!closed) saveFarm(false, true);
  });
  document.addEventListener("resume", () => {
    switchMode();
    backgroundStep();
  });
  canvas.onpointerleave = () => (pointer = null);
  const keys = new Set();
  const modal = document.querySelector("dialog");
  window.addEventListener("keyup", (e) => keys.delete(e.key.toLowerCase()));
  window.addEventListener("blur", () => keys.clear());
  modal.addEventListener("focusin", () => keys.clear());
  window.addEventListener("keyup", (e) => {
    if (e.key === "Alt") state.peek = false;
  });
  window.addEventListener("blur", () => {
    state.peek = false;
  });
  window.addEventListener("keydown", (e) => {
    if (e.key === "Alt" && !modal.open) state.peek = true;
    if (closed || state.background) return;
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "s") {
      e.preventDefault();
      if (!e.repeat) saveFarm(true);
      return;
    }
    const key = e.key.toLowerCase();
    if (
      key === "u" &&
      !modal.open &&
      !drag &&
      !e.repeat &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey &&
      !e.target.matches?.("input,select")
    ) {
      e.preventDefault();
      $("utilities").click();
      return;
    }
    if (
      modal.open &&
      modal.dataset.view === "zones" &&
      (e.ctrlKey || e.metaKey) &&
      key === "z" &&
      !e.target.matches("input,select,textarea")
    ) {
      const undo = modal.querySelector('[data-do="revertZone"]');
      if (undo) {
        e.preventDefault();
        undo.click();
      }
      return;
    }
    if (state.management && key === "escape" && !drag) {
      if (state.management.tab === "power" && state.management.pending) {
        document.querySelector('[data-grid="cancel"]')?.click();
        return;
      }
      manager.close();
      return;
    }
    if (state.management && e.target.matches?.("select,input")) return;
    if (
      !modal.open &&
      !drag &&
      !e.repeat &&
      key === "m" &&
      !e.ctrlKey &&
      !e.metaKey &&
      !e.altKey
    ) {
      manager.open();
      return;
    }
    if (!modal.open && !drag && !e.repeat) {
      if (key === "h" && !e.ctrlKey && !e.metaKey && !e.altKey) {
        document.body.classList.toggle("hiddenHud");
        return;
      }
      if (key === "escape") {
        document.body.classList.remove("hiddenHud");
        delete state.follow;
        delete state.inspection;
      }
      if (
        !e.ctrlKey &&
        !e.metaKey &&
        !e.altKey &&
        ["o", "q", "/"].includes(key)
      ) {
        e.preventDefault();
        ui.open(key === "/" ? "finder" : "quests");
        return;
      }
      const slot =
        e.shiftKey && /^Digit[1-9]$/.test(e.code) ? e.code.slice(-1) : key;
      if (/^[1-9]$/.test(slot) && !e.altKey) {
        if (e.ctrlKey || e.metaKey || e.shiftKey) {
          e.preventDefault();
          (game.valley.views ??= {})[slot] = { ...state.camera };
          commit();
          ui.say("Camera saved · " + slot);
        } else if (game.valley.views?.[key]) {
          delete state.follow;
          target = constrain({ ...game.valley.views[key] }, state.w, state.h);
        }
        return;
      }
    }
    if (
      !modal.open &&
      !drag &&
      (e.ctrlKey || e.metaKey) &&
      ["z", "y"].includes(key)
    ) {
      e.preventDefault();
      if (state.management) {
        if (!e.repeat && key === "z" && !e.shiftKey)
          document.querySelector('#management [data-manage="undo"]')?.click();
        return;
      }
      if (!e.repeat) ui.undo(key === "y" || e.shiftKey);
      return;
    }
    if (
      !modal.open &&
      !e.ctrlKey &&
      !e.altKey &&
      !e.metaKey &&
      ["w", "a", "s", "d"].includes(key)
    ) {
      if (!e.repeat) keys.add(key);
      e.preventDefault();
    }
    if (
      key === "r" &&
      !e.ctrlKey &&
      !e.metaKey &&
      !modal.open &&
      ["construct", "draft"].includes(state.tool) &&
      (state.design === 1 ||
        (!state.withYard &&
          baseSize(state.design)[0] !== baseSize(state.design)[1]))
    ) {
      $("rotateSite").click();
    }
    if (e.key === "Escape" && !document.querySelector("dialog").open) {
      finishDrag();
      ui.tool("");
    }
  });
  let replayAt = null,
    previousVisit = -1,
    previousPhase = "";
  function watchCart() {
    ui.tool("");
    const now = gameNow();
    replayAt = now;
    previousVisit = -1;
    target = {
      x: barn.x - 170,
      y: barn.y + 20,
      z: Math.min(limits(state.w, state.h).start, state.w / 880),
    };
    target.z = Math.max(limits(state.w, state.h).min, target.z);
  }
  state.watchCart = watchCart;
  $("trader").onclick = () => {
    if (schedule(game).status === "arriving" && replayAt === null) watchCart();
    else ui.open("merchant");
  };
  function updateMerchant(now) {
    const clock = schedule(game, now);
    if (clock.status === "away") {
      previousVisit = -1;
      state.stopRow = -1;
      state.cartRoute = null;
      replayAt = null;
    } else if (previousVisit !== clock.visit) {
      state.cartRoute = roadEntrance(game, index(49, 51), now, true);
      state.stopRow = state.cartRoute
        ? Math.floor(cartPosition(ARRIVE, 0, state.cartRoute).v)
        : parkingRow(game);
      previousVisit = clock.visit;
    }
    if (state.background) return;
    if (replayAt !== null && now - replayAt >= ARRIVE) {
      replayAt = null;
      if (clock.status === "parked")
        ui.say((clock.ivy ? "Ivy" : "Milo") + " is here · Click the cart");
      else ui.say("Replay finished · Next stop in " + tripTime(clock));
    }
    const replaying = replayAt !== null;
    state.cart = cartPosition(
      replaying ? now - replayAt : clock.phase,
      state.stopRow,
      state.cartRoute,
    );
    const guest = clock.ivy ? "Ivy" : "Milo";
    if ($("guest").textContent !== guest) ui.guest(guest);
    const text = replaying
      ? "Watching arrival"
      : {
          arriving: "Arrives in ",
          parked: "Shop · ",
          leaving: "Leaving · ",
          away: "",
        }[clock.status] + tripTime(clock);
    if ($("visit").textContent !== text) $("visit").textContent = text;
    if (
      clock.status !== previousPhase ||
      state.lastShownVisit !== clock.visit
    ) {
      state.lastShownVisit = clock.visit;
      state.ivy = clock.ivy;
      if (
        previousPhase === "arriving" &&
        clock.status === "parked" &&
        !replaying &&
        !modal.open &&
        !drag
      )
        ui.say(guest + " is here · Click the cart");
      previousPhase = clock.status;
      $("trader").classList.toggle("open", clock.status === "parked");
      if (modal.open && modal.dataset.view === "merchant") ui.open("merchant");
    }
    const timer = $("shopTime");
    if (timer) timer.textContent = tripTime(clock);
  }
  state.locate = (i) => {
    delete state.follow;
    const p = center(i);
    target = constrain(
      { x: p.x, y: p.y - 18, z: Math.max(1.15, state.camera.z) },
      state.w,
      state.h,
    );
    effect(i, "Here");
  };
  state.locateAnimal = (id) => {
    delete state.follow;
    const a = state.herd[id];
    if (!a || a.cell < 0)
      return ui.say("Make room on the grass to let them out");
    target = constrain(
      { x: a.x, y: a.y - 25, z: Math.max(1.7, state.camera.z) },
      state.w,
      state.h,
    );
    a.reaction = 2;
  };
  let lastClearingCheck = -Infinity;
  function settleClearing(now) {
    if (now >= lastClearingCheck && now - lastClearingCheck < 100) return;
    lastClearingCheck = now;
    const rewards = finishClearing(game, now);
    if (!rewards.some(Boolean)) return;
    commit();
    if (!state.background) ui.materialsArrived(rewards);
  }
  settleClearing(gameNow());
  let nextWorld = 0,
    nextDesk = 0;
  function updateWorld(now, dt) {
    const sky = calendar(game, now);
    if (refreshOrders(game, sky.day)) game.valley.dirty = true;
    if (!state.background) {
      if (state.sky.night && !sky.night) sound.play("rooster");
      if (sky.weather === "Thunder" && state.sky.weather !== "Thunder")
        sound.play("storm");
      document.body.classList.toggle("night", sky.night);
    }
    state.sky = sky;
    // Stagger optional background checks until the first frames have painted.
    if ((state.background || warmFrames >= 12) && now >= nextDesk) {
      nextDesk = now + 2500;
      if (restock(game, now)) game.valley.dirty = true;
      if (!state.background) ui.tickDesk(now);
    }
    const events = now >= nextWorld ? updateValley(game, now) : [];
    if (now >= nextWorld) sellTonight(now);
    if (now >= nextWorld) nextWorld = now + (state.background ? 1000 : 350);
    const changed =
      stepWorkers(
        game,
        state.people,
        state.herd,
        dt,
        now,
        state.background
          ? undefined
          : (k, job, error) => {
              if (error) {
                if (!modal.open && !job.auto) ui.say(error);
                return;
              }
              effect(
                job.i,
                job.action === "Plow" ? "Plowed" : job.action,
                job.action === "Plow",
                { Harvest: "harvest", Pick: "harvest", Water: "water" }[
                  job.action
                ],
              );
            },
        true,
        state,
      ) ||
      !!events.length ||
      game.valley.dirty;
    if (changed) {
      delete game.valley.dirty;
      commit();
    }
    if (state.background) return;
    if (game.level !== celebratedLevel) {
      if (game.level > celebratedLevel) state.celebrate();
      celebratedLevel = game.level;
    }
    if (changed) {
      for (const e of events.slice(0, 6))
        effect(e.i, e.msg, false, / gold$/.test(e.msg) ? "coin" : undefined);
      if (events.length) {
        sound.play("done");
        if (!modal.open)
          ui.say(
            events.length > 1
              ? events.length + " farm updates · " + events.at(-1).msg
              : events[0].msg,
          );
      }
    }
    if (
      state.tool === "work" &&
      (!game.valley.workers[state.worker] ||
        game.valley.workers[state.worker].leaving)
    ) {
      finishDrag();
      ui.tool("");
    }
    ui.tickValley(now, changed);
  }
  const frameDue = framePacer();
  let lastInput = performance.now();
  function markActive() {
    lastInput = performance.now();
  }
  for (const event of [
    "pointermove",
    "pointerdown",
    "wheel",
    "keydown",
    "focus",
    "pageshow",
  ])
    window.addEventListener(event, markActive, {
      passive: true,
      capture: true,
    });
  document.addEventListener("visibilitychange", markActive);
  let lastMiniMap = -Infinity;
  let warmFrames = 0;
  const guardFrame = frameGuard({
    // Reaches the console and any error monitoring without ending the loop.
    onError: (error) => {
      if (globalThis.reportError) globalThis.reportError(error);
      else console.error(error);
    },
    onStop: showStopped,
  });
  function loop(time) {
    if (closed || state.background) return;
    if (guardFrame(() => drawFrame(time)) === "retry")
      frame = requestAnimationFrame(loop);
  }
  function drawFrame(time) {
    const now = gameNow();
    // Keep simulating while idle. Never train auto quality on intentionally
    // throttled frames, or returning to the farm can leave it stuck in low detail.
    const resting =
      inactive || (!drag && !keys.size && time - lastInput > 60000);
    const fps = resting ? 15 : activeFrameLimit(game.valley, graphics);
    if (!frameDue(time, fps)) {
      frame = requestAnimationFrame(loop);
      return false;
    }
    const start = performance.now();
    const elapsed = time - last;
    if (
      state.lowPower !== graphics.light ||
      state.stressed !== graphics.stressed
    ) {
      state.stressed = graphics.stressed;
      state.lowPower = graphics.light;
      sizeCanvas();
    }
    const { w, h, camera: c } = state;
    const dt = Math.max(0, Math.min(0.1, (time - last) / 1000));
    if (needsRefresh) {
      needsRefresh = false;
      ui.tickValley(now, true);
      ui.tickAnimals(now, true);
      nextDesk = 0;
    }
    // A visible but occluded window can receive just a few frames a second.
    // Drain elapsed time once, whether the timer or a frame gets there first.
    if (backgroundAt !== undefined && now - backgroundAt > 125) {
      state.background = true;
      try {
        backgroundAt = advanceBackground(backgroundAt, now, simulate);
      } finally {
        state.background = false;
      }
      needsRefresh = true;
    } else if (backgroundAt === undefined || now > backgroundAt)
      simulate(now, Math.min(dt, (now - (backgroundAt ?? now - 100)) / 1000));
    if (state.management) manager.tick(now);
    backgroundAt = now;
    ui.tickAnimals(now);
    if (keys.size || drag?.moved) delete state.follow;
    const follow = state.people[state.follow];
    if (follow && !modal.open)
      target = constrain(
        { x: follow.x, y: follow.y - 20, z: Math.max(target.z, 1.35) },
        w,
        h,
      );
    if (!drag && !modal.open && keys.size) moveCamera(target, keys, dt, w, h);
    const k = 1 - Math.exp(-dt * 13);
    last = time;
    c.z = 1 / ((1 - k) / c.z + k / target.z);
    for (const a of ["x", "y"]) c[a] += (target[a] - c[a]) * k;
    // Stop invalidating screen-space caches once the remaining motion is
    // smaller than one tenth of a display pixel.
    if (
      Math.abs(c.z - target.z) * Math.max(w, h) < 0.1 * c.z &&
      Math.abs(c.x - target.x) * c.z < 0.1 &&
      Math.abs(c.y - target.y) * c.z < 0.1
    )
      Object.assign(c, target);
    constrain(c, w, h);
    const tip = $("tip");
    state.hover =
      pointer && !drag && !document.querySelector("dialog").open
        ? pick(pointer.x, pointer.y)
        : -1;
    if (state.touchSite !== undefined && !pointer)
      state.hover = state.touchSite;
    if (state.mailDrop != null) state.hover = state.mailDrop;
    const end = state.fenceEnd ?? state.hover;
    state.plan =
      planning() && end >= 0
        ? yardPlan(
            game,
            state.design,
            drag?.fenceStart ?? end,
            end,
            state.rotated,
          )
        : null;
    tip.hidden =
      !pointer ||
      state.hover === -1 ||
      state.mailDrop != null ||
      replayAt !== null;
    if (state.plan && pointer) tip.hidden = false;
    const previewLine = drag?.line != null ? manager.linePreview() : null;
    const reach = pointer && previewLine;
    if (reach) tip.hidden = false;
    if (!tip.hidden) {
      const label = reach
        ? reach.title + "\n" + reach.summary
        : state.management && state.hover >= 0
          ? manager.description(state.hover)
          : state.tool === "carry"
            ? dropError(
                game,
                state.herd,
                state.carry,
                state.hover,
                state.stopRow,
                now,
              ) || "Click to put down"
            : state.plan
              ? state.plan.error ||
                state.plan.rails +
                  " panels · " +
                  (state.plan.cost
                    ? state.plan.cost + " timber"
                    : "Starter kit")
              : details(state.hover);
      const utility = state.management?.tab === "power" && label.includes("\n");
      if (
        tip.textContent !== label ||
        utility !== tip.classList.contains("utilityHint")
      ) {
        tip.classList.toggle("utilityHint", utility);
        if (utility) {
          const title = document.createElement("strong"),
            [heading, body] = label.split("\n");
          title.textContent = heading;
          tip.classList.toggle(
            "utilityGood",
            reach?.tone
              ? reach.tone === "good"
              : heading.startsWith("Power available") ||
                  (!!reach?.reached && !reach.over && !reach.blocked),
          );
          tip.textContent = "";
          tip.append(title, "\n" + body);
        } else tip.textContent = label;
      }
      tip.style.left =
        Math.max(8, Math.min(w - (utility ? 300 : 280), pointer.x + 16)) + "px";
      const below =
        pointer.y < 155 || (reach && pointer.y > drag.y && pointer.y < h - 245);
      tip.style.top =
        (utility
          ? pointer.y + (below ? 28 : -28)
          : Math.max(4, pointer.y - 52)) + "px";
      tip.style.transform = utility && !below ? "translateY(-100%)" : "";
    }
    canvas.style.cursor =
      drag?.moved && !drag.stroke && !drag.work && !drag.road
        ? "grabbing"
        : state.tool === "carry"
          ? "grabbing"
          : state.tool
            ? "crosshair"
            : state.hover <= -10 ||
                state.hover === -3 ||
                state.hover === -2 ||
                reserved(state.hover)
              ? "pointer"
              : "grab";
    const badge = $("barn");
    badge.hidden = c.z < 0.43 || !!state.tool;
    badge.style.left = w / 2 + (barn.x - c.x) * c.z + "px";
    badge.style.top = h / 2 + (barn.y - c.y - 220) * c.z + "px";
    state.warming = warmFrames < 18;
    state.zoomTarget = target.z;
    state.managingZones =
      state.tool === "resizeZone" ||
      (modal.open && modal.dataset.view === "zones");
    const preview = modal.open && state.review?.camera;
    paint(
      g,
      preview
        ? { ...state, camera: preview, tool: "", hover: -1, plan: null }
        : state,
      time,
    );
    if (warmFrames === 0) {
      const main = document.querySelector("main");
      main.hidden = false;
      main.inert = false;
      main.removeAttribute("inert");
      window.newRiseOpening?.stop();
      $("openingFarm")?.remove();
    }
    if (warmFrames > 0 && $("phoneTop").hidden && time - lastMiniMap >= 120) {
      miniMap(mini, state);
      lastMiniMap = time;
    }
    if (
      !boot.guarded &&
      !state.mapReady &&
      !state.warming &&
      !drag &&
      !keys.size &&
      !state.management &&
      !modal.open &&
      c.z === target.z &&
      performance.now() - start < 11
    )
      primeOverview(g, state, 1.5);
    if (++warmFrames === 12) boot.ready();
    if (
      !resting &&
      graphics.sample(
        elapsed,
        performance.now() - start,
        performance.memory,
        cacheBytes() +
          layerBytes() +
          4 *
            (state.preparedGround?.canvas?.width || 0) *
            (state.preparedGround?.canvas?.height || 0) +
          4 *
            (state.groundLayer?.canvas?.width || 0) *
            (state.groundLayer?.canvas?.height || 0),
      )
    ) {
      const label = $("graphicsStats");
      if (label) label.textContent = graphics.describe();
    }
    frame = requestAnimationFrame(loop);
    return true;
  }
  resumeClock();
  switchMode();
  if (buildingDemo) {
    const p = center(4245);
    target = constrain(
      { x: p.x, y: p.y - 35, z: Math.min(1, state.w / 1490, state.h / 960) },
      state.w,
      state.h,
    );
    state.camera = { ...target };
  } else if (utilityDemo) {
    const p = center(4657);
    target = constrain(
      {
        x: p.x - (state.w > 650 ? 140 : 0),
        y: p.y - (state.w > 650 ? 0 : 100),
        z: Math.min(1.45, state.w / 550, state.h / 475),
      },
      state.w,
      state.h,
    );
    state.camera = { ...target };
    state.showTown("power");
  }

  return saveFarm;
}

const gameReady = bootGame();
gameReady.catch(() => window.newRiseOpening?.fail());
export async function saveFarm(...args) {
  const save = await gameReady;
  return save ? save(...args) : false;
}
