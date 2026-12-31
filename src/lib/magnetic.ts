import coefficients from "@/data/wmm2025.json";
import type { Point } from "./geo";

/** The World Magnetic Model 2025 of NOAA and the British Geological Survey. It is made for 2025 to 2030. */
export const MODEL_ENDS = Date.UTC(2030, 0, 1);

const EPOCH = 2025;
const DEGREE = 12;
/** Radius that the model is built on, and the shape of the earth, in kilometres. */
const [REFERENCE, A, B] = [6_371.2, 6_378.137, 6_356.752314245];

const year = (at: number): number => {
  const now = new Date(at).getUTCFullYear();
  const [from, to] = [Date.UTC(now, 0, 1), Date.UTC(now + 1, 0, 1)];
  return now + (at - from) / (to - from);
};

/** Strength of the magnetic field at a place, in nanotesla: towards true north, east, and down. */
export function field({ lat, lon }: Point, km: number, decimalYear: number): { north: number; east: number; down: number } {
  const t = decimalYear - EPOCH;
  const [phi, lambda] = [(lat * Math.PI) / 180, (lon * Math.PI) / 180];
  // From the height above an oval earth to the distance from its centre.
  const e2 = 1 - (B * B) / (A * A);
  const curve = A / Math.sqrt(1 - e2 * Math.sin(phi) ** 2);
  const p = (curve + km) * Math.cos(phi);
  const z = (curve * (1 - e2) + km) * Math.sin(phi);
  const r = Math.hypot(p, z);
  const inner = Math.asin(z / r);
  const [s, c] = [Math.sin(inner), Math.max(1e-10, Math.cos(inner))];

  // Legendre functions of sin(latitude), scaled the way that Schmidt did it.
  const size = DEGREE + 2;
  const legendre = new Float64Array(size * size);
  const at = (n: number, m: number) => n * size + m;
  legendre[0] = 1;
  for (let n = 1; n <= DEGREE + 1; n++) {
    legendre[at(n, n)] = (n === 1 ? 1 : Math.sqrt((2 * n - 1) / (2 * n))) * c * legendre[at(n - 1, n - 1)]!;
    for (let m = 0; m < n; m++) {
      const before = m <= n - 2 ? Math.sqrt((n - 1) ** 2 - m * m) * legendre[at(n - 2, m)]! : 0;
      legendre[at(n, m)] = ((2 * n - 1) * s * legendre[at(n - 1, m)]! - before) / Math.sqrt(n * n - m * m);
    }
  }

  let [x, y, down] = [0, 0, 0];
  for (const [n = 0, m = 0, g0 = 0, h0 = 0, dg = 0, dh = 0] of coefficients) {
    const [g, h] = [g0 + dg * t, h0 + dh * t];
    const ratio = (REFERENCE / r) ** (n + 2);
    const [cos, sin] = [Math.cos(m * lambda), Math.sin(m * lambda)];
    const value = legendre[at(n, m)]!;
    // How the function changes with latitude.
    const change = ((n + 1) * s * value - Math.sqrt((n + 1) ** 2 - m * m) * legendre[at(n + 1, m)]!) / c;
    x -= ratio * (g * cos + h * sin) * change;
    y += (ratio * m * (g * sin - h * cos) * value) / c;
    down -= (n + 1) * ratio * (g * cos + h * sin) * value;
  }
  const tilt = inner - phi;
  return { north: x * Math.cos(tilt) - down * Math.sin(tilt), east: y, down: x * Math.sin(tilt) + down * Math.cos(tilt) };
}

/** How far a compass needle points east of true north, in degrees. */
export function declination(place: Point, metres: number, at: number): number {
  const { north, east } = field(place, metres / 1_000, year(at));
  return (Math.atan2(east, north) * 180) / Math.PI;
}
