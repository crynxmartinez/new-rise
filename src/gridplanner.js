import { smartRoute, rememberImpact } from "./utilityplans.js";

// Keep only the newest request. The worker prices both routes and checks
// downstream outages. No save, worker queues or live buffers change hands.
let planner,
  active,
  serial = 0,
  unavailable = false;
function settle(plan) {
  const request = active;
  active = null;
  clearTimeout(request.timeout);
  request.resolve(plan);
}
function fallback() {
  planner?.terminate();
  planner = null;
  unavailable = true;
  if (active) settle(active.sync());
}
export function planConnection(s, g, layer, target, zone = 0) {
  const sync = () => smartRoute(s, g, layer, target, zone);
  if (unavailable || typeof Worker === "undefined")
    return Promise.resolve(sync());
  if (active) settle(null);
  return new Promise((resolve) => {
    const token = ++serial;
    active = {
      token,
      grid: g,
      timber: s.materials[0],
      resolve,
      sync,
      timeout: setTimeout(fallback, 4000),
    };
    try {
      if (!planner) {
        planner = new Worker(new URL("./src/gridworker.js", document.baseURI), {
          type: "module",
        });
        planner.onmessage = ({ data }) => {
          if (active?.token !== data.token) return;
          rememberImpact(data.plan, active.grid, active.timber, data.forecast);
          settle(data.plan);
        };
        planner.onerror = planner.onmessageerror = fallback;
      }
      const { level, coins, materials, valley } = s;
      const { lines, waterReserve, utilityTech } = valley;
      const plots = [];
      for (const i of g.sites) {
        const {
          building,
          rank,
          priority,
          until,
          volume,
          charge,
          standby,
          fuelUntil,
        } = s.plots[i];
        plots[i] = {
          building,
          rank,
          priority,
          until,
          volume,
          charge,
          standby,
          fuelUntil,
        };
      }
      const farm = {
        level,
        coins,
        materials,
        plots,
        valley: {
          lines,
          waterReserve,
          utilityTech,
          town: { learned: valley.town?.learned },
        },
      };
      const { c, w, sites, limit, dist, lit, sleep, waterOutlets, sky, now } =
        g;
      const grid = {
        c,
        w,
        sites,
        limit,
        dist,
        lit,
        sleep,
        waterOutlets,
        sky,
        now,
        lines: g.lines,
        water: { lit: g.water.lit },
      };
      planner.postMessage({ token, farm, grid, layer, target, zone });
    } catch {
      fallback();
    }
  });
}
