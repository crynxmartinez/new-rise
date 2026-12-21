import { tourFarm } from "../src/tour.js";
import { valid, canPlace, index } from "../src/farm.js";
import { hire, command } from "../src/valley.js";
import { resource } from "../src/land.js";
import { pause } from "../src/routines.js";

export function busyFarm(t) {
  const s = tourFarm();
  s.merchant.start = t;
  for (const key of Object.keys(s.regrowth)) s.regrowth[key] = t + 86400000;
  for (const p of s.plots) {
    if (p?.queue) delete p.queue;
    if (p?.listing) delete p.listing;
    if (p?.planted) p.planted = t - 90000;
  }
  s.valley.workerTime = t;
  s.coins = 100000;
  s.materials = [1000, 1000];
  for (let k = 6; k < 10; k++) {
    const home = index(42 + k, 40);
    s.plots[home] = { building: 27 };
    hire(s, k, home);
  }
  for (const w of Object.values(s.valley.workers)) {
    pause(w);
    w.queue = [];
  }
  let rock = 0,
    tree = 0,
    field = 0,
    roads = 0;
  for (let i = 0; i < 10000; i++) {
    const n = resource(s, i, t);
    if (n === 0 && tree < 200) command(s, tree++ % 2 === 0 ? 1 : 6, "Chop", i);
    if (n === 1 && rock < 200) command(s, rock++ % 2 === 0 ? 2 : 7, "Mine", i);
    if (
      !canPlace(s, i, t) ||
      i === s.mailbox ||
      (i % 100 > 37 && i % 100 < 62 && i >= 3800 && i < 6200)
    )
      continue;
    if (roads < 200) {
      command(s, roads++ % 2 === 0 ? 4 : 9, "Plow", i);
      continue;
    }
    s.plots[i] = { id: 1, planted: t - 90000 };
    command(s, field++ % 2 === 0 ? 0 : 5, "Harvest", i);
  }
  s.animals.forEach((animal, i) => {
    animal.ready = t;
    animal.lastCell = index(45, 48);
    command(s, i % 2 === 0 ? 3 : 8, "Collect", animal.lastCell, i);
  });
  if (
    !valid(s) ||
    Object.keys(s.valley.workers).length !== 10 ||
    Object.values(s.valley.workers).some((w) => !w.queue.length)
  )
    throw Error("Invalid stress case");
  return s;
}
