import { create } from "zustand";
import { isOn, untilChange, type Pace } from "@/lib/morse";
import { openTorch, type Torch } from "@/lib/torch";
import { blow, type Whistle } from "@/lib/whistle";

export type Colour = "white" | "orange";

type Signal = {
  sound: boolean;
  light: "torch" | "screen" | null;
  pace: Pace;
  colour: Colour;
  /** Whether the light is on at this moment. */
  lit: boolean;
  /** When the first dot began, on the clock of the page. */
  since: number | null;
  problem: string | null;
  toggleSound: () => Promise<void>;
  toggleLight: () => Promise<void>;
  showScreen: () => void;
  setPace: (pace: Pace) => void;
  setColour: (colour: Colour) => void;
  stop: () => void;
};

let whistle: Whistle | null = null;
let torch: Torch | null = null;
let timer: ReturnType<typeof setTimeout> | undefined;
/** Goes up with every start and stop, so that an answer that comes too late is thrown away. */
let turnNumber = 0;

export const useSignal = create<Signal>((set, get) => {
  const elapsed = () => (performance.now() - (get().since ?? performance.now())) / 1_000;
  /** One clock for the lamp, the screen and the picture of the signal. */
  function beat() {
    clearTimeout(timer);
    const { since, pace, light } = get();
    if (since === null) return;
    const now = elapsed();
    const lit = isOn(now, pace);
    if (lit !== get().lit) set({ lit });
    if (light === "torch") {
      torch?.set(lit).catch(() => {
        if (get().light === "torch") set({ light: "screen", problem: "The lamp stopped answering, so the screen flashes instead." });
      });
    }
    // Three thousandths late, never early: a clock that wakes before the change would sleep through it.
    timer = setTimeout(beat, untilChange(now, pace) * 1_000 + 3);
  }
  function begin() {
    if (get().since === null) set({ since: performance.now() });
    beat();
  }
  function end() {
    if (get().sound || get().light) return;
    clearTimeout(timer);
    set({ since: null, lit: false });
  }
  function silence() {
    whistle?.stop();
    whistle = null;
  }
  function darken() {
    torch?.stop();
    torch = null;
  }
  async function sound() {
    const mine = ++turnNumber;
    set({ sound: true, problem: null });
    begin();
    try {
      const made = await blow(get().pace, elapsed);
      if (mine !== turnNumber || !get().sound) return made.stop();
      silence();
      whistle = made;
    } catch {
      set({ sound: false, problem: "This browser can't play the whistle." });
      end();
    }
  }
  return {
    sound: false,
    light: null,
    pace: "steady",
    colour: "white",
    lit: false,
    since: null,
    problem: null,
    async toggleSound() {
      if (!get().sound) return sound();
      turnNumber++;
      silence();
      set({ sound: false });
      end();
    },
    async toggleLight() {
      if (get().light) {
        darken();
        set({ light: null });
        return end();
      }
      set({ problem: null });
      try {
        torch = await openTorch();
      } catch {
        torch = null;
      }
      set(torch ? { light: "torch" } : { light: "screen" });
      begin();
    },
    showScreen() {
      darken();
      set({ light: "screen", problem: null });
      begin();
    },
    setPace(pace) {
      set({ pace });
      const { sound: on, light } = get();
      if (!on && !light) return;
      set({ since: performance.now() });
      beat();
      if (on) {
        silence();
        void sound();
      }
    },
    setColour: (colour) => set({ colour }),
    stop() {
      turnNumber++;
      silence();
      darken();
      set({ sound: false, light: null });
      end();
    },
  };
});
