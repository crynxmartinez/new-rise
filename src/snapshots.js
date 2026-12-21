import { migrateFarmData, migrateOrchard, valid, SIZE } from "./farm.js";
import { animalZone, yardGates } from "./pastures.js";

const chunkSize = 128;
export function partsOf(game, herd, clock) {
  const { plots, valley, ...core } = game;
  const { workers, ...town } = valley;
  const parts = {
    clock: String(clock),
    farm: JSON.stringify(core),
    valley: JSON.stringify(town),
    herd: JSON.stringify(herd, (k, v) =>
      ["gates", "zone", "outing"].includes(k) ? undefined : v,
    ),
  };
  for (let i = 0; i < plots.length; i++) {
    if (plots[i]) parts["plot:" + i] = JSON.stringify(plots[i]);
  }
  for (const [k, w] of Object.entries(workers)) {
    const { queue, ...rest } = w;
    parts["hand:" + k] = JSON.stringify(rest);
    // Index from the tail so finishing a job leaves the other chunks intact.
    for (let end = queue.length, n = 0; end > 0; end -= chunkSize, n++) {
      parts["queue:" + k + ":" + n] = JSON.stringify(
        queue.slice(Math.max(0, end - chunkSize), end),
      );
    }
  }
  return parts;
}
export function changesSince(before, after) {
  const changes = [];
  for (const k in after)
    if (before[k] !== after[k]) changes.push([k, after[k]]);
  for (const k in before) if (!Object.hasOwn(after, k)) changes.push([k, null]);
  return changes;
}
export function unpack(parts) {
  const clock = Number(parts.clock);
  let game = JSON.parse(parts.farm);
  game.valley = JSON.parse(parts.valley);
  game.plots = Array(SIZE * SIZE).fill(null);
  game.valley.workers = {};
  for (const k in parts) {
    if (k.startsWith("plot:"))
      game.plots[Number(k.slice(5))] = JSON.parse(parts[k]);
    if (k.startsWith("hand:")) {
      const id = k.slice(5),
        chunks = [];
      for (let n = 0; Object.hasOwn(parts, "queue:" + id + ":" + n); n++)
        chunks.push(JSON.parse(parts["queue:" + id + ":" + n]));
      game.valley.workers[id] = {
        ...JSON.parse(parts[k]),
        queue: chunks.reverse().flat(),
      };
    }
  }
  game = migrateFarmData(migrateOrchard(game));
  if (!Number.isSafeInteger(clock) || clock < 0 || !valid(game))
    throw Error("Invalid farm");
  const herd = JSON.parse(parts.herd || "[]");
  if (!Array.isArray(herd) || herd.length > game.animals.length)
    throw Error("Invalid herd");
  for (const [id, a] of herd.entries()) {
    if (
      a.id !== id ||
      !Array.isArray(a.route) ||
      !Number.isInteger(a.cell) ||
      a.cell < -1 ||
      a.cell >= game.plots.length
    )
      throw Error("Invalid animal");
    a.zone = animalZone(game, game.animals[id]);
    a.gates = a.zone
      ? yardGates(game, game.animals[id].home ?? game.animals[id].pasture)
      : [];
    if (!a.zone) a.returning = false;
  }
  return { game, herd, clock };
}
