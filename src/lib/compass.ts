/** Turns what the sensors of a phone say into a heading. No browser objects here, so that it can be tested. */

const rad = (degrees: number) => (degrees * Math.PI) / 180;
export const turn = (degrees: number): number => ((degrees % 360) + 360) % 360;
/** The short way from one heading to another: -180 up to 180, right is positive. */
export const between = (from: number, to: number): number => ((((to - from) % 360) + 540) % 360) - 180;

/**
 * Where a phone points, from its three angles. Lying flat, that is its top edge. Held upright, it is the way its
 * back looks. In between both agree, so the two directions are simply added, and the needle never jumps.
 */
export function headingOf(alpha: number, beta: number, gamma: number): number | null {
  const [a, b, g] = [rad(alpha), rad(beta), rad(gamma)];
  const top = { east: -Math.sin(a) * Math.cos(b), north: Math.cos(a) * Math.cos(b) };
  const face = { east: Math.cos(a) * Math.sin(g) + Math.sin(a) * Math.sin(b) * Math.cos(g), north: Math.sin(a) * Math.sin(g) - Math.cos(a) * Math.sin(b) * Math.cos(g) };
  const [east, north] = [top.east - face.east, top.north - face.north];
  // Pointing straight up or down, a phone has no direction.
  return Math.hypot(east, north) < 0.15 ? null : turn((Math.atan2(east, north) * 180) / Math.PI);
}

/** Seconds that the needle takes for most of its way. Shorter shivers, longer lags behind the hand. */
const CALM = 0.18;
/** A low-pass filter for angles, which knows that 359 and 1 are neighbours. */
export function calm(before: number | null, now: number, seconds: number): number {
  if (before === null || seconds > 1) return turn(now);
  return turn(before + between(before, now) * (1 - Math.exp(-Math.max(0, seconds) / CALM)));
}

/** What to do to face a bearing. */
export function advice(difference: number): string {
  const size = Math.abs(difference);
  if (size < 8) return "Straight ahead";
  if (size > 150) return "Behind you";
  return `${Math.round(size)}° to the ${difference > 0 ? "right" : "left"}`;
}
