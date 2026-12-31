import { create } from "zustand";
import { ownTrail, packUnder, type OwnRoute, type Trail } from "@/data/trails";
import { allRoutes, deleteRoute, putRoute } from "@/db/routes";
import { loadTerrain } from "@/db/terrain";
import { GpxError, parseGpx } from "@/lib/gpx";
import { heightAt } from "@/lib/grid";
import { prepare } from "@/lib/route";
import { useField } from "./field";
import { useSettings } from "./settings";
import { useTiles } from "./tiles";
import { useUi } from "./ui";

const LARGEST = 30_000_000;

type Routes = {
  own: Trail[];
  busy: boolean;
  problem: string | null;
  boot: () => Promise<void>;
  /** Reads a GPX file, keeps the trail on this phone and puts it on the map. */
  open: (file: File) => Promise<boolean>;
  remove: (trail: Trail) => Promise<void>;
  clear: () => void;
};

export const useRoutes = create<Routes>((set, get) => ({
  own: [],
  busy: false,
  problem: null,
  async boot() {
    try {
      set({ own: (await allRoutes()).map(ownTrail) });
    } catch {
      set({ problem: "Your own trails could not be read from this phone." });
    }
  },
  async open(file) {
    if (get().busy) return false;
    set({ busy: true, problem: null });
    try {
      if (file.size > LARGEST) throw new GpxError("This file is larger than 30 MB. A trail is usually below 5 MB.");
      const gpx = parseGpx(await file.text());
      const packId = packUnder(gpx.points);
      const grid = packId ? await loadTerrain(packId) : null;
      const { points, heights } = prepare(gpx.points, (p) => (grid ? heightAt(grid, p.lat, p.lon) : null));
      const route: OwnRoute = { id: crypto.randomUUID(), name: gpx.name ?? (file.name.replace(/\.gpx$/i, "").slice(0, 80) || "My trail"), addedAt: Date.now(), points, waypoints: gpx.waypoints.slice(0, 200), heights };
      await putRoute(route);
      const trail = ownTrail(route);
      set((all) => ({ own: [trail, ...all.own] }));
      if (useField.getState().source === "simulator") useField.getState().stop();
      useSettings.getState().setRoute(trail.id);
      useUi.getState().say(`${trail.mountain} is on this phone`);
      return true;
    } catch (error) {
      set({ problem: error instanceof GpxError ? error.message : error instanceof DOMException && error.name === "QuotaExceededError" ? "The phone has no room left. Free some space, then try again." : "This file could not be read." });
      return false;
    } finally {
      set({ busy: false });
    }
  },
  async remove(trail) {
    if (useField.getState().trail?.id === trail.id) useField.getState().stop();
    if (useSettings.getState().routeId === trail.id) useSettings.getState().setRoute(null);
    await useTiles.getState().remove(trail);
    await deleteRoute(trail.id);
    set((all) => ({ own: all.own.filter((other) => other.id !== trail.id) }));
    useUi.getState().say("Trail removed from this phone");
  },
  clear: () => set({ problem: null }),
}));
