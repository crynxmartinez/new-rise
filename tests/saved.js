export const url = process.env.NEW_RISE_TEST_URL || "http://127.0.0.1:5230/";
export async function checkpoint(page, key = "new-rise.homestead.6") {
  await page.locator("#saveFarm").waitFor({ state: "attached" });
  return page.evaluate(async (key) => {
    const { saveFarm } = await import("/src/main.js");
    if (!(await saveFarm())) throw Error("Checkpoint failed");
    const { unpack } = await import("/src/snapshots.js");
    const result = await fetch("/farm", {
      headers: { "X-Farm-Id": localStorage.getItem(key + ".sqlite") },
    });
    return unpack((await result.json()).parts).game;
  }, key);
}
// Advance only the isolated test page's farm clock. Normal simulation completes the upgrade.
export async function finishBarn(page, pending) {
  const title = page.locator("#level");
  await page.evaluate(async (end) => {
    const clock = await import("/src/clock.js");
    clock.freezeClock(end);
    clock.resumeClock();
  }, pending.barnUntil);
  await title
    .filter({ hasText: "Barn Lv. " + (pending.level + 1) + " ·" })
    .waitFor({ state: "attached" });
  const after = await checkpoint(page);
  if (after.barnUntil !== undefined || after.level !== pending.level + 1)
    throw Error("Upgrade failed");
}
export async function newProfile(page, search = "") {
  await page.goto("about:blank");
  await page.addInitScript(() => {
    for (const k of Object.keys(localStorage))
      if (k.startsWith("new-rise.homestead.6")) localStorage.removeItem(k);
  });
  await page.goto(url + search);
}
// Labels refresh on a frame where time has moved, so land in two small steps.
export async function moveClock(page, time) {
  await page.clock.setFixedTime(+time - 50);
  await page.waitForTimeout(250);
  await page.clock.setFixedTime(+time);
}
