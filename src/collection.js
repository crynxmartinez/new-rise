import { crops } from "./farm.js";
import { products, professions, hireLevel, workerType } from "./catalog.js";
import { species, coats } from "./livestock.js";
import { credit } from "./reserves.js";
import { festivals, ribbonsOf } from "./festival.js";
import { milestones } from "./milestones.js";

const barnSteps = [
  [milestones.shed, "Side shed"],
  [milestones.silo, "Grain silo"],
  [milestones.wing, "Second wing"],
  [milestones.grand, "Grand barn"],
];
// Entry keys are permanent save keys: page initial, then the catalog index.
const buildAlbums = () => [
  {
    id: "animals",
    title: "Animals",
    reward: 600,
    entries: species.map((a, i) => ({
      key: "a" + i,
      name: a.name,
      icon: "pet" + (i + 5),
      hint: "Raise one · Barn " + a.level,
    })),
  },
  {
    id: "coats",
    title: "Coats",
    reward: 500,
    entries: [...coats.slice(1), "Golden"].map((name, i) => ({
      key: "c" + (i + 1),
      name,
      icon: "pet2",
      hint: "Breed or buy an animal with this coat",
    })),
  },
  {
    id: "crops",
    title: "Crops",
    reward: 900,
    entries: crops.map((c, i) => ({
      key: "p" + i,
      name: c.name,
      icon: "seeds" + i,
      hint: "Harvest one · Barn " + c.level,
    })),
  },
  {
    id: "goods",
    title: "Artisan goods",
    reward: 1200,
    entries: products.map((p, i) => ({
      key: "g" + i,
      name: p.name,
      icon: "stock" + i,
      hint: "Make or gather one",
    })),
  },
  {
    id: "people",
    title: "Farmhands",
    reward: 500,
    entries: professions.map((p, i) => ({
      key: "w" + i,
      name: p.name,
      icon: "worker" + i,
      hint: "Hire one · Barn " + hireLevel(i),
    })),
  },
  {
    id: "landmarks",
    title: "Barn and festivals",
    reward: 1500,
    entries: [
      ...barnSteps.map(([level, name]) => ({
        key: "b" + level,
        name,
        icon: "barn",
        hint: "Reach barn level " + level,
      })),
      ...festivals.map((f, i) => ({
        key: "f" + i,
        name: f.name,
        icon: "mail",
        hint: "Win a prize there",
      })),
    ],
  },
];
// Built on first use. The catalogs import the save validator, which needs
// these pages, so they may not exist yet while modules load.
let pages, known;
export const albums = () => (pages ??= buildAlbums());
const isKnown = (key) =>
  (known ??= new Set(albums().flatMap((a) => a.entries.map((e) => e.key)))).has(
    key,
  );
const golden = () => "c" + coats.length;

// Only things the farm can show right now count. Nothing is guessed.
function evidence(s) {
  const keys = new Set();
  const bag = (prefix, amounts) =>
    amounts?.forEach((n, i) => n > 0 && keys.add(prefix + i));
  for (const a of s.animals) {
    keys.add("a" + a.kind);
    if (a.coat) keys.add("c" + a.coat);
    if (a.rare) keys.add(golden());
  }
  bag("p", s.produce);
  bag("g", s.valley.stock);
  for (const [id, w] of Object.entries(s.valley.workers)) {
    keys.add("w" + workerType(id, w));
    bag("p", w.cargo);
  }
  for (const [level] of barnSteps) if (s.level >= level) keys.add("b" + level);
  ribbonsOf(s).forEach((row, i) => row.some(Boolean) && keys.add("f" + i));
  return keys;
}
const albumOf = (s) => s.valley.album ?? { seen: [], claimed: [] };
// Returns true only when a new entry was added, so callers save rarely.
export function recordAlbum(s) {
  const { seen, claimed } = albumOf(s),
    had = new Set(seen);
  const added = [...evidence(s)].filter((k) => isKnown(k) && !had.has(k));
  if (!added.length) return false;
  s.valley.album = { seen: [...seen, ...added], claimed };
  return true;
}
export function albumProgress(s) {
  const { seen, claimed } = albumOf(s),
    had = new Set(seen);
  return albums().map((a) => {
    const found = a.entries.filter((e) => had.has(e.key)).length;
    return {
      ...a,
      had,
      found,
      claimed: claimed.includes(a.id),
      ready: found === a.entries.length && !claimed.includes(a.id),
    };
  });
}
export function claimAlbum(s, id) {
  const page = albumProgress(s).find((a) => a.id === id);
  if (!page?.ready) return 0;
  const { seen, claimed } = albumOf(s);
  s.valley.album = { seen, claimed: [...claimed, id] };
  credit(s, 2, page.reward, "Collection rewards");
  return page.reward;
}
const unique = (list, ok) =>
  Array.isArray(list) && new Set(list).size === list.length && list.every(ok);
export const validAlbum = (a) =>
  a === undefined ||
  (!!a &&
    unique(a.seen, isKnown) &&
    unique(a.claimed, (id) => albums().some((page) => page.id === id)));

export function collectionPage(s, b, portrait) {
  const pages = albumProgress(s);
  const total = pages.reduce((n, a) => n + a.entries.length, 0),
    found = pages.reduce((n, a) => n + a.found, 0);
  return {
    title: "Collection",
    html:
      `<section class="chapter"><div><small>Everything your farm has raised, grown and made</small><h2>Farm album</h2></div><b>${found} / ${total}</b><progress aria-label="Collection progress" value="${found}" max="${total}"></progress></section>` +
      pages
        .map(
          (a) =>
            `<section class="album"><header><h2>${a.title}</h2><span>${a.found} / ${a.entries.length}</span>` +
            (a.claimed
              ? "<b>★ Complete</b>"
              : a.ready
                ? b(
                    "Claim " + a.reward + " gold",
                    "claimAlbum:" + a.id,
                    false,
                    true,
                  )
                : `<small>${a.reward} gold when complete</small>`) +
            '</header><div class="album-grid">' +
            a.entries
              .map((e) => {
                const has = a.had.has(e.key);
                return `<figure class="${has ? "found" : "missing"}" title="${has ? e.name : e.hint}">${portrait(e.icon)}<figcaption>${has ? e.name : "?"}<small>${has ? "" : e.hint}</small></figcaption></figure>`;
              })
              .join("") +
            "</div></section>",
        )
        .join(""),
    foot: b("Festival", "festival") + b("Quests", "quests", false, true),
  };
}
