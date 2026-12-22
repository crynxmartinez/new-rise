import { routeMap } from "./routes.js";
self.onmessage = ({ data: { mask, side, entrance, generation } }) => {
  const { regions, next } = routeMap(mask, side, entrance);
  self.postMessage({ regions, next, generation }, [
    regions.buffer,
    next.buffer,
  ]);
};
