import { randomId } from "./randomid.js";
// A browser lock is scoped to one save and automatically released on a crash.
// A duplicate stays idle until the player explicitly switches to it.
export async function claimFarm(key) {
  if (!navigator.locks) return;
  const panel = document.getElementById("recovery");
  const retry = document.getElementById("retryRecovery");
  let release;
  const hold = new Promise((resolve) => {
    release = resolve;
  });
  const owned = await new Promise((resolve, reject) => {
    navigator.locks
      .request(key, { ifAvailable: true }, (lock) => {
        resolve(!!lock);
        if (lock) return hold;
      })
      .catch(reject);
  });
  const channel =
    typeof BroadcastChannel === "function"
      ? new BroadcastChannel(key + ".handoff")
      : null;
  function parked(title) {
    const message = panel.querySelector("p");
    document.getElementById("recoveryTitle").textContent = title;
    message.textContent = channel
      ? "Switch here to save and pause the other tab first. Only one tab can edit this farm."
      : "Close the other farm tab, then retry here.";
    retry.hidden = false;
    retry.textContent = "Open farm here";
    retry.onclick = () => {
      if (!channel) return location.reload();
      retry.disabled = true;
      const token = randomId();
      message.textContent = "Waiting for the other tab to save…";
      const timeout = setTimeout(() => location.reload(), 8000);
      channel.onmessage = ({ data }) => {
        if (data?.reply !== token) return;
        clearTimeout(timeout);
        if (data.ok) return location.reload();
        message.textContent =
          "The other tab could not save. Return there to retry or export a backup.";
        retry.disabled = false;
      };
      channel.postMessage({ request: token });
    };
    if (!panel.open) panel.showModal();
  }
  if (!owned) {
    parked("Farm already open");
    return false;
  }
  // Never release the single-writer lock until the last checkpoint completes.
  let transferring = false;
  function listen(save) {
    if (!channel) return;
    channel.onmessage = async ({ data }) => {
      if (!data?.request || transferring) return;
      transferring = true;
      const ok = await save();
      if (ok) {
        release();
        channel.onmessage = null;
        parked("Farm moved to another tab");
      }
      channel.postMessage({ reply: data.request, ok });
      transferring = ok;
    };
  }
  window.addEventListener("pagehide", () => release(), { once: true });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) {
      e.stopImmediatePropagation();
      location.reload();
    }
  });
  return listen;
}

// If Opera was killed during loading or first paint, don't restart the same
// workload unattended. Storage failures must never block access to a farm.
export function startupMarker(key) {
  const flag = key + ".opening";
  const safe = new URLSearchParams(location.search).has("safe");
  let interrupted = false,
    armed = false;
  try {
    interrupted = !!localStorage.getItem(flag);
  } catch {}
  return {
    guarded: safe || interrupted,
    start() {
      try {
        localStorage.setItem(flag, "1");
        armed = true;
      } catch {}
    },
    ready() {
      if (!armed) return;
      try {
        localStorage.removeItem(flag);
        armed = false;
      } catch {}
    },
  };
}
