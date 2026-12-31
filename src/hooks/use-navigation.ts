import { useMemo } from "react";
import { nextCheckpoint, type Checkpoint } from "@/data/packs";
import type { Trail } from "@/data/trails";
import { bearing, distance } from "@/lib/geo";
import { heightAt } from "@/lib/grid";
import { ahead, nearest, OFF_TRAIL, pointAt, type Ahead } from "@/lib/track";
import type { Fix } from "@/lib/simulate";
import { useField } from "@/stores/field";
import { usePacks } from "@/stores/packs";
import { useTrail } from "./use-trail";

/** Beyond this somebody is not lost beside the trail but simply somewhere else, such as at home. */
const NEARBY = 2_000;

export type Navigation = {
  trail: Trail;
  fix: Fix | null;
  /** Height of the ground under the position. The relief and the trail know it better than a phone does. */
  ground: number | null;
  along: number;
  off: number;
  where: "nowhere" | "on" | "off" | "far";
  left: Ahead;
  next: Checkpoint & { distance: number; bearing: number };
  /** Direction back to the closest place on the trail. */
  back: number | null;
};

export function useNavigation(): Navigation {
  const fix = useField((state) => state.fix);
  const trail = useTrail();
  const grid = usePacks((state) => (trail.packId ? state.grids[trail.packId] : undefined));
  return useMemo(() => {
    const { track } = trail;
    const found = fix ? nearest(track, fix) : { along: 0, off: 0 };
    const where = !fix ? "nowhere" : found.off > NEARBY ? "far" : found.off > Math.max(OFF_TRAIL, fix.accuracy) ? "off" : "on";
    const along = where === "far" ? 0 : found.along;
    const next = nextCheckpoint(trail, along);
    const target = pointAt(track, next.along);
    const from = fix ?? pointAt(track, 0);
    return {
      trail,
      fix,
      ground: fix ? ((grid && heightAt(grid, fix.lat, fix.lon)) ?? (where === "on" && trail.heights ? pointAt(track, along).ele : fix.altitude)) : null,
      along,
      off: found.off,
      where,
      left: ahead(track, along),
      next: { ...next, distance: where === "far" ? distance(from, target) : Math.max(0, next.along - along), bearing: bearing(from, target) },
      back: fix ? bearing(fix, pointAt(track, found.along)) : null,
    };
  }, [fix, trail, grid]);
}
