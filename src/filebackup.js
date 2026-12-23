import { partsOf, unpack } from "./snapshots.js";
import { gameNow } from "./clock.js";
// File handles live for this tab only. The normal checkpoint is independent.
export function fileBackup(storage, notify) {
  if (!globalThis.showSaveFilePicker) return;
  let file,
    busy = false,
    due = 0;
  async function write(force = false) {
    if (!file || busy || (!force && Date.now() < due)) return;
    busy = true;
    try {
      const snapshot = partsOf(storage.game, storage.herd, gameNow());
      unpack(snapshot);
      const data = JSON.stringify({ format: "new-rise-v1", parts: snapshot });
      if (new Blob([data]).size > 12 * 1024 * 1024)
        throw Error("File too large");
      const output = await file.createWritable();
      try {
        await output.write(data);
        await output.close();
      } catch (error) {
        await output.abort().catch(() => {});
        throw error;
      }
      due = Date.now() + 120000;
      if (force) notify("Backup saved · Updates every two minutes in this tab");
    } catch {
      file = null;
      notify("File backup stopped · Choose a writable file or export a copy");
    } finally {
      busy = false;
    }
  }
  return {
    write,
    get active() {
      return !!file;
    },
    async toggle() {
      if (busy) return;
      if (file) {
        file = null;
        notify("File backup stopped");
        return;
      }
      try {
        file = await globalThis.showSaveFilePicker({
          suggestedName: "New-Rise-Backup.newrise",
          types: [
            {
              description: "New Rise backup",
              accept: { "application/json": [".newrise"] },
            },
          ],
        });
      } catch (e) {
        if (e.name !== "AbortError")
          notify("File access unavailable · Use Export backup");
        return;
      }
      await write(true);
    },
  };
}
