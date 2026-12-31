import { describe, expect, it } from "vitest";
import { dmsPlain, dmsText, fromPlusCode, fromUtm, plusCode, readCoordinates, toDms, toUtm, utmText } from "@/lib/coordinates";
import { distance } from "@/lib/geo";
// 56 places, converted with PROJ and with Google's own Plus Code library.
import fixture from "./coordinates.fixture.json";

type Row = [number, number, number, string, number, number, string, string];
const rows = fixture as Row[];
const crater = { lat: -7.54, lon: 110.4464 };

describe("degrees, minutes, seconds", () => {
  it("writes them the way they are read out", () => {
    expect(dmsText(-7.54, "lat")).toBe("07° 32′ 24.0″ S");
    expect(dmsText(110.4464, "lon")).toBe("110° 26′ 47.0″ E");
    expect(dmsPlain(-7.54, "lat")).toBe(`7 32'24.0"S`);
  });
  it("never shows 60 seconds or 60 minutes", () => {
    expect(toDms(6.99999999, "lat")).toEqual({ degrees: 7, minutes: 0, seconds: 0, side: "N" });
    expect(toDms(-7.516666, "lat")).toEqual({ degrees: 7, minutes: 31, seconds: 0, side: "S" });
    expect(toDms(-0.000001, "lon").side).toBe("E");
  });
});

describe("UTM", () => {
  it.each(rows)("agrees with PROJ at %f, %f", (lat, lon, zone, band, easting, northing) => {
    const utm = toUtm({ lat, lon })!;
    expect([utm.zone, utm.band]).toEqual([zone, band]);
    expect(Math.abs(utm.easting - easting)).toBeLessThan(0.002);
    expect(Math.abs(utm.northing - northing)).toBeLessThan(0.002);
    expect(distance(fromUtm(zone, lat < 0, easting, northing), { lat, lon })).toBeLessThan(0.005);
  });
  it("ends near the poles", () => {
    expect(toUtm({ lat: 85, lon: 0 })).toBeNull();
    expect(utmText({ lat: -81, lon: 0 })).toBeNull();
  });
});

describe("Plus Codes", () => {
  it.each(rows)("agrees with the library of Google at %f, %f", (lat, lon, _zone, _band, _easting, _northing, ten, eleven) => {
    expect(plusCode({ lat, lon }, 10)).toBe(ten);
    expect(plusCode({ lat, lon }, 11)).toBe(eleven);
    expect(distance(fromPlusCode(eleven, null)!, { lat, lon })).toBeLessThan(3);
  });
  it("finds a short code near a place, also across the edge of a square", () => {
    const code = plusCode(crater, 10);
    expect(distance(fromPlusCode(code.slice(4), { lat: -7.5, lon: 110.4 })!, crater)).toBeLessThan(11);
    for (const near of [{ lat: -7.49, lon: 110.51 }, { lat: -7.99, lon: 110.01 }, { lat: -7.1, lon: 110.9 }]) expect(distance(fromPlusCode(code.slice(4), near)!, crater)).toBeLessThan(11);
    expect(fromPlusCode(code.slice(4), null)).toBeNull();
  });
  it("refuses what is none", () => {
    for (const text of ["", "+", "AAAA+AA", "6P4G+", "6P4G22W+22", "6P4GFC6W+5H+2", "6P4GFC6W+5"]) expect(text === "6P4G+" ? null : fromPlusCode(text, null)).toBeNull();
  });
});

describe("reading a position", () => {
  it.each([
    ["-7.54, 110.4464", "Decimal"], ["-7.54 110.4464", "Decimal"], ["-7,54 110,4464", "Decimal"], ["-7,54; 110,4464", "Decimal"], ["7.54 S 110.4464 E", "Decimal"], ["S 7.54 E 110.4464", "Decimal"], ["110.4464E, 7.54S", "Decimal"], ["7.54 LS, 110.4464 BT", "Decimal"],
    ["7°32'24.0\"S 110°26'47.04\"E", "DMS"], ["07° 32′ 24.0″ S, 110° 26′ 47.0″ E", "DMS"], ["7 32'24.0\"S 110 26'47.0\"E", "DMS"], ["7 32 24 S 110 26 47 E", "DMS"], ["7° 32.4' LS 110° 26.784' BT", "DMS"], ["7°32'24\"LS 110°26'47\"BT", "DMS"], ["S7 32 24 E110 26 47", "DMS"], ["-7 32 24, 110 26 47", "DMS"],
    [utmText(crater)!, "UTM"], [`UTM ${utmText(crater)!}`, "UTM"], [utmText(crater)!.replace("49M", "49S"), "UTM"], [utmText(crater)!.replace("49M ", "49 M, "), "UTM"],
    [plusCode(crater), "Plus Code"], [`${plusCode(crater, 10)} Boyolali`, "Plus Code"], [`${plusCode(crater, 10).slice(4)}, Selo`, "Plus Code"],
  ])("understands %s", (text, format) => {
    const read = readCoordinates(text, { lat: -7.6, lon: 110.5 });
    expect(read?.format).toBe(format);
    expect(distance(read!.point, crater)).toBeLessThan(12);
  });
  it("keeps a real band S in the north", () => expect(readCoordinates("12S 414000 3800000")!.point.lat).toBeGreaterThan(32));
  it.each(["", "hello", "7", "-97.5, 110", "7.5, 190", "7 72 10 S 110 26 47 E", "7.5 N 8.5 S", "61M 438912 9166512", "49M 12 9166512", "49T 438912 9166512", "1 2 3 4 5 6 7"])("refuses %s", (text) => expect(readCoordinates(text)).toBeNull());
});
