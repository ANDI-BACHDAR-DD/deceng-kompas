import type { Point } from "./geo";

/* ---------- Degrees, minutes, seconds ---------- */

export type Dms = { degrees: number; minutes: number; seconds: number; side: "N" | "S" | "E" | "W" };

/** To a tenth of a second, which is three metres. Rounded first, so that no 60 seconds can appear. */
export function toDms(value: number, axis: "lat" | "lon"): Dms {
  const tenths = Math.round(Math.abs(value) * 36_000);
  const side = axis === "lat" ? (value < 0 && tenths > 0 ? "S" : "N") : value < 0 && tenths > 0 ? "W" : "E";
  return { degrees: Math.floor(tenths / 36_000), minutes: Math.floor((tenths % 36_000) / 600), seconds: (tenths % 600) / 10, side };
}
const two = (value: number) => String(value).padStart(2, "0");
const seconds = (value: number) => value.toFixed(1).padStart(4, "0");
/** 07° 32′ 24.0″ S */
export const dmsText = (value: number, axis: "lat" | "lon"): string => {
  const { degrees, minutes, seconds: s, side } = toDms(value, axis);
  return `${String(degrees).padStart(axis === "lat" ? 2 : 3, "0")}° ${two(minutes)}′ ${seconds(s)}″ ${side}`;
};
/** The same in letters that every text message can carry. A degree sign would halve the length of a message. */
export const dmsPlain = (value: number, axis: "lat" | "lon"): string => {
  const { degrees, minutes, seconds: s, side } = toDms(value, axis);
  return `${degrees} ${two(minutes)}'${seconds(s)}"${side}`;
};

/* ---------- UTM on WGS 84 ---------- */

export type Utm = { zone: number; band: string; easting: number; northing: number };
const [A, F, K0] = [6_378_137, 1 / 298.257223563, 0.9996];
const N = F / (2 - F);
const RADIUS = (A / (1 + N)) * (1 + N ** 2 / 4 + N ** 4 / 64 + N ** 6 / 256);
// Krüger's series, exact to well below a millimetre inside a zone.
const ALPHA = [
  N / 2 - (2 * N ** 2) / 3 + (5 * N ** 3) / 16 + (41 * N ** 4) / 180,
  (13 * N ** 2) / 48 - (3 * N ** 3) / 5 + (557 * N ** 4) / 1_440,
  (61 * N ** 3) / 240 - (103 * N ** 4) / 140,
  (49_561 * N ** 4) / 161_280,
];
const BETA = [
  N / 2 - (2 * N ** 2) / 3 + (37 * N ** 3) / 96 - N ** 4 / 360,
  N ** 2 / 48 + N ** 3 / 15 - (437 * N ** 4) / 1_440,
  (17 * N ** 3) / 480 - (37 * N ** 4) / 840,
  (4_397 * N ** 4) / 161_280,
];
const E = Math.sqrt(F * (2 - F));
const rad = (degrees: number) => (degrees * Math.PI) / 180;
const deg = (radians: number) => (radians * 180) / Math.PI;
const BANDS = "CDEFGHJKLMNPQRSTUVWX";
const meridian = (zone: number) => zone * 6 - 183;

export function zoneOf({ lat, lon }: Point): number {
  // Norway and Svalbard have zones of their own width.
  if (lat >= 56 && lat < 64 && lon >= 3 && lon < 12) return 32;
  if (lat >= 72 && lat <= 84 && lon >= 0 && lon < 42) return lon < 9 ? 31 : lon < 21 ? 33 : lon < 33 ? 35 : 37;
  return Math.min(60, Math.floor((lon + 180) / 6) + 1);
}
export const bandOf = (lat: number): string => BANDS[Math.min(19, Math.floor((lat + 80) / 8))] ?? "C";

/** Null near the poles, where UTM ends. */
export function toUtm(p: Point): Utm | null {
  if (p.lat < -80 || p.lat > 84) return null;
  const zone = zoneOf(p);
  const [phi, lambda] = [rad(p.lat), rad(p.lon - meridian(zone))];
  const t = Math.sinh(Math.atanh(Math.sin(phi)) - E * Math.atanh(E * Math.sin(phi)));
  const xi = Math.atan2(t, Math.cos(lambda));
  const eta = Math.asinh(Math.sin(lambda) / Math.hypot(t, Math.cos(lambda)));
  let [x, y] = [eta, xi];
  ALPHA.forEach((a, i) => {
    const k = 2 * (i + 1);
    x += a * Math.cos(k * xi) * Math.sinh(k * eta);
    y += a * Math.sin(k * xi) * Math.cosh(k * eta);
  });
  return { zone, band: bandOf(p.lat), easting: 500_000 + K0 * RADIUS * x, northing: (p.lat < 0 ? 10_000_000 : 0) + K0 * RADIUS * y };
}

