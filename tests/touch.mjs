// Every farm tool, driven by real touch events on phone-sized screens.
import assert from "node:assert/strict";
import { chromium } from "playwright-core";
import { checkpoint, url } from "./saved.js";
import { fresh, index, center, barn, crops, valid } from "../src/farm.js";
import { hire } from "../src/valley.js";
import { limits } from "../src/world.js";
import { resource } from "../src/land.js";
import { DAY } from "../src/seasons.js";

const KEY = "new-rise.homestead.6";
const LAVENDER = crops.findIndex((c) => c.name === "Lavender");
const HOUSE = 27,
  ROAD = 21,
  FENCE = 1,
  APPLE = 34;
const sizes = (process.argv[2] || "625x300,390x844")
  .split(",")
  .map((size) => size.split("x").map(Number));

function touchFarm(start) {
  const s = fresh(start);
  s.level = 5;
  s.coins = 20000;
  s.materials = [300, 300];
  s.seeds.fill(50);
  s.items.fill(5);

  for (let u = 34; u <= 64; u++)
    for (let v = 34; v <= 64; v++) s.regrowth[index(u, v)] = start + DAY;
  for (let u = 50; u <= 53; u++)
    for (let v = 44; v <= 47; v++)
      s.plots[index(u, v)] = { id: LAVENDER, planted: start - 9e6 };
  for (let u = 45; u <= 47; u++)
    for (let v = 50; v <= 52; v++)
      if (index(u, v) !== s.mailbox)
        s.plots[index(u, v)] = {
          id: 0,
          planted: start,
          dry: true,
          cycle: true,
        };
  const home = index(55, 41);
  s.plots[home] = { building: HOUSE };
  hire(s, 0, home);
  assert.ok(valid(s));
  return s;
}

async function openPhone(browser, [w, h]) {
  const context = await browser.newContext({
    viewport: { width: w, height: h },
    hasTouch: true,
    isMobile: true,
    deviceScaleFactor: 1,
  });
  const page = await context.newPage();
  page.setDefaultTimeout(15000);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.addInitScript(
    ([key, farm]) => {
      if (!localStorage.getItem(key))
        localStorage.setItem(key, JSON.stringify(farm));
    },
    [KEY, touchFarm(Date.now())],
  );
  await page.goto(url);
  await page.waitForSelector("main:not([hidden]):not([inert])");
  page.setDefaultTimeout(4000);
  const input = await context.newCDPSession(page);
  const send = (type, points) =>
    input.send("Input.dispatchTouchEvent", {
      type,
      touchPoints: points.map(([x, y], id) => ({ x, y, id })),
    });
  const z = limits(w, h).start;
  // up: world pixels above the ground, where a crop's flowers are drawn.
  const at = (i, up = 0) => {
    const p = center(i);
    return [
      w / 2 + (p.x - barn.x - (w < 500 ? 63 : 35)) * z,
      h / 2 + (p.y - up - barn.y + 32) * z,
    ];
  };
  const settle = () => page.waitForTimeout(120);
  const phone = {
    page,
    errors,
    at,
    w,
    h,
    read: () => checkpoint(page),
    note: () => page.locator("#status").textContent(),
    async tap(point) {
      await send("touchStart", [point]);
      await send("touchEnd", []);
      await settle();
    },
    async drag(a, b, second) {
      const between = (k, p, q) => p.map((n, i) => n + ((q[i] - n) * k) / 10);
      await send("touchStart", second ? [a, second[0]] : [a]);
      for (let k = 1; k <= 10; k++)
        await send("touchMove", [
          between(k, a, b),
          ...(second ? [between(k, ...second)] : []),
        ]);
      await send("touchEnd", []);
      await settle();
    },
    press: (id) => page.locator("#" + id).tap(),
    // Runs a panel command without walking through the panel that offers it.
    command: (name) =>
      page.evaluate((name) => {
        const dialog = document.querySelector("dialog");
        const button = document.createElement("button");
        button.dataset.do = name;
        dialog.append(button);
        button.click();
        button.remove();
      }, name),
    choose: (name) =>
      page
        .locator('dialog[open] [data-do="' + name + '"]')
        .first()
        .tap(),
    // Put the camera back over the barn and leave the current tool.
    async reset() {
      await page.evaluate(() => {
        document.querySelectorAll("dialog[open]").forEach((d) => d.close());
        document.querySelector("#mode").click();
        document.querySelector("#focus").click();
      });
      await page.waitForTimeout(700);
    },
    // Whole fingertips must be on the farm, below the strip and above the tools.
    clear: (points) =>
      page.evaluate((points) => {
        const top = innerHeight < 540 ? 70 : 125,
          bottom = innerHeight - (innerHeight < 540 ? 75 : 200);
        return points.every(
          ([x, y]) =>
            y > top &&
            y < bottom &&
            [-14, 0, 14].every(
              (d) => document.elementFromPoint(x + d, y)?.id === "world",
            ),
        );
      }, points),
  };
  phone.open = async (game, w, h) => {
    for (let v = 36; v <= 62; v++)
      for (let u = 36; u <= 62; u++) {
        const lot = [];
        for (let y = 0; y < h; y++)
          for (let x = 0; x < w; x++) lot.push(index(u + x, v + y));
        const free = (i) => {
          const dx = (i % 100) - 48,
            dy = Math.floor(i / 100) - 48;
          return (
            !game.plots[i] &&
            i !== game.mailbox &&
            resource(game, i) < 0 &&
            !(dx > -2 && dx < 4 && dy > -2 && dy < 4)
          );
        };
        if (lot.every(free) && (await phone.clear(lot.map((i) => at(i)))))
          return lot;
      }
    throw Error("No visible open grass " + w + "×" + h);
  };
  return phone;
}

