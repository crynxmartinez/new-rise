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
export async function newProfile(page) {
  await page.goto("about:blank");
  await page.addInitScript(() => {
    for (const k of Object.keys(localStorage))
      if (k.startsWith("new-rise.homestead.6")) localStorage.removeItem(k);
  });
  await page.goto(url);
}
