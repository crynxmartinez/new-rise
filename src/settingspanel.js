import { musicVolume } from "./innmusic.js";
import { calendar, seasons } from "./seasons.js";
import { crops } from "./farm.js";
import { toggle } from "./autopanel.js";
import { festivalAt } from "./festival.js";
import { schedule } from "./merchant.js";

const group = (html) => '<div class="choices">' + html + "</div>";
function volume(v) {
  const level = musicVolume(v.musicVolume);
  return (
    '<div class="music-volume"><label for="musicVolume">Music volume</label>' +
    '<input type="range" id="musicVolume" min="0" max="100" step="1" value="' +
    level +
    '" aria-valuetext="' +
    level +
    '%"><output id="musicLevel" for="musicVolume">' +
    level +
    "%</output></div>"
  );
}
export function settingsPage(state, { button: b, row }) {
  const v = state.game.valley,
    { graphics, backup } = state;
  const html =
    "<h2>Sound</h2>" +
    toggle("Sound", "Music and effects.", v.sound, "audio") +
    volume(v) +
    "<h2>Picture</h2>" +
    toggle(
      "Clear view",
      "Hides rain, fog and night. The weather still waters crops.",
      v.clearView,
      "clearView",
    ) +
    (graphics.guarded
      ? ""
      : toggle(
          "Simple graphics",
          "For slower phones and computers.",
          v.lightweight,
          "graphics",
        ) +
        (v.lightweight
          ? ""
          : toggle(
              "Save battery",
              "Limits the game to 60 frames a second.",
              v.frameLimit === 60,
              "frameLimit",
            ))) +
    '<p><small id="graphicsStats">' +
    graphics.describe() +
    "</small></p><h2>Your farm</h2><p>" +
    (state.importFarm
      ? "The farm is saved in this browser. Export a copy before you clear your browser or change devices."
      : "Export a copy to play it on another device.") +
    "</p>" +
    group(
      b("Export farm", "exportFarm", false, true) +
        (state.importFarm ? b("Import farm", "importFarm") : ""),
    ) +
    (backup
      ? toggle(
          "Back up to a file",
          "Updates every two minutes while this tab is open.",
          backup.active,
          "fileBackup",
        )
      : "") +
    "<h2>Advanced</h2>" +
    row(
      "building1",
      "Farm tools",
      "Reports, work areas, layouts and big orders. You never need these.",
      b("Open", "farmTools"),
    );
  return { title: "Settings", html, foot: "", tabs: [] };
}
const PREVIEW = [
  ["Morning", 0],
  ["Rain", 8],
  ["Sunset", 10],
  ["Night", 14],
  ["Next day", 24],
  ["Next season", 72],
];
export function todayPage(state, { button: b, row }) {
  const s = state.game,
    c = calendar(s),
    festival = festivalAt(s),
    visitor = schedule(s).ivy ? "Ivy" : "Milo",
    seasonal = crops.findIndex((crop) => crop.season === c.season);
  const html =
    '<div class="season-banner"><b>' +
    seasons[c.season] +
    " · Day " +
    (c.day + 1) +
    "</b><strong>" +
    c.time +
    " · " +
    c.weather +
    "</strong></div><p>A day lasts 30 minutes. Seasons change every three days.</p>" +
    row(
      "building49",
      festival.name,
      "The farm festival. Enter your best goods for a prize.",
      b("Open", "festival"),
    ) +
    row(
      visitor.toLowerCase(),
      visitor + "’s cart",
      "Trades that change with every visit.",
      b("Open", "merchant"),
    ) +
    (seasonal >= 0
      ? row(
          "seeds" + seasonal,
          crops[seasonal].name + " season",
          "These seeds are only sold in " +
            seasons[c.season].toLowerCase() +
            ".",
          b("Seeds", "seeds"),
        )
      : "") +
    row(
      "goods0",
      "Collection",
      "Everything you have grown and made.",
      b("Open", "collection"),
    ) +
    (state.tour
      ? "<h2>Preview</h2>" +
        group(PREVIEW.map(([name, n]) => b(name, "skip:" + n)).join(""))
      : "");
  return { title: "Today", html, foot: "", tabs: [] };
}
