import { describe, expect, it } from "vitest";
import { crumbOf, follow, guide, judge, wayBack, withoutLoops, type Crumb } from "@/lib/crumbs";
import { bearing, distance, move, type Point } from "@/lib/geo";
import type { Fix } from "@/lib/simulate";
import { pointAt } from "@/lib/track";

const home = { lat: -7.53, lon: 110.45 };
const fix = (p: Point, at: number, accuracy = 5): Fix => ({ ...p, altitude: null, accuracy, heading: null, speed: null, at });
const crumb = (p: Point, at = 0, gap = false): Crumb => ({ ...p, ele: 2_000, at, gap });

describe("dropping crumbs", () => {
  const last = crumb(home, 0);
  it("drops one every ten seconds of walking, and sooner when somebody runs", () => {
    expect(judge(undefined, fix(home, 0), true)).toBe("drop");
    expect(judge(last, fix(move(home, 0, 9), 6_000), true)).toBe("skip");
    expect(judge(last, fix(move(home, 0, 14), 10_000), true)).toBe("drop");
    expect(judge(last, fix(move(home, 0, 26), 8_000), true)).toBe("drop");
  });
  it("leaves none while somebody stands still or the position is blurred", () => {
    expect(judge(last, fix(move(home, 200, 3), 600_000), true)).toBe("skip");
    expect(judge(last, fix(move(home, 200, 12), 600_000, 40), true)).toBe("skip");
    expect(judge(last, fix(move(home, 0, 300), 600_000, 80), true)).toBe("skip");
  });
  it("doubts a leap, but not in the simulator, where time runs faster", () => {
    const leap = fix(move(home, 90, 400), 5_000);
    expect(judge(last, leap, true)).toBe("doubt");
    expect(judge(last, leap, false)).toBe("drop");
  });
  it("marks a stretch where the phone was asleep", () => {
    expect(crumbOf(last, fix(move(home, 0, 500), 900_000), 1).gap).toBe(true);
    expect(crumbOf(last, fix(move(home, 0, 40), 900_000), 1).gap).toBe(false);
    expect(crumbOf(last, fix(move(home, 0, 14), 10_000), 1).gap).toBe(false);
    expect(crumbOf(undefined, fix(home, 0), 1).gap).toBe(false);
  });
});

