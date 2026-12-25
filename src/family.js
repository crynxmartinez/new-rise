import { pay } from "./ledger.js";
import { room } from "./reserves.js";
import {
  animalName,
  species,
  identity,
  traits,
  traitInfo,
  coats,
  maturity,
} from "./livestock.js";
import { gameNow } from "./clock.js";

export function relatives(s, i, j) {
  const a = s.animals[i],
    b = s.animals[j];
  return (
    i === j ||
    a.parents?.includes(identity(s, j)) ||
    b.parents?.includes(identity(s, i)) ||
    !!a.parents?.some((parent) => b.parents?.includes(parent))
  );
}
export function offspring(s, i, j, rng = Math.random) {
  const a = s.animals[i],
    b = s.animals[j];
  const rare =
    s.level >= 8 &&
    ((a.rare && b.rare) || rng() < (a.rare || b.rare ? 0.25 : 0.04));
  const coat = (rng() < 0.5 ? a : b).coat || 0;
  const parent = (rng() < 0.5 ? a : b).trait || 0;
  const trait = rare
    ? 5
    : rng() < 0.7
      ? parent
      : [1, 2, 3, 4, 6][Math.floor(rng() * 5)];
  return { rare: !!rare, coat, trait };
}
export function describeGenes(a) {
  return (
    (a.rare ? "Golden" : coats[a.coat || 0]) + " · " + traits[a.trait || 0]
  );
}
export function pairingInfo(s, i, j) {
  const a = s.animals[i],
    b = s.animals[j];
  const chance =
    s.level < 8 ? 0 : a.rare && b.rare ? 100 : a.rare || b.rare ? 25 : 4;
  return (
    "Coat 50% from each parent · Rare " +
    chance +
    "% · Trait 70% inherited, 30% random"
  );
}
export function rehomeBlock(s, id, now) {
  const a = s.animals[id];
  if (!a || id < 5) return "Founding animals stay on the farm.";
  if (a.favorite) return "Remove the favorite star first.";
  if (a.born + maturity > now || a.restUntil > now)
    return "Wait for adulthood and rest.";
  if (a.nest || s.animals.some((x) => x.nest?.mate === id))
    return "A baby is on the way.";
  if (
    Object.values(s.valley.workers).some((w) =>
      w.queue.some(
        (j) =>
          ["Breed", "Welcome", "Feed", "Collect"].includes(j.action) &&
          (j.choice === id || j.mate === id),
      ),
    )
  )
    return "Finish assigned care first.";
  if (room(s, 2) < priceFor(a)) return "Make room for gold or build a bank.";
  return "";
}
export const priceFor = (a) => Math.floor(species[a.kind].cost * 0.4);
export function rehome(state, id, now = gameNow()) {
  const s = state.game;
  if (rehomeBlock(s, id, now) || state.carry === id) return false;
  const a = s.animals[id];

  s.nextAnimal ??= s.animals.length;
  // Runtime slots are dense for pathfinding. Pedigrees keep immutable IDs.
  s.animals.forEach((x, n) => {
    x.uid ??= n;
    if (n > id) x.nickname ??= animalName(n, s);
    if (x.nest?.mate > id) x.nest.mate--;
  });
  const book = (s.familyBook ??= {});
  book[a.uid] = { name: animalName(id, s), kind: a.kind, parents: a.parents };
  for (const w of Object.values(s.valley.workers)) {
    for (const j of w.queue)
      if (["Feed", "Collect", "Breed", "Welcome"].includes(j.action)) {
        if (j.choice > id) j.choice--;
        if (j.mate > id) j.mate--;
      }
    w.queue = w.queue.slice();
  }
  s.animals.splice(id, 1);
  state.herd.splice(id, 1);
  state.herd.forEach((x, n) => (x.id = n));
  if (state.carry > id) state.carry--;
  pay(s, priceFor(a), "Rehoming");
  return true;
}

export function familyPage(s, id, b, line) {
  const a = s.animals[id],
    uid = identity(s, id);
  const relative = (key) => {
    const n = s.animals.findIndex((_, k) => identity(s, k) === key);
    if (n >= 0)
      return line(
        "pet" + (5 + s.animals[n].kind),
        animalName(n, s),
        describeGenes(s.animals[n]),
        b("View", "family:" + n),
      );
    const past = s.familyBook?.[key];
    return line("", past?.name || "Unknown", "Rehomed");
  };
  const children = s.animals.flatMap((x, n) =>
    x.parents?.includes(uid) ? [identity(s, n)] : [],
  );
  for (const [key, p] of Object.entries(s.familyBook || {}))
    if (p.parents?.includes(uid)) children.push(+key);
  const reason = rehomeBlock(s, id, gameNow());
  return {
    title: "Family · " + animalName(id, s),
    tabs: [],
    html:
      line(
        "pet" + (5 + a.kind),
        describeGenes(a),
        traitInfo[a.trait || 0],
        b(a.favorite ? "★ Favorite" : "☆ Favorite", "starPet:" + id),
      ) +
      "<p>Favorites are excluded from automatic pairing and rehoming.</p><h2>Parents</h2>" +
      ((a.parents && [...new Set(a.parents)].map(relative).join("")) ||
        "<p>Unknown ancestry</p>") +
      "<h2>Offspring</h2>" +
      (children.map(relative).join("") || "<p>None yet</p>") +
      "<p>" +
      (reason ||
        "Rehoming is permanent. This animal will go to a neighboring farm.") +
      "</p>",
    foot:
      b("My animals", "animals") +
      b("Breed", "nursery") +
      b("Rename", "renamePet:" + id) +
      b("Rehome · " + priceFor(a) + " gold", "rehome:" + id, !!reason),
  };
}
