import { workerNames, workerType } from "./catalog.js";
import { contains, createZone } from "./routines.js";
import { offShift, rankAt } from "./policy.js";
import { calendar } from "./seasons.js";
import { yardGates } from "./pastures.js";
import { gameNow } from "./clock.js";
import { buildings } from "./land.js";
import { penStats } from "./farm.js";
import {
  species,
  animalName,
  herdCapacity,
  maturity,
  identity,
  registerAnimal,
} from "./livestock.js";
import { homeSpace, yards, homeCapacity } from "./pastures.js";
import { describeGenes, pairingInfo, offspring, relatives } from "./family.js";
import { held } from "./village.js";

const minutes = [8, 15, 12, 9, 14, 10, 16, 18, 22];
export const wheat = [3, 7, 5, 4, 6, 4, 7, 5, 10];
const babies = [
  "chick",
  "calf",
  "lamb",
  "duckling",
  "kid",
  "kit",
  "piglet",
  "colony",
  "foal",
];
const duration = (s, i, j) =>
  Math.ceil(
    minutes[s.animals[i].kind] *
      (s.animals[i].trait === 4 || s.animals[j].trait === 4 ? 0.8 : 1),
  );
import { learned } from "./town.js";
import { rule } from "./policy.js";
export const spareWheat = (s, home, ignore) =>
  s.produce[1] -
  held(s, "produce", 1) -
  Math.max(s.plots[home]?.ranch?.reserve || 0, rule(s, "wheatFloor")) -
  Object.values(s.valley.workers).reduce((qty, w) => {
    const j = w.queue[0];
    return (
      qty +
      (j && j !== ignore && j.action === "Breed"
        ? wheat[s.animals[j.choice]?.kind] || 0
        : 0)
    );
  }, 0);

// Refill stations serve multiple homes. Keep the largest requested barn reserve.
export function refillWheat(s) {
  const available = spareWheat(s) + rule(s, "wheatFloor");
  if (available <= rule(s, "wheatFloor")) return false;
  for (const home of yards(s).homes.keys()) {
    if ((s.plots[home].ranch?.reserve || 0) >= available) return false;
  }
  return true;
}

export function room(s, home, now, booking = false, ignore) {
  const zone = yards(s).homes.get(home);
  if (home === undefined || !zone) return "Close the gate and check the fence.";
  let here = 0,
    all = 0,
    shared = 0;
  if (booking)
    for (const a of s.animals)
      if (a.nest) {
        all++;
        if (a.home === home) here++;
        if (zone.has(a.home)) shared++;
      }
  if (booking)
    for (const worker of Object.values(s.valley.workers)) {
      const task = worker.queue[0];
      if (task?.action !== "Breed" || task === ignore) continue;
      all++;
      if (task.i === home) here++;
      if (zone.has(task.i)) shared++;
    }
  if (homeSpace(s, home) <= here || s.animals.length + all >= herdCapacity(s))
    return homeSpace(s, home) <= here
      ? "No free beds. Upgrade this home or move a resident."
      : "Farm animal limit reached. Build or upgrade an animal home.";
  const stats = penStats(s, home, now);
  return stats.count + shared >= stats.space
    ? "Yard full · " +
        stats.count +
        " animals + " +
        shared +
        " expected / " +
        stats.space +
        " walking spaces. Free " +
        (stats.count + shared - stats.space + 1) +
        " inside tile(s) or move the fence outward."
    : "";
}

