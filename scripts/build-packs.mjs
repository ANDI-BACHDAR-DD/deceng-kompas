// Turns the raw sources in scripts/source into the packs of the app: npm run packs
// Heights: AWS Terrain Tiles (terrarium, zoom 12). Trails: OpenStreetMap.
import { createHash } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import sharp from "sharp";
import { distance } from "../src/lib/geo.ts";
import { encodeGrid, fromGrid, heightAt, toGrid } from "../src/lib/grid.ts";

const root = new URL("..", import.meta.url);
const source = new URL("scripts/source/", root);

/** @param {number} tx @param {number} ty */
async function tile(tx, ty) {
  const { data, info } = await sharp(new URL(`tiles/12-${tx}-${ty}.png`, source).pathname).removeAlpha().raw().toBuffer({ resolveWithObject: true });
  if (info.width !== 256 || info.height !== 256 || info.channels !== 3) throw new Error(`Tile ${tx}/${ty} has the wrong shape`);
  return Float32Array.from({ length: 65_536 }, (_, i) => data[i * 3] * 256 + data[i * 3 + 1] + data[i * 3 + 2] / 256 - 32_768);
}

/** @param {number[]} columns @param {number[]} rows @returns {Promise<import("../src/lib/grid.ts").Grid>} */
async function mosaic(columns, rows) {
  const width = columns.length * 256;
  const metres = new Int16Array(width * rows.length * 256);
  for (const [r, ty] of rows.entries())
    for (const [c, tx] of columns.entries()) {
      const heights = await tile(tx, ty);
      for (let i = 0; i < 65_536; i++) metres[(r * 256 + (i >> 8)) * width + c * 256 + (i & 255)] = Math.round(heights[i]);
    }
  return { x0: columns[0] * 256, y0: rows[0] * 256, width, height: rows.length * 256, metres };
}

/** Cuts out the part between two corners. @param {import("../src/lib/grid.ts").Grid} grid @param {[number, number, number, number]} box south, west, north, east */
function cut(grid, [south, west, north, east]) {
  const a = toGrid(grid, north, west);
  const b = toGrid(grid, south, east);
  const [left, top, right, bottom] = [Math.floor(a.x), Math.floor(a.y), Math.ceil(b.x), Math.ceil(b.y)];
  if (left < 0 || top < 0 || right >= grid.width || bottom >= grid.height) throw new Error("The tiles do not cover this box");
  const [width, height] = [right - left + 1, bottom - top + 1];
  const metres = new Int16Array(width * height);
  for (let y = 0; y < height; y++) metres.set(grid.metres.subarray((top + y) * grid.width + left, (top + y) * grid.width + left + width), y * width);
  return { x0: grid.x0 + left, y0: grid.y0 + top, width, height, metres };
}

const mercator = 20_037_508.342789244;
/** @param {string} name @returns {{lat: number, lon: number}[]} */
function trail(name) {
  /** @type {{lat: number, lon: number}[]} */
  const points = [];
  /** @type {[number, number] | null} */
  let origin = null;
  for (const line of readFileSync(new URL(name, source), "utf8").split("\n")) {
    if (line.startsWith("#")) continue;
    if (line.startsWith("@")) {
      const [x, y] = line.slice(1).split(",").map(Number);
      origin = [x, y];
      continue;
    }
    for (const pair of line.split(" ").filter(Boolean)) {
      const [a, b] = pair.split(",");
      if (!origin) points.push({ lat: -Number(`7.${a}`), lon: Number(`110.${b}`) });
      else points.push({ lat: (Math.atan(Math.sinh((Math.PI * (origin[1] - Number(b))) / mercator)) * 180) / Math.PI, lon: ((origin[0] + Number(a)) / mercator) * 180 });
    }
  }
  // Two pieces that meet share a point. Keep it once.
  return points.filter((p, i) => i === 0 || distance(points[i - 1], p) > 0.5);
}

/**
 * Puts the trail on the ground: a point every 20 m or so, with every bend kept, and heights that are
 * averaged over 100 m, because steps of the 38 m grid would otherwise count as climbs.
 * @param {{lat: number, lon: number}[]} line @param {import("../src/lib/grid.ts").Grid} grid
 */
