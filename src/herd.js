import { gameNow } from "./clock.js";
import { calendar, waterAt, wildSite } from "./seasons.js";
import { paths, rank } from "./catalog.js";
import { area } from "./land.js";
import {
  yards,
  yardGates,
  accepts,
  homeSpace,
  animalZone,
  fencedArea,
} from "./pastures.js";
import { SIZE, center, owned, index, reserved, barn } from "./farm.js";
import { resource } from "./land.js";
import {
  animalName,
  species,
  applyFeed,
  maturity,
  identity,
} from "./livestock.js";

const starts = [
  [45, 48],
  [45, 50],
  [51, 45],
  [45, 47],
  [49, 44],
  [52, 50],
  [44, 48],
  [53, 45],
  [47, 46],
  [54, 46],
  [43, 48],
  [52, 44],
];
// Gather on both sides of the barn so animals needn't circle the crop beds.
const homes = [
  [46, 49],
  [46, 51],
  [52, 46],
  [45, 48],
  [50, 45],
  [51, 50],
  [46, 48],
  [53, 46],
  [46, 50],
  [52, 45],
  [45, 47],
  [51, 45],
];
const speeds = [53, 32, 40, 47, 46, 63, 35, 78, 65];
const tile = ([u, v]) => index(u, v);
const distance = (i, j) =>
  Math.abs((i % SIZE) - (j % SIZE)) +
  Math.abs(Math.floor(i / SIZE) - Math.floor(j / SIZE));
