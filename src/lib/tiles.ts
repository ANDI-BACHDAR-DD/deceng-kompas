import type { Point } from "./geo";
import { pointAt, type Track } from "./track";

export type Tile = { z: number; x: number; y: number };
export const tileKey = ({ z, x, y }: Tile): string => `${z}/${x}/${y}`;

export function tileOf(p: Point, z: number): Tile {
  const n = 2 ** z;
  const s = Math.sin((Math.min(85, Math.max(-85, p.lat)) * Math.PI) / 180);
  const clamp = (value: number) => Math.min(n - 1, Math.max(0, Math.floor(value)));
  return { z, x: clamp(((p.lon + 180) / 360) * n), y: clamp((0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * n) };
}

export const CORRIDOR = { zooms: [12, 13, 14, 15, 16], metres: 400, most: 200 } as const;

/**
 * The pictures of the detailed map that somebody on this trail could need: every one within 400 m of it.
 * The server behind them is run by volunteers, so this stays a narrow strip and never becomes a whole region.
 * A long trail loses its closest zoom first.
 */
export function corridor(track: Track): Tile[] {
  const strip = (z: number) => {
    const found = new Map<string, Tile>();
    for (let along = 0; ; along = Math.min(track.length, along + 100)) {
      const p = pointAt(track, along);
      const dLat = CORRIDOR.metres / 111_195;
      const dLon = dLat / Math.cos((p.lat * Math.PI) / 180);
      const [a, b] = [tileOf({ lat: p.lat + dLat, lon: p.lon - dLon }, z), tileOf({ lat: p.lat - dLat, lon: p.lon + dLon }, z)];
      for (let x = a.x; x <= b.x; x++) for (let y = a.y; y <= b.y; y++) found.set(tileKey({ z, x, y }), { z, x, y });
      if (along >= track.length) return [...found.values()];
    }
  };
  const all: Tile[] = [];
  for (const z of CORRIDOR.zooms) {
    const tiles = strip(z);
    if (all.length + tiles.length > CORRIDOR.most) break;
    all.push(...tiles);
  }
  return all;
}

/** Bounds of a line as west, south, east, north, for the map. */
export function bounds(points: readonly Point[]): [number, number, number, number] {
  let [west, south, east, north] = [Infinity, Infinity, -Infinity, -Infinity];
  for (const { lat, lon } of points) {
    west = Math.min(west, lon);
    east = Math.max(east, lon);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  return [west, south, east, north];
}

/** A circle on the ground as a closed line of longitude and latitude. */
export function circle(centre: Point, metres: number, move: (p: Point, heading: number, metres: number) => Point): [number, number][] {
  return Array.from({ length: 97 }, (_, i) => { const p = move(centre, (i % 96) * 3.75, metres); return [p.lon, p.lat]; });
}

