import { pointAt, type Track } from "./track";

/** How steep a stretch is, in three steps that a body notices: walk, slow down, use your hands. */
export type Steepness = 0 | 1 | 2;
export const STEEP = [20, 40] as const;
export const steepness = (slope: number): Steepness => (Math.abs(slope) * 100 < STEEP[0] ? 0 : Math.abs(slope) * 100 < STEEP[1] ? 1 : 2);

export type Stretch = { from: number; to: number; steepness: Steepness };

/** The slope over the 100 m around a place, because the slope of a single step says little about the climb. */
export function slopeAt(track: Track, along: number): number {
  const [a, b] = [Math.max(0, along - 50), Math.min(track.length, along + 50)];
  return b > a ? (pointAt(track, b).ele - pointAt(track, a).ele) / (b - a) : 0;
}

/** The trail cut where its steepness changes. Pieces under 60 m join the one before, so the map does not flicker. */
export function stretches(track: Track): Stretch[] {
  const out: Stretch[] = [];
  for (let from = 0; from < track.length; from += 20) {
    const to = Math.min(track.length, from + 20);
    const kind = steepness(slopeAt(track, (from + to) / 2));
    const last = out[out.length - 1];
    if (last && (last.steepness === kind || last.to - last.from < 60)) last.to = to;
    else out.push({ from, to, steepness: kind });
  }
  return out;
}

/** The points of a track between two distances, with both ends exactly there. */
export function part(track: Track, from: number, to: number): { lat: number; lon: number }[] {
  const [a, b] = [pointAt(track, from), pointAt(track, to)];
  return [a, ...track.points.filter((_, i) => track.at[i]! > from && track.at[i]! < to), b].map(({ lat, lon }) => ({ lat, lon }));
}
