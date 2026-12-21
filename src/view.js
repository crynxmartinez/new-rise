// Buckets live in projected world space, so the viewport stays rectangular.
// Keep Y order within each strip for correct occlusion across chunk edges.
export function spatialIndex(cells, size = 384) {
  const bands = new Map();
  for (const cell of cells) {
    const row = Math.floor(cell.y / size),
      col = Math.floor(cell.x / size);
    if (!bands.has(row)) bands.set(row, new Map());
    const band = bands.get(row);
    if (!band.has(col)) band.set(col, []);
    band.get(col).push(cell);
  }
  let key, visible;
  return (x, y, halfX, halfY) => {
    const left = Math.floor((x - halfX - 160) / size),
      right = Math.floor((x + halfX + 160) / size);
    const top = Math.floor((y - halfY - 120) / size),
      bottom = Math.floor((y + halfY + 220) / size);
    const next = [left, right, top, bottom].join();
    if (next === key) return visible;
    visible = [];
    for (let r = top; r <= bottom; r++) {
      const band = bands.get(r);
      if (!band) continue;
      const strip = [];
      for (let c = left; c <= right; c++) {
        const chunk = band.get(c);
        if (chunk) strip.push(...chunk);
      }
      strip.sort(
        (a, b) =>
          a.y - b.y || (a.i < 0 ? Infinity : a.i) - (b.i < 0 ? Infinity : b.i),
      );
      visible.push(...strip);
    }
    key = next;
    return visible;
  };
}

export { jobTiles } from "./jobs.js";

// Preserve a fractional frame interval across refreshes. Rounding every frame
// up to the next refresh can lock a 75 Hz display to 25 FPS in reduced mode.
export function framePacer() {
  let due = 0,
    rate = 0;
  return (time, fps) => {
    if (fps !== rate) {
      rate = fps;
      due = time;
    }
    if (time + 0.9 < due) return false;
    const interval = 1000 / fps;
    due = time - due >= interval ? time + interval : due + interval;
    return true;
  };
}

// requestAnimationFrame still follows the display. Only the explicit power
// saving modes cap play at 30. Auto can lower detail without halving 60 Hz.
export function activeFrameLimit(valley, graphics) {
  if (graphics.guarded || valley.lightweight) return 30;
  return Math.min(valley.frameLimit ?? 120, graphics.light ? 60 : 120);
}

export function graphicsMonitor(game, guarded = false) {
  const workers = Object.values(game.valley.workers);
  const loaded =
    workers.reduce((n, w) => n + w.queue.length, 0) >= 1000 ||
    game.plots.reduce((n, p) => n + Number(!!p), 0) >= 2000;
  let stressed = false,
    automatic = loaded,
    elapsed = 0,
    frames = 0,
    slow = 0,
    healthy = 0,
    longest = 0,
    totalCost = 0;
  const stats = { fps: 0, delay: 0, heap: 0, cache: 0 };
  function reset() {
    elapsed = frames = longest = totalCost = slow = healthy = 0;
  }
  return {
    stats,
    guarded,
    get stressed() {
      return stressed;
    },
    get light() {
      return guarded || !!game.valley.lightweight || automatic;
    },
    describe() {
      const mode = this.guarded
        ? "Startup protection"
        : game.valley.lightweight
          ? "Lightweight"
          : this.light
            ? "Auto · Reduced detail"
            : "Auto · Full detail";
      if (!stats.fps) return mode + " · Measuring performance";
      return (
        mode +
        " · " +
        stats.fps +
        " FPS · " +
        stats.delay +
        " ms longest frame · " +
        stats.cache +
        " MB graphics cache" +
        (stats.heap ? " · " + stats.heap + " MB JS heap" : "")
      );
    },
    reset,
    sample(delta, cost, memory, cache = 0) {
      elapsed += delta;
      frames++;
      totalCost += cost;
      longest = Math.max(longest, delta);
      if (elapsed < 1000) return false;
      stats.fps = Math.round((frames * 1000) / elapsed);
      stats.delay = Math.round(longest);
      stats.heap = Math.round((memory?.usedJSHeapSize || 0) / 1048576);
      stats.cache = Math.ceil(cache / 1048576);
      const pressure =
        memory?.jsHeapSizeLimit > 0 &&
        memory.usedJSHeapSize > memory.jsHeapSizeLimit * 0.78;
      const average = totalCost / frames;
      const strained = stats.fps < 48 || average > 16 || longest > 120;
      slow = strained ? slow + 1 : 0;
      healthy =
        !pressure && stats.fps >= 48 && average < 9 && longest < 65
          ? healthy + 1
          : 0;
      if (slow >= 2 || longest > 350 || pressure) automatic = true;
      else if (healthy >= 10) automatic = false;
      if (pressure || (slow >= 3 && (stats.fps < 39 || average > 24)))
        stressed = true;
      else if (healthy >= 5) stressed = false;
      elapsed = frames = longest = totalCost = 0;
      return true;
    },
  };
}

export function workerInView(a, { camera, w, h, background }) {
  if (background) return false;
  return (
    Math.abs(a.x - camera.x) <= w / (2 * camera.z) + 150 &&
    Math.abs(a.y - camera.y) <= h / (2 * camera.z) + 180
  );
}
