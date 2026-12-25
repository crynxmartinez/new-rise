import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { fresh, setPlot } from "../src/farm.js";
import { url } from "./saved.js";

const browser = await chromium.launch({
  executablePath: process.env.LOCALAPPDATA + "/Programs/Opera GX/opera.exe",
  headless: true,
});
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 850 },
  });
  const errors = [];
  page.on("pageerror", (e) => {
    console.error(e.stack);
    errors.push(e.message);
  });
  page.setDefaultTimeout(7500);
  const act = (cmd) =>
    page
      .locator('[data-do="' + cmd + '"]')
      .first()
      .click();
  const click = (id) => page.click("#" + id);
  const shot = async (name) => {
    const modal = page.locator("dialog[open]");
    await modal.screenshot({ path: "tests/guide-" + name + ".png" });
    const report = await modal.evaluate((d) => {
      const body = d.querySelector("#body");
      const over = [
        d,
        body,
        d.querySelector("#tabs"),
        d.querySelector("footer"),
      ]
        .filter((x) => x.scrollWidth > x.clientWidth + 2)
        .map((x) => [x.id, x.clientWidth, x.scrollWidth]);
      return { over, height: body.clientHeight };
    });
    console.log(name, report);
    assert.deepEqual(report.over, []);
    assert.ok(report.height > 120);
  };
  const farm = fresh(Date.now());
  setPlot(farm, 4546, { building: 3 });
  setPlot(farm, 4547, { building: 11 });
  setPlot(farm, 4548, { building: 63 });
  farm.valley.stock[0] = 0;
  farm.goods[0] = 0;
  await page.addInitScript((data) => {
    if (!localStorage.getItem("new-rise.homestead.6"))
      localStorage.setItem("new-rise.homestead.6", JSON.stringify(data));
  }, farm);
  await page.goto(url);
  await click("home");
  await act("upgrade");
  await shot("barn");
  await click("openGuide");
  await page.fill("#farmSearch", "industrial sprinkler");
  await act("guideBuild:63");
  assert.match(await page.locator(".chosen-plan").innerText(), /Barn Lv. 5/);
  await click("returnPage");
  await act("manageSite:4548");
  await shot("industrial");
  assert.match(await page.innerText(".service"), /11 × 11/);
  assert.match(await page.innerText("#body"), /13 × 13/);
  await act("improve");
  await page.getByText("Upgrading", { exact: true }).first().waitFor();
  await click("openGuide");
  await page.fill("#farmSearch", "bakery");
  await act("manageSite:4547");
  await shot("missing");
  assert.match(await page.innerText(".service"), /Missing cable and pipe/);
  await act("manageSite:4546");
  assert.match(await page.innerText("#title"), /Grain mill/);
  await click("returnPage");
  assert.match(await page.innerText("#title"), /Bakery/);
  await click("returnPage");
  await page.fill("#farmSearch", "bread");
  await act("guideBuild:11");
  assert.equal(
    await page.locator(".chosen-plan").getAttribute("data-plan"),
    "11",
  );
  assert.match(await page.locator(".chosen-plan").innerText(), /Barn Lv. 3/);
  await click("returnPage");
  assert.equal(await page.inputValue("#farmSearch"), "bread");
  await page.fill("#farmSearch", "cow");
  await act("guideItem:adopt:6");
  assert.match(await page.locator(".chosen-plan").innerText(), /Cow/);
  await click("returnPage");
  await page.fill("#farmSearch", "apple tree");
  await act("guideItem:saplings:33");
  assert.match(await page.locator(".chosen-plan").innerText(), /Apple/);
  await click("returnPage");
  await page.fill("#farmSearch", "carrot");
  await act("guideItem:seeds:0");
  assert.match(await page.locator(".chosen-plan").innerText(), /Carrot/);
  await click("returnPage");
  await page.fill("#farmSearch", "zzzzzz");
  assert.match(await page.innerText("#foundItems"), /No match/);
  await page.fill("#farmSearch", "power");
  await act("utilities");
  await page.locator('[data-grid="cable"]').waitFor();
  await page.goto(url + "?tour");
  await page.locator("#home").waitFor();
  await click("farmGuide");
  await shot("home");
  await page.fill("#farmSearch", "bakery");
  await shot("find");
  await act("manageSite:4344");
  await shot("bakery");
  await page
    .locator(".site-upgrades")
    .evaluate((el) => el.scrollIntoView({ block: "center" }));
  assert.ok(
    await page
      .locator(".site-upgrades")
      .evaluate(
        (el) =>
          el.getBoundingClientRect().bottom <
          document.querySelector("#foot").getBoundingClientRect().top,
      ),
  );
  await click("returnPage");
  assert.equal(await page.inputValue("#farmSearch"), "bakery");
  await act("guideBuild:11");
  await shot("plans");
  assert.equal(
    await page.locator(".chosen-plan").getAttribute("data-plan"),
    "11",
  );
  await act("utilityBuild");
  await shot("power");
  await act("directory");
  await shot("directory");
  await act("manageSite:5054");
  await shot("sprinkler");
  await act("townSite:power");
  await page.locator('[data-grid="cable"]').waitFor();
  await page.keyboard.press("Escape");
  await click("crew");
  await shot("crew");
  await act("worker:0");
  await shot("tasks");
  await click("close");
  await click("settings");
  await act("farmTools");
  await shot("tools");
  await click("close");
  await page.setViewportSize({ width: 390, height: 844 });
  await click("construct");
  for (const name of [
    "construct",
    "facilities",
    "workshops",
    "garden",
    "villageBuild",
    "utilityBuild",
    "directory",
  ]) {
    await act(name);
    await shot(name + "-mobile");
  }
  await act("manageSite:4344");
  await shot("bakery-mobile");
  await click("openGuide");
  await page.fill("#farmSearch", "sprinkler");
  await shot("finder-mobile");
  await act("manageSite:5054");
  await shot("sprinkler-mobile");
  await click("close");
  await click("crew");
  await shot("crew-mobile");
  await act("worker:0");
  await shot("tasks-mobile");
  await click("openGuide");
  await click("returnPage");
  assert.match(await page.innerText("#title"), /Rowan/);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
