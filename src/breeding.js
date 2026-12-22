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
    return "Add room or upgrade the home.";
  const stats = penStats(s, home, now);
  return stats.count + shared >= stats.space
    ? "Clear walking space or enlarge the yard."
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
        pool.pairs[0]?.reason || "Check adult pairs and breeding permissions",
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
    "<h2>Ranch care</h2>" +
    [...yards(s).homes.keys()]
      .map((i) => homeLine(s, i, line, b, now))
      .join("");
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
  const info = policy?.target ? ranchTask(s, i, now) : {};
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
    policy?.target
      ? "Target " + policy.target + " · " + (info.reason || info.action)
      : "Automatic breeding off",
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
    "<p>Assign a rancher to a pasture covering this home. Feeding and collection follow its zone. A target of zero switches off breeding and welcoming.</p>" +
    '<div class="ranch-settings"><label>Target animals <input id="targetHerd" type="number" min="0" max="' +
    cap +
    '" value="' +
    (policy.target || 0) +
    '"></label>' +
    '<label>Keep wheat in barn <input id="wheatReserve" type="number" min="0" max="9999" value="' +
    (policy.reserve || 0) +
    '"></label>' +
    option("allowWelcome", "Welcome babies automatically", policy.welcome) +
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
