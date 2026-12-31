import { describe, expect, it } from "vitest";
import { GpxError, parseGpx, simplify } from "@/lib/gpx";
import { distance, move } from "@/lib/geo";
import { prepare } from "@/lib/route";
import { ahead, toTrack } from "@/lib/track";

const start = { lat: -7.5, lon: 110.4 };
const pt = (metres: number, ele?: number, tag = "trkpt") => { const p = move(start, 0, metres); return `<${tag} lat="${p.lat}" lon="${p.lon}">${ele === undefined ? "" : `<ele>${ele}</ele>`}</${tag}>`; };
const file = (body: string) => `<?xml version="1.0" encoding="UTF-8"?>\n<gpx version="1.1" creator="test" xmlns="http://www.topografix.com/GPX/1/1">${body}</gpx>`;

describe("GPX files", () => {
  it("reads a track with its name, heights and waypoints", () => {
    const gpx = parseGpx(file(`<metadata><name>Folder</name></metadata><wpt lat="-7.4991" lon="110.4"><ele>3</ele><name>Pos 1 &amp; mata air</name></wpt><trk><name>Lawu &#8211; Cemoro Sewu</name><trkseg>${pt(0, 1800)}${pt(100, 1820)}</trkseg><trkseg>${pt(200, 1840.5)}</trkseg></trk>`));
    expect(gpx.name).toBe("Lawu – Cemoro Sewu");
    expect(gpx.points.map((p) => p.ele)).toEqual([1800, 1820, 1840.5]);
    expect(gpx.waypoints).toEqual([{ lat: -7.4991, lon: 110.4, name: "Pos 1 & mata air" }]);
  });
  it("copes with prefixes, single quotes, comments, CDATA, points without content and swapped attributes", () => {
    const gpx = parseGpx(`<gpx:gpx xmlns:gpx='x'><!-- <trk><trkpt lat="1" lon="1"/></trk> --><gpx:trk><gpx:name><![CDATA[A <b> & c]]></gpx:name><gpx:trkseg><gpx:trkpt lon='110.4' lat='-7.5'/><gpx:trkpt\n lon='110.4' lat='-7.49'/></gpx:trkseg></gpx:trk></gpx:gpx>`);
    expect(gpx.name).toBe("A <b> & c");
    expect(gpx.points).toEqual([{ lat: -7.5, lon: 110.4, ele: null }, { lat: -7.49, lon: 110.4, ele: null }]);
  });
  it("takes the longest track, and a route only when there is no track", () => {
    const route = `<rte><name>plan</name>${pt(0, undefined, "rtept")}${pt(9_000, undefined, "rtept")}</rte>`;
    expect(parseGpx(file(`${route}<trk><name>short</name><trkseg>${pt(0)}${pt(80)}</trkseg></trk><trk><name>long</name><trkseg>${pt(0)}${pt(800)}</trkseg></trk>`)).name).toBe("long");
    expect(parseGpx(file(route)).name).toBe("plan");
  });
  it("leaves out impossible points and heights", () => {
    const gpx = parseGpx(file(`<trk><trkseg>${pt(0, 99_999)}<trkpt lat="95" lon="1"><ele>5</ele></trkpt><trkpt lat="" lon="110"/><trkpt lat="abc" lon="110"/>${pt(300, 12)}</trkseg></trk>`));
    expect(gpx.points.map((p) => p.ele)).toEqual([null, 12]);
  });
  it.each([
    ["a photo", "\u0000\u0001JFIF", /not a GPX/],
    ["a KML file", "<kml><Placemark/></kml>", /not a GPX/],
    ["only waypoints", file(`<wpt lat="1" lon="1"><name>x</name></wpt>`), /no track/],
    ["one place", file(`<trk><trkseg>${pt(0)}${pt(4)}</trkseg></trk>`), /shorter/],
    ["a flight", file(`<trk><trkseg><trkpt lat="-7" lon="110"/><trkpt lat="-2" lon="110"/></trkseg></trk>`), /longer/],
  ])("explains what is wrong with %s", (_, source, message) => {
    expect(() => parseGpx(source)).toThrow(GpxError);
    expect(() => parseGpx(source)).toThrow(message);
  });
  it("reads a hundred thousand points in a moment", () => {
    const source = file(`<trk><trkseg>${Array.from({ length: 100_000 }, (_, i) => `<trkpt lat="${(-7.5 + i * 1e-5).toFixed(6)}" lon="110.4"><ele>${1000 + (i % 7)}</ele></trkpt>`).join("")}</trkseg></trk>`);
    const began = performance.now();
    const gpx = parseGpx(source);
    expect(gpx.points).toHaveLength(100_000);
    expect(simplify(gpx.points, 3)).toHaveLength(2);
    expect(performance.now() - began).toBeLessThan(3_000);
  });
});

describe("a recorded line", () => {
  // One kilometre up a steady 10%, with the wobble of a phone: 6 m up, 6 m down.
  const noisy = Array.from({ length: 101 }, (_, i) => ({ ...move(start, 0, i * 10), ele: 1_000 + i + (i % 2 ? 6 : -6) }));
  it("counts the climb of the mountain and not of the noise", () => {
    const { points, heights } = prepare(noisy, () => null);
    expect(heights).toBe("file");
    expect(ahead(toTrack(points), 0).climb).toBeGreaterThan(85);
    expect(ahead(toTrack(points), 0).climb).toBeLessThan(112);
  });
  it("prefers the heights of the map, and admits when there are none", () => {
    expect(prepare(noisy, () => 500)).toMatchObject({ heights: "map" });
    const bare = noisy.map((p) => ({ ...p, ele: null }));
    expect(prepare(bare, () => null).heights).toBe("none");
    expect(prepare(bare, () => 700).points[3]!.ele).toBe(700);
  });
  it("keeps bends and has no wide steps", () => {
    const bend = move(start, 0, 500);
    const { points } = prepare([{ ...start, ele: 1 }, { ...bend, ele: 1 }, { ...move(bend, 90, 500), ele: 1 }], () => null);
    expect(points.some((p) => distance(p, bend) < 0.1)).toBe(true);
    points.slice(1).forEach((p, i) => expect(distance(points[i]!, p)).toBeLessThan(31));
  });
});
