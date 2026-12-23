// Keep one failed frame from ending the animation loop. A run of failures
// without a completed frame in between stops it, so the player can be told.
export function frameGuard({ limit = 5, onError, onStop }) {
  let failures = 0;
  // draw returns true only when it completed a frame. Paced frames don't count.
  return function run(draw) {
    try {
      if (draw()) failures = 0;
      return "ok";
    } catch (error) {
      failures++;
      if (failures === 1) onError(error);
      if (failures < limit) return "retry";
      onStop(error);
      return "stop";
    }
  };
}
