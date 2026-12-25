import { familyPage, rehome, rehomeBlock, priceFor } from "./family.js";
import { animalName, validName } from "./livestock.js";
import { gameNow } from "./clock.js";
import { gaps, penStats } from "./operations.js";

// The page of one animal: its family, name and new home.
export function herdPanel(
  state,
  { button: b, portrait, open, tool, commit, refresh, say },
) {
  const s = state.game;
  const line = (icon, name, desc, buttons = "") =>
    '<div class="desk-line">' +
    (icon ? portrait(icon) : "") +
    "<div><b>" +
    name +
    "</b><small>" +
    desc +
    "</small></div>" +
    buttons +
    "</div>";
  const done = (view, message) => {
    commit();
    refresh();
    open(view);
    if (message) say(message);
  };
  function rename(id) {
    const name = prompt(
      "Animal name · Up to 22 letters, numbers or spaces",
      animalName(id, s),
    );
    if (name === null) return;
    if (!validName(name.trim()))
      return say("Choose a shorter name with letters or numbers");
    s.animals[id].nickname = name.trim();
    done("family");
  }
  function sendAway(id) {
    const agreed =
      !rehomeBlock(s, id, gameNow()) &&
      confirm(
        "Send " +
          animalName(id, s) +
          " to a neighboring farm for " +
          priceFor(s.animals[id]) +
          " gold? This is permanent.",
      );
    if (agreed && rehome(state, id)) done("animals", "Animal rehomed");
  }
  function inspect(id) {
    tool("");
    const tiles = gaps(s, id),
      stats = penStats(s, id);
    state.inspection = { tiles, until: gameNow() + 12000 };
    state.locate(tiles[0] ?? id);
    say(
      tiles.length
        ? "Red · Possible gaps, open gates and loose ends"
        : stats.space
          ? "Fenced · " +
            stats.count +
            " / " +
            stats.space +
            " comfortable spaces"
          : "No closed yard found",
    );
  }
  const commands = {
    family(id) {
      state.familyId = id;
      open("family");
    },
    starPet(id) {
      s.animals[id].favorite = !s.animals[id].favorite;
      done("family");
    },
    rehome: sendAway,
    findPet(id) {
      tool("");
      state.locateAnimal(id);
    },
    renamePet: rename,
    inspectPen: inspect,
  };
  return {
    page: (view) =>
      view === "family" ? familyPage(s, state.familyId, b, line) : undefined,
    handle(cmd, id) {
      if (!Object.hasOwn(commands, cmd)) return false;
      commands[cmd](id);
      return true;
    },
  };
}
