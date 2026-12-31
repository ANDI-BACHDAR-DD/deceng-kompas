import type { Feature, FeatureCollection, LineString, Point as GeoPoint, Polygon } from "geojson";
import type { StyleSpecification } from "maplibre-gl";
import { ZONES, ZONE_TEXT } from "@/data/merapi";
import type { Trail } from "@/data/trails";
import type { Crumb, Way } from "@/lib/crumbs";
import { move, type Point } from "@/lib/geo";
import { simplify } from "@/lib/gpx";
import { contourLines, fromGrid, type Grid } from "@/lib/grid";
import { part, stretches } from "@/lib/slope";
import { bounds, circle } from "@/lib/tiles";
import { SAFE_SHELTERS, shapes } from "@/lib/zones";
import { pointAt } from "@/lib/track";
import type { Vision } from "@/stores/settings";

/** WebGL can't read CSS variables, so the colours of the map stand here once more. */
export const INKS = {
  day: { ink: "#f3f6fa", canvas: "#000000", muted: "#a3adbd", orange: "#ff5500", gentle: "#00f0ff", moderate: "#ffc233", steep: "#ff5500", zone: "#ffc233", shelter: "#10b981", contour: "#7690b0", light: "#50607a", shadow: "#000000", accent: "#1c2431" },
  night: { ink: "#ff2a2a", canvas: "#000000", muted: "#ee2626", orange: "#ff2a2a", gentle: "#b81e1e", moderate: "#ff2a2a", steep: "#ff2a2a", zone: "#b81e1e", shelter: "#ff2a2a", contour: "#a01616", light: "#560a0a", shadow: "#000000", accent: "#200303" },
} as const satisfies Record<Vision, Record<string, string>>;

/** An empty black map. The layers without a drawing hold a place in the order for those that come and go. */
export const STYLE: StyleSpecification = {
  version: 8,
  sources: {},
  layers: [
    { id: "ground", type: "background", paint: { "background-color": "#000000" } },
    { id: "above-relief", type: "background", layout: { visibility: "none" } },
    { id: "above-topo", type: "background", layout: { visibility: "none" } },
    { id: "above-zones", type: "background", layout: { visibility: "none" } },
    { id: "above-trail", type: "background", layout: { visibility: "none" } },
  ],
};

type Lines<P> = FeatureCollection<LineString, P>;
const collect = <G extends LineString | GeoPoint | Polygon, P>(features: Feature<G, P>[]): FeatureCollection<G, P> => ({ type: "FeatureCollection", features });
const lonLat = ({ lat, lon }: Point): [number, number] => [lon, lat];
const line = <P>(points: readonly Point[], properties: P): Feature<LineString, P> => ({ type: "Feature", properties, geometry: { type: "LineString", coordinates: points.map(lonLat) } });

const drawn = new WeakMap<Grid, Lines<{ level: number; bold: boolean }>>();
export function contourData(grid: Grid) {
  let made = drawn.get(grid);
  if (!made) {
    made = collect(
      contourLines(grid, 50)
        .filter(({ points }) => points.length > 14)
        .map(({ level, bold, points }) => line(simplify(points.map(([x, y]) => fromGrid(grid, x, y)), 4), { level, bold })),
    );
    drawn.set(grid, made);
  }
  return made;
}

export const trailData = ({ track }: Trail) => collect(stretches(track).map(({ from, to, steepness }) => line(part(track, from, to), { steepness })));

export const checkpointData = ({ track, checkpoints }: Trail) =>
  collect(checkpoints.map(({ name, kind, along }, i): Feature<GeoPoint, { name: string; main: boolean; rank: number }> => ({ type: "Feature", properties: { name, main: kind === "start" || kind === "end", rank: -i }, geometry: { type: "Point", coordinates: lonLat(pointAt(track, along)) } })));

export const ringData = ({ hazard }: Trail) =>
  collect((hazard?.rings ?? []).map(({ km }): Feature<LineString, { km: number; name: string }> => ({ type: "Feature", properties: { km, name: `${km} km from the crater` }, geometry: { type: "LineString", coordinates: circle(hazard!.crater, km * 1_000, move) } })));

/** The official zones. An outline that lies inside another one of the same zone is a hole in it. */
export const zoneData = collect(
  ([1, 2, 3] as const).flatMap((level) => shapes(ZONES[level]).map((shape): Feature<Polygon, { level: number; name: string }> => ({ type: "Feature", properties: { level, name: ZONE_TEXT[level].title }, geometry: { type: "Polygon", coordinates: shape.map((ring) => ring.map(([lon, lat]) => [lon!, lat!])) } }))),
);
export const shelterData = collect(SAFE_SHELTERS.map((shelter): Feature<GeoPoint, { name: string }> => ({ type: "Feature", properties: { name: shelter.name }, geometry: { type: "Point", coordinates: lonLat(shelter) } })));

/** The steps, cut where some are missing. */
export function crumbData(crumbs: readonly Crumb[]) {
  const pieces: Crumb[][] = [];
  for (const crumb of crumbs) {
    const piece = pieces[pieces.length - 1];
    if (piece && !crumb.gap) piece.push(crumb);
    else pieces.push([crumb]);
  }
  return collect(pieces.filter((piece) => piece.length > 1).map((piece) => line(piece, {})));
}
export const wayData = (way: Way | null) => collect(way ? [line(way.track.points, {})] : []);

export const accuracyData = (fix: (Point & { accuracy: number }) | null) =>
  collect(fix ? [{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [circle(fix, fix.accuracy, move)] } } satisfies Feature<Polygon, object>] : []);

type Box = [number, number, number, number];
export function area(trail: Trail): Box {
  if (trail.hazard) {
    const far = Math.max(...trail.hazard.rings.map((ring) => ring.km)) * 1_000;
    return bounds([0, 90, 180, 270].map((heading) => move(trail.hazard!.crater, heading, far)));
  }
  const { frame } = trail;
  return bounds([fromGrid(frame, 0, 0), fromGrid(frame, frame.width - 1, frame.height - 1)]);
}
export const frameBounds = ({ frame }: Trail): Box => bounds([fromGrid(frame, 0, 0), fromGrid(frame, frame.width - 1, frame.height - 1)]);

/** Everything around the pack. The relief is drawn in whole squares, which reach farther than the heights do. */
export function outsideData(trail: Trail) {
  const [west, south, east, north] = frameBounds(trail);
  const world: [number, number][] = [[-180, -85], [180, -85], [180, 85], [-180, 85], [-180, -85]];
  const hole: [number, number][] = [[west, south], [west, north], [east, north], [east, south], [west, south]];
  return collect([{ type: "Feature", properties: {}, geometry: { type: "Polygon", coordinates: [world, hole] } } satisfies Feature<Polygon, object>]);
}
