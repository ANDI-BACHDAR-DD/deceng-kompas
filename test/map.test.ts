import { readFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { PACK_IDS, PACKS } from "@/data/packs";
import { move } from "@/lib/geo";
import { contourLines, contours, decodeGrid, type Grid } from "@/lib/grid";
import { part, slopeAt, steepness, stretches } from "@/lib/slope";
import { bounds, circle, CORRIDOR, corridor, tileKey, tileOf } from "@/lib/tiles";
import { nearest, pointAt, toTrack } from "@/lib/track";

const cone = (size = 41): Grid => ({ x0: 0, y0: 0, width: size, height: size, metres: Int16Array.from({ length: size * size }, (_, i) => Math.round(1_000 - 40 * Math.hypot((i % size) - 20, Math.floor(i / size) - 20))) });

describe("contour lines", () => {
  it("joins the pieces of a cone into closed rings", () => {
    const rings = contourLines(cone(), 50).filter((line) => line.level >= 250 && line.level < 1_000);
    expect(new Set(rings.map((line) => line.level)).size).toBe(rings.length);
    for (const { points } of rings) expect(Math.hypot(points[0]![0] - points[points.length - 1]![0], points[0]![1] - points[points.length - 1]![1])).toBeLessThan(1e-6);
  });
  it.each(PACK_IDS)("loses nothing of %s and is far fewer lines than pieces", (id) => {
    const grid = decodeGrid(new Uint8Array(gunzipSync(readFileSync(new URL(`../public/terrain/${id}.dkg`, import.meta.url)))));
    const loose = contours(grid, 50);
    const lines = contourLines(grid, 50);
    const pieces = (loose.thin.length + loose.bold.length) / 4;
    expect(lines.reduce((sum, line) => sum + line.points.length - 1, 0)).toBe(pieces);
    expect(lines.length).toBeLessThan(pieces / 10);
  });
});

describe("tiles along a trail", () => {
  it("knows the tile of a place", () => {
    expect(tileOf({ lat: 0, lon: 0 }, 1)).toEqual({ z: 1, x: 1, y: 1 });
    expect(tileOf({ lat: -7.54, lon: 110.4464 }, 12)).toEqual({ z: 12, x: 3304, y: 2134 });
    expect(tileOf({ lat: 90, lon: 180 }, 3)).toEqual({ z: 3, x: 7, y: 0 });
  });
  it.each(PACK_IDS)("covers every step of %s and stays small", (id) => {
    const { track } = PACKS[id];
    const tiles = corridor(track);
    expect(tiles.length).toBeLessThanOrEqual(CORRIDOR.most);
    const keys = new Set(tiles.map(tileKey));
    expect(keys.size).toBe(tiles.length);
    for (const p of track.points) for (const z of CORRIDOR.zooms) expect(keys.has(tileKey(tileOf(p, z)))).toBe(true);
  });
  it("drops the closest zoom of a long trail instead of asking for more", () => {
    const long = toTrack(Array.from({ length: 200 }, (_, i) => ({ ...move({ lat: -8, lon: 115 }, 45, i * 500), ele: 0 })));
    const tiles = corridor(long);
    expect(tiles.length).toBeLessThanOrEqual(CORRIDOR.most);
    expect(tiles.length).toBeGreaterThan(0);
    expect(Math.max(...tiles.map((tile) => tile.z))).toBeLessThan(16);
  });
  it("finds bounds and draws circles", () => {
    expect(bounds([{ lat: 1, lon: 5 }, { lat: -2, lon: 7 }])).toEqual([5, -2, 7, 1]);
    const ring = circle({ lat: -7.54, lon: 110.4464 }, 3_000, move);
    expect(ring[0]).toEqual(ring[ring.length - 1]);
  });
});

describe("steepness", () => {
  it("has three steps", () => expect([0, 0.19, -0.19, 0.2, -0.39, 0.4, -1].map(steepness)).toEqual([0, 0, 0, 1, 1, 2, 2]));
  it.each(PACK_IDS)("covers %s from end to end without holes", (id) => {
    const { track } = PACKS[id];
    const all = stretches(track);
    expect(all[0]!.from).toBe(0);
    expect(all[all.length - 1]!.to).toBe(track.length);
    all.slice(1).forEach((stretch, i) => expect(stretch.from).toBe(all[i]!.to));
    const points = all.flatMap((stretch) => part(track, stretch.from, stretch.to));
    expect(points.every((p) => nearest(track, p).off < 0.5)).toBe(true);
  });
  it("measures the slope around a place", () => {
    const a = { lat: -7.5, lon: 110.4, ele: 0 };
    const track = toTrack([a, { ...move(a, 0, 1_000), ele: 300 }]);
    expect(slopeAt(track, 500)).toBeCloseTo(0.3, 3);
    expect(slopeAt(track, 0)).toBeCloseTo(0.3, 3);
    expect(pointAt(track, 500).ele).toBeCloseTo(150, 1);
  });
});
