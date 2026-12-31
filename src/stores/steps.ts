import { create } from "zustand";
import { PACK_IDS } from "@/data/packs";
import { addCrumb, allCrumbs, clearCrumbs } from "@/db/crumbs";
import { crumbOf, follow, guide, judge, wayBack, type Crumb, type Way } from "@/lib/crumbs";
import { distance } from "@/lib/geo";
import { heightAt } from "@/lib/grid";
import type { Fix } from "@/lib/simulate";
import type { Track } from "@/lib/track";
import { useField } from "./field";
import { usePacks } from "./packs";
import { useUi } from "./ui";

/** Steps older than this belong to another walk. A night in a tent is shorter. */
const ANOTHER_WALK = 36 * 3_600_000;
const NEAR_AGAIN = 100;

type Steps = {
  /** Where the person walked, from the first position. It outlives the app. */
  real: Crumb[];
  /** Where the walker of the simulator went. It is gone when the simulator ends. */
  practice: Crumb[];
  /** The way back, while somebody follows it. */
  way: Way | null;
  along: number;
  off: number;
  arrived: boolean;
  /** Whether the steps could be written to the phone. */
  safe: boolean;
  boot: () => Promise<void>;
  take: (fix: Fix) => void;
  turnBack: () => boolean;
  stopBack: () => void;
  forget: () => Promise<void>;
  /** Steps along a trail up to some place, for a walker who was put there. */
  practiceUpTo: (track: Track, along: number) => void;
};

let doubted: Fix | null = null;
/** Whether the position is the first one since GPS was switched on. */
let first = true;
let listening = false;

const ground = (fix: Fix): number => {
  const { grids } = usePacks.getState();
  for (const id of PACK_IDS) {
    const grid = grids[id];
    const ele = grid ? heightAt(grid, fix.lat, fix.lon) : null;
    if (ele !== null) return ele;
  }
  return fix.altitude ?? 0;
};

export const useSteps = create<Steps>((set, get) => ({
  real: [],
  practice: [],
  way: null,
  along: 0,
  off: 0,
  arrived: false,
  safe: true,

  async boot() {
    if (listening) return;
    listening = true;
    try {
      const stored = await allCrumbs();
      set((all) => ({ real: [...stored, ...all.real] }));
    } catch {
      set({ safe: false });
    }
    // Other parts of the app change the position. The steps only listen.
    useField.subscribe((now, before) => {
      if (now.source !== before.source) {
        first = true;
        doubted = null;
        set({ way: null, arrived: false, ...(before.source === "simulator" ? { practice: [] } : {}) });
      }
      if (now.fix && now.fix !== before.fix) {
        // A new simulation begins at the start, with new steps.
        if (now.source === "simulator" && now.run !== before.run) set({ practice: [], way: null });
        get().take(now.fix);
      }
    });
  },

  take(fix) {
    const simulated = useField.getState().source === "simulator";
    const list = simulated ? get().practice : get().real;
    let last = list[list.length - 1];
    let fresh = false;
    if (!simulated && first && fix.accuracy <= 60) {
      first = false;
      if (last && (fix.at - last.at > ANOTHER_WALK || (fix.at - last.at > 3_600_000 && distance(last, fix) > 5_000))) {
        last = undefined;
        fresh = true;
      }
    }
    const verdict = judge(last, fix, !simulated);
    const believed = verdict === "doubt" && doubted !== null && distance(doubted, fix) < NEAR_AGAIN;
    doubted = verdict === "doubt" && !believed ? fix : null;
    if (verdict === "drop" || believed) {
      const crumb = crumbOf(last, fix, ground(fix), believed);
      if (simulated) set({ practice: [...list, crumb] });
      else {
        set({ real: fresh ? [crumb] : [...list, crumb] });
        void (async () => {
          try {
            if (fresh) await clearCrumbs();
            await addCrumb(crumb);
            if (!get().safe) set({ safe: true });
          } catch {
            set({ safe: false });
          }
        })();
      }
    }
    const { way, along, arrived } = get();
    if (!way) return;
    const place = follow(way, along, fix);
    const now = guide(way, place.along, place.off, fix);
    set({ ...place, arrived: arrived || now.arrived });
    if (now.arrived && !arrived) navigator.vibrate?.([120, 80, 120, 80, 400]);
  },

  turnBack() {
    const { source, fix, turn } = useField.getState();
    const way = fix ? wayBack(source === "simulator" ? get().practice : get().real, fix) : null;
    if (!way) {
      useUi.getState().say(fix ? "Walk a little first. There are no steps to follow yet" : "Wait for a position first");
      return false;
    }
    set({ way, along: 0, off: 0, arrived: false });
    if (source === "simulator") turn(true);
    return true;
  },
  stopBack() {
    set({ way: null, arrived: false });
    if (useField.getState().source === "simulator") useField.getState().turn(false);
  },
  async forget() {
    set({ real: [], way: null, arrived: false });
    first = true;
    try {
      await clearCrumbs();
      useUi.getState().say("Steps cleared");
    } catch {
      useUi.getState().say("The steps could not be cleared");
    }
  },
  practiceUpTo(track, along) {
    const now = Date.now();
    set({ practice: track.points.filter((_, i) => track.at[i]! <= along).map((p): Crumb => ({ ...p, at: now, gap: false })), way: null, arrived: false });
  },
}));
