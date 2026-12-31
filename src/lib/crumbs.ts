import { bearing, distance, type Point } from "./geo";
import type { Fix } from "./simulate";
import { ahead, nearest, pointAt, toTrack, type Track } from "./track";

/** One place where the person really was. */
export type Crumb = {
  lat: number;
  lon: number;
  ele: number;
  at: number;
  /** Nothing was recorded between the crumb before this one and here, so the way between them is a guess. */
  gap: boolean;
};

/** Seconds between two crumbs, unless somebody goes far in less. */
export const EVERY = 10;
const FAR = 25;
const BLURRED = 60;
/** Faster than this nobody walks or runs. A single such step is an error of the satellites. */
const TOO_FAST = 12;

export type Verdict = "drop" | "skip" | "doubt";

/**
 * Whether a position is worth a crumb. Standing still leaves none, because the position wobbles even then.
 * "doubt" is a leap: it is believed only when the next positions agree with it.
 */
export function judge(last: Crumb | undefined, fix: Fix, walking: boolean): Verdict {
  if (fix.accuracy > BLURRED) return "skip";
  if (!last) return "drop";
  const metres = distance(last, fix);
  const seconds = (fix.at - last.at) / 1_000;
  if (metres < Math.max(5, fix.accuracy / 2)) return "skip";
  if (walking && seconds > 0 && metres / seconds > TOO_FAST && metres > 100) return "doubt";
  return metres >= FAR || seconds >= EVERY ? "drop" : "skip";
}

export const crumbOf = (last: Crumb | undefined, fix: Fix, ele: number, leap = false): Crumb => ({
  lat: fix.lat,
  lon: fix.lon,
  ele,
  at: fix.at,
  gap: last !== undefined && (leap || (fix.at - last.at > 120_000 && distance(last, fix) > 60)),
});

export type Way = {
  /** The steps in reverse, so that the end of the track is where the person set out. */
  track: Track;
  /** Stretches without steps, as distances along the track. */
  gaps: readonly { from: number; to: number }[];
};

/** Closer than this, two passes count as the same place. It is about what a phone gets wrong anyway. */
const SAME = 12;

/**
 * Takes the loops out of a walk. Somebody who went to the summit and halfway down again wants to go on down,
 * not up to the summit once more, although that is what the steps in reverse would say.
 */
export function withoutLoops(crumbs: readonly Crumb[]): Crumb[] {
  const origin = crumbs[0];
  if (!origin) return [];
  const perLat = 111_195;
  const perLon = perLat * Math.cos((origin.lat * Math.PI) / 180);
  type Kept = { crumb: Crumb; x: number; y: number; at: number };
  const kept: Kept[] = [];
  // Stretches by the squares of ground they cross, so that a crumb is compared with its surroundings and not with two days of walking.
  const squares = new Map<string, { i: number; end: Kept }[]>();
  const square = (x: number, y: number) => `${Math.floor(x / 30)},${Math.floor(y / 30)}`;
  const add = (crumb: Crumb, x: number, y: number) => {
    const last = kept[kept.length - 1];
    const run = last ? Math.hypot(x - last.x, y - last.y) : 0;
    const end: Kept = { crumb, x, y, at: (last?.at ?? 0) + run };
    // Nobody knows what happened inside a gap, so nothing can be joined to it.
    if (last && !crumb.gap) {
      const names = new Set<string>();
      const parts = Math.ceil(run / 10);
      for (let k = 0; k <= parts; k++) names.add(square(last.x + ((x - last.x) * k) / (parts || 1), last.y + ((y - last.y) * k) / (parts || 1)));
      for (const name of names) {
        const list = squares.get(name);
        if (list) list.push({ i: kept.length - 1, end });
        else squares.set(name, [{ i: kept.length - 1, end }]);
      }
    }
    kept.push(end);
  };
  for (const crumb of crumbs) {
    const [x, y] = [(crumb.lon - origin.lon) * perLon, (crumb.lat - origin.lat) * perLat];
    const last = kept[kept.length - 1];
    const here = last ? last.at + Math.hypot(x - last.x, y - last.y) : 0;
    let same: { i: number; t: number } | null = null;
    for (let dx = -30; dx <= 30; dx += 30) {
      for (let dy = -30; dy <= 30; dy += 30) {
        for (const { i, end } of squares.get(square(x + dx, y + dy)) ?? []) {
          // Stretches of a loop that was cut out are still in the list.
          if (kept[i + 1] !== end || here - end.at <= 60 || (same && same.i <= i)) continue;
          const a = kept[i]!;
          const [ux, uy] = [end.x - a.x, end.y - a.y];
          const length = ux * ux + uy * uy;
          const t = length > 0 ? Math.min(1, Math.max(0, ((x - a.x) * ux + (y - a.y) * uy) / length)) : 0;
          if (Math.hypot(a.x + ux * t - x, a.y + uy * t - y) <= SAME) same = { i, t };
        }
      }
    }
    if (!same) {
      add(crumb, x, y);
      continue;
    }
    const [a, b] = [kept[same.i]!, kept[same.i + 1]!];
    const { t } = same;
    kept.length = same.i + 1;
    if (t > 0.05) add({ lat: a.crumb.lat + (b.crumb.lat - a.crumb.lat) * t, lon: a.crumb.lon + (b.crumb.lon - a.crumb.lon) * t, ele: a.crumb.ele + (b.crumb.ele - a.crumb.ele) * t, at: b.crumb.at, gap: false }, a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t);
    add({ ...crumb, gap: false }, x, y);
  }
  return kept.map((step) => step.crumb);
}