const count = (game, test) => game.plots.filter((p) => p && test(p)).length;

const steps = {
  async "tap the flowers of a ripe crop"(p) {
    await p.press("harvest");
    for (const [n, up] of [0, 10, 18, 26].entries()) {
      const before = (await p.read()).produce[LAVENDER];
      await p.tap(p.at(index(50 + n, 45), up));
      assert.ok((await p.read()).produce[LAVENDER] > before, up + "px up");
    }
  },
  async "drag across ripe crops"(p) {
    await p.press("harvest");
    const before = (await p.read()).produce[LAVENDER];
    await p.drag(p.at(index(50, 46), 12), p.at(index(53, 46), 12));
    assert.ok((await p.read()).produce[LAVENDER] >= before + 4);
  },
  async "water by tap and drag"(p) {
    const dry = (g) => count(g, (q) => q.dry);
    await p.press("water");
    const start = dry(await p.read());
    await p.tap(p.at(index(46, 51), 8));
    assert.equal(dry(await p.read()), start - 1);
    await p.drag(p.at(index(47, 52)), p.at(index(46, 52)));
    assert.ok(dry(await p.read()) <= start - 3);
  },
  async "plow, plant and restore grass"(p) {
    const lot = await p.open(await p.read(), 3, 1);
    await p.press("plow");
    await p.drag(p.at(lot[0]), p.at(lot[2]));
    let g = await p.read();
    assert.ok(
      lot.every((i) => g.plots[i]),
      "plowed by drag",
    );
    await p.press("plant");
    await p.choose("sow:0");
    await p.tap(p.at(lot[0]));
    await p.drag(p.at(lot[1]), p.at(lot[2]));
    g = await p.read();
    assert.ok(
      lot.every((i) => g.plots[i]?.id === 0),
      "planted",
    );
  },
  async "restore grass"(p) {
    const [i] = await p.open(await p.read(), 1, 1);
    await p.press("plow");
    await p.tap(p.at(i));
    assert.ok((await p.read()).plots[i], "plowed by tap");
    await p.press("unplow");
    await p.tap(p.at(i));
    assert.equal((await p.read()).plots[i], null);
  },
  async "box harvest, plow and plant"(p) {
    await p.press("harvest");
    await p.press("fieldBox");
    await p.drag(p.at(index(50, 44)), p.at(index(53, 47)));
    const g = await p.read();
    assert.equal(
      count(g, (q) => q.id === LAVENDER),
      0,
    );
    const lot = await p.open(g, 2, 2);
    await p.press("plow");
    await p.press("fieldBox");
    await p.drag(p.at(lot[0]), p.at(lot[3]));
    await p.page.locator('dialog[open][data-view="review"]').waitFor();
    await p.choose("confirmLayout");
    assert.ok((await p.read()).plots[lot[3]]);
  },
  async "preview and place a building"(p) {
    const g = await p.read();
    await p.command("design:" + HOUSE);
    const lot = await p.open(g, 2, 2);
    await p.tap(p.at(lot[3]));
    const built = (g) => count(g, (q) => q.building === HOUSE);
    assert.equal(built(await p.read()), built(g), "first tap only previews");
    await p.press("placeHere");
    assert.equal(built(await p.read()), built(g) + 1);
  },
  async "find space for a building"(p) {
    const built = (g) => count(g, (q) => q.building === HOUSE);
    const before = built(await p.read());
    await p.command("design:" + HOUSE);
    await p.press("findLot");
    await p.page.waitForTimeout(700);
    await p.press("findLot");
    assert.equal(built(await p.read()), before, "finding never builds");
    await p.press("placeHere");
    assert.equal(built(await p.read()), before + 1);
  },
  async "drag roads and fences"(p) {
    for (const id of [ROAD, FENCE]) {
      const g = await p.read(),
        lot = await p.open(g, 3, 1);
      await p.command("design:" + id);
      await p.drag(p.at(lot[0]), p.at(lot[2]));
      const after = await p.read();
      assert.ok(
        lot.every((i) => after.plots[i]?.building === id),
        "id " + id,
      );
      await p.reset();
    }
  },
  async "dismantle a box"(p) {
    const g = await p.read();
    const roads = g.plots.flatMap((q, i) => (q?.building === ROAD ? [i] : []));
    await p.command("demolish");
    await p.drag(p.at(roads[0]), p.at(roads.at(-1)));
    await p.choose("confirmRemoval");
    assert.equal(
      count(await p.read(), (q) => q.building === ROAD),
      0,
    );
  },
  async "move a decoration and the mailbox"(p) {
    let g = await p.read();
    let [a, b] = await p.open(g, 2, 1);
    await p.command("put:0");
    await p.tap(p.at(a));
    assert.equal((await p.read()).plots[a]?.item, 0, "placed");
    await p.command("edit");
    await p.tap(p.at(a));
    await p.tap(p.at(b));
    await p.press("placeHere");
    g = await p.read();
    assert.equal(g.plots[b]?.item, 0, "moved");
    await p.reset();
    [a] = await p.open(g, 1, 1);
    await p.command("relocate");
    await p.tap(p.at(a));
    await p.press("placeHere");
    assert.equal((await p.read()).mailbox, a);
  },
  async "plant a fruit tree"(p) {
    const [i] = await p.open(await p.read(), 1, 1);
    await p.command("sapling:" + APPLE);
    await p.tap(p.at(i));
    assert.equal((await p.read()).plots[i]?.building, APPLE);
  },
  async "carry an animal"(p) {
    const [i] = await p.open(await p.read(), 1, 1);
    await p.command("carry:0");
    await p.tap(p.at(i));
    assert.ok(!(await p.page.locator("#mode").isVisible()), await p.note());
  },
  async "send a worker to a box"(p) {
    const g = await p.read();
    await p.command("worker:0");
    await p.page.locator("dialog[open] details.more summary").tap();
    await p.page.locator('dialog[open] [data-do^="order:Plow"]').first().tap();
    const lot = await p.open(g, 2, 1);
    await p.drag(p.at(lot[0]), p.at(lot[1]));
    assert.ok(
      (await p.read()).valley.workers[0].queue.length > 0,
      await p.note(),
    );
    // Later steps draw on the same grass.
    await p.command("worker:0");
    await p.command("emptyQueue");
  },
  async "draw a work zone and protected land"(p) {
    const g = await p.read(),
      lot = await p.open(g, 2, 2);
    await p.command("draw:0");
    await p.drag(p.at(lot[0]), p.at(lot[3]));
    const zones = (await p.read()).valley.zones || [];
    assert.equal(zones.length, (g.valley.zones || []).length + 1);
    await p.reset();
    await p.command("protect");
    await p.drag(p.at(lot[0]), p.at(lot[3]));
    assert.ok((await p.read()).kept?.[lot[0]]);
  },
  async "move the map while a tool is active"(p) {
    await p.press("harvest");
    const [grass] = await p.open(await p.read(), 1, 1);
    const shot = () => p.page.locator("#world").screenshot();
    const from = p.at(grass),
      to = [from[0] + (from[0] > p.w / 2 ? -90 : 90), from[1]];
    let before = await shot();
    await p.drag(from, to);
    assert.notDeepEqual(await shot(), before);
    await p.reset();
    // The Move map button works even where the tool would act.
    await p.press("plow");
    await p.press("panMap");
    await p.drag(from, to);
    assert.ok(!(await p.read()).plots[grass], "nothing plowed");
  },
  async "tap the barn and the menus"(p) {
    await p.tap(p.at(index(49, 49), 30));
    await p.page.locator('dialog[open][data-view="barn"]').waitFor();
    await p.press("close");
    for (const id of ["quests", "mail", "journal", "sell", "construct"]) {
      await p.press(id);
      const wide = await p.page
        .locator("#body")
        .evaluate((el) => el.scrollWidth - el.clientWidth);
      assert.ok(wide <= 1, id + " is " + wide + "px too wide");
      await p.press("close");
    }
  },
  async "zoom with two fingers while a tool is active"(p) {
    await p.press("plow");
    const lot = await p.open(await p.read(), 3, 1);
    const [a, b] = [p.at(lot[0]), p.at(lot[2])];
    const shot = () => p.page.locator("#world").screenshot();
    const before = await shot();
    await p.drag(a, [a[0] - 40, a[1]], [b, [b[0] + 40, b[1]]]);
    const { plots } = await p.read();
    assert.ok(!lot.some((i) => plots[i]), "nothing plowed");
    assert.notDeepEqual(await shot(), before);
    // The next single touch works the field again.
    await p.reset();
    await p.press("plow");
    await p.tap(a);
    assert.ok((await p.read()).plots[lot[0]]);
  },
  async "lay a cable from the menu"(p) {
    await p.press("farmMenu");
    await p.press("utilities");
    const grid = (name) =>
      p.page.locator('#management [data-grid="' + name + '"]').first();
    await grid("cable").tap();
    const free = await p.page.evaluate(
      (points) =>
        points.filter(
          ([x, y]) => document.elementFromPoint(x, y)?.id === "world",
        ),
      [
        [p.w - 60, p.h - 110],
        [p.w - 90, p.h - 110],
      ],
    );
    assert.equal(free.length, 2, "map covered");
    await p.drag(...free);
    await grid("accept").tap();
    assert.ok(Object.keys((await p.read()).valley.lines || {}).length);
    await p.page.locator('[data-manage="close"]').tap();
  },
  async "no tool button covers another"(p) {
    for (const name of ["demolish", "unplow", "sow:0", "design:27"]) {
      await p.command(name);
      const covered = await p.page.evaluate(() =>
        [...document.querySelectorAll("nav button")]
          .filter((b) => b.offsetParent)
          .filter((b) => {
            const r = b.getBoundingClientRect();
            return [0.15, 0.5, 0.85].some((part) => {
              const top = document.elementFromPoint(
                r.left + r.width * part,
                r.top + r.height / 2,
              );
              return !b.contains(top);
            });
          })
          .map((b) => b.innerText),
      );
      assert.deepEqual(covered, [], name);
      await p.reset();
    }
  },
  async "tools leave the field clear"(p) {
    for (const id of ["harvest", "water", "plow"]) {
      await p.press(id);
      await p.page.waitForTimeout(100);
      const free = await p.page.evaluate(() => {
        const inside = { hit: 0, all: 0 };
        // The open field between the status strip and the tool belt.
        const top = document
          .querySelector("#home")
          .getBoundingClientRect().bottom;
        const belt = document.querySelector("nav").getBoundingClientRect().top;
        for (let y = top + 6; y < belt - 56; y += 8)
          for (let x = 4; x < innerWidth; x += 8) {
            inside.all++;
            if (document.elementFromPoint(x, y)?.id === "world") inside.hit++;
          }
        return inside.hit / inside.all;
      });
      assert.equal(free, 1, id);
      assert.ok(!(await p.page.locator("#toolNote").isVisible()), id);
    }
  },
};

