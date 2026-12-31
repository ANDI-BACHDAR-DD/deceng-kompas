import { distance, type Point } from "./geo";

export type Gpx = {
  name: string | null;
  /** Height is null where the file has none. */
  points: (Point & { ele: number | null })[];
  waypoints: (Point & { name: string })[];
};

export class GpxError extends Error {}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };
const text = (raw: string) =>
  raw.replace(/&(#x?[\da-f]+|\w+);/gi, (whole, name: string) => {
    if (name[0] !== "#") return ENTITIES[name] ?? whole;
    const code = name[1]?.toLowerCase() === "x" ? parseInt(name.slice(2), 16) : Number(name.slice(1));
    return code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : whole;
  }).trim();

function position(attributes: string): Point | null {
  const read = (name: string) => {
    const found = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`).exec(attributes);
    const value = found?.[1] ?? found?.[2];
    return value?.trim() ? Number(value) : NaN;
  };
  const [lat, lon] = [read("lat"), read("lon")];
  return Math.abs(lat) <= 90 && Math.abs(lon) <= 180 ? { lat, lon } : null;
}

/**
 * Reads the parts of a GPX file that a trail needs. It goes through the tags once, without the DOM,
 * so a recording of a whole day takes no more memory than its text.
 * A file can hold several tracks. The longest one is the trail; a planned route counts only when there is no track.
 */
export function parseGpx(source: string): Gpx {
  const xml = source.replace(/<!--[\s\S]*?-->/g, "").replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, (_, raw: string) => raw.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;"));
  if (!/<(?:\w+:)?gpx[\s>]/i.test(xml)) throw new GpxError("This is not a GPX file.");
  type Line = { name: string | null; points: Gpx["points"]; kind: "trk" | "rte" };
  const lines: Line[] = [];
  const waypoints: Gpx["waypoints"] = [];
  let line: Line | null = null;
  let point: (Point & { ele: number | null; name: string | null }) | null = null;
  let title: string | null = null;
  const tags = /<(\/?)(?:[\w.-]+:)?([\w.-]+)((?:\s[^<>]*?)?)(\/?)>([^<]*)/g;
  for (let tag = tags.exec(xml); tag; tag = tags.exec(xml)) {
    const [, closing, name, attributes = "", selfClosing, content = ""] = tag;
    const open = !closing;
    if (name === "trk" || name === "rte") {
      if (open && !selfClosing) lines.push((line = { name: null, points: [], kind: name }));
      else line = null;
    } else if (name === "trkpt" || name === "rtept" || name === "wpt") {
      if (open) {
        const at = position(attributes);
        point = at ? { ...at, ele: null, name: null } : null;
      }
      if ((closing || selfClosing) && point) {
        if (name === "wpt") waypoints.push({ lat: point.lat, lon: point.lon, name: point.name || "Waypoint" });
        else line?.points.push({ lat: point.lat, lon: point.lon, ele: point.ele });
        point = null;
      }
    } else if (open && name === "ele" && point) {
      const ele = Number(content);
      if (content.trim() && Number.isFinite(ele) && ele > -500 && ele < 9_000) point.ele = ele;
    } else if (open && name === "name") {
      const value = text(content).slice(0, 80) || null;
      if (point) point.name = value;
      else if (line) line.name ??= value;
      else title ??= value;
    }
  }
  const length = ({ points }: Line) => points.reduce((sum, p, i) => sum + (i ? distance(points[i - 1]!, p) : 0), 0);
  const tracks = lines.filter((candidate) => candidate.kind === "trk" && candidate.points.length > 1);
  const best = (tracks.length ? tracks : lines.filter((candidate) => candidate.points.length > 1)).map((candidate) => ({ candidate, metres: length(candidate) })).sort((a, b) => b.metres - a.metres)[0];
  if (!best) throw new GpxError("There is no track or route in this file, only single points.");
  if (best.metres < 50) throw new GpxError("The track in this file is shorter than 50 m.");
  if (best.metres > 300_000) throw new GpxError("The track in this file is longer than 300 km. Cut it into days first.");
  return { name: best.candidate.name ?? title, points: best.candidate.points, waypoints };
}

/** Leaves out points that say nothing: those within some metres of the straight line between their neighbours. */
export function simplify<T extends Point>(points: readonly T[], tolerance: number): T[] {
  if (points.length < 3) return [...points];
  const perLon = 111_195 * Math.cos((points[0]!.lat * Math.PI) / 180);
  const x = points.map((p) => p.lon * perLon);
  const y = points.map((p) => p.lat * 111_195);
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  // A list instead of recursion: a recording can have a hundred thousand points in one straight line.
  const open: [number, number][] = [[0, points.length - 1]];
  for (let part = open.pop(); part; part = open.pop()) {
    const [a, b] = part;
    const [dx, dy] = [x[b]! - x[a]!, y[b]! - y[a]!];
    const square = dx * dx + dy * dy;
    let far = { i: -1, d: tolerance * tolerance };
    for (let i = a + 1; i < b; i++) {
      const t = square > 0 ? Math.min(1, Math.max(0, ((x[i]! - x[a]!) * dx + (y[i]! - y[a]!) * dy) / square)) : 0;
      const d = (x[i]! - x[a]! - dx * t) ** 2 + (y[i]! - y[a]! - dy * t) ** 2;
      if (d > far.d) far = { i, d };
    }
    if (far.i > 0) {
      keep[far.i] = 1;
      open.push([a, far.i], [far.i, b]);
    }
  }
  return points.filter((_, i) => keep[i]);
}
