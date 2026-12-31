import { create } from "zustand";
import type { Trail } from "@/data/trails";
import { bearing } from "@/lib/geo";
import { fixOf, hasArrived, moved, start, step, STRAY, strayHeading, type Fix, type Walker } from "@/lib/simulate";

export type Rate = 1 | 60 | 240;
export type GpsProblem = "denied" | "unavailable" | "timeout" | "unsupported";

type Field = {
  /** Where positions come from. A simulated one is never to be mistaken for a real one, so the two never mix. */
  source: "off" | "gps" | "simulator";
  fix: Fix | null;
  problem: GpsProblem | null;
  /** The trail of the walker. Null unless the simulator is on. */
  trail: Trail | null;
  /** Counts the simulations, so that everybody knows when a new one begins. */
  run: number;
  walker: Walker;
  playing: boolean;
  rate: Rate;
  /** Whether the screen has to stay on while GPS runs. */
  awake: boolean;
  setAwake: (awake: boolean) => void;
  startGps: () => void;
  stop: () => void;
  simulate: (trail: Trail) => void;
  setPlaying: (playing: boolean) => void;
  setRate: (rate: Rate) => void;
  stray: () => void;
  comeBack: () => void;
  /** Lets the walker turn around and go down again, or up. */
  turn: (back: boolean) => void;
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
  trail: null,
  run: 0,
  walker: start,
  playing: false,
  rate: 60,
  awake: false,
  setAwake: (awake) => set({ awake }),

  startGps() {
    unwatch();
    set({ source: "gps", fix: null, problem: null, playing: false, trail: null });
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
    set({ source: "off", fix: null, problem: null, playing: false, trail: null, walker: start });
  },
  simulate(trail) {
    unwatch();
    set({ source: "simulator", trail, run: get().run + 1, walker: start, playing: true, problem: null, fix: fixOf(trail.track, start, Date.now()) });
  },
  setPlaying: (playing) => set({ playing }),
  setRate: (rate) => set({ rate }),
  stray() {
    const { trail, walker } = get();
    if (!trail) return;
    const { track } = trail;
    set({ playing: true, walker: { along: walker.along, back: walker.back, stray: { heading: walker.stray?.heading ?? strayHeading(track, walker.along), metres: walker.stray?.metres ?? 0, target: STRAY } } });
  },
  comeBack() {
    const { walker } = get();
    if (walker.stray) set({ playing: true, walker: { ...walker, stray: { ...walker.stray, target: 0 } } });
  },
  turn(back) {
    const { walker, trail } = get();
    if (!trail) return;
    set({ playing: true, walker: { along: walker.along, back, stray: walker.stray && back ? { ...walker.stray, target: 0 } : walker.stray } });
  },
  seek(along) {
    const { trail } = get();
    if (!trail) return;
    const { track } = trail;
    const walker: Walker = { along: Math.min(track.length, Math.max(0, along)), back: false, stray: null };
    set({ walker, fix: fixOf(track, walker, Date.now()) });
  },
  tick(seconds) {
    const { trail, walker, rate, playing, source } = get();
    if (source !== "simulator" || !trail || !playing) return;
    const { track } = trail;
    const next = step(track, walker, seconds, rate);
    set({ walker: next, fix: fixOf(track, next, Date.now()), playing: !hasArrived(track, next) });
  },
}));
