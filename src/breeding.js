import { gameNow } from "./clock.js";
import { penStats } from "./farm.js";
import { species, animalName, herdCapacity, maturity } from "./livestock.js";
import { homeSpace, yards } from "./pastures.js";

const minutes = [2, 4, 3],
  wheat = [2, 5, 4],
  babies = ["chick", "calf", "lamb"];

function room(s, home, now) {
  if (home === undefined || !yards(s).homes.get(home))
    return "Assign the parent to a fenced home and close the gate.";
  if (homeSpace(s, home) <= 0 || s.animals.length >= herdCapacity(s))
    return "Add a space in this home or upgrade it.";
  const stats = penStats(s, home, now);
  return stats.count >= stats.space
    ? "Enlarge the yard or clear a tile for the baby."
    : "";
}

// Store a pairing on a parent so moving the pen never loses a baby.
export function nursery(s, now = gameNow()) {
  const occupied = new Set(),
    pending = [],
    groups = new Map();
  for (const [id, a] of s.animals.entries()) {
    if (!a.nest) continue;
    const { mate, due } = a.nest;
    occupied.add(id);
    occupied.add(mate);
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
      a.restUntil > now ||
      (a.born !== undefined && now < a.born + maturity)
    )
      continue;
    const key = a.home * species.length + a.kind;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(id);
  }
  const pairs = [];
  for (const [id, mate] of groups.values()) {
    if (mate === undefined) continue;
    const { kind, home } = s.animals[id];
    const reason =
      room(s, home, now) ||
      (s.produce[1] < wheat[kind] ? "Harvest more wheat." : "");
    pairs.push({ id, mate, kind, reason });
  }
  return { pending, pairs };
}

export function breed(s, id, mate, now = gameNow()) {
  const pair = nursery(s, now).pairs.find(
    (p) => p.id === id && p.mate === mate,
  );
  if (!pair || pair.reason) return false;
  s.produce[1] -= wheat[pair.kind];
  s.animals[id].nest = { mate, due: now + minutes[pair.kind] * 60000 };
  return true;
}
export function welcome(s, id, now = gameNow()) {
  const a = s.animals[id];
  if (!a?.nest || a.nest.due > now || room(s, a.home, now)) return false;
  const { mate } = a.nest;
  const other = s.animals[mate];
  const baby = {
    kind: a.kind,
    home: a.home,
    parents: [id, mate],
    born: now,
    ready: now + maturity + species[a.kind].seconds * 1000,
    fed: false,
  };
  if (s.level >= 8 && a.rare && other.rare) baby.rare = true;
  delete a.nest;
  a.restUntil = other.restUntil = now + maturity;
  s.animals.push(baby);
  return true;
}

export function nurseryPage(s, b, line) {
  const now = gameNow(),
    { pending, pairs } = nursery(s, now);
  const names = (p) => animalName(p.id, s) + " + " + animalName(p.mate, s);
  const html =
    '<div class="desk-note">' +
    s.produce[1] +
    " wheat in barn · " +
    pending.length +
    " growing or ready</div>" +
    "<p>House two adults of the same species together in a fenced yard. The first available pair in each group appears here. Keep a spare place for the baby.</p>" +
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
    "<h2>Breeding pairs</h2>" +
    (pairs
      .map((p) =>
        line(
          "pet" + (5 + p.kind),
          names(p),
          species[p.kind].name +
            " · " +
            wheat[p.kind] +
            " wheat · " +
            minutes[p.kind] +
            " min " +
            p.reason,
          b("Breed", "breed:" + p.id + ":" + p.mate, !!p.reason, true),
        ),
      )
      .join("") ||
      "<p>No available pairs. Check home assignments or wait for young animals to mature and parents to rest.</p>") +
    "<p>Babies grow up in 3 minutes. Parents rest for the same time. Two rare parents pass on their rare coat at barn level 8.</p>";
  return {
    title: "Animal nursery",
    tabs: [],
    html,
    foot:
      b("Animals", "animals") +
      b("Homes", "directory") +
      b("Build", "construct") +
      b("Plant wheat", "plant"),
  };
}