function onGround(line, grid) {
  /** @type {{lat: number, lon: number}[]} */
  const dense = [];
  for (let i = 0; i < line.length - 1; i++) {
    const [a, b] = [line[i], line[i + 1]];
    const parts = Math.max(1, Math.round(distance(a, b) / 20));
    for (let k = 0; k < parts; k++) dense.push({ lat: a.lat + ((b.lat - a.lat) * k) / parts, lon: a.lon + ((b.lon - a.lon) * k) / parts });
  }
  dense.push(line[line.length - 1]);
  const at = [0];
  for (let i = 1; i < dense.length; i++) at.push(at[i - 1] + distance(dense[i - 1], dense[i]));
  const raw = dense.map((p) => {
    const height = heightAt(grid, p.lat, p.lon);
    if (height === null) throw new Error("The trail leaves the grid");
    return height;
  });
  return dense.map((p, i) => {
    let sum = 0;
    let weight = 0;
    for (let k = 0; k < dense.length; k++) {
      const w = 1 - Math.abs(at[k] - at[i]) / 50;
      if (w <= 0) continue;
      sum += raw[k] * w;
      weight += w;
    }
    return [Number(p.lat.toFixed(6)), Number(p.lon.toFixed(6)), Number((sum / weight).toFixed(1))];
  });
}

const java = await mosaic([3303, 3304, 3305], [2132, 2133, 2134, 2135]);
const lombok = await mosaic([3372, 3373], [2143, 2144]);

/** @type {{ id: string, grid: import("../src/lib/grid.ts").Grid, box: [number, number, number, number], trail: string }[]} */
const packs = [
  { id: "merapi", grid: java, box: [-7.7, 110.325, -7.47, 110.565], trail: "merapi-selo.txt" },
  { id: "merbabu", grid: java, box: [-7.505, 110.375, -7.405, 110.49], trail: "merbabu-suwanting.txt" },
  { id: "rinjani", grid: lombok, box: [-8.49, 116.37, -8.325, 116.54], trail: "rinjani-sembalun.txt" },
];

mkdirSync(new URL("public/terrain/", root), { recursive: true });
/** @type {Record<string, unknown>} */
const built = {};
for (const pack of packs) {
  const grid = cut(pack.grid, pack.box);
  const file = gzipSync(encodeGrid(grid), { level: 9 });
  const sha256 = createHash("sha256").update(file).digest("hex");
  writeFileSync(new URL(`public/terrain/${pack.id}.dkg`, root), file);
  let top = 0;
  for (let i = 0; i < grid.metres.length; i++) if (grid.metres[i] > grid.metres[top]) top = i;
  const summit = fromGrid(grid, top % grid.width, Math.floor(top / grid.width));
  const line = onGround(trail(pack.trail), grid);
  built[pack.id] = { terrain: { url: `/terrain/${pack.id}.dkg?v=${sha256.slice(0, 8)}`, bytes: file.length, sha256, x0: grid.x0, y0: grid.y0, width: grid.width, height: grid.height }, trail: line };
  const between = line.slice(1).map((p, i) => distance({ lat: line[i][0], lon: line[i][1] }, { lat: p[0], lon: p[1] }));
  const climb = line.slice(1).reduce((sum, p, i) => sum + Math.max(0, p[2] - line[i][2]), 0);
  console.log(`${pack.id}: ${grid.width}x${grid.height}, ${Math.round(file.length / 1000)} KB, top ${grid.metres[top]} m at ${summit.lat.toFixed(5)}, ${summit.lon.toFixed(5)}; trail ${line.length} points, ${Math.round(between.reduce((a, b) => a + b, 0))} m, widest step ${Math.round(Math.max(...between))} m, climb ${Math.round(climb)} m, ${line[0][2]} to ${line[line.length - 1][2]} m`);
}
writeFileSync(new URL("src/data/packs.generated.json", root), `${JSON.stringify(built)}\n`);
