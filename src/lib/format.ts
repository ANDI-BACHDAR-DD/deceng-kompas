import { wind } from "./geo.ts";

const whole = new Intl.NumberFormat("en-US", { maximumFractionDigits: 0 });

/** Metres above sea level, without the unit: 2,930. */
export const height = (metres: number): string => whole.format(metres);

/** 850 m, 1.92 km, 12.4 km. Metres go in tens, because no phone knows more than that. */
export function length(metres: number): { value: string; unit: "m" | "km" } {
  if (metres < 995) return { value: whole.format(Math.round(metres / 10) * 10), unit: "m" };
  const km = metres / 1_000;
  return { value: km.toFixed(km < 9.995 ? 2 : 1), unit: "km" };
}
export const lengthText = (metres: number): string => {
  const { value, unit } = length(metres);
  return `${value} ${unit}`;
};

/** 2 h 05, 45 min. */
export function duration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  return `${Math.floor(minutes / 60)} h ${String(minutes % 60).padStart(2, "0")}`;
}

/** 315° NW, always three digits, the way it is read out over a radio. */
export function heading(degrees: number): string {
  const round = Math.round(((degrees % 360) + 360) % 360) % 360;
  return `${String(round).padStart(3, "0")}° ${wind(round)}`;
}

/** Decimal degrees with the letter of the side, about one metre exact: 7.54000° S. */
export function decimal(lat: number, lon: number): { lat: string; lon: string } {
  return { lat: `${Math.abs(lat).toFixed(5)}° ${lat < 0 ? "S" : "N"}`, lon: `${Math.abs(lon).toFixed(5)}° ${lon < 0 ? "W" : "E"}` };
}

export function bytes(count: number): string {
  if (count < 1_000_000) return `${Math.max(1, Math.round(count / 1_000))} KB`;
  return `${(count / 1_000_000).toFixed(1)} MB`;
}

const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" });
/** 2026-12-31 as 31 Dec 2026. */
export const day = (iso: string): string => date.format(new Date(`${iso}T00:00:00Z`));
/** Whole days between a date and now. */
export const daysSince = (iso: string, now: number): number => Math.max(0, Math.floor((now - Date.parse(`${iso}T00:00:00Z`)) / 86_400_000));