export function nursery(s, now = gameNow(), only, ignore) {
  const occupied = new Set(),
    pending = [],
    groups = new Map();
  for (const [id, a] of s.animals.entries()) {
    if (!a.nest) continue;
    const { mate, due } = a.nest;
    occupied.add(id);
    occupied.add(mate);
    if (only === undefined || only === a.home)
      pending.push({
        id,
        mate,
        due,
        kind: a.kind,
        reason: due > now ? "Growing" : room(s, a.home, now),
      });
  }
  for (const [id, a] of s.animals.entries()) {
    if (
      occupied.has(id) ||
      a.home === undefined ||
      (only !== undefined && a.home !== only) ||
      a.restUntil > now ||
      a.born + maturity > now
    )
      continue;
    const key = a.home * species.length + a.kind;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(id);
  }
  const pairs = [];
  for (const ids of groups.values()) {
    const { kind, home } = s.animals[ids[0]];
    const reason =
      room(s, home, now, true, ignore) ||
      (spareWheat(s, home, ignore) < wheat[kind]
        ? "Need " +
          (wheat[kind] - spareWheat(s, home, ignore)) +
          " more wheat above reserves."
        : "");
    for (const [index, id] of ids.entries()) {
      const choices = kind === 7 ? [id] : ids.slice(index + 1);
      for (const mate of choices) {
        if (kind !== 7 && relatives(s, id, mate)) continue;
        pairs.push({ id, mate, kind, reason });
      }
    }
  }
  return { pending, pairs };
}

export function breed(s, id, mate, now = gameNow(), job) {
  const a = s.animals[id];
  if (!a || a.home === undefined) return false;
  const pair = nursery(s, now, a.home, job).pairs.find(
    (p) => p.id === id && p.mate === mate,
  );
  if (!pair || pair.reason) return false;
  s.produce[1] -= wheat[pair.kind];
  const history = (s.valley.breedLog ??= []);
  history.unshift({
    home: a.home,
    kind: pair.kind,
    day: calendar(s, now).day,
    auto: !!job,
  });
  if (history.length > 12) history.pop();
  a.nest = {
    mate,
    due: now + duration(s, id, mate) * (learned(s, 5) ? 48000 : 60000),
    genes: offspring(s, id, mate),
  };
  return true;
}
export function welcome(s, id, now = gameNow()) {
  const a = s.animals[id];
  if (!a?.nest || a.nest.due > now || room(s, a.home, now)) return false;
  const { mate, genes } = a.nest,
    other = s.animals[mate];
  const baby = {
    kind: a.kind,
    home: a.home,
    parents: [identity(s, id), identity(s, mate)],
    born: now,
    ready: now + maturity + species[a.kind].seconds * 1000,
    fed: false,
    coat: genes?.coat || 0,
    trait: genes?.trait || 0,
    rare: genes?.rare ?? !!(s.level >= 8 && a.rare && other.rare),
  };
  delete a.nest;
  a.restUntil = other.restUntil =
    now + (learned(s, 5) ? maturity * 0.8 : maturity);
  registerAnimal(s, baby);
  return true;
}

export function ranchTask(s, home, now, ignore) {
  const policy = s.plots[home]?.ranch;
  if (!policy || !policy.target) return {};
  const rows = s.animals.filter((a) => a.home === home);
  if (rows.length >= policy.target) return { reason: "Herd target met" };
  const pool = nursery(s, now, home, ignore);
  const due = pool.pending.find((p) => p.due <= now);
  if (due && policy.welcome)
    return due.reason
      ? { reason: due.reason }
      : { action: "Welcome", choice: due.id };
  if (rows.length + pool.pending.length >= policy.target)
    return { reason: due ? "Ready to welcome" : "Nursery occupied" };
  if (!rule(s, "breed"))
    return { reason: "Auto breeding paused in Manage → Rules" };
  const pair = pool.pairs.find(
    (p) =>
      [p.id, p.mate].every((id) => {
        const a = s.animals[id];
        return !a.favorite && (!policy.select || a.breeder);
      }) && !p.reason,
  );
  if (!pair)
    return {
      reason:
        pool.pairs[0]?.reason ||
        (pool.pairs.length
          ? "Approve both parents and remove favorite stars."
          : rows.some((a) => a.restUntil > now)
            ? "Parents resting · " +
              Math.ceil(
                (Math.min(
                  ...rows
                    .filter((a) => a.restUntil > now)
                    .map((a) => a.restUntil),
                ) -
                  now) /
                  60000,
              ) +
              " min left"
            : rows.some((a) => a.born + maturity > now)
              ? "Waiting for young animals to grow"
              : "Need unrelated adults of the same species in this home"),
    };
  return { action: "Breed", choice: pair.id, mate: pair.mate };
}

