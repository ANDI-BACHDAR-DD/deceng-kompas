import { create } from "zustand";
import { readSetting, writeSetting } from "@/db/settings";
import type { Point } from "@/lib/geo";

/** Where the compass points: the next checkpoint, the start of the trail, or a position that somebody typed in. */
export type Aim = "next" | "start" | "place";
/** A place with a name is a shelter. One without a name was typed in by hand. */
export type Goal = Point & { name?: string };
type Target = { aim: Aim; place: Goal | null; boot: () => Promise<void>; setAim: (aim: Aim) => void; setPlace: (place: Goal | null) => void };

const KEY = "compass-place";
const isPoint = (value: unknown): value is Point => typeof value === "object" && value !== null && "lat" in value && "lon" in value && typeof value.lat === "number" && typeof value.lon === "number";

export const useTarget = create<Target>((set) => ({
  aim: "next",
  place: null,
  async boot() {
    const stored = await readSetting(KEY).catch(() => null);
    if (isPoint(stored)) set({ place: { lat: stored.lat, lon: stored.lon, ...("name" in stored && typeof stored.name === "string" ? { name: stored.name } : {}) } });
  },
  setAim: (aim) => set({ aim }),
  setPlace(place) {
    set(place ? { place, aim: "place" } : { place, aim: "next" });
    void writeSetting(KEY, place).catch(() => undefined);
  },
}));
