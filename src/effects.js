import { oval } from "./cropart.js";

// Short bursts for the things players do most. Each piece follows a simple
// arc worked out from its index, so nothing is stored per particle.
export const EFFECT_MS = 1150;
const palettes = {
  plant: ["#b9e86a", "#7cc345", "#579b38"],
  unplow: ["#c28c56", "#dcb283", "#9dce59"],
  harvest: ["#8ed043", "#ffd34e", "#5ea332", "#ffb02e"],
  water: ["#8fe5ff", "#4db9ea", "#d9f8ff"],
  coin: ["#ffe588", "#ffc63d", "#fff6cf"],
  dust: ["#c28c56", "#dcb283"],
  party: ["#ff6f61", "#ffd34e", "#4fc3b1", "#b98af0", "#fff6da"],
  spark: ["#ffe791"],
};
const pieces = { party: 44, harvest: 12, coin: 9, water: 9 };
// Bound the visual backlog independently of the number of jobs completed.
// Leave room for a celebration even when a large field is being brushed.
export function queueEffect(state, fx) {
  const list = state.effects;
  const limit = state.lowPower ? 18 : 36;
  if (fx.kind === "party") {
    const old = list.findIndex((e) => e.kind === "party");
    if (old >= 0) list.splice(old, 1);
  }
  while (list.length >= limit) list.splice(list[0].kind === "party" ? 1 : 0, 1);
  list.push(fx);
}

export function pruneEffects(list, now) {
  let keep = 0;
  for (const fx of list) if (!effectDone(fx, now)) list[keep++] = fx;
  list.length = keep;
}

export function drawEffect(g, fx, now, lowPower) {
  const life = fx.kind === "party" ? 2600 : EFFECT_MS;
  const a = (now - fx.start) / life;
  if (!(a >= 0 && a < 1)) return;
  // Drag tools pass their tool name, even when they have no custom effect.
  const requested = fx.dust ? "dust" : fx.kind;
  const kind = Object.hasOwn(palettes, requested) ? requested : "spark",
    colors = palettes[kind],
    party = kind === "party";
  const count = Math.ceil((pieces[kind] ?? 9) * (lowPower ? 0.35 : 1));
  g.save();
  g.translate(fx.x, fx.y);
  g.globalAlpha = Math.min(1, (1 - a) * 3);
  const rise = party ? 190 : kind === "spark" || kind === "dust" ? 26 : 54,
    spread = party ? 150 : 32;
  for (let j = 0; j < count; j++) {
    const angle = j * 2.4,
      power = 0.55 + ((j * 7) % 10) / 22;
    const x = Math.cos(angle) * spread * a * power * (party ? 1.3 : 1);
    const y =
      -rise * power * Math.sin(Math.PI * Math.min(1, a * 1.15)) +
      Math.sin(angle) * 14 * a;
    const size = (party ? 5 : 4.4) * (1 - a * 0.7);
    oval(
      g,
      x,
      y - (party ? 90 : 8),
      size,
      kind === "harvest" || party ? size * 0.45 : size * 0.8,
      colors[j % colors.length],
      angle + a * 9,
    );
  }
  if (fx.text) {
    // The label pops in slightly oversized, then settles as it floats up.
    const pop = 1 + 0.35 * Math.max(0, 1 - a * 7);
    g.translate(0, -30 - 44 * (1 - (1 - a) ** 2));
    g.scale(pop, pop);
    g.font = "bold 15px system-ui";
    g.textAlign = "center";
    g.lineWidth = 3;
    g.strokeStyle = "#243c32";
    g.fillStyle = "#fff2b5";
    g.strokeText(fx.text, 0, 0);
    g.fillText(fx.text, 0, 0);
  }
  g.restore();
}
export const effectDone = (fx, now) =>
  !Number.isFinite(fx.start) ||
  now - fx.start >= (fx.kind === "party" ? 2600 : EFFECT_MS);