describe("the way back", () => {
  // 600 m north, then 400 m east.
  const corner = move(home, 0, 600);
  const steps = [...Array.from({ length: 31 }, (_, i) => crumb(move(home, 0, i * 20), i * 10_000)), ...Array.from({ length: 20 }, (_, i) => crumb(move(corner, 90, (i + 1) * 20), (i + 31) * 10_000))];
  const end = move(corner, 90, 400);

  it("needs two places", () => {
    expect(wayBack([])).toBeNull();
    expect(wayBack([crumb(home)])).toBeNull();
    expect(wayBack([crumb(home), crumb(move(home, 0, 4))])).toBeNull();
  });
  it("leads over the same steps to where the person set out, around the corner and not across it", () => {
    const way = wayBack(steps, fix(move(end, 90, 30), 0))!;
    expect(way.track.length).toBeCloseTo(1_030, 0);
    let along = 0;
    let here: Point = move(end, 90, 30);
    let walked = 0;
    let widest = 0;
    for (; walked < 2_000; walked += 10) {
      const place = follow(way, along, here);
      along = place.along;
      widest = Math.max(widest, place.off);
      const now = guide(way, along, place.off, fix(here, 0));
      if (now.arrived) break;
      here = move(here, now.bearing, 10);
    }
    expect(distance(here, home)).toBeLessThan(16);
    expect(walked).toBeGreaterThan(980);
    expect(walked).toBeLessThan(1_080);
    expect(widest).toBeLessThan(15);
  });
  it("stays on the right leg where the path runs beside itself", () => {
    // Up a valley and back down 15 m beside it, then away to the west.
    const top = move(home, 0, 500);
    const beside = (m: number) => move(move(home, 0, 500 - m), 90, 15);
    const loop = [...Array.from({ length: 26 }, (_, i) => crumb(move(home, 0, i * 20))), ...Array.from({ length: 26 }, (_, i) => crumb(beside(i * 20)))];
    expect(distance(top, loop[25]!)).toBeLessThan(0.1);
    const way = wayBack(loop)!;
    // Close to both legs, a little nearer to the wrong one.
    const p = move(move(home, 0, 250), 90, 7);
    expect(follow(way, 240, p).along).toBeCloseTo(250, -1);
    expect(follow(way, 770, p).along).toBeCloseTo(765, -1);
  });
  it("does not send somebody back up who is already on the way down", () => {
    // To the top and halfway down again, a few metres beside the first steps, the way a phone records it.
    const walk = [...Array.from({ length: 51 }, (_, i) => crumb(move(home, 0, i * 20))), ...Array.from({ length: 25 }, (_, i) => crumb(move(move(home, 0, 1_000 - (i + 1) * 20), 90, i % 3 ? 6 : 9)))];
    const here = move(home, 0, 490);
    const way = wayBack(walk, fix(here, 0))!;
    expect(way.track.length).toBeLessThan(530);
    expect(way.track.length).toBeGreaterThan(480);
    expect(way.gaps).toEqual([]);
    expect(guide(way, 0, 0, fix(here, 0)).bearing).toBeGreaterThan(150);
    expect(guide(way, 0, 0, fix(here, 0)).bearing).toBeLessThan(210);
  });
  it("leaves the bends of a zigzag path alone", () => {
    // Legs of 100 m that climb 25 m each: near each other, but not the same place.
    const zigzag = Array.from({ length: 60 }, (_, i) => { const leg = Math.floor(i / 6); const step = (i % 6) * 20; return crumb(move(move(home, 0, leg * 25), 90, leg % 2 ? 100 - step : step)); });
    expect(withoutLoops(zigzag)).toEqual(zigzag);
  });
  it("cuts out a round trip and keeps the walk around it", () => {
    const camp = move(home, 0, 300);
    const round = Array.from({ length: 36 }, (_, i) => move(move(camp, 90, 200), 270 + i * 10, 200));
    const walk = [...Array.from({ length: 16 }, (_, i) => crumb(move(home, 0, i * 20))), ...round.map((p) => crumb(p)), ...Array.from({ length: 10 }, (_, i) => crumb(move(camp, 0, (i + 1) * 20)))];
    const way = wayBack(walk)!;
    expect(way.track.length).toBeLessThan(540);
    expect(way.track.length).toBeGreaterThan(480);
  });
  it("handles two days of steps", () => {
    const long = Array.from({ length: 12_000 }, (_, i) => crumb(move(move(home, 0, i * 9), 90, Math.sin(i / 30) * 200)));
    const began = performance.now();
    expect(withoutLoops(long).length).toBeGreaterThan(11_000);
    expect(performance.now() - began).toBeLessThan(1_500);
  });
  it("finds the path again after somebody went far off it", () => {
    const way = wayBack(steps)!;
    const place = follow(way, 0, move(move(home, 0, 100), 270, 20));
    expect(place.along).toBeCloseTo(900, 0);
    expect(place.off).toBeCloseTo(20, 0);
  });
  it("warns before a stretch without steps", () => {
    const far = move(home, 0, 800);
    const way = wayBack([crumb(home), crumb(move(home, 0, 100)), crumb(move(home, 0, 500), 0, true), crumb(far)])!;
    expect(way.gaps).toHaveLength(1);
    expect(way.gaps[0]!.from).toBeCloseTo(300, 0);
    expect(way.gaps[0]!.to).toBeCloseTo(700, 0);
    const at = (along: number) => guide(way, along, 0, fix(pointAt(way.track, along), 0)).gap;
    expect(at(0)).toBeNull();
    expect(at(200)).toBeCloseTo(100, 0);
    expect(at(400)).toBe(0);
    expect(at(720)).toBeNull();
  });
  it("points the way", () => {
    const way = wayBack(steps)!;
    expect(guide(way, 0, 0, fix(end, 0)).bearing).toBeCloseTo(270, 0);
    const south = move(home, 0, 300);
    expect(guide(way, 700, 0, fix(south, 0)).bearing).toBeCloseTo(bearing(south, home), 0);
  });
});