export function fromUtm(zone: number, south: boolean, easting: number, northing: number): Point {
  const y = (northing - (south ? 10_000_000 : 0)) / (K0 * RADIUS);
  const x = (easting - 500_000) / (K0 * RADIUS);
  let [xi, eta] = [y, x];
  BETA.forEach((b, i) => {
    const k = 2 * (i + 1);
    xi -= b * Math.sin(k * y) * Math.cosh(k * x);
    eta -= b * Math.cos(k * y) * Math.sinh(k * x);
  });
  const target = Math.sin(xi) / Math.hypot(Math.sinh(eta), Math.cos(xi));
  let t = target;
  for (let i = 0; i < 6; i++) {
    const s = Math.sinh(E * Math.atanh((E * t) / Math.hypot(1, t)));
    const now = t * Math.hypot(1, s) - s * Math.hypot(1, t);
    t += ((target - now) / Math.hypot(1, now)) * ((1 + (1 - E * E) * t * t) / ((1 - E * E) * Math.hypot(1, t)));
  }
  return { lat: deg(Math.atan(t)), lon: meridian(zone) + deg(Math.atan2(Math.sinh(eta), Math.cos(xi))) };
}
/** 49M 438912 9166512 */
export const utmText = (p: Point): string | null => {
  const utm = toUtm(p);
  return utm && `${utm.zone}${utm.band} ${String(Math.floor(utm.easting)).padStart(6, "0")} ${String(Math.floor(utm.northing)).padStart(7, "0")}`;
};

/* ---------- Plus Codes ---------- */

const DIGITS = "23456789CFGHJMPQRVWX";
/** Ten digits name a square of 14 m, and an eleventh one of about 3 m. */
export function plusCode(p: Point, digits: 10 | 11 = 11): string {
  // Whole numbers of the smallest step, because fractions of a degree don't add up exactly.
  let lat = Math.floor(Math.round((Math.min(90, Math.max(-90, p.lat)) + 90) * 8_000 * 5 ** 5 * 1e6) / 1e6);
  let lon = Math.floor(Math.round((p.lon + 180) * 8_000 * 4 ** 5 * 1e6) / 1e6);
  lat = Math.min(180 * 8_000 * 5 ** 5 - 1, lat);
  const world = 360 * 8_000 * 4 ** 5;
  lon = ((lon % world) + world) % world;
  let fine = "";
  for (let i = 0; i < 5; i++) {
    fine = DIGITS[(lat % 5) * 4 + (lon % 4)]! + fine;
    lat = Math.floor(lat / 5);
    lon = Math.floor(lon / 4);
  }
  let code = "";
  for (let i = 0; i < 5; i++) {
    code = DIGITS[lat % 20]! + DIGITS[lon % 20]! + code;
    lat = Math.floor(lat / 20);
    lon = Math.floor(lon / 20);
  }
  return `${code.slice(0, 8)}+${code.slice(8)}${digits === 11 ? fine[0] : ""}`;
}

/** The middle of the square. A short code such as FC6W+5H is looked for around `near`. */
export function fromPlusCode(text: string, near: Point | null): Point | null {
  const code = text.toUpperCase();
  const plus = code.indexOf("+");
  if (plus < 2 || plus > 8 || plus % 2 || code.indexOf("+", plus + 1) >= 0) return null;
  let digits = code.replace("+", "").replace(/0+$/, "");
  if (digits.length < 2 || [...digits].some((digit) => !DIGITS.includes(digit)) || (digits.length < 10 && digits.length % 2)) return null;
  const missing = 8 - plus;
  if (missing) {
    if (!near) return null;
    digits = plusCode(near, 10).replace("+", "").slice(0, missing) + digits;
  }
  let [lat, lon, size] = [-90, -180, 20];
  let [high, wide] = [20, 20];
  for (let i = 0; i < Math.min(10, digits.length); i += 2) {
    lat += DIGITS.indexOf(digits[i]!) * size;
    lon += DIGITS.indexOf(digits[i + 1]!) * size;
    high = wide = size;
    size /= 20;
  }
  for (const digit of digits.slice(10, 15)) {
    high /= 5;
    wide /= 4;
    const value = DIGITS.indexOf(digit);
    lat += Math.floor(value / 4) * high;
    lon += (value % 4) * wide;
  }
  let place = { lat: lat + high / 2, lon: lon + wide / 2 };
  if (missing && near) {
    // The same digits come back every few kilometres. The closest place is meant.
    const step = 20 ** (2 - missing / 2);
    const closest = (value: number, other: number) => (value - other > step / 2 ? value - step : other - value > step / 2 ? value + step : value);
    place = { lat: closest(place.lat, near.lat), lon: closest(place.lon, near.lon) };
  }
  return Math.abs(place.lat) <= 90 ? place : null;
}

/* ---------- Reading what somebody wrote down ---------- */

export type Reading = { point: Point; format: "Decimal" | "DMS" | "UTM" | "Plus Code" };
const valid = (point: Point, format: Reading["format"]): Reading | null => (Math.abs(point.lat) <= 90 && Math.abs(point.lon) <= 180 ? { point, format } : null);

