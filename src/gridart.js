import { utilityIcon } from "./utilityicons.js";
import { buildings } from "./land.js";
import { power, electric, flow } from "./grid.js";
import { cablePreview } from "./cable.js";
import { waterPreview } from "./waterreach.js";
import { impact } from "./utilityplans.js";
import {
  large,
  closed,
  control,
  joins,
  noSource,
  districtColors,
  zoneOf,
} from "./lines.js";
import {
  WIND,
  SOLAR,
  BATTERY,
  RELAY,
  PUMP,
  BACKUP,
  TOWER,
  RAIN,
  FILTER,
} from "./sites.js";
const gold = "#ffda4e",
  blue = "#52deff",
  bad = "#ff6c55",
  amber = "#ffa040";
const sources = new Set([
  2,
  8,
  WIND,
  SOLAR,
  BATTERY,
  RELAY,
  PUMP,
  BACKUP,
  TOWER,
  RAIN,
  FILTER,
]);
function dot(g, x, y, r, color, stroke = "#112932") {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fillStyle = color;
  g.fill();
  g.lineWidth = 2;
  g.strokeStyle = stroke;
  g.stroke();
}
function pipeColor(grid, layer, i, showDistrict) {
  const net = (layer === "c" ? grid : grid.water).nets.get(grid[layer][i]);
  if (closed(grid.lines[layer][i])) return bad;
  if (showDistrict) return districtColors[zoneOf(grid.lines[layer][i])];
  if (!net?.active) return "#a2afbb";
  if (layer === "w" && grid.dist[i] > grid.limit) return bad;
  if (net.demand > net.used) return amber;
  return layer === "c" ? gold : blue;
}
const size = 8,
  side = 100 * size;
const colors = new Map();
function packed(color) {
  if (!colors.has(color)) {
    const rgba = new Uint8Array([
      parseInt(color.slice(1, 3), 16),
      parseInt(color.slice(3, 5), 16),
      parseInt(color.slice(5, 7), 16),
      255,
    ]);
    colors.set(color, new Uint32Array(rgba.buffer)[0]);
  }
  return colors.get(color);
}
const powerSite = (id) =>
  !!electric[id] || [WIND, SOLAR, BATTERY, BACKUP, RELAY].includes(id);
const waterSite = (id) =>
  !!flow[id] || [2, 8, PUMP, RAIN, TOWER, FILTER].includes(id);
