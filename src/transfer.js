import { gameNow } from "./clock.js";
import { partsOf, unpack } from "./snapshots.js";
import { calendar } from "./seasons.js";

const format = "new-rise-v1";
export function readFarm(text) {
  const data = JSON.parse(text);
  if (data.format !== format || !data.parts) throw Error("Invalid save");
  for (const [key, value] of Object.entries(data.parts)) {
    if (
      !/^(clock|farm|valley|herd|plot:\d{1,4}|hand:\d|queue:\d:\d{1,3})$/.test(
        key,
      ) ||
      typeof value !== "string"
    )
      throw Error("Invalid save data");
    JSON.parse(value, (name, v) => {
      if (
        /^(constructor|prototype|__proto__)$|[<>]/.test(name) ||
        (typeof v === "string" && /[<>]/.test(v))
      )
        throw Error("Invalid farm content");
      return v;
    });
  }
  const { game, herd, clock } = unpack(data.parts);
  return partsOf(game, herd, clock);
}

export function chooseFarm(onFarm, onError) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = ".newrise";
  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    try {
      if (file.size > 12 * 1024 * 1024) throw Error("File too large");
      await onFarm(readFarm(await file.text()));
    } catch (error) {
      onError(error);
    }
  };
  input.click();
}

export function farmTransfer(storage, canImport) {
  function exportFarm() {
    const parts = partsOf(storage.game, storage.herd, gameNow());
    const link = document.createElement("a");
    link.href = URL.createObjectURL(
      new Blob([JSON.stringify({ format, parts })], {
        type: "application/json",
      }),
    );
    link.download =
      "New-Rise-Day-" + (calendar(storage.game).day + 1) + ".newrise";
    link.click();
    setTimeout(() => URL.revokeObjectURL(link.href), 30000);
  }
  function importFarm() {
    chooseFarm(
      async (parts) => {
        if (
          !confirm(
            "Replace this browser's farm with the selected save? Export your current farm first if you want to keep it.",
          )
        )
          return;
        await storage.replaceFarm(parts);
        location.reload();
      },
      () =>
        alert(
          "Could not import this save. Check the file and available storage. Your current farm is unchanged.",
        ),
    );
  }
  return { exportFarm, importFarm: canImport ? importFarm : undefined };
}
