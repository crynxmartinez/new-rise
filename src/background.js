// Background pages don't get animation frames. Advance movement in short
// steps, but never replay hours of missed walking after a suspended process.
const STEP_MS = 100,
  MAX_STEPS = 20;
export function advanceBackground(from, now, step) {
  if (now <= from) return from;
  const count = Math.min(MAX_STEPS, Math.ceil((now - from) / STEP_MS));
  const elapsed = Math.min(now - from, MAX_STEPS * STEP_MS);
  const start = now - elapsed;
  for (let n = 1; n <= count; n++) {
    const time = start + Math.round((elapsed * n) / count);
    step(time, elapsed / count / 1000);
  }
  return now;
}

// Keep only one pulse in flight. No farm data is copied to the timer worker.
export function backgroundTimer(tick) {
  let worker,
    fallback,
    stopped = false;
  function useTimer() {
    worker?.terminate();
    worker = null;
    if (!stopped && !fallback) fallback = setInterval(tick, 500);
  }
  try {
    worker = new Worker(new URL("./pulse.js", import.meta.url));
    worker.onerror = useTimer;
    worker.onmessage = () => {
      if (!worker || stopped) return;
      try {
        tick();
      } finally {
        worker?.postMessage("next");
      }
    };
    worker.postMessage("next");
  } catch {
    useTimer();
  }
  return () => {
    stopped = true;
    worker?.terminate();
    clearInterval(fallback);
  };
}
