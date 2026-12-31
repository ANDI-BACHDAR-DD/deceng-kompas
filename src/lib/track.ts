import { bearing, distance, toblerSpeed, type Point, type Point3 } from "./geo.ts";

export type Track = {
  points: readonly Point3[];
  /** Metres from the start to each point, along the surface. */
  at: readonly number[];
  length: number;
};

export function toTrack(points: readonly Point3[]): Track {
  if (points.length < 2) throw new Error("A track needs at least two points");
  const at = [0];
  for (let i = 1; i < points.length; i++) at.push(at[i - 1]! + distance(points[i - 1]!, points[i]!));
  return { points, at, length: at[at.length - 1]! };
}

/** The stretch between points i and i + 1 that holds a distance from the start. */
function stretch(track: Track, along: number): number {
  let low = 0;
  let high = track.at.length - 2;
  while (low < high) {
    const middle = (low + high + 1) >> 1;
    if (track.at[middle]! <= along) low = middle;
    else high = middle - 1;
  }
  return low;
}

/** Where somebody is who walked `along` metres, and which way they face. */
export function pointAt(track: Track, along: number): Point3 & { heading: number; slope: number } {
  const d = Math.min(track.length, Math.max(0, along));
  const i = stretch(track, d);
  const a = track.points[i]!;
  const b = track.points[i + 1]!;
  const run = track.at[i + 1]! - track.at[i]!;
  const t = run > 0 ? (d - track.at[i]!) / run : 0;
  return { lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t, ele: a.ele + (b.ele - a.ele) * t, heading: bearing(a, b), slope: run > 0 ? (b.ele - a.ele) / run : 0 };
}

/**
 * The nearest place on the track, and how far off it a position is.
 * Stretches are a few dozen metres, so each is measured on a flat plane around the position.
 */
export function nearest(track: Track, p: Point): { along: number; off: number } {
  const perLat = 111_195.08;
  const perLon = perLat * Math.cos((p.lat * Math.PI) / 180);
  let best = { along: 0, off: Infinity };
  for (let i = 0; i < track.points.length - 1; i++) {
    const a = track.points[i]!;
    const b = track.points[i + 1]!;
    const ax = (a.lon - p.lon) * perLon;
    const ay = (a.lat - p.lat) * perLat;
    const dx = (b.lon - a.lon) * perLon;
    const dy = (b.lat - a.lat) * perLat;
    const square = dx * dx + dy * dy;
    const t = square > 0 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / square)) : 0;
    const off = Math.hypot(ax + dx * t, ay + dy * t);
    if (off < best.off) best = { along: track.at[i]! + (track.at[i + 1]! - track.at[i]!) * t, off };
  }
  return best;
}

export type Ahead = { distance: number; climb: number; descent: number; seconds: number };

/** What is left between two distances from the start. Walking back down is `from` larger than `to`. */
export function ahead(track: Track, from: number, to = track.length): Ahead {
  const forward = to >= from;
  const [low, high] = [Math.max(0, Math.min(from, to)), Math.min(track.length, Math.max(from, to))];
  const sum: Ahead = { distance: 0, climb: 0, descent: 0, seconds: 0 };
  if (high <= low) return sum;
  for (let i = stretch(track, low); i < track.points.length - 1 && track.at[i]! < high; i++) {
    const start = Math.max(low, track.at[i]!);
    const end = Math.min(high, track.at[i + 1]!);
    const whole = track.at[i + 1]! - track.at[i]!;
    if (end <= start || whole <= 0) continue;
    const run = end - start;
    const rise = ((track.points[i + 1]!.ele - track.points[i]!.ele) * run) / whole * (forward ? 1 : -1);
    sum.distance += run;
    if (rise > 0) sum.climb += rise;
    else sum.descent -= rise;
    sum.seconds += run / toblerSpeed(rise / run);
  }
  return sum;
}

/** Farther from the trail than this and the person should stop and look around. */
export const OFF_TRAIL = 40;
