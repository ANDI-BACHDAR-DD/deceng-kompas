import { describe, expect, it } from "vitest";
import { bearing, distance, distance3d, move, toblerSpeed, wind } from "@/lib/geo";
import { ahead, nearest, pointAt, toTrack } from "@/lib/track";

const merapi = { lat: -7.54, lon: 110.4464 };

describe("distances", () => {
  it("measures one degree along the equator and along a meridian", () => {
    expect(distance({ lat: 0, lon: 0 }, { lat: 0, lon: 1 })).toBeCloseTo(111_195.08, 1);
    expect(distance({ lat: 0, lon: 0 }, { lat: 1, lon: 0 })).toBeCloseTo(111_195.08, 1);
  });
  it("measures Merapi to Merbabu, about nine and a half kilometres", () => {
    const d = distance(merapi, { lat: -7.45425, lon: 110.43969 });
    expect(d).toBeGreaterThan(9_500);
    expect(d).toBeLessThan(9_620);
  });
  it("adds the climb", () => {
    const a = { lat: 0, lon: 0, ele: 0 };
    const b = { ...move(a, 90, 300), ele: 400 };
    expect(distance3d(a, b)).toBeCloseTo(500, 3);
  });
});

describe("headings", () => {
  it.each([[0, "N"], [22, "N"], [23, "NE"], [90, "E"], [180, "S"], [315, "NW"], [338, "N"], [360, "N"], [-45, "NW"]] as const)("%i is %s", (heading, name) => expect(wind(heading)).toBe(name));
  it("goes out and comes back", () => {
    for (const heading of [0, 45, 135, 260, 359]) {
      const there = move(merapi, heading, 5_000);
      expect(distance(merapi, there)).toBeCloseTo(5_000, 2);
      expect(bearing(merapi, there)).toBeCloseTo(heading, 6);
    }
  });
});

describe("Tobler's hiking function", () => {
  it("gives 6 km/h at 5% down and 5.04 km/h on the flat", () => {
    expect(toblerSpeed(-0.05) * 3.6).toBeCloseTo(6, 6);
    expect(toblerSpeed(0) * 3.6).toBeCloseTo(5.037, 3);
  });
  it("is slower up than down the same slope", () => expect(toblerSpeed(0.4)).toBeLessThan(toblerSpeed(-0.4)));
});

describe("a track", () => {
  // One kilometre north climbing 200 m, then one kilometre east going down 100 m.
  const a = { lat: -7.5, lon: 110.4, ele: 1_000 };
  const b = { ...move(a, 0, 1_000), ele: 1_200 };
  const c = { ...move(b, 90, 1_000), ele: 1_100 };
  const track = toTrack([a, b, c]);

  it("finds places by distance", () => {
    expect(track.length).toBeCloseTo(2_000, 2);
    expect(pointAt(track, 500)).toMatchObject({ ele: expect.closeTo(1_100, 3), slope: expect.closeTo(0.2, 4) });
    expect(pointAt(track, 1_500).heading).toBeCloseTo(90, 2);
    expect(pointAt(track, -5).ele).toBe(1_000);
    expect(pointAt(track, 9_999).ele).toBe(1_100);
  });
  it("measures how far off it somebody is", () => {
    const strayed = move(pointAt(track, 400), 270, 65);
    expect(nearest(track, strayed).off).toBeCloseTo(65, 0);
    expect(nearest(track, strayed).along).toBeCloseTo(400, 0);
    expect(nearest(track, pointAt(track, 1_234)).off).toBeLessThan(0.05);
  });
  it("measures past the ends to the end itself", () => expect(nearest(track, move(a, 180, 80))).toMatchObject({ along: 0, off: expect.closeTo(80, 0) }));
  it("adds up what is left", () => {
    const left = ahead(track, 500);
    expect(left.distance).toBeCloseTo(1_500, 1);
    expect(left.climb).toBeCloseTo(100, 2);
    expect(left.descent).toBeCloseTo(100, 2);
    expect(left.seconds).toBeCloseTo(500 / toblerSpeed(0.2) + 1_000 / toblerSpeed(-0.1), 0);
    expect(ahead(track, track.length)).toEqual({ distance: 0, climb: 0, descent: 0, seconds: 0 });
  });
  it("turns climbs into descents on the way back", () => {
    const back = ahead(track, 500, 0);
    expect(back).toMatchObject({ climb: 0, descent: expect.closeTo(100, 2), distance: expect.closeTo(500, 2) });
    expect(back.seconds).toBeLessThan(ahead(track, 0, 500).seconds);
  });
});
