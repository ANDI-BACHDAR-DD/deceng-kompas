/** Geometry on the earth. Latitude and longitude are in degrees, heights and distances in metres, headings in degrees from north. */
export type Point = { lat: number; lon: number };
export type Point3 = Point & { ele: number };

const R = 6_371_008.8;
const rad = (degrees: number) => (degrees * Math.PI) / 180;
const deg = (radians: number) => (radians * 180) / Math.PI;

/** Along the surface, by the haversine formula. */
export function distance(a: Point, b: Point): number {
  const h = Math.sin(rad(b.lat - a.lat) / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(rad(b.lon - a.lon) / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(h)));
}

/** The way a foot goes: the surface distance and the climb together. */
export const distance3d = (a: Point3, b: Point3): number => Math.hypot(distance(a, b), b.ele - a.ele);

/** The heading to start out with from a to b, from 0 up to 360. */
export function bearing(a: Point, b: Point): number {
  const dLon = rad(b.lon - a.lon);
  const y = Math.sin(dLon) * Math.cos(rad(b.lat));
  const x = Math.cos(rad(a.lat)) * Math.sin(rad(b.lat)) - Math.sin(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.cos(dLon);
  return (deg(Math.atan2(y, x)) + 360) % 360;
}

const WINDS = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"] as const;
export type Wind = (typeof WINDS)[number];
export const wind = (heading: number): Wind => WINDS[Math.round((((heading % 360) + 360) % 360) / 45) % 8] ?? "N";

/** The point that lies `metres` from p in the direction `heading`. */
export function move(p: Point, heading: number, metres: number): Point {
  const d = metres / R;
  const lat = Math.asin(Math.sin(rad(p.lat)) * Math.cos(d) + Math.cos(rad(p.lat)) * Math.sin(d) * Math.cos(rad(heading)));
  const lon = rad(p.lon) + Math.atan2(Math.sin(rad(heading)) * Math.sin(d) * Math.cos(rad(p.lat)), Math.cos(d) - Math.sin(rad(p.lat)) * Math.sin(lat));
  return { lat: deg(lat), lon: ((deg(lon) + 540) % 360) - 180 };
}

/** Walking speed in metres per second on a slope (rise over run), by Tobler's hiking function: fastest at a gentle 5% down. */
export const toblerSpeed = (slope: number): number => (6 * Math.exp(-3.5 * Math.abs(slope + 0.05))) / 3.6;