/** Reads a position in any of the four forms, with the letters of English and of Indonesian: LS, LU, BT, BB. */
export function readCoordinates(input: string, near: Point | null = null): Reading | null {
  const text = input.trim().toUpperCase().replace(/[−–]/g, "-").replace(/\s+/g, " ");
  if (!text) return null;

  const code = /(?:^|\s)([23456789CFGHJMPQRVWX0]{2,8}\+[23456789CFGHJMPQRVWX]{0,7})(?:$|[\s,])/.exec(`${text} `)?.[1];
  if (code) {
    const point = fromPlusCode(code, near);
    return point && valid(point, "Plus Code");
  }

  const utm = /^(?:UTM:? )?(?:ZONE )?(\d{1,2}) ?([C-HJ-NP-X])[ ,:]+(?:E:? ?)?(\d{6}(?:\.\d+)?)(?: ?M?E)?[ ,;]+(?:N:? ?)?(\d{1,8}(?:\.\d+)?)(?: ?M?N)?$/.exec(text);
  if (utm) {
    const [zone, band] = [Number(utm[1]), utm[2]!];
    const [easting, northing] = [Number(utm[3]), Number(utm[4])];
    if (zone < 1 || zone > 60 || easting < 100_000 || easting > 900_000 || northing > 10_000_000) return null;
    const agrees = (south: boolean) => {
      const point = fromUtm(zone, south, easting, northing);
      const from = -80 + BANDS.indexOf(band) * 8;
      return point.lat >= from - 0.5 && point.lat <= from + (band === "X" ? 12 : 8) + 0.5 ? point : null;
    };
    // Many people write 49S for "zone 49, south", but S is also the name of a band in the north. The numbers decide.
    const point = agrees(band < "N") ?? (band === "S" ? fromUtm(zone, true, easting, northing) : null);
    return point && valid(point, "UTM");
  }

  // Decimal commas, as in 7,54000 110,44640, are commas between two digits with a space or a semicolon elsewhere.
  const commas = /^[^,]*\d,\d+[^,\d][^,]*\d,\d+[^,]*$/.test(text) && !/\d\.\d/.test(text);
  const plain = (commas ? text.replace(/(\d),(\d)/g, "$1.$2") : text).replace(/\bLS\b/g, "S").replace(/\bLU\b/g, "N").replace(/\bBT\b/g, "E").replace(/\bBB\b/g, "W").replace(/(\d|["'″′°])(LS|LU|BT|BB)\b/g, (_, before: string, side: string) => `${before}${{ LS: "S", LU: "N", BT: "E", BB: "W" }[side]}`);
  const sides = plain.match(/[NSEW]/g) ?? [];
  if (/[A-Z]/.test(plain.replace(/[NSEW]/g, ""))) return null;
  const numbers = (part: string) => (part.match(/-?\d+(?:\.\d+)?/g) ?? []).map(Number);
  const angle = (values: number[]): number | null => {
    const [d = NaN, m = 0, s = 0] = values;
    if (!values.length || values.length > 3 || m < 0 || m >= 60 || s < 0 || s >= 60) return null;
    return (Math.abs(d) + m / 60 + s / 3_600) * (d < 0 || Object.is(d, -0) ? -1 : 1);
  };
  let halves: [string, string] | null = null;
  if (sides.length === 2) {
    const [first, second] = [plain.search(/[NSEW]/), plain.search(/[NSEW](?!.*[NSEW])/)];
    // The letter stands before both numbers, or behind both.
    halves = /^\W*[NSEW]/.test(plain) ? [plain.slice(0, second), plain.slice(second)] : [plain.slice(0, first + 1), plain.slice(first + 1)];
  } else if (sides.length === 0) {
    const all = numbers(plain);
    const cut = /[,;]/.exec(plain);
    if (cut) halves = [plain.slice(0, cut.index), plain.slice(cut.index + 1)];
    else if (all.length === 2) {
      const at = plain.search(/(?<=\d)[^\d.]+(?=-?\d)/);
      halves = [plain.slice(0, at), plain.slice(at)];
    }
  }
  if (!halves) return null;
  const read = halves.map((half) => ({ value: angle(numbers(half)), side: /[NSEW]/.exec(half)?.[0] ?? null, parts: numbers(half).length }));
  let [one, other] = [read[0]!, read[1]!];
  if (one.value === null || other.value === null) return null;
  if (one.side && other.side) {
    if ("EW".includes(one.side)) [one, other] = [other, one];
    if (!"NS".includes(one.side!) || !"EW".includes(other.side!)) return null;
  }
  const lat = one.side === "S" ? -Math.abs(one.value!) : one.value!;
  const lon = other.side === "W" ? -Math.abs(other.value!) : other.value!;
  return valid({ lat, lon }, one.parts > 1 ? "DMS" : "Decimal");
}
