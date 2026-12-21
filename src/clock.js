// World deadlines live on this timeline. Only time outside a running session is excluded.
let frozen,
  offset = 0;
export const gameNow = () => frozen ?? Date.now() - offset;
export function freezeClock(at = gameNow()) {
  frozen = at;
}
export function resumeClock() {
  if (frozen === undefined) return;
  offset = Date.now() - frozen;
  frozen = undefined;
}
