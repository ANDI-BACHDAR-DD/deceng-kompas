import { CRATER, FALLOUT_KM, SHELTERS, ZONES, type Shelter, type ZoneLevel } from "@/data/merapi";
import { distance, type Point } from "./geo";

/** The outlines are up to 55 m beside the original map, and a position is a few metres off. This close to a zone counts as inside. */
export const EDGE = 100;

const PER_LAT = 111_195;
/** Whether a place lies in a set of outlines, and how far its nearest edge is. */
function within(rings: readonly (readonly (readonly number[])[])[], p: Point): { inside: boolean; edge: number } {
  const perLon = PER_LAT * Math.cos((p.lat * Math.PI) / 180);
  let inside = false;
  let edge = Infinity;
  for (const ring of rings) {
    for (let i = 1; i < ring.length; i++) {
      const [ax, ay] = [(ring[i - 1]![0]! - p.lon) * perLon, (ring[i - 1]![1]! - p.lat) * PER_LAT];
      const [bx, by] = [(ring[i]![0]! - p.lon) * perLon, (ring[i]![1]! - p.lat) * PER_LAT];
      if (ay > 0 !== by > 0 && ax + ((0 - ay) / (by - ay)) * (bx - ax) > 0) inside = !inside;
      const [dx, dy] = [bx - ax, by - ay];
      const square = dx * dx + dy * dy;
      const t = square > 0 ? Math.min(1, Math.max(0, -(ax * dx + ay * dy) / square)) : 0;
      edge = Math.min(edge, Math.hypot(ax + dx * t, ay + dy * t));
    }
  }
  return { inside, edge };
}

type Ring = readonly (readonly number[])[];
/** Puts each hole behind the outline that it lies in, the way maps want it. */
export function shapes(rings: readonly Ring[]): Ring[][] {
  const holds = (outer: Ring, ring: Ring) => outer !== ring && within([outer], { lon: ring[0]![0]!, lat: ring[0]![1]! }).inside;
  const outside = rings.filter((ring) => !rings.some((other) => holds(other, ring)));
  return outside.map((outer) => [outer, ...rings.filter((ring) => holds(outer, ring))]);
}

/** The most dangerous zone that a place is in, or so close to that nobody should rely on the line. */
export function zoneAt(p: Point, margin = EDGE): ZoneLevel {
  for (const level of [3, 2, 1] as const) {
    const { inside, edge } = within(ZONES[level], p);
    if (inside || edge <= margin) return level;
  }
  return 0;
}

export const inFallout = (p: Point): boolean => distance(p, CRATER) <= FALLOUT_KM * 1_000;

export type Way = Shelter & { metres: number; /** The straight line leads through a more dangerous zone on its way. */ crosses: boolean };

/** Shelters outside every zone, by the list of the disaster agency and by the map. */
export const SAFE_SHELTERS: readonly Shelter[] = SHELTERS.filter((shelter) => shelter.zone === 0 && zoneAt(shelter) === 0);

/**
 * Shelters to go to from a place, the best first. One on the other side of the volcano is left out, however near it is:
 * the straight line to a shelter never comes closer to the crater than the person already is. Far out in a river valley
 * it may lose 2 km, because the nearest way out leads to the side, but it stays 12 km away.
 */
export function sheltersFrom(p: Point, most = 4): Way[] {
  const away = distance(p, CRATER);
  const closest = away <= 12_000 ? away - 100 : Math.max(12_000, away - 2_000);
  const ways: Way[] = [];
  for (const shelter of SAFE_SHELTERS) {
    const metres = distance(p, shelter);
    const steps = Math.max(1, Math.ceil(metres / 200));
    let before = zoneAt(p, 0);
    let crosses = false;
    let towards = false;
    for (let i = 1; i <= steps && !towards; i++) {
      const t = i / steps;
      const at = { lat: p.lat + (shelter.lat - p.lat) * t, lon: p.lon + (shelter.lon - p.lon) * t };
      towards = distance(at, CRATER) < closest;
      const zone = zoneAt(at, 0);
      if (zone > before) crosses = true;
      before = zone;
    }
    if (!towards) ways.push({ ...shelter, metres, crosses });
  }
  // A way through a valley with lahars is worth a detour of five kilometres.
  const cost = (way: Way) => way.metres + (way.crosses ? 5_000 : 0);
  return ways.sort((a, b) => cost(a) - cost(b)).slice(0, most);
}
