import { browserMode } from "./browserstore.js";
import { replaceFarm, startOver } from "./storage.js";
import { chooseFarm } from "./transfer.js";

const $ = (id) => document.getElementById(id);

// Retrying can't help when saved data is gone or unreadable. Offer the ways
// out that never touch the old data: an exported save, or a new farm.
export function showRecovery(error, key, preview) {
  const panel = $("recovery");
  const hint = browserMode
    ? " Check site storage permissions, then retry."
    : " Check the New Rise server, then retry.";
  $("recoveryTitle").textContent = "Could not open your farm";
  const text = panel.querySelector("p");
  text.textContent =
    error.message +
    (error.recoverable
      ? " You can retry, import an exported save or start a new farm. The old data is not deleted."
      : hint);
  $("retryRecovery").textContent = "Retry";
  $("retryRecovery").onclick = () => location.reload();
  async function attempt(work) {
    try {
      await work();
      location.reload();
    } catch {
      text.textContent = "That didn't work. Nothing was replaced." + hint;
    }
  }
  const importButton = $("importRecovery"),
    freshButton = $("freshRecovery");
  importButton.hidden = !error.recoverable || preview;
  freshButton.hidden = !error.recoverable;
  importButton.onclick = () =>
    chooseFarm(
      (parts) => attempt(() => replaceFarm(key, parts)),
      () => (text.textContent = "This file is not a valid New Rise save."),
    );
  freshButton.onclick = () => {
    if (confirm("Start a new farm? This farm will no longer open here."))
      attempt(() => startOver(key, preview));
  };
  if (!panel.open) panel.showModal();
}

export function showStopped() {
  const panel = $("recovery");
  $("recoveryTitle").textContent = "The farm view stopped";
  panel.querySelector("p").textContent =
    "The farm hit repeated errors and was paused. Reload to continue.";
  $("retryRecovery").textContent = "Reload";
  $("retryRecovery").onclick = () => location.reload();
  if (!panel.open) panel.showModal();
}
