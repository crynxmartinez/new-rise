import {
  familyPage,
  rehome,
  rehomeBlock,
  priceFor,
  describeGenes,
} from "./family.js";
import {
  traits,
  species,
  animalName,
  validName,
  maturity,
} from "./livestock.js";
import { buildings } from "./land.js";
import { yards, homeCapacity, homeSpace, accepts } from "./pastures.js";
import { gameNow } from "./clock.js";
import { gaps, moveGroup, penStats } from "./operations.js";
export function herdPanel(
  state,
  dialog,
  { button: b, portrait, open, tool, commit, refresh, say },
) {
  const s = state.game,
    selected = new Set();
  let availableOnly = false,
    bySpecies = "",
    age = "",
    status = "",
    home = "",
    filter = "",
    sort = "name",
    message = "";
  const pos = (i) => (i % 100) + 1 + ", " + (Math.floor(i / 100) + 1);
  function list() {
    const now = gameNow();
    const rows = s.animals
      .map((a, i) => ({
        a,
        i,
        name: animalName(i, s),
        young: a.born && now - a.born < maturity ? "Young" : "Adult",
        product: a.ready <= now ? "Ready" : "Producing",
      }))
      .filter(
        ({ a, young, product }) =>
          (!filter ||
            (filter === "star"
              ? a.favorite
              : String(a.trait || 0) === filter)) &&
          (!age || young === age) &&
          (!bySpecies || +bySpecies === a.kind) &&
          (!status || product === status) &&
          (!home || home === String(a.home ?? "free")),
      );
    return rows.sort((a, b) =>
      sort === "name"
        ? a.name.localeCompare(b.name)
        : sort === "age"
          ? (b.a.born || 0) - (a.a.born || 0)
          : sort === "kind"
            ? a.a.kind - b.a.kind
            : sort === "home"
              ? (a.a.home ?? 10000) - (b.a.home ?? 10000)
              : a.a.ready - b.a.ready,
    );
  }
  function select(key, label, current, options, all = true) {
    return (
      "<label>" +
      label +
      '<select aria-label="' +
      label +
      '" data-herd="' +
      key +
      '">' +
      (all ? '<option value="">All</option>' : "") +
      options
        .map(
          ([id, name]) =>
            '<option value="' +
            id +
            '" ' +
            (String(id) === current ? "selected" : "") +
            ">" +
            name +
            "</option>",
        )
        .join("") +
      "</select></label>"
    );
  }
  dialog.addEventListener("change", (e) => {
    const el = e.target,
      value = el.value;
    switch (el.dataset.herd) {
      case "trait":
        filter = value;
        break;
      case "species":
        bySpecies = value;
        break;
      case "age":
        age = value;
        break;
      case "status":
        status = value;
        break;
      case "home":
        home = value;
        break;
      case "sort":
        sort = value;
        break;
      case "pet":
        if (el.checked) selected.add(+el.value);
        else selected.delete(+el.value);
        dialog.querySelector("#selectedAnimals").textContent =
          selected.size + " selected";
        return;
      default:
        return;
    }
    open("herdDesk");
  });
  function page(view) {
    if (view === "family")
      return familyPage(
        s,
        state.familyId,
        b,
        (icon, name, desc, buttons = "") =>
          '<div class="desk-line">' +
          (icon ? portrait(icon) : "") +
          "<div><b>" +
          name +
          "</b><small>" +
          desc +
          "</small></div>" +
          buttons +
          "</div>",
      );
    if (view !== "herdDesk") return;
    const homes = [...yards(s).homes.keys()].map((i) => [
      i,
      buildings[s.plots[i].building].name + " · " + pos(i),
    ]);
    const title = "Herd manager";
    let html =
      '<div class="desk-filters">' +
      select(
        "species",
        "Species",
        bySpecies,
        species.map((p, i) => [i, p.name]),
      ) +
      select("trait", "Trait", filter, [
        ["star", "Favorites"],
        ...traits.map((name, i) => [i, name]),
      ]) +
      select("age", "Age", age, [
        ["Young", "Young"],
        ["Adult", "Adult"],
      ]) +
      select("status", "Production", status, [
        ["Ready", "Ready"],
        ["Producing", "Producing"],
      ]) +
      select("home", "Home", home, [["free", "Free range"], ...homes]) +
      select(
        "sort",
        "Sort by",
        sort,
        [
          ["name", "Name"],
          ["age", "Youngest"],
          ["kind", "Species"],
          ["home", "Home"],
          ["ready", "Ready first"],
        ],
        false,
      ) +
      "</div>";
    if (message) {
      html += '<p class="desk-note">' + message + "</p>";
      message = "";
    }
    html +=
      "<h2>Move selected animals</h2>" +
      b(availableOnly ? "Show all homes" : "Find room", "availableHomes");
    html +=
      homes
        .map(([i, name]) => {
          const stats = penStats(s, i),
            slots = homeCapacity(s.plots[i]),
            free = homeSpace(s, i);
          const pending = s.animals.filter(
            (a) => a.home === i && a.nest,
          ).length;
          const zone = yards(s).homes.get(i);
          const moving = [...selected].filter(
            (id) => s.animals[id]?.home !== i,
          );
          if (
            availableOnly &&
            (!zone ||
              free - pending < Math.max(1, moving.length) ||
              (bySpecies !== "" && !accepts(s.plots[i].building, +bySpecies)) ||
              moving.some(
                (id) => !accepts(s.plots[i].building, s.animals[id].kind),
              ) ||
              stats.space -
                stats.count -
                s.animals.filter((a) => a.nest && zone.has(a.home)).length <
                Math.max(
                  1,
                  moving.filter(
                    (id) =>
                      !zone.has(s.animals[id].home ?? s.animals[id].pasture),
                  ).length,
                ))
          )
            return "";
          return (
            '<div class="desk-line">' +
            portrait("building" + s.plots[i].building) +
            "<div><b>" +
            name +
            "</b><small>" +
            (slots - free) +
            " / " +
            slots +
            " home · " +
            pending +
            " pending · " +
            stats.count +
            (stats.space
              ? " / " + stats.space + " comfortable spaces"
              : " assigned · check yard") +
            "</small></div>" +
            b("Inspect", "inspectPen:" + i) +
            b(
              free <= 0 ? "Full" : "Move here",
              "moveGroup:" + i,
              !stats.space || free <= 0,
              true,
            ) +
            "</div>"
          );
        })
        .join("") ||
      "<p>No matching space. Check the species, close gates, upgrade or build a fenced home.</p>";
    html +=
      "<h2>Animals</h2>" +
      list()
        .map(
          ({ i, a, name, young, product }) =>
            '<div class="desk-line"><label class="pet-check"><input type="checkbox" aria-label="Select ' +
            name +
            '" data-herd="pet" value="' +
            i +
            '" ' +
            (selected.has(i) ? "checked" : "") +
            ">" +
            portrait("pet" + (i < 5 ? i : 5 + a.kind)) +
            "</label><div><b>" +
            (a.favorite ? "★ " : "") +
            name +
            " · " +
            species[a.kind].name +
            "</b><small>" +
            young +
            " · " +
            product +
            " · " +
            describeGenes(a) +
            " · " +
            (a.home === undefined ? "Free range" : pos(a.home)) +
            "</small></div>" +
            b("Family", "family:" + i) +
            b("Rename", "renamePet:" + i) +
            b("Find", "findPet:" + i) +
            "</div>",
        )
        .join("");
    return {
      title,
      html,
      tabs: [],
      foot:
        b("Animals", "animals") +
        b("Select shown", "markPets") +
        '<b id="selectedAnimals">' +
        selected.size +
        " selected</b>" +
        b("Clear", "unmarkPets"),
    };
  }
  function handle(cmd, id) {
    switch (cmd) {
      case "family":
        state.familyId = id;
        open("family");
        return true;
      case "starPet":
        s.animals[id].favorite = !s.animals[id].favorite;
        commit();
        open("family");
        return true;
      case "rehome":
        if (
          rehomeBlock(s, id, gameNow()) ||
          !confirm(
            "Send " +
              animalName(id, s) +
              " to a neighboring farm for " +
              priceFor(s.animals[id]) +
              " gold? This is permanent.",
          )
        )
          return true;
        if (rehome(state, id)) {
          selected.clear();
          message = "Animal rehomed.";
        }
        break;
      case "findPet":
        tool("");
        state.locateAnimal(id);
        return true;
      case "renamePet": {
        const name = prompt(
          "Animal name · Up to 22 letters, numbers or spaces",
          animalName(id, s),
        );
        if (name === null) return true;
        if (validName(name.trim())) s.animals[id].nickname = name.trim();
        else message = "Choose a shorter name with letters or numbers.";
        break;
      }
      case "moveGroup": {
        message = moveGroup(state, [...selected], id);
        if (!message) {
          selected.clear();
          message = "Animals moved into their new home.";
        }
        break;
      }
      case "availableHomes":
        availableOnly = !availableOnly;
        open("herdDesk");
        return true;
      case "markPets":
        for (const { i } of list()) selected.add(i);
        break;
      case "unmarkPets":
        selected.clear();
        break;
      case "inspectPen": {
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
        return true;
      }
      default:
        return false;
    }
    commit();
    refresh();
    open("herdDesk");
    return true;
  }
  return { page, handle };
}