export function performRanch(s, job, now) {
  const task = ranchTask(s, job.i, now, job);
  if (
    task.action !== job.action ||
    task.choice !== job.choice ||
    task.mate !== job.mate
  )
    return { error: task.reason || "Nursery settings changed" };
  const success =
    job.action === "Breed"
      ? breed(s, job.choice, job.mate, now, job)
      : welcome(s, job.choice, now);
  return success
    ? { message: job.action === "Breed" ? "Breeding started" : "Baby welcomed" }
    : { error: "Check nursery space" };
}

function ranchers(s) {
  return Object.entries(s.valley.workers).filter(
    ([k, w]) => !w.leaving && workerType(k, w) === 3,
  );
}
export function coversHome(s, w, i, kind) {
  return s.valley.zones?.some(
    (z) =>
      (z.id === w.zone || w.extraZones?.includes(z.id)) &&
      contains(z, i) &&
      (z.kind === 3 ||
        (z.kind === 7 &&
          (kind === undefined || kind === 1) &&
          s.plots[i].building === 5) ||
        (z.kind === 8 &&
          (kind === undefined || kind === 0) &&
          s.plots[i].building === 4)),
  );
}
export function ranchStatus(s, i, now = gameNow()) {
  const policy = s.plots[i].ranch;
  if (!policy?.target) return "Automatic breeding off";
  const team = ranchers(s);
  if (s.valley.paused) return "Workers paused · Resume in Workers";
  for (const [k, w] of team) {
    const j = w.queue[0];
    if (j?.i === i && ["Breed", "Welcome"].includes(j.action))
      return (
        workerNames[k] +
        " · " +
        j.action +
        " · " +
        (j.blocked ? "Check gate and path" : j.actAt ? "Working" : "On the way")
      );
  }
  const info = ranchTask(s, i, now);
  if (info.reason) return info.reason;
  if (!team.length)
    return s.level < 4
      ? "Hire a rancher at barn level 4"
      : "Hire a rancher in Workers";
  const assigned = team.filter(([, w]) =>
    coversHome(s, w, i, s.animals[info.choice]?.kind),
  );
  if (!assigned.length)
    return "No rancher covers this home · Assign one in Ranch care";
  const active = assigned.filter(([, w]) => w.on);
  if (!active.length) return "Rancher routine paused · Resume in Workers";
  if (!rankAt(s, i)) return "Home suspended · Raise tile priority";
  const sky = calendar(s, now);
  const working = active.filter(
    ([, w]) =>
      !offShift(w, sky.night, sky.hour) &&
      !w.timetable?.[Math.floor(sky.hour / 4)],
  );
  if (!working.length) return "Waiting for a work shift";
  const region = yards(s).homes.get(i);
  if (
    region &&
    !working.some(([, w]) => region.has(w.cell)) &&
    !yardGates(s, i).length
  )
    return "No entrance · Click a fence panel to add a people gate";
  const [k, w] = working.find(([, w]) => !w.queue.length) ?? working[0];
  if ((w.blocked === i && w.retry > now) || w.note?.includes("No route"))
    return "No route · Clear a path from a people gate to the home";
  return (
    workerNames[k] +
    " · " +
    (w.queue.length
      ? "Busy with " + w.queue[0].action
      : "Waiting for dispatch") +
    " · Next " +
    info.action
  );
}
function wheatInfo(s, i) {
  const barn = s.produce[1],
    orders = held(s, "produce", 1),
    farm = rule(s, "wheatFloor"),
    local = s.plots[i]?.ranch?.reserve || 0;
  const free = spareWheat(s, i),
    queued = barn - orders - Math.max(farm, local) - free;
  return (
    "<p><b>" +
    Math.max(0, free) +
    " wheat available</b> · " +
    barn +
    " in barn · " +
    orders +
    " held for orders · " +
    queued +
    " queued for breeding</p><p>Farm minimum " +
    farm +
    " · Home minimum " +
    local +
    ". Only the higher minimum applies. Change the farm minimum in Manage → Rules.</p>"
  );
}
export function nurseryPage(s, b, line) {
  const now = gameNow(),
    { pending, pairs } = nursery(s, now);
  const names = (p) =>
    animalName(p.id, s) + (p.kind === 7 ? "" : " + " + animalName(p.mate, s));
  const html =
    '<div class="desk-note">' +
    s.produce[1] +
    " wheat · " +
    pending.length +
    " growing or ready · " +
    s.animals.length +
    " / " +
    herdCapacity(s) +
    " animals</div>" +
    wheatInfo(s) +
    "<h2>Automatic care</h2>" +
    [...yards(s).homes.keys()]
      .map((i) => homeLine(s, i, line, b, now))
      .join("") +
    "<p>Choose unrelated adults sharing a fenced home. Bees split a colony. Leave a free place for each baby.</p>" +
    (pending.length
      ? "<h2>Nursery</h2>" +
        pending
          .map((p) =>
            line(
              "pet" + (5 + p.kind),
              names(p),
              p.due > now
                ? "Growing a " + babies[p.kind]
                : p.reason || "Your " + babies[p.kind] + " is ready!",
              p.due > now
                ? '<b data-end="' +
                    p.due +
                    '">' +
                    Math.ceil((p.due - now) / 1000) +
                    "s</b>"
                : b("Welcome", "welcome:" + p.id, !!p.reason, true),
            ),
          )
          .join("")
      : "") +
    "<h2>Choose parents</h2>" +
    (pairs
      .map((p) =>
        line(
          "pet" + (5 + p.kind),
          names(p),
          species[p.kind].name +
            " · " +
            wheat[p.kind] +
            " wheat · " +
            duration(s, p.id, p.mate) +
            " min · " +
            describeGenes(s.animals[p.id]) +
            (p.kind === 7 ? "" : " × " + describeGenes(s.animals[p.mate])) +
            " · " +
            pairingInfo(s, p.id, p.mate) +
            " · " +
            homeSpace(s, s.animals[p.id].home) +
            " free. " +
            p.reason,
          b(
            p.kind === 7 ? "Split" : "Breed",
            "breed:" + p.id + ":" + p.mate,
            !!p.reason,
            true,
          ),
        ),
      )
      .join("") ||
      "<p>No available pairs. Check for adult animals sharing a home. Parents and offspring or siblings cannot breed together.</p>") +
    "<p>Babies grow and parents rest for 5 minutes. Two rare parents pass on their coat at barn level 8. Auto breeding is off until you set a target in Ranch care.</p>" +
    "<h2>Recent breeding costs</h2>" +
    ((s.valley.breedLog || [])
      .map(
        (e) =>
          "<p>Day " +
          (e.day + 1) +
          " · " +
          (e.auto ? "Rancher" : "Manual") +
          " · " +
          species[e.kind].name +
          " at " +
          (1 + (e.home % 100)) +
          ", " +
          (1 + Math.floor(e.home / 100)) +
          " · −" +
          wheat[e.kind] +
          " wheat</p>",
      )
      .join("") || "<p>New breedings will appear here.</p>");
  return {
    title: "Animal nursery",
    tabs: [],
    html,
    foot:
      b("Adopt", "adopt") +
      b("Homes", "directory") +
      b("Build", "construct") +
      b("Plant wheat", "plant"),
  };
}