const browser = await chromium.launch({
  executablePath:
    process.env.BROWSER_EXECUTABLE ||
    process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
  timeout: 60000,
});
const failures = [];
try {
  await Promise.all(
    sizes.map(async (size) => {
      const p = await openPhone(browser, size);
      await p.reset();
      for (const [name, step] of Object.entries(steps)) {
        try {
          await step(p);
        } catch (error) {
          console.log(
            "FAIL",
            size.join("x"),
            name,
            error.message.split("\n")[0],
          );
          failures.push(
            size.join("×") +
              " · " +
              name +
              "\n    " +
              error.message.split("\n").slice(0, 3).join(" ") +
              " [" +
              (await p.note()) +
              "]",
          );
          if (process.env.NEW_RISE_SHOTS)
            await p.page.screenshot({
              path:
                process.env.NEW_RISE_SHOTS +
                "/" +
                size.join("x") +
                "-" +
                name.replaceAll(" ", "-") +
                ".png",
            });
        }
        await p.reset();
      }
      assert.deepEqual(p.errors, []);
    }),
  );
} finally {
  await browser.close();
}
assert.equal(failures.length, 0, "\n" + failures.join("\n"));
console.log(
  Object.keys(steps).length +
    " touch checks passed on " +
    sizes.map((s) => s.join("×")).join(" and "),
);
