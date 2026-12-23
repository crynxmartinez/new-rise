// New farms start with the few tools they can use. The rest appear when the
// barn unlocks them, or earlier if the farm already relies on them.
const placed = (p) => p?.building !== undefined || p?.item !== undefined;
export function unlockedTools(s) {
  const grown = s.level >= 2,
    crew = s.level >= 4 || Object.keys(s.valley.workers).length > 0;
  return {
    utilities: grown,
    manager: grown || crew,
    crew,
    social: grown || !!s.valley.village?.guest,
    demolish: grown || s.plots.some(placed),
  };
}
const NEW_MS = 9000;
let shown;
// Buttons that appear during play glow once. Nothing glows on the first call.
export function revealTools(s, find) {
  const tools = unlockedTools(s);
  for (const [id, open] of Object.entries(tools)) {
    const button = find(id);
    if (button.hidden === !open) continue;
    button.hidden = !open;
    if (open && shown) {
      button.classList.add("unlocked");
      setTimeout(() => button.classList.remove("unlocked"), NEW_MS);
    }
  }
  const { classList } = document.body;
  classList.toggle("no-crew", !tools.crew);
  classList.toggle("no-manager", !tools.manager);
  shown = true;
}
