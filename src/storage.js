import { browserMode, browserStore } from "./browserstore.js";
import { fresh, migrateSave, valid } from "./farm.js";
import { gameNow } from "./clock.js";
import { buildingFarm, tourFarm, supplyFarm, utilityFarm } from "./tour.js";
import { partsOf, changesSince, unpack } from "./snapshots.js";

export const SAVE_INTERVAL = 15000;
async function localRequest(id, packet, slot = "current", closing = false) {
  const headers = { "X-Farm-Id": id };
  let options = { headers, signal: AbortSignal.timeout(8000) };
  if (packet) {
    headers["Content-Type"] = "application/json";
    const body = JSON.stringify(packet);
    options = {
      ...options,
      method: "POST",
      body,
      keepalive: closing && body.length < 60000,
    };
  }
  const response = await fetch("/farm?slot=" + slot, options);
  if (!response.ok)
    throw Error(
      response.status === 409
        ? "Farm changed in another tab. Reload to protect your progress."
        : "Farm storage unavailable.",
    );
  return response.json();
}

function importLegacy(key, preview) {
  let raw = localStorage.getItem(key);
  if (!preview)
    for (let v = 5; !raw && v > 0; v--)
      raw = localStorage.getItem("new-rise.homestead." + v);
  const game = raw
    ? migrateSave(JSON.parse(raw))
    : preview
      ? key === "new-rise.buildings.1"
        ? buildingFarm()
        : key === "new-rise.utilities.1"
          ? utilityFarm()
          : key === "new-rise.supply.1"
            ? supplyFarm()
            : tourFarm()
      : fresh();
  if (!valid(game))
    throw Error(
      "The existing browser save could not be read. It has been left untouched.",
    );
  const clock = game.valley.workerTime ?? gameNow();
  delete game.valley.workerTime;
  return { game, herd: [], clock };
}

export async function openFarm(key, preview) {
  const owner = key + (browserMode ? ".browser" : ".sqlite");
  const id = localStorage.getItem(owner) ?? crypto.randomUUID();
  const journal = owner + (browserMode ? "." + id : "") + ".pending";
  const request = browserMode ? await browserStore(id) : localRequest;
  localStorage.setItem(owner, id);
  let current = await request(id);
  // On a fast close the POST may or may not have reached SQLite. Tokens make
  // resending the pending change set safe, including a close during autosave.
  const pending = localStorage.getItem(journal);
  if (pending) {
    const packets = JSON.parse(pending);
    const done = packets.findIndex((p) => p.token === current?.token);
    for (const p of packets.slice(done + 1)) await request(id, p);
    current = await request(id);
    localStorage.removeItem(journal);
  }
  if (!current && localStorage.getItem(owner + ".ready"))
    throw Error(
      browserMode
        ? "Browser save missing. Check site storage."
        : "Database missing. Check the server data folder.",
    );
  let restored, source;
  if (current) {
    for (const slot of ["current", "previous", "backup"]) {
      const snapshot =
        slot === "current" ? current : await request(id, null, slot);
      if (!snapshot) continue;
      try {
        restored = unpack(snapshot.parts);
        source = slot;
        break;
      } catch {
        /* Try the preceding committed revision. */
      }
    }
    if (!restored)
      throw Error(
        "No valid database checkpoint found. Saves have not been changed.",
      );
  } else restored = importLegacy(key, preview);
  const { game, herd } = restored;
  let baseline = current?.parts ?? {},
    head = current?.token ?? null;
  let buffer = [],
    sending = null;
  function stage() {
    const next = partsOf(game, herd, gameNow());
    // While a write is unconfirmed, replace only the waiting batch. The
    // original batch stays immutable so retries can reuse its token.
    if (buffer.length === 2) buffer.pop();
    const first = buffer[0];
    const changes = changesSince(first?.snapshot ?? baseline, next);
    if (!changes.length) return;
    const packet = {
      base: first?.token ?? head,
      token: crypto.randomUUID(),
      changes,
    };
    Object.defineProperty(packet, "snapshot", { value: next });
    buffer.push(packet);
  }
  function persist() {
    if (buffer.length) localStorage.setItem(journal, JSON.stringify(buffer));
    else localStorage.removeItem(journal);
  }
  async function drain(closing) {
    while (buffer.length) {
      const first = buffer[0];
      await request(id, first, "current", closing);
      baseline = first.snapshot;
      head = first.token;
      buffer.shift();
      if (localStorage.getItem(journal)) persist();
    }
    if (!localStorage.getItem(owner + ".ready"))
      localStorage.setItem(owner + ".ready", "1");
  }
  function flush(closing = false) {
    stage();
    if (closing)
      try {
        persist();
      } catch {
        /* The keepalive request can still succeed. */
      }
    if (!buffer.length) return Promise.resolve();
    if (!sending)
      sending = drain(closing)
        .catch((error) => {
          try {
            persist();
          } catch {
            /* Keep the in-memory queue for retry. */
          }
          throw error;
        })
        .finally(() => {
          sending = null;
        });
    return sending;
  }
  return {
    ...restored,
    async replaceFarm(parts) {
      if (!browserMode || preview) throw Error("Import unavailable");
      // Switch profiles only after the imported snapshot has committed. A
      // pagehide save from this session stays with the outgoing profile.
      const nextId = crypto.randomUUID();
      const next = await browserStore(nextId);
      await next(nextId, {
        base: null,
        token: crypto.randomUUID(),
        changes: Object.entries(parts),
      });
      localStorage.setItem(owner, nextId);
    },
    source,
    flush,
    initial: !current || source !== "current",
  };
}
