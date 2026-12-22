// Local play defaults to instant barn construction. Use ?timedBarn to exercise the original timer.
export const instantBarn =
  typeof location !== "undefined" &&
  ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) &&
  !new URLSearchParams(location.search).has("timedBarn");