function homeLine(s, i, line, b, now, editing = false) {
  const policy = s.plots[i].ranch,
    cap = homeCapacity(s.plots[i]);
  const count = cap - homeSpace(s, i);
  const stats = penStats(s, i, now);
  return line(
    "building" + s.plots[i].building,
    buildings[s.plots[i].building].name +
      " · " +
      ((i % 100) + 1) +
      ", " +
      (Math.floor(i / 100) + 1) +
      " · " +
      count +
      " / " +
      cap,
    "Beds used · " +
      stats.count +
      " / " +
      stats.space +
      " yard spaces · " +
      (policy?.target ? "Target " + policy.target + " · " : "") +
      ranchStatus(s, i, now),
    editing ? "" : b("Ranch care", "ranch:" + i),
  );
}

export function ranchPage(s, i, b, line) {
  const p = s.plots[i],
    policy = p.ranch || {};
  const cap = homeCapacity(p);
  const residents = s.animals.flatMap((a, id) => (a.home === i ? [id] : []));
  const option = (key, name, checked) =>
    '<label><input type="checkbox" id="' +
    key +
    '" ' +
    (checked ? "checked" : "") +
    "> " +
    name +
    "</label>";
  const html =
    homeLine(s, i, line, b, gameNow(), true) +
    wheatInfo(s, i) +
    '<div class="ranch-settings"><label>Assign rancher<select id="careHand"><option value="">Keep assignments</option>' +
    ranchers(s)
      .map(
        ([k, w]) =>
          '<option value="' +
          k +
          '">' +
          workerNames[k] +
          (coversHome(s, w, i) ? " · assigned" : "") +
          "</option>",
      )
      .join("") +
    "</select></label></div>" +
    "<p>Choosing a rancher adds this home to their active pastures. Other assignments stay in place. A target of zero switches off breeding and welcoming.</p>" +
    '<div class="ranch-settings"><label>Target animals <input id="targetHerd" type="number" min="0" max="' +
    cap +
    '" value="' +
    (policy.target || 0) +
    '"></label>' +
    '<label>Keep wheat in barn <input id="wheatReserve" type="number" min="0" max="9999" value="' +
    (policy.reserve || 0) +
    '"></label>' +
    option(
      "allowWelcome",
      "Welcome babies automatically",
      policy.welcome ?? true,
    ) +
    option("selectParents", "Only use approved parents", policy.select) +
    option("allowFeed", "Feed animals", policy.feed !== false) +
    option("allowCollect", "Collect products", policy.collect !== false) +
    "</div>" +
    "<h2>Approved parents</h2><p>Favorites are always protected. Choose adults below and enable Only use approved parents to limit pairing.</p>" +
    residents
      .map((id) =>
        line(
          "pet" + (5 + s.animals[id].kind),
          animalName(id, s),
          describeGenes(s.animals[id]),
          s.animals[id].favorite
            ? "★ Protected"
            : option("parent" + id, "Allow", s.animals[id].breeder),
        ),
      )
      .join("");
  return {
    title: "Ranch care",
    tabs: [],
    html,
    foot:
      b("Nursery", "nursery") +
      b("Zones", "zones", s.level < 4) +
      b("Save settings", "saveRanch:" + i, false, true),
  };
}
export function saveRanch(s, i, dialog) {
  const p = s.plots[i],
    cap = homeCapacity(p);
  const field = (key) => dialog.querySelector("#" + key);
  const target = field("targetHerd").valueAsNumber,
    reserve = field("wheatReserve").valueAsNumber;
  if (
    !cap ||
    !Number.isInteger(target) ||
    target < 0 ||
    target > cap ||
    !Number.isInteger(reserve) ||
    reserve < 0 ||
    reserve > 9999
  )
    return false;
  const chosen = field("careHand")?.value;
  if (chosen) {
    const w = ranchers(s).find(([k]) => k === chosen)?.[1];
    if (!w) return false;
    if (!coversHome(s, w, i, null)) {
      let z = s.valley.zones?.find((z) => z.kind === 3 && contains(z, i));
      if (!z) {
        let x = i % 100,
          y = Math.floor(i / 100),
          right = x,
          bottom = y;
        for (const j of yards(s).homes.get(i) ?? []) {
          x = Math.min(x, j % 100);
          y = Math.min(y, Math.floor(j / 100));
          right = Math.max(right, j % 100);
          bottom = Math.max(bottom, Math.floor(j / 100));
        }
        z = createZone(s, 3, y * 100 + x, bottom * 100 + right);
      }
      if (!z) return false;
      if (w.zone === undefined) w.zone = z.id;
      else (w.extraZones ??= []).push(z.id);
    }
    w.on = true;
    delete w.retry;
    delete w.blocked;
  }
  p.ranch = {
    target,
    reserve,
    welcome: field("allowWelcome").checked,
    select: field("selectParents").checked,
    feed: field("allowFeed").checked,
    collect: field("allowCollect").checked,
  };
  s.animals.forEach((a, id) => {
    if (a.home === i) a.breeder = !!field("parent" + id)?.checked;
  });
  for (const w of Object.values(s.valley.workers)) delete w.checkAt;
  return true;
}
