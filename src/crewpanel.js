import { capacityOf, levelOf, workerNames, workerType } from "./catalog.js";
import { bed } from "./community.js";
import { crops, owned } from "./farm.js";
import { resource } from "./land.js";
import { calendar } from "./seasons.js";
import { needsBed } from "./residences.js";
import { assignZone, bounds, loadOf, train } from "./routines.js";
import { skipOrders } from "./valley.js";
import { vacant } from "./village.js";
import {
  areaSize,
  assignment,
  giveTask,
  hireable,
  hireCost,
  hirePerson,
  idleWorkers,
  setCrop,
  stopTask,
  taskById,
  taskLevel,
  pausedArea,
  tasks,
  taskText,
} from "./tasks.js";

export const crewViews = ["crew", "hireWorker", "worker"];
const COTTAGE_LEVEL = 4;
const escape = (text) =>
  String(text)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;");
const group = (html) => '<div class="choices">' + html + "</div>";
const option = (value, label, chosen = false, disabled = false) =>
  '<option value="' +
  value +
  '"' +
  (chosen ? " selected" : "") +
  (disabled ? " disabled" : "") +
  ">" +
  label +
  "</option>";

// What a worker is up to right now, in a few words.
function activity(state, k, w) {
  if (w.queue[0]?.blocked)
    return "Can’t get there · Open a gate or clear a path";
  if (w.note === "Sleeping") return "Sleeping";
  const live = state.people[k]?.activity || w.note;
  return live === "Ready" ? "Waiting for you" : escape(live);
}
function crewList(state, b, row) {
  const s = state.game,
    hands = Object.entries(s.valley.workers);
  if (s.level < COTTAGE_LEVEL && !hands.length)
    return {
      html: "<p>Workers arrive at barn level 4. They farm, cut trees and care for animals for you.</p>",
      foot: b("Upgrade barn", "upgrade", false, true),
    };
  if (!hands.length)
    return {
      html: '<div class="empty"><h2>No workers yet</h2><small>Hire someone, then give them a task.</small></div>',
      foot: b("Hire a worker", "hireWorker", false, true),
    };
  // People without a task come first, so nobody is overlooked.
  const list = hands
    .map(([k, w]) => ({ k, w, current: assignment(s, k) }))
    .sort((x, y) => !!x.current - !!y.current);
  const idle = idleWorkers(s);
  const html =
    '<div class="desk-note">' +
    (idle
      ? idle + (idle === 1 ? " worker needs" : " workers need") + " a task"
      : "Everyone has a task") +
    "</div>" +
    (s.valley.paused
      ? group(b("Workers are paused · Resume", "pauseHands", false, true))
      : "") +
    list
      .map(({ k, w, current }) =>
        row(
          "worker" + workerType(k, w),
          workerNames[k],
          '<span class="job ' +
            (current ? "" : "missing") +
            '">' +
            (w.leaving ? "Leaving" : jobText(s, k, current)) +
            "</span> · " +
            activity(state, k, w) +
            (needsBed(w)
              ? " · Needs a cottage · " +
                bed(w).replace("Camping · ", "Leaves in ")
              : ""),
          b(
            current ? "Change task" : "Give task",
            "worker:" + k,
            !!w.leaving,
            !current,
          ),
        ),
      )
      .join("");
  const homeless = hands.some(([, w]) => needsBed(w));
  return {
    html,
    foot: homeless ? b("Build cottage", "design:27", false, true) : "",
  };
}
function hireList(state, b, row) {
  const s = state.game,
    home = vacant(s)[0],
    people = hireable(s, home),
    cost = hireCost();
  if (s.level < COTTAGE_LEVEL)
    return {
      html: "<p>Workers arrive at barn level 4.</p>",
      foot: b("Upgrade barn", "upgrade", false, true),
    };
  return {
    html:
      "<p>Anyone can do any job. Hire someone, then choose their task." +
      (home === undefined && people.length
        ? " Build them a cottage within an hour, or they will leave."
        : "") +
      "</p>" +
      (people
        .map(({ id, name }) =>
          row(
            "worker0",
            name,
            "Ready to work",
            b(
              "Hire · " + cost + " gold",
              "hirePerson:" + id,
              s.coins < cost,
              true,
            ),
          ),
        )
        .join("") || "<p>Everyone in the valley already works for you.</p>"),
    foot:
      "<b>" +
      s.coins.toLocaleString() +
      " gold</b>" +
      (home === undefined ? b("Build cottage", "design:27") : ""),
  };
}

const usableCrops = (s) => {
  const { season } = calendar(s);
  return crops.flatMap((c, i) =>
    c.level <= s.level &&
    (s.seeds[i] ||
      (!c.exclusive && (c.season === undefined || c.season === season)))
      ? [i]
      : [],
  );
};
function cropSelect(s, chosen, act) {
  const list = usableCrops(s);
  if (!list.includes(chosen)) list.unshift(chosen);
  return (
    '<label class="pick">Crop<select data-do="' +
    act +
    '">' +
    list
      .map((i) =>
        option(i, crops[i].name + " · " + s.seeds[i] + " seeds", i === chosen),
      )
      .join("") +
    "</select></label>"
  );
}
const areasFor = (s, task) =>
  (s.valley.zones ?? []).filter((z) => z.kind === task.kind);
