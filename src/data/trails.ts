import { PACK_IDS, PACKS, type Access, type Checkpoint, type Hazard, type Pack, type PackId } from "@/data/packs";
import type { Gpx } from "@/lib/gpx";
import { distance, type Point, type Point3 } from "@/lib/geo";
import { toGrid } from "@/lib/grid";
import { nearest, toTrack, type Track } from "@/lib/track";

/** What the instruments follow: the trail of a pack, or one that somebody brought along. */
export type Trail = {
  id: string;
  mountain: string;
  route: string;
  note: string | null;
  track: Track;
  checkpoints: readonly Checkpoint[];
  /** Null when nobody looked it up, as for a trail far from the three mountains. */
  access: Access | null;
  hazard: Hazard | null;
  /** The pack whose relief lies under the whole trail. */
  packId: PackId | null;
  /** The part of the world to draw, in pixels at zoom 12. */
  frame: { x0: number; y0: number; width: number; height: number };
  /** Whether the heights along the trail are known. */
  heights: boolean;
  own: boolean;
};

const trailOf = ({ id, mountain, route, note, track, checkpoints, access, hazard, terrain }: Pack): Trail => ({ id, mountain, route, note, track, checkpoints, access, hazard, packId: id, frame: terrain, heights: true, own: false });
export const TRAILS: Record<PackId, Trail> = { merapi: trailOf(PACKS.merapi), merbabu: trailOf(PACKS.merbabu), rinjani: trailOf(PACKS.rinjani) };

/** A trail of one's own, the way it is stored. */
export type OwnRoute = { id: string; name: string; addedAt: number; points: Point3[]; waypoints: Gpx["waypoints"]; heights: "file" | "map" | "none" };

export function packUnder(points: readonly Point[]): PackId | null {
  return PACK_IDS.find((id) => {
    const { terrain } = PACKS[id];
    return points.every((p) => { const { x, y } = toGrid(terrain, p.lat, p.lon); return x >= 1 && y >= 1 && x < terrain.width - 2 && y < terrain.height - 2; });
  }) ?? null;
}

const highest = (track: Track) => track.points.reduce((top, p) => (p.ele > top.ele ? p : top));

export function ownTrail(route: OwnRoute): Trail {
  const track = toTrack(route.points);
  // Another way up the same mountain is closed and open together with the one in the pack.
  const mountain = PACK_IDS.map((id) => PACKS[id]).find((pack) => nearest(track, highest(pack.track)).off < 1_000);
  const hazard = PACK_IDS.map((id) => PACKS[id].hazard).find((zone) => zone && nearest(track, zone.crater).off < 7_000) ?? null;
  const posts = route.waypoints
    .map((point): Checkpoint & { off: number } => ({ name: point.name, kind: "post", ...nearest(track, point) }))
    .filter((point) => point.off < 60 && point.along > 30 && point.along < track.length - 30)
    .sort((a, b) => a.along - b.along)
    .slice(0, 40)
    .map(({ name, kind, along }): Checkpoint => ({ name, kind, along }));
  const packId = packUnder(route.points);
  const spots = route.points.map((p) => toGrid({ x0: 0, y0: 0 }, p.lat, p.lon));
  const [west, east, north, south] = [Math.min(...spots.map((p) => p.x)), Math.max(...spots.map((p) => p.x)), Math.min(...spots.map((p) => p.y)), Math.max(...spots.map((p) => p.y))];
  const border = Math.max(30, (east - west) / 4, (south - north) / 4);
  return {
    id: route.id,
    mountain: route.name,
    route: "Your trail",
    note: route.heights === "none" ? "The file has no heights, so climb and walking time are for flat ground" : null,
    track,
    checkpoints: [{ name: "Start", kind: "start", along: 0 }, ...posts, { name: distance(track.points[0]!, track.points[track.points.length - 1]!) < 60 ? "Back at the start" : "End", kind: "end", along: track.length }],
    access: mountain?.access ?? null,
    hazard,
    packId,
    frame: packId ? PACKS[packId].terrain : { x0: Math.floor(west - border), y0: Math.floor(north - border), width: Math.ceil(east - west + 2 * border), height: Math.ceil(south - north + 2 * border) },
    heights: route.heights !== "none",
    own: true,
  };
}
