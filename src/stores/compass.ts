import { create } from "zustand";
import { readSetting, writeSetting } from "@/db/settings";
import { between, calm, headingOf, turn } from "@/lib/compass";

/** Safari gives a finished heading, and asks for permission first. Neither is in the DOM types. */
interface AppleOrientation extends DeviceOrientationEvent {
  webkitCompassHeading?: number;
  webkitCompassAccuracy?: number;
}
type AskingConstructor = { requestPermission?: () => Promise<"granted" | "denied"> };

export type CompassState = "off" | "ask" | "waiting" | "live" | "none" | "refused";

type Compass = {
  state: CompassState;
  /** Where the phone points, from magnetic north, before any correction. */
  magnetic: number | null;
  /** Degrees that the phone itself thinks it may be wrong. Only iPhones say. */
  accuracy: number | null;
  /** Correction that the person made, in degrees. */
  offset: number;
  /** A heading set by hand, for devices without a sensor. */
  hand: number | null;
  /** Counts the parts of the app that look at the compass. The sensor runs only while there is one. */
  boot: () => Promise<void>;
  watch: () => () => void;
  /** Asks for the sensor. iPhones allow this only in answer to a tap. */
  start: () => Promise<void>;
  setOffset: (offset: number) => void;
  setHand: (hand: number | null) => void;
};

const OFFSET_KEY = "compass-offset";
let watchers = 0;
let patience: ReturnType<typeof setTimeout> | undefined;
let last = 0;
let booted = false;

const asking = (): AskingConstructor["requestPermission"] => (typeof DeviceOrientationEvent === "undefined" ? undefined : (DeviceOrientationEvent as unknown as AskingConstructor).requestPermission?.bind(DeviceOrientationEvent));

export const useCompass = create<Compass>((set, get) => {
  function hear(event: AppleOrientation) {
    // The top of the page is not always the top of the phone.
    const angle = screen.orientation?.angle ?? 0;
    let raw: number | null = null;
    if (typeof event.webkitCompassHeading === "number" && event.webkitCompassHeading >= 0) raw = event.webkitCompassHeading;
    else if (event.absolute && event.alpha !== null && event.beta !== null && event.gamma !== null) raw = headingOf(event.alpha, event.beta, event.gamma);
    if (raw === null) return;
    clearTimeout(patience);
    const { magnetic, state } = get();
    const next = calm(magnetic, turn(raw + angle), (event.timeStamp - last) / 1_000);
    last = event.timeStamp;
    const accuracy = typeof event.webkitCompassAccuracy === "number" ? event.webkitCompassAccuracy : null;
    // A needle that moves by less than a tenth of a degree is not worth drawing again.
    if (state === "live" && magnetic !== null && Math.abs(between(magnetic, next)) < 0.1 && accuracy === get().accuracy) return;
    set({ state: "live", magnetic: next, accuracy, hand: null });
  }
  function listen(patient: number, otherwise: () => Promise<CompassState>) {
    window.addEventListener("deviceorientationabsolute", hear);
    window.addEventListener("deviceorientation", hear);
    set({ state: "waiting", magnetic: null });
    clearTimeout(patience);
    patience = setTimeout(() => {
      void otherwise().then((state) => {
        if (get().state === "waiting") set({ state });
      });
    }, patient);
  }
  /** Silence can mean that there is no sensor, or that the browser wants to be asked first. */
  async function whySilent(): Promise<CompassState> {
    if (!asking() || allowed) return "none";
    try {
      // Chrome can be asked whether it already allows this. Safari can't, and always wants a tap.
      const { state } = await navigator.permissions.query({ name: "accelerometer" as PermissionName });
      return state === "granted" ? "none" : "ask";
    } catch {
      return "ask";
    }
  }
  function rest() {
    clearTimeout(patience);
    window.removeEventListener("deviceorientationabsolute", hear);
    window.removeEventListener("deviceorientation", hear);
    set({ state: "off", magnetic: null, accuracy: null });
  }
  let allowed = false;
  return {
    state: "off",
    magnetic: null,
    accuracy: null,
    offset: 0,
    hand: null,
    async boot() {
      if (booted) return;
      booted = true;
      const stored = await readSetting(OFFSET_KEY).catch(() => null);
      if (typeof stored === "number" && Number.isFinite(stored)) set({ offset: stored });
    },
    watch() {
      watchers++;
      void get().boot();
      if (typeof DeviceOrientationEvent === "undefined") set({ state: "none" });
      else if (watchers === 1) listen(900, whySilent);
      return () => {
        if (--watchers === 0) rest();
      };
    },
    async start() {
      try {
        allowed = (await asking()?.()) !== "denied";
      } catch {
        allowed = false;
      }
      if (!allowed) set({ state: "refused" });
      else if (watchers) listen(2_000, () => Promise.resolve("none"));
    },
    setOffset(offset) {
      const next = Math.round(Math.max(-45, Math.min(45, offset)));
      set({ offset: next });
      void writeSetting(OFFSET_KEY, next).catch(() => undefined);
    },
    setHand: (hand) => set({ hand }),
  };
});