function taskPicker(state, k, current, b, portrait) {
  const s = state.game,
    others = tasks.filter((t) => !t.common);
  const chosen = state.taskPick ?? current?.task.id;
  return (
    "<h2>" +
    (current ? "Change task" : "Choose a task") +
    '</h2><div class="task-grid">' +
    tasks
      .filter((t) => t.common)
      .map(
        (t) =>
          '<button data-do="pickTask:' +
          t.id +
          '" aria-pressed="' +
          (chosen === t.id) +
          '">' +
          portrait(t.icon) +
          "<b>" +
          t.name +
          "</b></button>",
      )
      .join("") +
    '</div><label class="pick">More tasks<select data-do="pickTask">' +
    option("", "Choose…", !others.some((t) => t.id === chosen)) +
    others
      .map((t) =>
        option(
          t.id,
          t.name +
            (taskLevel(t) > s.level ? " · Barn level " + taskLevel(t) : ""),
          t.id === chosen,
          taskLevel(t) > s.level,
        ),
      )
      .join("") +
    "</select></label>" +
    (state.taskPick ? taskSetup(state, taskById(state.taskPick), b) : "")
  );
}
// Farming asks for a crop. Other jobs only stop here to offer a shared area.
function taskSetup(state, task, b) {
  const s = state.game,
    farming = task.id === "farm";
  state.taskCrop ??= usableCrops(s)[0] ?? 0;
  return (
    '<section class="task-setup"><b>' +
    task.name +
    "</b><p>" +
    task.detail +
    "</p>" +
    (farming ? cropSelect(s, state.taskCrop, "taskCrop") : "") +
    group(
      b("Draw the area", "drawTask", false, true) +
        areasFor(s, task)
          .map((z, n) =>
            b(
              "Join " +
                (farming ? crops[z.crop].name + " field" : "area " + (n + 1)) +
                " · " +
                areaSize(z),
              "joinTask:" + z.id,
            ),
          )
          .join(""),
    ) +
    "</section>"
  );
}
function farmingNow(s, zone, b) {
  const seeds = s.seeds[zone.crop];
  return (
    '<section class="task-setup">' +
    cropSelect(s, zone.crop, "taskCropNow") +
    '<small class="' +
    (seeds ? "" : "missing") +
    '">' +
    (seeds ? seeds + " seeds in the barn" : "Out of seeds") +
    "</small>" +
    (crops[zone.crop].exclusive
      ? ""
      : b("Buy seeds", "seedQuantity:" + zone.crop, false, !seeds)) +
    "</section>"
  );
}
const TOOL_PRICE = 35,
  TOP_TOOL = 3;
function upgradeButton(s, w, key, name, b) {
  const tier = w[key] || 0,
    price = (tier + 1) * TOOL_PRICE;
  if (tier >= TOP_TOOL) return b(name + " · Best", "train:" + key, true);
  const early = tier >= levelOf(w);
  return b(
    name + " · " + (early ? "Worker Lv. " + (tier + 1) : price + " gold"),
    "train:" + key,
    early || s.coins < price,
  );
}
const orderNames = {
  Plow: "Plow",
  Water: "Water",
  Harvest: "Harvest",
  Pick: "Pick fruit",
  Chop: "Cut trees",
  Mine: "Mine rocks",
  Feed: "Feed animals",
  Collect: "Collect goods",
};
const orders = {
  0: ["Plow", "Water", "Harvest", "Pick"],
  1: ["Chop"],
  2: ["Mine"],
  3: ["Feed", "Collect"],
};
// Everything a player rarely needs stays folded away.
function moreOptions(state, k, w, b) {
  const s = state.game,
    role = workerType(k, w),
    waiting = w.queue.filter((j) => !j.auto && !j.done).length;
  return (
    '<details class="more"' +
    (state.moreOpen ? " open" : "") +
    "><summary>More options</summary>" +
    "<p>Level " +
    levelOf(w) +
    " · " +
    bed(w) +
    (role === 0 ? " · Carrying " + loadOf(w) + " / " + capacityOf(w, s) : "") +
    "</p>" +
    group(
      upgradeButton(s, w, "tools", "Better tools", b) +
        (role === 0 ? upgradeButton(s, w, "pack", "Bigger bag", b) : "") +
        b("Working hours", "staffHours:" + k),
    ) +
    (orders[role]
      ? "<h2>Do something once</h2>" +
        group(
          orders[role]
            .map((action) =>
              b(
                orderNames[action],
                "order:" + action + ":" + (role === 3 ? "box" : 0),
              ),
            )
            .join("") +
            (waiting ? b("Cancel " + waiting + " waiting", "emptyQueue") : ""),
        )
      : "") +
    "</details>"
  );
}
const jobText = (s, k, current) =>
  !current && pausedArea(s, k) ? "Paused" : taskText(current);
