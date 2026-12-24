import { crops } from "./farm.js";

const NOTE_TIME = 2600;
// The highlighted tool already says what it does.
const PLAIN = ["plow", "unplow", "water", "harvest", "plant"];
const $ = (id) => document.getElementById(id);

// Phones have no mouse, right button or keyboard.
export function touchWords(text) {
  return String(text)
    .replace(/ · (Ctrl|Esc|R to )[^·<]*(?=[·<]|$)/g, "")
    .replace(/ · Shift to pan/g, "")
    .replace(/ · Stored in barn/g, "")
    .replace(
      /\bPress Esc (?:when finished|to finish)( assigning)?\./g,
      "Tap Done to finish.",
    )
    .replace(/\bRight-click\b/g, "Tap")
    .replace(/\bMiddle-click\b/g, "Tap")
    .replace(/\bHover\b/g, "Tap")
    .replace(/\bClick\b/g, "Tap")
    .replace(/\bclick\b/g, "tap")
    .replace(/\s+$/, "");
}

// Tool options sit in the two corners beside the tool belt, never on the field.
export function touchBar(state, { tool, open, refresh }) {
  let shown = "",
    described = "",
    timer;
  $("panMap").onclick = () => {
    state.panning = !state.panning;
    refresh();
  };
  $("pickSeed").onclick = () => open("plant");
  $("placeHere").onclick = () => state.placeTouch?.();
  const main = document.querySelector("main");
  const note = $("toolNote");

  function hint(text) {
    clearTimeout(timer);
    note.textContent = text;
    note.hidden = !text;
    if (text) timer = setTimeout(() => (note.hidden = true), NOTE_TIME);
  }
  function off() {
    shown = "";
    state.panning = false;
    hint("");
    main.classList.remove("tooling");
    for (const id of ["panMap", "pickSeed", "placeHere"]) $(id).hidden = true;
  }
  function sync(text) {
    if (!state.tool || state.management) return off();
    main.classList.add("tooling");
    $("mode").textContent = "Done";
    $("panMap").hidden = false;
    $("panMap").setAttribute("aria-pressed", String(!!state.panning));
    const planting = state.tool === "plant";
    $("pickSeed").hidden = !planting;
    if (planting)
      $("pickSeed").textContent =
        crops[state.seed].name + " × " + state.game.seeds[state.seed];
    $("placeHere").hidden = state.touchSite === undefined;
    $("placeHere").textContent =
      state.tool === "construct"
        ? state.planOnly
          ? "Plan here"
          : "Build here"
        : "Move here";
    // Explain a less familiar tool once, briefly. Live box sizes stay visible.
    const words = touchWords(text);
    if (state.boxText) {
      clearTimeout(timer);
      note.textContent = words;
      note.hidden = false;
    } else if (
      state.tool !== shown ||
      !note.hidden ||
      // Turning a building changes its size.
      (state.tool === "construct" && words !== described)
    )
      hint(PLAIN.includes(state.tool) ? "" : words);
    shown = state.tool;
    described = words;
  }
  return { sync, off };
}
