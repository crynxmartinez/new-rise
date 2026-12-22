import { electric, forecastPower } from "./grid.js";
import { closed } from "./lines.js";
import { buildings } from "./land.js";
import { SOLAR } from "./sites.js";

const plans = new WeakMap();
const switchOff = {
  title: "Switch off",
  summary: "Select Switch and click the red switch to restore the connection.",
  tone: "bad",
};
function supplyProblem(s, net) {
  if (net?.backup.length) {
    if (net.backup.every((i) => s.plots[i].standby === false))
      return "Enable automatic backup at the generator.";
    if (!s.materials[0]) return "Stock timber to start the backup generator.";
  }
  if (net?.sources.some((i) => s.plots[i].building === SOLAR))
    return "Solar panels are idle at night. Connect wind power or a charged battery.";
  if (net?.stores.length)
    return "Battery depleted. Connect a running generator to recharge it.";
  return "Connect a generator with Cable and check for switched-off sections.";
}
function report(s, net) {
  const demand = net?.demand || 0,
    supply = net?.generated || 0,
    gap = demand - supply;
  const usage = demand + " kW needed · " + supply + " kW generated.";
  if (!net?.active)
    return {
      title: "No active power source",
      summary: (demand ? demand + " kW needed. " : "") + supplyProblem(s, net),
      tone: "bad",
    };
  if (net.used < demand)
    return {
      title: "Overload · " + gap + " kW short",
      summary: usage + " Add " + gap + " kW or reduce demand.",
      tone: "warn",
    };
  if (gap > 0)
    return {
      title: "Battery support · " + gap + " kW",
      summary: usage + " Add " + gap + " kW before the battery runs out.",
      tone: "warn",
    };
  const spare = gap === 0 ? "At capacity" : -gap + " kW spare";
  if (net.backupKw)
    return {
      title: "Backup power · " + spare,
      summary:
        usage +
        (net.starts
          ? " Starting backup uses " + net.starts + " timber."
          : " Keep timber in stock."),
      tone: "warn",
    };
  return { title: "Power available · " + spare, summary: usage, tone: "good" };
}

export function cableStatus(s, g, i) {
  if (closed(g.lines.c[i])) return switchOff;
  return report(s, g.nets.get(g.c[i]));
}

// Keep the proposed circuit separate from the installed grid. A fresh grid
// invalidates the quote even when only weather or battery charge changed.
export function cablePreview(s, g, q) {
  if (q?.tool !== "cable" || !q.edits.length || !q.ids.length) return null;
  const saved = plans.get(q);
  if (saved?.grid === g && saved.timber === s.materials[0]) return saved.result;
  const mask = g.lines.c.slice();
  for (const [i, v] of q.edits) mask[i] = v;
  const result = q.ids.some((i) => closed(mask[i]))
    ? switchOff
    : connection(s, g, q, mask);
  plans.set(q, { grid: g, timber: s.materials[0], result });
  return result;
}
function connection(s, g, q, mask) {
  const future = forecastPower(s, g, mask),
    group = future.c[q.b],
    net = future.nets.get(group);
  const info = report(s, net);
  const load = (i) => electric[s.plots[i]?.building];
  const name = (i) => buildings[s.plots[i].building].name;
  const endpoint = [q.b, q.a].find((i) => load(i) && !s.plots[i].until);
  const target =
    endpoint ??
    net?.loads.find((i) => !g.c[i]) ??
    net?.loads.find((i) => !g.lit.has(i) && future.lit.has(i));
  const lost =
    net?.loads.filter((i) => g.lit.has(i) && !future.lit.has(i)) || [];
  const displaced = lost.filter((i) => i !== target);
  const notices = [];
  if (target !== undefined) {
    notices.push(
      name(target) +
        " (" +
        load(target) +
        " kW) " +
        (future.lit.has(target)
          ? "will receive power."
          : g.lit.has(target)
            ? "will lose power."
            : "will have no power."),
    );
  }
  if (displaced.length)
    notices.push(
      name(displaced[0]) +
        (displaced.length > 1
          ? " and " + (displaced.length - 1) + " more"
          : "") +
        " will lose power.",
    );
  for (const i of new Set([q.b, q.a])) {
    const root = s.plots[i]?.wing;
    if (root !== undefined && load(root) && future.c[root] !== group) {
      info.tone = "warn";
      info.title = "Building not connected";
      notices.push("Extend the cable to the " + name(root) + " dot.");
    }
    if (load(i) && s.plots[i].until)
      notices.push(name(i) + " needs " + load(i) + " kW after construction.");
  }
  if (notices.length) info.summary = notices.join(" ") + " " + info.summary;
  return { ...info, target, powered: future.lit.has(target), lost };
}