/** The way back over one's own steps. Null while there are not two different places yet. */
export function wayBack(crumbs: readonly Crumb[], here?: Fix): Way | null {
  const steps = here ? [...crumbs, crumbOf(crumbs[crumbs.length - 1], here, crumbs[crumbs.length - 1]?.ele ?? 0)] : crumbs;
  const back = withoutLoops(steps).reverse();
  const points = back.map(({ lat, lon, ele }) => ({ lat, lon, ele }));
  const guessed = back.map((crumb) => crumb.gap);
  if (points.length < 2) return null;
  const track = toTrack(points);
  if (track.length < 10) return null;
  return { track, gaps: guessed.flatMap((gap, i) => (gap && i + 1 < points.length ? [{ from: track.at[i]!, to: track.at[i + 1]! }] : [])) };
}

/** Only the part of a track between two distances from its start. */
function cut(track: Track, from: number, to: number): { track: Track; from: number } {
  let a = 0;
  while (a < track.at.length - 2 && track.at[a + 1]! < from) a++;
  let b = track.at.length - 1;
  while (b > a + 1 && track.at[b - 1]! > to) b--;
  return { track: toTrack(track.points.slice(a, b + 1)), from: track.at[a]! };
}

/**
 * Where on the way back somebody is. The path can cross itself or run beside itself, so the place is looked for
 * near the last one first. Only when that is far away does the whole path count again.
 */
export function follow(way: Way, before: number, p: Point): { along: number; off: number } {
  const near = cut(way.track, before - 60, before + 250);
  const local = nearest(near.track, p);
  if (local.off <= 60) return { along: near.from + local.along, off: local.off };
  return nearest(way.track, p);
}

export type Guidance = {
  /** Direction to walk now, towards a place a little ahead on the path. */
  bearing: number;
  off: number;
  left: number;
  seconds: number;
  arrived: boolean;
  /** Metres until a stretch without steps, 0 inside one, null when none is close. */
  gap: number | null;
};

export function guide(way: Way, along: number, off: number, fix: Fix): Guidance {
  const aim = pointAt(way.track, along + Math.max(20, Math.min(60, fix.accuracy * 1.5)));
  const { distance: left, seconds } = ahead(way.track, along);
  const next = way.gaps.find((gap) => gap.to > along && gap.from - along < 150);
  return { bearing: bearing(fix, aim), off, left, seconds, arrived: left < Math.max(15, fix.accuracy), gap: next ? Math.max(0, next.from - along) : null };
}
