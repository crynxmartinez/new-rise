export const browserMode =
  typeof document !== "undefined" &&
  document.documentElement?.dataset?.storage === "browser";

// Browsers may clear ordinary site data when a disk fills up. Ask them not to.
export async function protectStorage() {
  try {
    return (await navigator.storage?.persist?.()) ?? false;
  } catch {
    return false;
  }
}

const maxChanges = 20;
export async function browserStore(id) {
  const db = await new Promise((resolve, reject) => {
    const open = indexedDB.open("new-rise." + id, 1);
    open.onupgradeneeded = () => open.result.createObjectStore("saves");
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  db.onversionchange = () => db.close();

  // The head and delta are committed together. Normal saves write only changed
  // parts. Checkpoint periodically so opening a long-running farm stays bounded.
  return function request(_id, packet, slot = "current") {
    return new Promise((resolve, reject) => {
      const tx = db.transaction("saves", packet ? "readwrite" : "readonly");
      const store = tx.objectStore("saves");
      let result = null,
        reason;
      tx.oncomplete = () => resolve(result);
      tx.onabort = () =>
        reject(reason || tx.error || Error("Save interrupted"));
      const read = store.get("head");
      read.onsuccess = () => {
        const head = read.result;
        if (packet && head?.token === packet.token) return;
        if (packet && (head?.token ?? null) !== packet.base) {
          reason = Object.assign(
            Error(
              "Farm changed in another tab. Reload to protect your progress.",
            ),
            { rejected: true },
          );
          tx.abort();
          return;
        }
        if (!head) {
          if (packet) {
            store.put(Object.fromEntries(packet.changes), "base");
            store.put({ token: packet.token, count: 0 }, "head");
          }
          return;
        }
        if (packet && head.count < maxChanges) {
          store.put(packet.changes, head.count + 1);
          store.put({ token: packet.token, count: head.count + 1 }, "head");
          return;
        }
        const base = store.get("base");
        const deltas = store.getAll(IDBKeyRange.bound(1, maxChanges));
        deltas.onsuccess = () => {
          const parts = base.result;
          const end =
            slot === "backup" ? 0 : head.count - Number(slot === "previous");
          for (let i = 0; i < end; i++) {
            for (const [key, value] of deltas.result[i]) {
              if (value === null) delete parts[key];
              else parts[key] = value;
            }
          }
          if (!packet) {
            result = { parts, token: head.token };
            return;
          }
          store.clear();
          store.put(parts, "base");
          store.put(packet.changes, 1);
          store.put({ token: packet.token, count: 1 }, "head");
        };
      };
    });
  };
}
