// Instant barn construction is a testing aid. It needs a local address and an
// explicit ?instantBarn, so hosted farms always use the real timer.
export function instantBarnAllowed(place) {
  return (
    !!place &&
    ["localhost", "127.0.0.1", "[::1]"].includes(place.hostname) &&
    new URLSearchParams(place.search).has("instantBarn")
  );
}
export const instantBarn = instantBarnAllowed(globalThis.location);
