// Testing release: hosted farms finish barn upgrades at once. Local farms keep
// the real timer unless the address has ?instantBarn. Before the full release,
// set hostedInstant to false to bring the timer back online.
const hostedInstant = true;
export function instantBarnAllowed(place) {
  if (!place || !place.hostname) return false;
  if (["localhost", "127.0.0.1", "[::1]"].includes(place.hostname))
    return new URLSearchParams(place.search).has("instantBarn");
  return hostedInstant;
}
export const instantBarn = instantBarnAllowed(globalThis.location);
