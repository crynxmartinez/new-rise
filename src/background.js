// Background pages don't get animation frames. Advance movement in short
// steps, but never replay hours of missed walking after a suspended process.
const STEP_MS = 100,
  MAX_STEPS = 20;
export function advanceBackground(from, now, step) {
  if (now <= from) return from;
  // Constrained tabs commonly wake several seconds apart. Cover those
  // gaps in full without replaying suspended hours or queuing extra timers.
  const gap = now - from;
  const elapsed = gap <= 10000 ? gap : Math.min(gap, MAX_STEPS * STEP_MS);
  const count = Math.min(
    elapsed <= 2000 ? MAX_STEPS : 40,
    Math.ceil(elapsed / STEP_MS),
  );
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
    worker = new Worker(new URL("./src/pulse.js", document.baseURI));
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