function siteColor(grid, p, i, layer) {
  const watts = powerSite(p.building),
    water = waterSite(p.building);
  if ((layer === "c" && !watts) || (layer === "w" && !water)) return null;
  if (p.until || grid.sleep.has(i)) return "#909ba0";
  const supplied =
    layer === "c" ? grid.lit.has(i) : layer === "w" && grid.water.lit.has(i);
  const fault = grid.faults.get(i);
  if (!supplied && fault) return /shortage|overload/.test(fault) ? amber : bad;
  if (layer) return layer === "c" ? gold : blue;
  return water && watts ? "#93f8cd" : watts ? gold : blue;
}
// Each line and site stays inside its own 8 x 8 cell, including joins.
// Finish both layers of one row before exposing it on the map.
function paintRow(art, grid, plots, row) {
  const first = row * 100,
    end = first + 100,
    pixels = art.pixels;
  pixels.fill(0, row * size * side, (row + 1) * size * side);

  for (const layer of art.filter ? [art.filter] : ["c", "w"]) {
    const mask = grid.lines[layer],
      d = art.filter ? 4 : layer === "c" ? 2 : 5;
    for (let i = first; i < end; i++) {
      const v = mask[i];
      if (!v) continue;
      const x = i % 100,
        pos = (Math.floor(i / 100) * size + d) * side + x * size + d;
      const color = packed(pipeColor(grid, layer, i, art.districts));
      const a = x && joins(v, mask[i - 1]) ? -d : 0,
        b = x < 99 && joins(v, mask[i + 1]) ? size - d : 1;
      const u = joins(v, mask[i - 100]) ? -d : 0,
        t = joins(v, mask[i + 100]) ? size - d : 1;
      const thick = large(v);
      for (let k = a; k < b; k++) {
        pixels[pos + k] = color;
        if (thick) pixels[pos + k + side] = color;
      }
      for (let k = u; k < t; k++) {
        pixels[pos + k * side] = color;
        if (thick) pixels[pos + k * side + 1] = color;
      }
      if (control(v)) pixels[pos] = packed(closed(v) ? bad : "#79f4ae");
    }
  }
  for (let i = first; i < end; i++) {
    if (!grid.sites.has(i)) continue;
    const pos = (Math.floor(i / 100) * size + 4) * side + (i % 100) * size + 4;
    const ink = siteColor(grid, plots[i], i, art.filter);
    if (!ink) continue;
    const color = packed(ink);
    for (let row = -1; row <= 1; row++)
      pixels.fill(color, pos + row * side - 1, pos + row * side + 2);
  }
}
function overview(ctx, m, grid, cells, plots) {
  if (!m.mini) {
    const canvas = document.createElement("canvas");
    canvas.width = canvas.height = side;
    const buffer = canvas.getContext("2d", { willReadFrequently: true });
    const image = buffer.createImageData(side, side);
    m.mini = {
      canvas,
      buffer,
      image,
      pixels: new Uint32Array(image.data.buffer),
    };
  }
  const art = m.mini;
  if (
    art.plan !== grid.lines ||
    art.filter !== m.layerFilter ||
    art.districts !== m.districts ||
    art.revision !== grid.visual
  ) {
    art.row = 0;
    art.buffer.clearRect(0, 0, side, side);
    art.plan = grid.lines;
    art.filter = m.layerFilter;
    art.districts = m.districts;
    art.revision = grid.visual;
  }
  // A cold 20,000-line map can take several frames. Only upload new rows.
  if (art.row < 100) {
    const start = art.row,
      deadline = performance.now() + 1.5;
    do {
      paintRow(art, grid, plots, art.row++);
    } while (art.row < 100 && performance.now() < deadline);
    art.buffer.putImageData(
      art.image,
      0,
      0,
      0,
      start * size,
      side,
      (art.row - start) * size,
    );
  }
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.transform(
    48 / size,
    23 / size,
    -38 / size,
    29 / size,
    cells[0].x - 5,
    cells[0].y - 26,
  );
  ctx.drawImage(art.canvas, 0, 0);
  ctx.restore();
}
// Cache the underground drawing while ordinary actors and weather keep moving.
function raster(g, state, cells, visible, grid) {
  const { camera: c, management: m } = state;
  const key = [
    c.x,
    c.y,
    c.z,
    g.canvas.width,
    g.canvas.height,
    m.layerFilter,
    m.districts,
    grid.visual,
  ].join();
  if (m.art?.key === key && m.art.plan === grid.lines) return m.art.canvas;
  const canvas = m.art?.canvas || document.createElement("canvas");
  if (canvas.width !== g.canvas.width) canvas.width = g.canvas.width;
  if (canvas.height !== g.canvas.height) canvas.height = g.canvas.height;
  const ctx = canvas.getContext("2d");
  ctx.resetTransform();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(g.getTransform());
  ctx.lineJoin = ctx.lineCap = "round";
  const both = !m.layerFilter;
  for (const layer of both ? ["c", "w"] : [m.layerFilter]) {
    const dy = both ? (layer === "c" ? -5 : 5) : 0,
      mask = grid.lines[layer],
      paths = new Map(),
      marks = [];
    for (const { i, x, y } of visible) {
      const value = mask[i];
      if (!value) continue;
      const color = pipeColor(grid, layer, i, m.districts),
        width = large(value) ? 9 : 5;
      const k = color + width;
      if (!paths.has(k)) paths.set(k, { path: new Path2D(), color, width });
      const path = paths.get(k).path;
      path.moveTo(x, y + dy);
      path.lineTo(x + 0.1, y + dy);
      for (const j of [i - 100, i + 100, i - 1, i + 1]) {
        if (!joins(value, mask[j]) || Math.abs((i % 100) - (j % 100)) > 1)
          continue;
        path.moveTo(x, y + dy);
        path.lineTo((x + cells[j].x) / 2, (y + cells[j].y) / 2 + dy);
      }
      if (control(value)) marks.push([x, y + dy, closed(value)]);
    }
    for (const { path, color, width } of paths.values()) {
      ctx.lineWidth = width + 3;
      ctx.strokeStyle = "#0b202e";
      ctx.stroke(path);
      ctx.lineWidth = width;
      ctx.strokeStyle = color;
      ctx.stroke(path);
    }
    for (const [x, y, off] of marks) {
      dot(ctx, x, y, 9, off ? bad : "#79f4ae");
      ctx.strokeStyle = "#143038";
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(x - 5, y);
      ctx.lineTo(x + 5, y);
      ctx.stroke();
      if (off) {
        ctx.beginPath();
        ctx.moveTo(x, y - 5);
        ctx.lineTo(x, y + 5);
        ctx.stroke();
      }
    }
  }
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.font = "bold 12px system-ui";
  for (const { i, x, y } of visible) {
    if (!grid.sites.has(i)) continue;
    const p = state.game.plots[i],
      id = p.building;
    const color = siteColor(grid, p, i, m.layerFilter);
    if (!color) continue;
    if (
      !(m.layerFilter !== "w" && control(grid.lines.c[i])) &&
      !(m.layerFilter !== "c" && control(grid.lines.w[i]))
    )
      dot(ctx, x, y, sources.has(id) ? 10 : 7, color);
    if (c.z < 0.5) continue;
    const label = {
      2: "Well",
      7: "Trough",
      8: "Tank",
      9: "Channel",
      10: "Sprinkler",
      63: "Industrial",
      11: "Bakery",
      12: "Dairy",
      20: "Glass",
      52: "Wind",
      53: "Solar",
      54: "Battery",
      56: "Relay",
      57: "Pump",
      59: "Tower",
      60: "Rain",
      61: "Filter",
      62: "Backup",
    }[id];

    const title = label || buildings[id].name;
    const showPower = powerSite(id) && m.layerFilter !== "w";
    const showWater = waterSite(id) && m.layerFilter !== "c";
    const icons = (Number(!!showPower) + Number(!!showWater)) * 14;
    const w = ctx.measureText(title).width + icons + 11;
    ctx.save();
    ctx.translate(x, y - 12);
    const scale = Math.min(1.15, 1 / c.z);
    ctx.scale(scale, scale);
    ctx.fillStyle = "#122e32";
    ctx.beginPath();
    ctx.roundRect(-w / 2, -20, w, 19, 5);
    ctx.fill();
    let left = -w / 2 + 10;
    if (showPower) {
      utilityIcon(ctx, "power", left, -11, 15);
      left += 14;
    }
    if (showWater) utilityIcon(ctx, "water", left, -11, 15);
    ctx.fillStyle = color;
    ctx.fillText(title, icons / 2, -10);
    ctx.restore();
  }
  m.art = { canvas, key, plan: grid.lines };
  return canvas;
}
export function drawGrid(g, state, cells, visible) {
  const grid = power(state.game),
    m = state.management;
  const image =
    state.camera.z < 0.48 ? null : raster(g, state, cells, visible, grid);
  g.save();
  g.resetTransform();
  g.globalAlpha = 1;
  g.fillStyle = "#132e3c86";
  g.fillRect(0, 0, g.canvas.width, g.canvas.height);
  if (image) g.drawImage(image, 0, 0);
  g.restore();
  if (!image) overview(g, m, grid, cells, state.game.plots);
  const q = m.preview || m.pending;
  const path = q?.district ? [] : q?.ids || [],
    focus = cells[state.hover] || cells[m.site];
  g.save();
  g.lineJoin = g.lineCap = "round";
  const water = !q?.district && waterPreview(grid, q),
    cable = !q?.district && cablePreview(state.game, grid, q);
  if (!q && m.trace && m.site === m.traceSite && m.route?.length) {
    if (m.traced !== m.route) {
      m.traced = m.route;
      m.tracePath = new Path2D();
      for (const i of m.route) m.tracePath.lineTo(cells[i].x, cells[i].y);
    }
    const color = m.trace === "c" ? gold : blue;
    g.strokeStyle = "#061c28";
    g.lineWidth = 13;
    g.stroke(m.tracePath);
    g.strokeStyle = color;
    g.lineWidth = 9;
    g.stroke(m.tracePath);
    g.setLineDash([5, 7]);
    g.lineWidth = 3;
    g.strokeStyle = "white";
    g.stroke(m.tracePath);
    g.setLineDash([]);
    const source = cells[m.route[0]];
    dot(g, source.x, source.y, 13, color, "white");
  }
  if (water) {
    const color = (i) =>
      closed(water.mask[i])
        ? bad
        : water.dist[i] === noSource
          ? "#a2afbb"
          : water.dist[i] > grid.limit
            ? bad
            : blue;
    g.lineWidth = 13;
    g.strokeStyle = "#0b202e";
    g.beginPath();
    for (const i of path) g.lineTo(cells[i].x, cells[i].y);
    g.stroke();
    // Batch continuous runs, splitting only where pressure changes at a tile edge.
    g.lineWidth = 9;
    let previous = cells[path[0]],
      ink = color(path[0]);
    g.strokeStyle = ink;
    g.beginPath();
    g.moveTo(previous.x, previous.y);
    for (let k = 1; k < path.length; k++) {
      const i = path[k],
        cell = cells[i],
        next = color(i);
      if (next !== ink) {
        const x = (previous.x + cell.x) / 2,
          y = (previous.y + cell.y) / 2;
        g.lineTo(x, y);
        g.stroke();
        g.beginPath();
        g.moveTo(x, y);
        g.strokeStyle = ink = next;
      }
      g.lineTo(cell.x, cell.y);
      previous = cell;
    }
    g.stroke();
    const overview = state.camera.z < 0.48;
    for (const i of path) {
      const { x, y } = cells[i],
        d = water.dist[i];
      const stop = closed(water.mask[i]) || (d > grid.limit && d !== noSource);
      const limit = d === grid.limit && !large(water.mask[i]);
      if (overview && path.length > 1 && !limit && i !== q.b) continue;
      dot(g, x, y, stop || limit ? 9 : 5, limit ? "#ffeca2" : color(i));
      if (stop || limit) {
        g.fillStyle = "#112932";
        g.font = "bold 13px system-ui";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(stop ? "×" : String(grid.limit), x, y);
      }
    }
  } else if (path.length) {
    const wire =
      cable?.tone === "bad" ? bad : cable?.tone === "warn" ? amber : gold;
    g.strokeStyle = q.error
      ? bad
      : q.tool.startsWith("cut")
        ? "#ff946b"
        : q.layer === "c"
          ? wire
          : blue;
    g.lineWidth = 9;
    g.beginPath();
    for (const i of path) {
      const { x, y } = cells[i];
      g.lineTo(x, y);
    }
    g.stroke();
    for (const i of path) {
      const { x, y } = cells[i];
      dot(g, x, y, 5, cable ? wire : "#fff");
    }
    if (cable) {
      const mark = (i, on) => {
        const { x, y } = cells[i];
        dot(g, x, y, 11, on ? "#93f8cd" : bad);
        g.fillStyle = "#112932";
        g.font = "bold 15px system-ui";
        g.textAlign = "center";
        g.textBaseline = "middle";
        g.fillText(on ? "✓" : "×", x, y);
      };
      if (cable.target !== undefined) mark(cable.target, cable.powered);
      for (const i of cable.lost || []) if (i !== cable.target) mark(i, false);
    }
  }
  if (q && q === m.pending) {
    const result = impact(state.game, grid, q);
    if (result?.lost.length) {
      if (m.lastLoss !== result) {
        m.lastLoss = result;
        m.lossPath = new Path2D();
        for (const { i } of result.lost) {
          const { x, y } = cells[i];
          m.lossPath.moveTo(x + 13, y);
          m.lossPath.arc(x, y, 13, 0, 2 * Math.PI);
        }
      }
      g.lineWidth = 3;
      g.strokeStyle = "#ff693c";
      g.stroke(m.lossPath);
    }
  }
  if (focus) {
    g.strokeStyle = "#fff";
    g.lineWidth = 2.5;
    g.beginPath();
    g.arc(focus.x, focus.y, 16, 0, Math.PI * 2);
    g.stroke();
  }
  g.restore();
}
