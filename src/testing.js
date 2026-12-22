// Testing release. Only local timer tests should wait for barn construction.
export const instantBarn =
  typeof location !== "undefined" &&
  !(
    ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname) &&
    new URLSearchParams(location.search).has("timedBarn")
  );
