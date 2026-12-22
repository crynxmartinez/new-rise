import { smartRoute, impact } from "./utilityplans.js";
self.onmessage = ({ data: { farm, grid, layer, target, zone, token } }) => {
  const plan = smartRoute(farm, grid, layer, target, zone);
  self.postMessage({
    token,
    plan,
    forecast: impact(farm, grid, plan),
  });
};