function workerPage(state, b, portrait) {
  const s = state.game,
    k = state.worker,
    w = s.valley.workers[k],
    current = assignment(s, k);
  return {
    title: workerNames[k],
    html:
      '<div class="hand-status">' +
      portrait("worker" + workerType(k, w)) +
      '<div><b class="' +
      (current ? "" : "missing") +
      '">' +
      jobText(s, k, current) +
      "</b><small>" +
      activity(state, k, w) +
      "</small></div>" +
      b("Find", "findWorker") +
      (current ? b("Stop working", "stopTask") : "") +
      (pausedArea(s, k) ? b("Resume", "resumeTask", false, true) : "") +
      "</div>" +
      (current?.task.id === "farm" && !state.taskPick
        ? farmingNow(s, current.zone, b)
        : "") +
      taskPicker(state, k, current, b, portrait) +
      moreOptions(state, k, w, b),
    foot: "",
    tabs: [],
  };
}
export function crewPage(state, view, { button: b, row, portrait }) {
  if (view === "worker") return workerPage(state, b, portrait);
  const list = view === "crew" ? crewList : hireList;
  return {
    title: "Workers",
    tabs: [
      ["crew", "My workers"],
      ["hireWorker", "Hire"],
    ],
    ...list(state, b, row),
  };
}

// Trees and rocks must stand where the box is drawn, or the job never starts.
function emptyArea(s, task, a, b) {
  if (task.kind !== 1 && task.kind !== 2) return "";
  const { left, right, top, bottom } = bounds(a, b);
  for (let y = top; y <= bottom; y++)
    for (let x = left; x <= right; x++) {
      const i = y * 100 + x;
      if (owned(s, i) && resource(s, i) === task.kind - 1) return "";
    }
  return task.kind === 1
    ? "No trees there · Draw over some trees"
    : "No rocks there · Draw over some rocks";
}
// Finishes the box drawn for a worker. Returns a message for the player.
export function drawnTask(state, a, b) {
  const { k, id, crop } = state.taskFor,
    s = state.game,
    task = taskById(id);
  const error = emptyArea(s, task, a, b) || giveTask(s, k, id, { a, b, crop });
  return error
    ? { error }
    : { message: workerNames[k] + " · " + taskText(assignment(s, k)) };
}
export const taskPrompt = ({ id }) =>
  ({
    farm: "Drag a box where the field should be",
    wood: "Drag a box over the trees",
    stone: "Drag a box over the rocks",
    animals: "Drag a box around the animals’ homes",
    orchard: "Drag a box over the fruit trees",
  })[id];

export function crewAction(
  state,
  cmd,
  i,
  { tool, commit, refresh, open, say },
) {
  const s = state.game,
    k = state.worker,
    w = s.valley.workers[k];
  const done = (view = "worker") => {
    commit();
    refresh();
    open(view);
  };
  const draw = () => {
    state.taskFor = { k, id: state.taskPick, crop: state.taskCrop ?? 0 };
    tool("zone");
  };
  const finish = (error) => {
    if (error) return say(error);
    delete state.taskPick;
    done("crew");
    say(workerNames[k] + " · " + taskText(assignment(s, k)));
  };
  const commands = {
    hirePerson() {
      if (!hirePerson(s, +i, vacant(s)[0])) return say("Not enough gold");
      state.worker = +i;
      delete state.taskPick;
      done();
      say(workerNames[i] + " joined · Choose a task");
    },
    worker() {
      if (!s.valley.workers[i]) return open("crew");
      if (state.tool === "work") state.tool = "";
      state.worker = +i;
      delete state.taskPick;
      delete state.moreOpen;
      refresh();
      open("worker");
    },
    pickTask() {
      const task = taskById(i);
      if (!task) return;
      if (s.level < taskLevel(task))
        return say("Needs barn level " + taskLevel(task));
      if (task.kind === undefined) return finish(giveTask(s, k, i));
      state.taskPick = i;
      if (i === "farm" || areasFor(s, task).length) return open("worker");
      draw();
    },
    drawTask: draw,
    joinTask() {
      finish(giveTask(s, k, state.taskPick, { zoneId: +i }));
    },
    taskCrop() {
      state.taskCrop = +i;
      open("worker");
    },
    taskCropNow() {
      const zone = assignment(s, k)?.zone;
      if (zone && setCrop(s, zone, +i)) done();
    },
    stopTask() {
      if (stopTask(s, k)) done();
      else say("Wait until this worker is back from the mine");
    },
    resumeTask() {
      assignZone(s, k, pausedArea(s, k));
      done();
    },
    findWorker() {
      tool("");
      state.locate(w.cell);
    },
    emptyQueue() {
      skipOrders(s, w);
      done();
    },
    train() {
      train(s, k, i);
      done();
    },
    order() {
      state.job = { action: i, choice: 0 };
      tool("work");
    },
  };
  if (!Object.hasOwn(commands, cmd)) return false;
  commands[cmd]();
  return true;
}