function open(game, i, now, a) {
  if (waterAt(i) || wildSite(game, i)) return false;
  if (a.returning && a.gates.includes(i)) return true;
  if (
    a.returning
      ? !a.zone.has(i) && yards(game).inside.has(i)
      : a.zone
        ? !a.zone.has(i)
        : yards(game).inside.has(i)
  )
    return false;
  if (!owned(game, i) || reserved(i) || i === game.mailbox) return false;
  const p = game.plots[i];
  return (
    paths.includes(p?.building) ||
    p?.gate === "open" ||
    (!p && resource(game, i, now) < 0)
  );
}
// Keep both ends of a moving animal's step reserved until its feet land.
const occupancy = new WeakMap();
function occupiedTiles(herd) {
  let used = occupancy.get(herd);
  if (!used) {
    used = new Set();
    occupancy.set(herd, used);
  }
  used.clear();
  for (const a of herd) {
    if (a.cell >= 0) used.add(a.cell);
    if (a.next != null) used.add(a.next);
  }
  return used;
}
function suitable(game, i, occupied, now, cartRow, a) {
  if (
    !open(game, i, now, a) ||
    occupied.has(i) ||
    (!a.zone && Math.floor(i / SIZE) === cartRow)
  )
    return false;
  if (a.zone) return true;
  const p = center(i);
  return !(
    Math.abs(p.x - barn.x) < 105 &&
    p.y < barn.y + 20 &&
    p.y > barn.y - (Math.abs(p.x - barn.x) < 45 ? 210 : 150)
  );
}
function nearest(game, wanted, occupied, now, cartRow, a) {
  if (a.zone) {
    for (const i of a.zone)
      if (suitable(game, i, occupied, now, cartRow, a)) return i;
    return -1;
  }
  const u = wanted % SIZE,
    v = Math.floor(wanted / SIZE);
  for (let r = 0; r < SIZE; r++) {
    for (let dx = -r; dx <= r; dx++) {
      const dy = r - Math.abs(dx);
      for (const y of [v + dy, v - dy]) {
        if (u + dx < 0 || u + dx >= SIZE || y < 0 || y >= SIZE) continue;
        const i = index(u + dx, y);
        if (suitable(game, i, occupied, now, cartRow, a)) return i;
      }
    }
  }
  return -1;
}
function choosePath(game, a, occupied, now, cartRow, rng) {
  // Shelters and feeders are solid. Stop at the first reachable neighbor.
  const approach =
    a.targetStation != null &&
    !paths.includes(game.plots[a.targetStation]?.building)
      ? 1
      : 0;
  const queue = [a.cell],
    parent = new Map([[a.cell, null]]);
  const home =
    a.targetStation ??
    (a.called && !a.zone
      ? (a.home ?? tile(homes[a.id % homes.length]))
      : (a.anchor ?? a.home ?? tile(starts[a.id % starts.length])));
  let best = a.cell,
    score = a.called ? -distance(a.cell, home) : -Infinity;
  if (a.returning) score = -Infinity;
  // Breadth-first paths keep grazing animals on connected pasture, even inside a pen.
  for (
    let k = 0;
    k < queue.length &&
    k <
      (a.returning ||
      (a.called && a.targetStation == null && a.home !== undefined)
        ? 1600
        : a.called
          ? 90
          : 45);
    k++
  ) {
    const cell = queue[k];
    if (a.called && !a.returning && score >= -approach) break;
    if (a.returning && a.zone.has(cell)) {
      best = cell;
      break;
    }
    if (!a.returning && k > 0 && !game.plots[cell]?.gate) {
      const fromHome = distance(cell, home);
      const outside = a.outing && !a.outing.has(cell);
      const value = a.called
        ? -fromHome
        : (outside ? 100 : 0) +
          rng() * 3 -
          Math.max(0, fromHome - 2) * 1.7 -
          Math.abs(distance(a.cell, cell) - 3) * 0.7;
      if (value > score) {
        score = value;
        best = cell;
      }
      if (a.called && fromHome <= approach) break;
    }
    for (const n of [cell - 1, cell + 1, cell - SIZE, cell + SIZE]) {
      if (
        parent.has(n) ||
        distance(cell, n) !== 1 ||
        !suitable(game, n, occupied, now, cartRow, a)
      )
        continue;
      parent.set(n, cell);
      queue.push(n);
    }
  }
  const path = [];
  for (let i = best; i !== a.cell; i = parent.get(i)) path.push(i);
  return path;
}
export function ringBell(herd) {
  for (const a of herd) {
    a.called = true;
    a.route = [];
    a.pause = 0;
    a.reaction = 1.6;
  }
}
export function react(herd, id) {
  const a = herd[id];
  if (a) {
    a.reaction = 2;
    a.route = [];
    a.pause = 2;
    a.action = "Happy";
  }
}
export function dropError(game, herd, id, i, cartRow, now = gameNow()) {
  if (
    !herd[id] ||
    !owned(game, i) ||
    reserved(i) ||
    i === game.mailbox ||
    waterAt(i) ||
    wildSite(game, i) ||
    resource(game, i, now) >= 0 ||
    game.plots[i] ||
    game.clearing?.[i]
  )
    return "Choose empty grass inside your farm";
  if (Math.floor(i / SIZE) === cartRow && !fencedArea(game, i))
    return "Leave the merchant lane clear";
  if (
    herd.some(
      (other) => other.id !== id && (other.cell === i || other.next === i),
    )
  )
    return "Another animal needs that space";
  if (yards(game).inside.has(i)) {
    let full = false;
    for (const [home, zone] of yards(game).homes)
      if (
        zone?.has(i) &&
        accepts(game.plots[home].building, game.animals[id].kind)
      ) {
        if (game.animals[id].home === home || homeSpace(game, home) > 0)
          return "";
        full = true;
      }
    if (full) return "Home full · Upgrade it or build another";
    return game.animals[id].kind === 0
      ? "Chickens need a coop in this yard"
      : "Choose a compatible fenced home for this species";
  }
  return "";
}
export function moveAnimal(game, herd, id, i, cartRow, now = gameNow()) {
  const error = dropError(game, herd, id, i, cartRow, now);
  if (error) return error;
  const animal = game.animals[id],
    a = herd[id];
  delete animal.home;
  delete animal.pasture;
  for (const [home, zone] of yards(game).homes) {
    if (
      zone?.has(i) &&
      accepts(game.plots[home].building, animal.kind) &&
      homeSpace(game, home) > 0
    ) {
      animal.home = home;
      break;
    }
  }
  if (animal.home === undefined) animal.pasture = i;
  animal.lastCell = i;
  Object.assign(a, center(i), {
    home: animal.home,
    cell: i,
    next: null,
    route: [],
    zone: animalZone(game, animal),
    gates: [],
    returning: false,
    called: false,
    targetStation: null,
    settle: 0,
    dip: 0,
    pause: 2,
    reaction: 1.6,
    action: "Happy",
    retry: 0,
  });
  if (a.zone) a.gates = yardGates(game, animal.home ?? i);
  return "";
}
import { piped } from "./grid.js";
export function stepHerd(
  game,
  herd,
  dt,
  now,
  cartRow,
  rng = Math.random,
  heldId,
) {
  while (herd.length < game.animals.length) {
    const id = herd.length,
      kind = game.animals[id].kind;
    herd.push({
      id,
      kind,
      cell: -1,
      next: null,
      route: [],
      pause: id * 0.28,
      action: "Looking around",
      reaction: 0,
      dip: 0,
      settle: 0,
      called: false,
      distance: 0,
      face: id % 2 ? 1 : -1,
      retry: 0,
    });
  }
  const layout = yards(game);
  const night = calendar(game, now).night;
  const occupied = occupiedTiles(herd);
  let searches = 0;
  for (const a of herd) {
    if (a.id === heldId) continue;
    const data = game.animals[a.id];
    const home = data.home;
    const zone = animalZone(game, data);
    a.anchor = data.pasture;
    // Young animals graze around a parent.
    if (data.parents && a.next === null && data.born + maturity > now) {
      const parent = herd.find(
        (b) => b.cell >= 0 && data.parents.includes(identity(game, b.id)),
      );
      if (parent) a.anchor = parent.cell;
    }
    a.coat = data.coat;
    a.rare = data.rare;
    a.outing = layout.outings.get(home);
    if (a.home !== home || a.zone !== zone) {
      a.gates = zone ? yardGates(game, home ?? data.pasture) : [];
      a.returning = !!(
        zone &&
        a.home === home &&
        a.cell >= 0 &&
        !zone.has(a.cell) &&
        a.gates.length
      );
      if (a.returning) a.called = true;
      a.targetStation = null;
      a.home = home;
      a.zone = zone;
      a.retry = 0;
      a.route = [];
      a.pause = 0;
    }
    if (night !== a.night) {
      if (night) {
        a.called = true;
        a.pause = 0;
        a.route = [];
        a.targetStation = null;
      }
      if (!night && a.night) a.pause = 0;
      a.night = night;
    }
    if (a.returning && a.zone.has(a.cell)) {
      a.returning = false;
      a.called = false;
      a.route = [];
    }
    a.reaction = Math.max(0, a.reaction - dt);
    const eating = [
      "Grazing",
      "Pecking",
      "Drinking",
      "Eating",
      "Rooting",
      "Nibbling",
      "Browsing",
      "Preening",
    ].includes(a.action);
    a.dip = Math.max(
      0,
      Math.min(1, a.dip + (eating && a.pause > 0.4 ? dt * 3 : -dt * 4)),
    );
    a.settle = Math.max(
      0,
      Math.min(
        1,
        a.settle +
          (["Resting", "Sleeping"].includes(a.action) && a.pause > 0.5
            ? dt * 2
            : -dt * 3),
      ),
    );
    if (a.cell === -1 && a.retry > now) continue;
    if (
      !open(game, a.cell, now, a) ||
      (!a.zone && Math.floor(a.cell / SIZE) === cartRow)
    ) {
      if (searches >= 12 && herd.length > 16) {
        a.cell = -1;
        continue;
      }
      searches++;
      occupied.delete(a.cell);
      occupied.delete(a.next);
      a.cell = nearest(
        game,
        a.home ?? data.pasture ?? tile(starts[a.id % starts.length]),
        occupied,
        now,
        cartRow,
        a,
      );
      a.next = null;
      a.route = [];
      if (a.cell < 0) {
        a.retry = now + 2000;
        a.action = a.zone ? "Needs grass" : "In the barn";
        continue;
      }
      occupied.add(a.cell);
      Object.assign(a, center(a.cell));
      // Give the rest of this pen a chance to spawn before reserving a second tile.
      if (a.zone) continue;
    }
    if (
      a.next !== null &&
      (!open(game, a.next, now, a) ||
        (!a.zone && Math.floor(a.next / SIZE) === cartRow))
    ) {
      a.next = null;
      a.route = [];
      Object.assign(a, center(a.cell));
    }
    if (a.next === null) {
      if (a.pause > 0) {
        a.pause -= dt;
        continue;
      }
      if (night && !a.called) {
        a.action = "Sleeping";
        a.pause = 2;
        continue;
      }
      if (!a.called && !a.route.length && !night && now >= (a.nextVisit || 0)) {
        a.nextVisit = now + 7000 + (a.id % 9) * 390;
        for (const n of area(a.cell, 6)) {
          const p = game.plots[n];
          if (
            !p ||
            p.until ||
            distance(n, a.cell) > rank(p) + 3 ||
            (a.zone && !a.zone.has(n))
          )
            continue;
          if (a.kind === 7) {
            if (
              (p.building >= 33 &&
                p.building <= 38 &&
                p.fruit > now &&
                !p.pollinated) ||
              p.building === 26
            ) {
              a.targetStation = n;
              a.called = true;
              break;
            }
            continue;
          }
          if (
            (p.building === 6 && p.feed && !(data.treated > now)) ||
            (p.building === 7 &&
              piped(game, n) &&
              a.kind &&
              !(data.drank > now))
          ) {
            a.targetStation = n;
            a.called = true;
            break;
          }
        }
      }
      if (!a.route.length && herd.length > 16 && searches >= 10) {
        a.pause = 0.04 + (a.id % 9) * 0.015;
        continue;
      }
      if (!a.route.length) searches++;
      if (a.kind === 8 && !a.called && !a.route.length) {
        for (const n of area(a.cell, 3)) {
          if (
            paths.includes(game.plots[n]?.building) &&
            n !== a.cell &&
            (!a.zone || a.zone.has(n)) &&
            !occupied.has(n)
          ) {
            a.targetStation = n;
            a.called = true;
            break;
          }
        }
      }
      if (!a.route.length)
        a.route = choosePath(game, a, occupied, now, cartRow, rng);
      const next = a.route.pop();
      if (next === undefined && a.called) {
        a.called = false;
        a.pause = 4;
        a.action = night ? "Sleeping" : "Happy";
        if (a.returning) {
          a.returning = false;
          a.cell = -1;
          a.retry = 0;
          continue;
        }
        const station = game.plots[a.targetStation];
        if (
          station &&
          !station.until &&
          distance(a.cell, a.targetStation) === 1
        ) {
          if (a.kind === 7) {
            a.action = "Pollinating";
            if (station.fruit > now) station.pollinated = true;
          } else if (station.building === 7 && piped(game, a.targetStation)) {
            data.drank = now + 180000;
            a.action = "Drinking";
          }
          if (a.kind !== 7 && station.building === 6 && station.feed) {
            if (data.trait !== 2) station.feed--;
            applyFeed(data, now);
            a.action = "Eating";
          }
          a.face = center(a.targetStation).x > a.x ? 1 : -1;
          game.valley.dirty = true;
        }
        a.targetStation = null;
        continue;
      }
      if (
        next === undefined ||
        !suitable(game, next, occupied, now, cartRow, a)
      ) {
        a.pause = 0.45;
        a.action = "Looking around";
        a.route = [];
        continue;
      }
      occupied.add(next);
      a.next = next;
      a.hauling = a.kind === 8 && paths.includes(game.plots[next]?.building);
      a.face = center(next).x > a.x ? 1 : -1;
      a.action = a.hauling
        ? "Hauling"
        : a.kind === 5
          ? "Hopping"
          : a.kind === 7
            ? "Flying"
            : a.targetStation
              ? "Foraging"
              : a.called
                ? "Coming home"
                : "Walking";
    }
    const destination = center(a.next);
    const dx = destination.x - a.x,
      dy = destination.y - a.y;
    const remaining = Math.hypot(dx, dy);
    const travel = Math.min(
      remaining,
      dt * speeds[a.kind] * (a.called ? 1.7 : 1),
    );
    a.distance += travel;
    if (remaining > travel) {
      a.x += (dx * travel) / remaining;
      a.y += (dy * travel) / remaining;
    } else {
      a.x = destination.x;
      a.y = destination.y;
      occupied.delete(a.cell);
      a.cell = a.next;
      a.next = null;
      if (a.hauling && !(data.born + maturity > now))
        game.valley.cartUntil = now + 30000;
      if (!a.route.length && !a.called) {
        a.pause = 1.8 + rng() * 3.2;
        a.action =
          a.kind === 0
            ? rng() < 0.18
              ? "Dust bathing"
              : "Pecking"
            : a.kind === 3
              ? a.home !== undefined && distance(a.cell, a.home) < 3
                ? "Swimming"
                : "Preening"
              : a.kind === 4
                ? "Browsing"
                : a.kind === 5
                  ? "Nibbling"
                  : a.kind === 6
                    ? "Rooting"
                    : a.kind === 7
                      ? "Hovering"
                      : rng() < 0.8
                        ? "Grazing"
                        : "Resting";
        if (a.kind === 6) data.dug = true;
        if (a.kind === 4 && rng() < 0.4) a.action = "Climbing";
        if (a.kind === 5 && rng() < 0.4) a.action = "Burrowing";
      }
    }
  }
}
export function onProductBadge(a, point) {
  return (
    !(a.reaction > 0) &&
    Math.hypot(
      a.x - point.x,
      a.y - point.y - [44, 65, 52, 47, 55, 46, 45, 50, 69][a.kind],
    ) <= 14
  );
}
export function animalAt(herd, point, game, now) {
  let hit = null;
  for (const a of herd) {
    if (a.cell < 0) continue;
    const height = [33, 56, 44, 41, 49, 39, 37, 43, 64][a.kind];
    const above = a.y - point.y;
    if (
      above >= -5 &&
      above < height + (game.animals[a.id].ready <= now ? 25 : 0) &&
      Math.abs(a.x - point.x) < [21, 39, 29, 24, 30, 19, 27, 20, 39][a.kind] &&
      (!hit || hit.y < a.y)
    )
      hit = a;
  }
  return hit;
}
export function describeAnimal(game, a, now = gameNow()) {
  const data = game.animals[a.id];
  const spec = species[data.kind];
  return (
    animalName(a.id, game) +
    " · " +
    a.action +
    " · " +
    (now >= data.ready
      ? spec.action
      : spec.product + " in " + Math.ceil((data.ready - now) / 1000) + "s")
  );
}
