import { create } from "zustand";
import type { Trail } from "@/data/trails";
import { checkTileset, removeTileset, saveTileset, TileError, type Tileset } from "@/db/tiles";
import { corridor } from "@/lib/tiles";

export type TileState =
  | { state: "checking" | "none" }
  | { state: "saving"; done: number; total: number }
  | ({ state: "saved" } & Tileset)
  | { state: "failed"; reason: string };

type Tiles = {
  /** The detailed map along each trail that somebody looked at, by the name of the trail. */
  sets: Record<string, TileState>;
  /** Whether the detailed map covers the relief. */
  shown: boolean;
  setShown: (shown: boolean) => void;
  check: (id: string) => Promise<void>;
  save: (trail: Trail) => Promise<void>;
  cancel: (id: string) => void;
  remove: (trail: Trail) => Promise<void>;
};

const stops = new Map<string, AbortController>();
const why = (error: unknown): string => {
  if (error instanceof TileError) return error.message;
  if (!navigator.onLine) return "There is no connection. What has arrived is kept.";
  if (error instanceof DOMException && error.name === "QuotaExceededError") return "The phone has no room left. Free some space, then try again.";
  return "The download broke off. What has arrived is kept, so try again.";
};

export const useTiles = create<Tiles>((set, get) => {
  const put = (id: string, state: TileState) => set((all) => ({ sets: { ...all.sets, [id]: state } }));
  return {
    sets: {},
    shown: false,
    setShown: (shown) => set({ shown }),
    async check(id) {
      const { state } = get().sets[id] ?? {};
      if (state && state !== "failed") return;
      put(id, { state: "checking" });
      try {
        const found = await checkTileset(id);
        put(id, found ? { state: "saved", ...found } : { state: "none" });
      } catch {
        put(id, { state: "failed", reason: "The storage of this browser can't be read." });
      }
    },
    async save(trail) {
      if (stops.has(trail.id)) return;
      const tiles = corridor(trail.track);
      const stop = new AbortController();
      stops.set(trail.id, stop);
      put(trail.id, { state: "saving", done: 0, total: tiles.length });
      try {
        const saved = await saveTileset(trail.id, tiles, { signal: stop.signal, onProgress: (done) => put(trail.id, { state: "saving", done, total: tiles.length }) });
        put(trail.id, { state: "saved", ...saved });
        set({ shown: true });
      } catch (error) {
        put(trail.id, stop.signal.aborted ? { state: "none" } : { state: "failed", reason: why(error) });
      } finally {
        stops.delete(trail.id);
      }
    },
    cancel: (id) => stops.get(id)?.abort(),
    async remove(trail) {
      stops.get(trail.id)?.abort();
      await removeTileset(trail.id, corridor(trail.track));
      put(trail.id, { state: "none" });
    },
  };
});
