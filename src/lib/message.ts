import { dmsPlain, utmText } from "./coordinates";
import { length } from "./format";
import type { Point } from "./geo";

/** What the person wrote about himself or herself. Everything may be empty, and nothing leaves the phone by itself. */
export type Person = { name: string; blood: string; note: string; born: string; allergies: string; conditions: string; medicines: string };
export const NOBODY: Person = { name: "", blood: "", note: "", born: "", allergies: "", conditions: "", medicines: "" };
export type Language = "id" | "en";
export type Report = {
  place: (Point & { /** Null for the last place that was recorded, some time ago. */ accuracy: number | null; at: number; height: number | null }) | null;
  /** Mountain and route, with the distance from the start when somebody is on it. */
  trail: { name: string; along: number | null; start: string };
  person: Person;
  people: number;
  practice: boolean;
  /** Minutes east of UTC, so that the message has the time of the mountain. */
  offset: number;
};

const two = (value: number) => String(value).padStart(2, "0");
const ZONES: Record<number, string> = { 420: "WIB", 480: "WITA", 540: "WIT" };
function clock(at: number, offset: number): string {
  const local = new Date(at + offset * 60_000);
  const zone = ZONES[offset] ?? `UTC${offset < 0 ? "-" : "+"}${two(Math.floor(Math.abs(offset) / 60))}${offset % 60 ? `:${two(Math.abs(offset) % 60)}` : ""}`;
  return `${two(local.getUTCDate())}/${two(local.getUTCMonth() + 1)} ${two(local.getUTCHours())}:${two(local.getUTCMinutes())} ${zone}`;
}

const WORDS = {
  id: { practice: "LATIHAN, BUKAN DARURAT.", help: "SOS. Butuh bantuan SAR. Tolong telepon 115.", place: "Posisi", last: "Posisi terakhir", within: "akurasi", height: "Tinggi", from: "dari", people: "orang", blood: "Gol. darah", none: "Posisi GPS belum ada.", near: "Jalur" },
  en: { practice: "PRACTICE, NOT AN EMERGENCY.", help: "SOS. I need rescue. Please call 115 (Basarnas).", place: "Position", last: "Last known position", within: "within", height: "Height", from: "from", people: "people", blood: "Blood type", none: "No GPS position yet.", near: "Trail" },
} as const;

/** Everything a rescuer asks first, in as few letters as possible, and in letters that every phone network carries. */
export function compose({ place, trail, person, people, practice, offset }: Report, language: Language): string {
  const words = WORDS[language];
  const lines: string[] = [practice ? words.practice : words.help];
  if (place) {
    lines.push(place.accuracy === null ? `${words.last} ${clock(place.at, offset)}:` : `${words.place} ${clock(place.at, offset)}, ${words.within} ${Math.max(1, Math.round(place.accuracy))} m:`);
    lines.push(`${dmsPlain(place.lat, "lat")} ${dmsPlain(place.lon, "lon")}`);
    const utm = utmText(place);
    if (utm) lines.push(`UTM ${utm}`);
    if (place.height !== null) lines.push(`${words.height} ${Math.round(place.height)} m`);
  } else lines.push(words.none);
  const along = trail.along === null ? null : length(trail.along);
  lines.push(`${words.near} ${trail.name}${along ? `, ${along.value} ${along.unit} ${words.from} ${trail.start}` : ""}`);
  const about = [person.name.trim(), people > 1 ? `${people} ${words.people}` : "", person.blood ? `${words.blood} ${person.blood}` : "", person.note.trim()].filter(Boolean);
  if (about.length) lines.push(about.join(", "));
  if (place) lines.push(`https://maps.google.com/?q=${place.lat.toFixed(5)},${place.lon.toFixed(5)}`);
  return lines.join("\n");
}

const GSM = /^[@£$¥èéùìòÇ\nØø\rÅåΔ_ΦΓΛΩΠΨΣΘΞÆæßÉ !"#¤%&'()*+,\-./0-9:;<=>?¡A-ZÄÖÑÜ§¿a-zäöñüà^{}\\[~\]|€]*$/;
const DOUBLE = /[\^{}\\[~\]|€]/g;
/** How many messages the network makes of it. */
export function parts(text: string): number {
  const plain = GSM.test(text);
  const size = text.length + (plain ? (text.match(DOUBLE) ?? []).length : 0);
  const [one, more] = plain ? [160, 153] : [70, 67];
  return size <= one ? 1 : Math.ceil(size / more);
}

/** Opens the message app with the text in it. This spelling works on both iPhones and Android phones. */
export const smsLink = (number: string, text: string): string => `sms:${number}?&body=${encodeURIComponent(text)}`;

/** 0812-3456-7890 as +6281234567890. Null when it can't be a phone number. */
export function phoneNumber(input: string): string | null {
  const raw = input.replace(/[\s().-]/g, "");
  if (!/^\+?\d{3,15}$/.test(raw)) return null;
  if (raw.startsWith("+")) return raw.length >= 9 ? raw : null;
  if (raw.startsWith("00")) return `+${raw.slice(2)}`;
  if (raw.startsWith("0")) return raw.length >= 9 ? `+62${raw.slice(1)}` : null;
  if (raw.startsWith("62") && raw.length >= 10) return `+${raw}`;
  if (raw.startsWith("8") && raw.length >= 9) return `+62${raw}`;
  return null;
}
