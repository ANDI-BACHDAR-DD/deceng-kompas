import { distance, type Point, type Point3 } from "./geo";
import { simplify } from "./gpx";

/**
 * Makes a recorded line fit for navigation: a point every 20 m or so with every bend kept, and heights that are
 * averaged over 100 m, because the noise of a recording would otherwise count as climbs.
 * `ground` gives the height of the map where the file has none.
 */
export function prepare(line: readonly (Point & { ele: number | null })[], ground: (p: Point) => number | null): { points: Point3[]; heights: "file" | "map" | "none" } {
  const apart = line.filter((p, i) => i === 0 || distance(line[i - 1]!, p) > 0.5);
  const measured = apart.filter((p) => p.ele !== null).length;
  const own = measured >= apart.length * 0.9;
  const kept = simplify(apart, 3);
  const dense: (Point & { ele: number | null })[] = [];
  for (let i = 0; i < kept.length - 1; i++) {
    const [a, b] = [kept[i]!, kept[i + 1]!];
    const parts = Math.max(1, Math.round(distance(a, b) / 20));
    for (let k = 0; k < parts; k++) {
      const t = k / parts;
      dense.push({ lat: a.lat + (b.lat - a.lat) * t, lon: a.lon + (b.lon - a.lon) * t, ele: a.ele !== null && b.ele !== null ? a.ele + (b.ele - a.ele) * t : a.ele });
    }
  }
  dense.push(kept[kept.length - 1]!);
  // Heights of the map win: they are the same for everybody, and phones record height badly.
  const mapped = dense.map(ground);
  const heights = mapped.every((ele) => ele !== null) ? "map" : own ? "file" : "none";
  let last = dense.find((p) => p.ele !== null)?.ele ?? 0;
  const raw = heights === "map" ? (mapped as number[]) : heights === "file" ? dense.map((p) => (last = p.ele ?? last)) : dense.map(() => 0);
  const at = [0];
  for (let i = 1; i < dense.length; i++) at.push(at[i - 1]! + distance(dense[i - 1]!, dense[i]!));
  let first = 0;
  const points = dense.map((p, i): Point3 => {
    while (at[i]! - at[first]! >= 50) first++;
    let [sum, weight] = [0, 0];
    for (let k = first; k < dense.length && at[k]! - at[i]! < 50; k++) {
      const w = 1 - Math.abs(at[k]! - at[i]!) / 50;
      sum += raw[k]! * w;
      weight += w;
    }
    return { lat: p.lat, lon: p.lon, ele: sum / weight };
  });
  return { points, heights };
}
