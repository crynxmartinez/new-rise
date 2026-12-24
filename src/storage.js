import { randomId } from "./randomid.js";
import { browserMode, browserStore } from "./browserstore.js";
import { fresh, migrateSave, valid } from "./farm.js";
import { gameNow } from "./clock.js";
import { partsOf, changesSince, unpack } from "./snapshots.js";

export const SAVE_INTERVAL = 15000;
// Retrying cannot fix these. The player needs an import or a new farm.
const lost = (message) => Object.assign(Error(message), { recoverable: true });
const ownerKey = (key) => key + (browserMode ? ".browser" : ".sqlite");
const journalKey = (owner, id) =>
  owner + (browserMode ? "." + id : "") + ".pending";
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
    throw Object.assign(
      Error(
        response.status === 409
          ? "Farm changed in another tab. Reload to protect your progress."
          : "Farm storage unavailable.",
      ),
      { rejected: response.status === 409 || response.status === 400 },
    );
  return response.json();
}

function readLegacy(raw) {
  try {
    const game = migrateSave(JSON.parse(raw));
    if (valid(game)) return game;
  } catch {
    /* Reported below. The original text stays in localStorage. */
  }
  throw lost(
    "The existing browser save could not be read. It has been left untouched.",
  );
}
async function importLegacy(key, preview) {
  let raw = localStorage.getItem(key);
  if (!preview)
    for (let v = 5; !raw && v > 0; v--)
      raw = localStorage.getItem("new-rise.homestead." + v);
  let game;
  if (raw) game = readLegacy(raw);
  else if (!preview) game = fresh();
  else if (key === "new-rise.works.1")
    game = (await import("./worksfarm.js")).worksFarm();
  else {
    const demo = await import("./tour.js");
    game = (
      key === "new-rise.buildings.1"
        ? demo.buildingFarm
        : key === "new-rise.utilities.1"
          ? demo.utilityFarm
          : key === "new-rise.supply.1"
            ? demo.supplyFarm
            : demo.tourFarm
    )();
  }
  const clock = game.valley.workerTime ?? gameNow();
  delete game.valley.workerTime;
  return { game, herd: [], clock };
}

// Commit a complete farm under a new id before switching to it. The previous
// farm stays in storage, and a late save from this session stays with it.
export async function replaceFarm(key, parts) {
  const owner = ownerKey(key),
    nextId = randomId();
  const request = browserMode ? await browserStore(nextId) : localRequest;
  await request(nextId, {
    base: null,
    token: randomId(),
    changes: Object.entries(parts),
  });
  // The local journal is shared by owner, so it must not follow the new farm.
  if (!browserMode) setAside(owner, journalKey(owner, nextId));
  // Remember where the old farm lives in case its storage comes back.
  const previous = localStorage.getItem(owner);
  if (previous) localStorage.setItem(owner + ".previousId", previous);
  localStorage.setItem(owner, nextId);
}
export async function startOver(key, preview) {
  const { game, clock } = preview
    ? await importLegacy(key, true)
    : { game: fresh(), clock: gameNow() };
  return replaceFarm(key, partsOf(game, [], clock));
}

function setAside(owner, journal) {
  const text = localStorage.getItem(journal);
  if (text === null) return;
  // Free the original first. Both copies may not fit in the storage quota.
  localStorage.removeItem(journal);
  try {
    localStorage.setItem(owner + ".rejected", text);
  } catch {
    /* The committed farm matters more than this diagnostic copy. */
  }
}
// A journal that no longer follows the committed farm can never be applied.
// Set it aside so it does not block that farm from opening.
async function replayJournal(request, id, owner, journal, current) {
  const pending = localStorage.getItem(journal);
  if (!pending) return current;
  let packets;
  try {
    packets = JSON.parse(pending);
    if (!Array.isArray(packets)) throw Error("Unreadable journal");
  } catch {
    setAside(owner, journal);
    return current && { ...current, dropped: true };
  }
  // The farm these changes belong to is gone. Report that instead.
  if (!current && packets[0]?.base) return current;
  const done = packets.findIndex((p) => p.token === current?.token);
  try {
    for (const p of packets.slice(done + 1)) await request(id, p);
  } catch (error) {
    if (!error.rejected) throw error;
    setAside(owner, journal);
    const committed = await request(id);
    return committed && { ...committed, dropped: true };
  }
  const latest = await request(id);
  localStorage.removeItem(journal);
  return latest;
}

export async function openFarm(key, preview) {
  const owner = ownerKey(key);
  const id = localStorage.getItem(owner) ?? randomId();
  const journal = journalKey(owner, id);
  const request = browserMode ? await browserStore(id) : localRequest;
  localStorage.setItem(owner, id);
  // On a fast close the POST may or may not have reached SQLite. Tokens make
  // resending the pending change set safe, including a close during autosave.
  const current = await replayJournal(
    request,
    id,
    owner,
    journal,
    await request(id),
  );
  if (!current && localStorage.getItem(owner + ".ready"))
    throw lost(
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
      throw lost(
        "No valid database checkpoint found. Saves have not been changed.",
      );
  } else restored = await importLegacy(key, preview);
  const { game, herd } = restored;
  let baseline = current?.parts ?? {},
    head = current?.token ?? null;
  let buffer = [],
    sending = null;
  function stage() {
    const next = partsOf(game, herd, gameNow());
    const first = buffer[0];
    const changes = changesSince(first?.snapshot ?? baseline, next);
    if (!changes.length) return;
    // Read it back exactly as the next session will. Writing a farm that
    // cannot be reopened would push the good checkpoints out one by one.
    try {
      unpack(next);
    } catch {
      throw Object.assign(Error("This farm state could not be saved safely."), {
        code: "invalid-farm",
      });
    }
    const packet = {
      base: first?.token ?? head,
      token: randomId(),
      changes,
    };
    Object.defineProperty(packet, "snapshot", { value: next });
    // While a write is unconfirmed, replace only the waiting batch. The
    // original batch stays immutable so retries can reuse its token.
    if (buffer.length === 2) buffer.pop();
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
  async function flush(closing = false) {
    let invalid;
    try {
      stage();
    } catch (error) {
      invalid = error;
    }
    // Earlier valid changes still need to reach storage.
    await send(closing);
    if (invalid) throw invalid;
  }
  function send(closing) {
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
      await replaceFarm(key, parts);
    },
    source,
    dropped: !!current?.dropped,
    flush,
    initial: !current || source !== "current",
  };
}
