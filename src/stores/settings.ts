import { create } from "zustand";
import { isPackId, type PackId } from "@/data/packs";

export type Vision = "day" | "night";
const VISION_KEY = "deceng-kompas-vision";
const PACK_KEY = "deceng-kompas-pack";
const ROUTE_KEY = "deceng-kompas-route";

// These two are needed before the first paint, so they live in localStorage. Everything larger is in IndexedDB.
function read(key: string): string | null {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}
function write(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private windows can refuse. The choice then holds until the app is closed.
  }
}

type Settings = {
  ready: boolean;
  vision: Vision;
  packId: PackId;
  /** A trail of one's own that is on the map instead of the one in the pack. */
  routeId: string | null;
  boot: () => void;
  setVision: (vision: Vision) => void;
  setPack: (id: PackId) => void;
  setRoute: (id: string | null) => void;
};

export const useSettings = create<Settings>((set) => ({
  ready: false,
  vision: "day",
  packId: "merapi",
  routeId: null,
  boot() {
    const pack = read(PACK_KEY);
    set({ ready: true, routeId: read(ROUTE_KEY) || null, vision: read(VISION_KEY) === "night" ? "night" : "day", ...(isPackId(pack) ? { packId: pack } : {}) });
  },
  setVision(vision) {
    if (vision === "night") document.documentElement.dataset.vision = "night";
    else delete document.documentElement.dataset.vision;
    write(VISION_KEY, vision);
    set({ vision });
  },
  setPack(packId) {
    write(PACK_KEY, packId);
    write(ROUTE_KEY, "");
    set({ packId, routeId: null });
  },
  setRoute(routeId) {
    write(ROUTE_KEY, routeId ?? "");
    set({ routeId });
  },
}));
