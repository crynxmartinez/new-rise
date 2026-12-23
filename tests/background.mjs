import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fresh, index, construct, valid, upgrade } from "../src/farm.js";
import { command, hire, enqueue } from "../src/valley.js";
import { unpack } from "../src/snapshots.js";
import { url } from "./saved.js";
import { supply } from "./supplied.js";
import { setTimeout as wait } from "node:timers/promises";

const nativeWindow = process.env.NEW_RISE_TEST_WINDOW === "1";
const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: !nativeWindow,
  ignoreDefaultArgs: [
    "--disable-background-timer-throttling",
    "--disable-backgrounding-occluded-windows",
    "--disable-renderer-backgrounding",
  ],
  args: nativeWindow
    ? ["--window-position=-25000,-25000", "--window-size=1050,760"]
    : [],
  timeout: 40000,
});
const key = "new-rise.homestead.6",
  errors = [];
try {
  const now = Date.now(),
    s = fresh(now),
    i = index(52, 53),
    mill = i + 4;
  s.level = 5;
  s.coins = 2000;
  s.materials = [100, 100];
  s.produce[1] = 10;
  for (let j = 5000; j < 5600; j++) s.regrowth[j] = now + 1000000;
  assert.ok(hire(s, 0));
  s.valley.workers[0].cell = i - 1;
  assert.ok(command(s, 0, "Plow", i));
  assert.ok(command(s, 0, "Plant", i, 0));
  assert.ok(command(s, 0, "Plow", i + 1));
  assert.equal(construct(s, mill, 3), "");
  assert.ok(enqueue(s, mill, now));
  s.plots[mill].queue[0] = now + 7000;
  supply(s);
  assert.ok(upgrade(s, now));
  const duration = 5 * 3600000;
  s.valley.workerTime = now;
  assert.ok(valid(s));
  const context = await browser.newContext({ viewport: null });
  const open = async (wall) => {
    const page = await context.newPage();
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(10000);
    await page.addInitScript(
      ([key, seed]) => {
        if (!localStorage.getItem(key))
          localStorage.setItem(key, JSON.stringify(seed));
      },
      [key, s],
    );
    await page.clock.setFixedTime(wall);
    await page.goto(url + "?timedBarn");
    await page.locator("#saveFarm").waitFor({ state: "attached" });
    return page;
  };
  const p = await open(now);
  const id = await p.evaluate((k) => localStorage.getItem(k + ".sqlite"), key);
  const snapshot = async () => {
    const r = await fetch(new URL("farm", url), {
      headers: { "X-Farm-Id": id },
    });
    assert.ok(r.ok);
    const data = await r.json();
    return { ...unpack(data.parts), rev: data.rev };
  };
  const session = await context.newCDPSession(p);
  if (nativeWindow)
    await session.send("Emulation.setFocusEmulationEnabled", {
      enabled: false,
    });
  const { windowId } = await session.send("Browser.getWindowForTarget");
  const windowState = async (value) => {
    await session.send("Browser.setWindowBounds", {
      windowId,
      bounds: { windowState: value },
    });
    await wait(300);
  };
  await windowState("minimized");
  if (nativeWindow) {
    console.log(
      "Test window bounds",
      await session.send("Browser.getWindowBounds", { windowId }),
    );
    await p
      .waitForFunction(() => document.hidden, null, {
        polling: 300,
        timeout: 3000,
      })
      .catch(() => {});
  }
  const real = await p.evaluate(() => document.hidden);
  if (nativeWindow) {
    assert.equal(
      (await session.send("Browser.getWindowBounds", { windowId })).bounds
        .windowState,
      "minimized",
    );
    assert.ok(await p.evaluate(() => document.hidden || !document.hasFocus()));
  }
  console.log(
    nativeWindow || real
      ? "Opera GX minimized window"
      : "Headless window remains visible, exercising visibility events",
  );
  const setHidden = async (hidden) => {
    if (real || nativeWindow)
      await windowState(hidden ? "minimized" : "normal");
    else
      await p.evaluate((value) => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          value,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      }, hidden);
    if (!nativeWindow || real)
      assert.equal(await p.evaluate(() => document.hidden), hidden);
  };
  if (!real && !nativeWindow) await setHidden(true);
  const first = await snapshot();
  assert.equal(first.game.plots[i], null);
  for (let n = 1; n <= 10; n++) {
    await p.clock.setFixedTime(now + n * 1600);
    await wait(610);
  }
  let background;
  for (let n = 0; n < 20; n++) {
    background = await snapshot();
    if (background.clock === now + 16000) break;
    await wait(250);
  }
  assert.equal(background.clock, now + 16000);
  assert.equal(background.game.barnUntil - background.clock, duration - 16000);
  assert.equal(background.game.plots[i]?.id, 0);
  assert.deepEqual(background.game.plots[i + 1], {});
  assert.equal(background.game.valley.workers[0].queue.length, 0);
  assert.equal(background.game.valley.stock[0], 1);
  assert.ok(background.game.animals[0].ready <= background.clock);
  assert.ok(background.rev > first.rev);
  console.log(
    "Worker travel, plowing, planting, animal timer, mill production and SQLite autosave passed before showing the farm",
  );
  await setHidden(false);
  await p.keyboard.press("o");
  await p.locator('dialog[open][data-view="quests"]').waitFor();
  await p.keyboard.press("Escape");
  if (nativeWindow) {
    const opened = context.waitForEvent("page");
    await p.evaluate(() => {
      window.open("about:blank", "_blank");
    });
    const other = await opened;
    const second = await context.newCDPSession(other);
    assert.equal(
      (await second.send("Browser.getWindowForTarget")).windowId,
      windowId,
    );
    await other.bringToFront();
    await session.send("Emulation.setFocusEmulationEnabled", {
      enabled: false,
    });
    await wait(350);
    console.log(
      "Farm while other tab is active",
      await p.evaluate(() => [document.visibilityState, document.hasFocus()]),
    );
    // Playwright forces foreground visibility for all its pages, including inactive tabs.
    const emulated = await p.evaluate(() => !document.hidden);
    if (emulated)
      await p.evaluate(() => {
        Object.defineProperty(document, "hidden", {
          configurable: true,
          value: true,
        });
        document.dispatchEvent(new Event("visibilitychange"));
      });
    await p.clock.setFixedTime(now + 32000);
    for (let n = 0; n < 12 && (await snapshot()).clock < now + 32000; n++)
      await wait(300);
    assert.equal((await snapshot()).clock, now + 32000);
    await other.close();
    await p.bringToFront();
    await wait(350);
    if (emulated)
      await p.evaluate(() => {
        delete document.hidden;
        document.dispatchEvent(new Event("visibilitychange"));
      });
    assert.equal(await p.evaluate(() => document.hidden), false);
    console.log(
      "Opera GX second tab and return passed. Visibility emulated:",
      emulated,
    );
  }
  const closingAt = now + (nativeWindow ? 34300 : 18300);
  await setHidden(true);
  await p.clock.setFixedTime(closingAt);
  await wait(550);
  await p.close({ runBeforeUnload: true });
  await wait(600);
  const back = await open(now + 90 * 86400000);
  const saved = await snapshot();
  assert.equal(saved.clock, closingAt);
  assert.equal(
    saved.game.barnUntil - saved.clock,
    duration - (closingAt - now),
  );
  await back
    .locator("#level")
    .filter({ hasText: /4:59:/ })
    .waitFor({ state: "attached" });
  assert.equal(saved.game.plots[i].id, 0);
  assert.equal(saved.game.valley.stock[0], 1);
  await back.close();
  assert.deepEqual(errors, []);
  console.log(
    "Returning, hiding again, closing while hidden and reopening 90 days later passed",
  );
} finally {
  await browser.close();
}
