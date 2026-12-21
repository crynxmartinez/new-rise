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
  if (!owned) {
    document.getElementById("recoveryTitle").textContent = "Farm already open";
    panel.querySelector("p").textContent =
      "Only one tab runs this farm. Close the other New Rise tab, then open your farm here.";
    retry.textContent = "Open farm here";
    retry.hidden = false;
    retry.onclick = () => location.reload();
    panel.showModal();
    return false;
  }
  window.addEventListener("pagehide", () => release(), { once: true });
  window.addEventListener("pageshow", (e) => {
    if (e.persisted) {
      e.stopImmediatePropagation();
      location.reload();
    }
  });
  return true;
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
