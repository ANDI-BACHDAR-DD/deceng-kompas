import { describe, expect, it } from "vitest";
import { bytes, day, daysSince, decimal, duration, heading, height, lengthText } from "@/lib/format";

describe("readouts", () => {
  it("writes heights and lengths", () => {
    expect(height(2929.6)).toBe("2,930");
    expect([lengthText(4), lengthText(847), lengthText(994), lengthText(996), lengthText(1_924), lengthText(12_440)]).toEqual(["0 m", "850 m", "990 m", "1.00 km", "1.92 km", "12.4 km"]);
  });
  it("writes times", () => expect([duration(0), duration(59 * 60 + 20), duration(3_600), duration(7_500)]).toEqual(["0 min", "59 min", "1 h 00", "2 h 05"]));
  it("writes headings with three digits", () => expect([heading(315), heading(7.4), heading(359.7), heading(-90)]).toEqual(["315° NW", "007° N", "000° N", "270° W"]));
  it("writes positions", () => expect(decimal(-7.542052, 110.446166)).toEqual({ lat: "7.54205° S", lon: "110.44617° E" }));
  it("writes sizes and dates", () => {
    expect([bytes(120), bytes(284_300), bytes(14_200_000)]).toEqual(["1 KB", "284 KB", "14.2 MB"]);
    expect(day("2026-12-31")).toBe("31 Dec 2026");
    expect(daysSince("2026-12-31", Date.parse("2027-01-30T08:00:00+07:00"))).toBe(30);
    expect(daysSince("2026-12-31", Date.parse("2026-12-30"))).toBe(0);
  });
});
