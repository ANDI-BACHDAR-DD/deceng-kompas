import { distance, move, toblerSpeed, type Point3 } from "./geo";
import { nearest, pointAt, type Track } from "./track";

/** A walker who exists only in the app: follows the trail at a human pace, and strays when told to. */
export type Walker = { along: number; back: boolean; stray: { heading: number; metres: number; target: number } | null };

export const STRAY = 65;
/** How fast the walker leaves the trail and comes back, in metres per second of real time, so that people can watch it. */
const STRAY_SPEED = 32;

export const start: Walker = { along: 0, back: false, stray: null };

/** The side on which 65 m really is 65 m away. Beside a hairpin, the other leg of the trail can be closer. */
export function strayHeading(track: Track, along: number): number {
  const from = pointAt(track, along);
  let best = { heading: 0, off: -1 };
  for (let heading = 0; heading < 360; heading += 15) {
    const { off } = nearest(track, move(from, heading, STRAY));
    if (off > best.off) best = { heading, off };
  }
  return best.heading;
}

/** Moves the walker by some seconds of real time. `rate` is how many times faster than real the walk goes. */
export function step(track: Track, walker: Walker, seconds: number, rate: number): Walker {
  if (walker.stray) {
    const { heading, metres, target } = walker.stray;
    const change = Math.min(Math.abs(target - metres), STRAY_SPEED * seconds) * Math.sign(target - metres);
    const now = metres + change;
    return { along: walker.along, back: walker.back, stray: target === 0 && now <= 0 ? null : { heading, metres: now, target } };
  }
  // A long tick can cross a steep stretch, so it is walked in pieces.
  let left = seconds * rate;
  let along = walker.along;
  const way = walker.back ? -1 : 1;
  while (left > 0 && (walker.back ? along > 0 : along < track.length)) {
    const piece = Math.min(left, 10);
    along = Math.min(track.length, Math.max(0, along + way * toblerSpeed(way * pointAt(track, along).slope) * piece));
    left -= piece;
  }
  return { along, back: walker.back, stray: null };
}

export type Fix = {
  lat: number;
  lon: number;
  /** Height that the phone reports, if it does. */
  altitude: number | null;
  /** Radius in metres that the true position is probably within. */
  accuracy: number;
  /** Direction of travel. Null while standing still. */
  heading: number | null;
  /** Metres per second. */
  speed: number | null;
  at: number;
};

export const hasArrived = (track: Track, walker: Walker): boolean => !walker.stray && (walker.back ? walker.along <= 0 : walker.along >= track.length);

export function fixOf(track: Track, walker: Walker, at: number): Fix {
  const here = pointAt(track, walker.along);
  const strayed = walker.stray;
  const place: Point3 = strayed ? { ...move(here, strayed.heading, strayed.metres), ele: here.ele } : here;
  const arrived = !strayed && hasArrived(track, walker);
  const heading = strayed ? (strayed.target > 0 ? strayed.heading : (strayed.heading + 180) % 360) : (here.heading + (walker.back ? 180 : 0)) % 360;
  return { lat: place.lat, lon: place.lon, altitude: null, accuracy: 4, heading: arrived ? null : heading, speed: arrived ? 0 : toblerSpeed(walker.back ? -here.slope : here.slope), at };
}

/** The course over ground between two real positions. Too short a step says nothing, because the position itself wobbles. */
export const moved = (a: Pick<Fix, "lat" | "lon" | "accuracy">, b: Pick<Fix, "lat" | "lon" | "accuracy">): boolean => distance(a, b) > Math.max(5, a.accuracy, b.accuracy);
