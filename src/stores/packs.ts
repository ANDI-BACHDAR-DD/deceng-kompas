import { create } from "zustand";
import { PACK_IDS, type PackId } from "@/data/packs";
import { checkTerrain, loadTerrain, removeTerrain, saveTerrain } from "@/db/terrain";
import type { Grid } from "@/lib/grid";
import { useUi } from "./ui";

export type PackState =
  | { state: "checking" | "missing" | "saving" }
  | { state: "saved" | "old"; savedAt: number }
  | { state: "failed"; reason: string };

type Packs = {
  packs: Record<PackId, PackState>;
  /** Height grids in memory. They are read from IndexedDB, never from the network. */
  grids: Partial<Record<PackId, Grid>>;
  boot: () => Promise<void>;
  save: (id: PackId) => Promise<boolean>;
  remove: (id: PackId) => Promise<void>;
  open: (id: PackId) => Promise<void>;
};

const why = (error: unknown): string => {
  if (typeof navigator !== "undefined" && !navigator.onLine) return "There is no connection. Save the pack before you leave.";
  if (error instanceof DOMException && error.name === "QuotaExceededError") return "The phone has no room left. Free some space, then try again.";
  if (error instanceof TypeError) return "The download broke off. Try again.";
  return "The pack could not be saved. Try again.";
};

export const usePacks = create<Packs>((set, get) => {
  const put = (id: PackId, state: PackState) => set((all) => ({ packs: { ...all.packs, [id]: state } }));
  return {
    packs: { merapi: { state: "checking" }, merbabu: { state: "checking" }, rinjani: { state: "checking" } },
    grids: {},
    async boot() {
      for (const id of PACK_IDS) {
        try {
          put(id, await checkTerrain(id));
        } catch (error) {
          put(id, { state: "failed", reason: why(error) });
        }
      }
      // All three together are smaller than one photo, so they are saved at the first visit, without asking.
      // A pack that somebody removed stays away.
      for (const id of PACK_IDS) {
        const { state } = get().packs[id];
        if ((state === "missing" && !removed().includes(id)) || (state === "old" && navigator.onLine)) await get().save(id);
      }
    },
    async save(id) {
      const before = get().packs[id];
      put(id, { state: "saving" });
      try {
        put(id, { state: "saved", savedAt: await saveTerrain(id) });
        remember(removed().filter((other) => other !== id));
        set((all) => ({ grids: { ...all.grids, [id]: undefined } }));
        await get().open(id);
        return true;
      } catch (error) {
        // An older copy is still on the phone when an update fails.
        put(id, before.state === "old" ? before : { state: "failed", reason: why(error) });
        return false;
      }
    },
    async remove(id) {
      await removeTerrain(id);
      remember([...removed().filter((other) => other !== id), id]);
      put(id, { state: "missing" });
      set((all) => ({ grids: { ...all.grids, [id]: undefined } }));
      useUi.getState().say("Pack removed from this phone");
    },
    async open(id) {
      if (get().grids[id]) return;
      try {
        const grid = await loadTerrain(id);
        if (grid) set((all) => ({ grids: { ...all.grids, [id]: grid } }));
      } catch {
        put(id, { state: "failed", reason: "The saved map could not be read. Save it again." });
      }
    },
  };
});

const REMOVED_KEY = "deceng-kompas-removed";
function removed(): string[] {
  try {
    return (localStorage.getItem(REMOVED_KEY) ?? "").split(",").filter(Boolean);
  } catch {
    return [];
  }
}
function remember(ids: string[]) {
  try {
    localStorage.setItem(REMOVED_KEY, ids.join(","));
  } catch {
    // Without storage there is nothing to remember it for either.
  }
}
