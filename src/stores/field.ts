import { create } from "zustand";
import { PACKS, type PackId } from "@/data/packs";
import { bearing } from "@/lib/geo";
import { fixOf, moved, start, step, STRAY, strayHeading, type Fix, type Walker } from "@/lib/simulate";

export type Rate = 1 | 60 | 240;
export type GpsProblem = "denied" | "unavailable" | "timeout" | "unsupported";

type Field = {
  /** Where positions come from. A simulated one is never to be mistaken for a real one, so the two never mix. */
  source: "off" | "gps" | "simulator";
  fix: Fix | null;
  problem: GpsProblem | null;
  packId: PackId | null;
  walker: Walker;
  playing: boolean;
  rate: Rate;
  startGps: () => void;
  stop: () => void;
  simulate: (packId: PackId) => void;
  setPlaying: (playing: boolean) => void;
  setRate: (rate: Rate) => void;
  stray: () => void;
  comeBack: () => void;
  seek: (along: number) => void;
  tick: (seconds: number) => void;
};

let watch: number | null = null;
let anchor: Fix | null = null;
function unwatch() {
  if (watch !== null) navigator.geolocation.clearWatch(watch);
  watch = null;
  anchor = null;
}

export const useField = create<Field>((set, get) => ({
  source: "off",
  fix: null,
  problem: null,
  packId: null,
  walker: start,
  playing: false,
  rate: 60,

  startGps() {
    unwatch();
    set({ source: "gps", fix: null, problem: null, playing: false, packId: null });
    if (!("geolocation" in navigator)) return set({ source: "off", problem: "unsupported" });
    watch = navigator.geolocation.watchPosition(
      ({ coords, timestamp }) => {
        if (get().source !== "gps") return;
        const next: Fix = { lat: coords.latitude, lon: coords.longitude, altitude: coords.altitude, accuracy: coords.accuracy, heading: null, speed: coords.speed, at: timestamp };
        // Phones report a direction only above walking speed, so it comes from the last place that was clearly another one.
        const before = get().fix?.heading ?? null;
        anchor ??= next;
        if (moved(anchor, next)) {
          next.heading = bearing(anchor, next);
          anchor = next;
        } else next.heading = before;
        set({ fix: next, problem: null });
      },
      (error) => {
        if (get().source !== "gps") return;
        if (error.code === error.PERMISSION_DENIED) {
          unwatch();
          set({ source: "off", fix: null, problem: "denied" });
        } else set({ problem: error.code === error.TIMEOUT ? "timeout" : "unavailable" });
      },
      { enableHighAccuracy: true, maximumAge: 0, timeout: 30_000 },
    );
  },
  stop() {
    unwatch();
    set({ source: "off", fix: null, problem: null, playing: false, packId: null, walker: start });
  },
  simulate(packId) {
    unwatch();
    set({ source: "simulator", packId, walker: start, playing: true, problem: null, fix: fixOf(PACKS[packId].track, start, Date.now()) });
  },
  setPlaying: (playing) => set({ playing }),
  setRate: (rate) => set({ rate }),
  stray() {
    const { packId, walker } = get();
    if (!packId) return;
    const { track } = PACKS[packId];
    set({ playing: true, walker: { along: walker.along, stray: { heading: walker.stray?.heading ?? strayHeading(track, walker.along), metres: walker.stray?.metres ?? 0, target: STRAY } } });
  },
  comeBack() {
    const { walker } = get();
    if (walker.stray) set({ playing: true, walker: { along: walker.along, stray: { ...walker.stray, target: 0 } } });
  },
  seek(along) {
    const { packId } = get();
    if (!packId) return;
    const { track } = PACKS[packId];
    const walker: Walker = { along: Math.min(track.length, Math.max(0, along)), stray: null };
    set({ walker, fix: fixOf(track, walker, Date.now()) });
  },
  tick(seconds) {
    const { packId, walker, rate, playing, source } = get();
    if (source !== "simulator" || !packId || !playing) return;
    const { track } = PACKS[packId];
    const next = step(track, walker, seconds, rate);
    const arrived = !next.stray && next.along >= track.length;
    set({ walker: next, fix: fixOf(track, next, Date.now()), playing: !arrived });
  },
}));
