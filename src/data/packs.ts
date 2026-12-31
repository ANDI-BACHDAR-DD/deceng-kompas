import type { Point, Point3 } from "@/lib/geo";
import { nearest, toTrack, type Track } from "@/lib/track";
import generated from "./packs.generated.json";

export type PackId = "merapi" | "merbabu" | "rinjani";
export type Source = { label: string; url: string };
export type Terrain = { url: string; bytes: number; sha256: string; x0: number; y0: number; width: number; height: number };
export type Checkpoint = { name: string; kind: "start" | "post" | "water" | "camp" | "summit" | "end"; along: number };

export type Access = {
  /** The day somebody last read the sources below. */
  checked: string;
  /** Periods in local dates, in order. The last one that has begun counts. */
  periods: readonly { from: string; state: "open" | "closed" | "ask"; title: string; detail: string }[];
  source: Source;
};

export type Hazard = {
  crater: Point;
  level: string;
  checked: string;
  source: Source;
  /** Distances from the crater that the volcano observatory names, from the inside out. */
  rings: readonly { km: number; title: string; detail: string }[];
};

export type Pack = {
  id: PackId;
  mountain: string;
  route: string;
  region: string;
  /** Official height of the summit, in metres above sea level. */
  summit: number;
  /** Where the trail in this pack ends, if that is not the summit. */
  note: string | null;
  track: Track;
  checkpoints: readonly Checkpoint[];
  terrain: Terrain;
  access: Access;
  hazard: Hazard | null;
};

const trackOf = (rows: readonly (readonly number[])[]): Track => toTrack(rows.map(([lat = 0, lon = 0, ele = 0]): Point3 => ({ lat, lon, ele })));
const place = (track: Track, name: string, kind: Checkpoint["kind"], lat: number, lon: number): Checkpoint => ({ name, kind, along: nearest(track, { lat, lon }).along });

const selo = trackOf(generated.merapi.trail);
const suwanting = trackOf(generated.merbabu.trail);
const sembalun = trackOf(generated.rinjani.trail);

export const PACKS: Record<PackId, Pack> = {
  merapi: {
    id: "merapi",
    mountain: "Merapi",
    route: "New Selo",
    region: "Boyolali, Central Java",
    summit: 2_910,
    note: "Ends at Pasar Bubrah, the plateau 600 m short of the crater",
    track: selo,
    checkpoints: [
      { name: "New Selo", kind: "start", along: 0 },
      { name: "Pasar Bubrah", kind: "end", along: selo.length },
    ],
    terrain: generated.merapi.terrain,
    access: {
      checked: "2026-12-31",
      periods: [{ from: "2018-05-22", state: "closed", title: "Closed to climbers", detail: "Every route has been closed since 22 May 2018. Use this pack to practise with the simulator, and for the hazard distances." }],
      source: { label: "Merapi National Park, through Kompas TV", url: "https://www.kompas.tv/info-publik/677925/ramai-ajakan-buka-jalur-pendakian-gunung-merapi-tngm-ingatkan-risiko-bahaya" },
    },
    hazard: {
      crater: { lat: -7.54, lon: 110.4464 },
      level: "Level III, Siaga",
      checked: "2026-12-31",
      source: { label: "BPPTKG on 21 December 2026, through iNews", url: "https://www.inews.id/regional/yogya/bpptkg-tinjau-ulang-status-gunung-merapi-usai-14-kali-awan-panas-guguran/all" },
      rings: [
        { km: 3, title: "All around the crater", detail: "Rock thrown out by an explosion can land here. In the south east, the Woro valley is in danger up to this distance too." },
        { km: 5, title: "Boyong and Gendol valleys", detail: "Lava and hot clouds can run this far down the Boyong in the south west and the Gendol in the south east." },
        { km: 7, title: "Bedog, Krasak and Bebeng valleys", detail: "Lava and hot clouds can run this far down these three rivers in the south west." },
      ],
    },
  },
  merbabu: {
    id: "merbabu",
    mountain: "Merbabu",
    route: "Suwanting",
    region: "Magelang, Central Java",
    summit: 3_145,
    note: null,
    track: suwanting,
    checkpoints: [
      { name: "Suwanting trailhead", kind: "start", along: 0 },
      place(suwanting, "Pintu Rimba", "post", -7.470532, 110.4044518),
      place(suwanting, "Water source", "water", -7.4595982, 110.4288907),
      place(suwanting, "Camp", "camp", -7.4599606, 110.4304746),
      place(suwanting, "Triangulasi", "summit", -7.4542174, 110.4396908),
      { name: "Kenteng Songo", kind: "end", along: suwanting.length },
    ],
    terrain: generated.merbabu.terrain,
    access: {
      checked: "2026-12-31",
      periods: [{ from: "2026-12-25", state: "open", title: "Open, with fewer places", detail: "The park lets in 75% of the usual number since November 2026. Book online before you go. It closes at short notice in storms." }],
      source: { label: "Merbabu National Park, through Radar Solo", url: "https://radarsolo.jawapos.com/boyolali/2612310025/tahun-baruan-di-gunung-merbabu-masih-longgar-tersisa-ribuan-kuota" },
    },
    hazard: null,
  },
  rinjani: {
    id: "rinjani",
    mountain: "Rinjani",
    route: "Sembalun",
    region: "East Lombok",
    summit: 3_726,
    note: null,
    track: sembalun,
    checkpoints: [
      { name: "Sembalun trailhead", kind: "start", along: 0 },
      place(sembalun, "Pos 1", "post", -8.36141, 116.47579),
      place(sembalun, "Pos 2", "post", -8.36524, 116.46621),
      place(sembalun, "Pos 3", "post", -8.37608, 116.45794),
      place(sembalun, "Plawangan camp", "camp", -8.38613, 116.4426),
      { name: "Summit", kind: "end", along: sembalun.length },
    ],
    terrain: generated.rinjani.terrain,
    access: {
      checked: "2026-12-31",
      periods: [
        { from: "2026-04-01", state: "open", title: "Last day before the closure", detail: "The last check-in is 31 December 2026. Everybody has to be out by 3 January 2027." },
        { from: "2027-01-01", state: "closed", title: "Closed until 31 March 2027", detail: "All six routes are closed every year in the rainy season." },
        { from: "2027-04-01", state: "ask", title: "Ask the park first", detail: "The announced closure has ended, but this note is older than the reopening." },
      ],
      source: { label: "Rinjani National Park, through Media Indonesia", url: "https://mediaindonesia.com/nusantara/971191/pendakian-gunung-rinjani-ditutup-1-januari-31-maret-2027-ini-penyebabnya" },
    },
    hazard: null,
  },
};

export const PACK_IDS = ["merapi", "merbabu", "rinjani"] as const satisfies readonly PackId[];
export const isPackId = (value: unknown): value is PackId => typeof value === "string" && (PACK_IDS as readonly string[]).includes(value);

/** The date in western Indonesia, as 2026-12-31. */
export const localDate = (now: number): string => new Date(now + 7 * 3_600_000).toISOString().slice(0, 10);

/** What is known about the mountain today. A phone without a signal can't ask, so the age of the note goes along. */
export function accessNow(access: Access, now: number) {
  const today = localDate(now);
  const begun = access.periods.filter((period) => period.from <= today);
  return begun[begun.length - 1] ?? access.periods[0]!;
}

/** The next checkpoint after a distance from the start, or the last one. */
export const nextCheckpoint = ({ checkpoints }: { checkpoints: readonly Checkpoint[] }, along: number): Checkpoint => checkpoints.find((point) => point.along > along + 15) ?? checkpoints[checkpoints.length - 1]!;
