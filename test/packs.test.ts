import { readFileSync } from "node:fs";
import { createHash } from "node:crypto";
import { gunzipSync } from "node:zlib";
import { describe, expect, it } from "vitest";
import { accessNow, nextCheckpoint, PACK_IDS, PACKS } from "@/data/packs";
import { distance } from "@/lib/geo";
import { decodeGrid, heightAt } from "@/lib/grid";
import { ahead, nearest, OFF_TRAIL } from "@/lib/track";
import { fixOf, start, step, STRAY, strayHeading, type Walker } from "@/lib/simulate";

const at = (iso: string) => Date.parse(`${iso}+07:00`);

describe.each(PACK_IDS)("the %s pack", (id) => {
  const pack = PACKS[id];
  const file = readFileSync(new URL(`../public/terrain/${id}.dkg`, import.meta.url));
  const grid = decodeGrid(new Uint8Array(gunzipSync(file)));

  it("is the file that the catalogue describes", () => {
    expect(createHash("sha256").update(file).digest("hex")).toBe(pack.terrain.sha256);
    expect(file.length).toBe(pack.terrain.bytes);
    expect([grid.x0, grid.y0, grid.width, grid.height]).toEqual([pack.terrain.x0, pack.terrain.y0, pack.terrain.width, pack.terrain.height]);
  });
  it("knows the summit within two percent of its official height", () => {
    const top = grid.metres.reduce((a, b) => Math.max(a, b), 0);
    expect(Math.abs(top / pack.summit - 1)).toBeLessThan(0.02);
  });
  it("has a trail that lies on the ground, without jumps", () => {
    const { points } = pack.track;
    for (const [i, p] of points.entries()) {
      expect(Math.abs(heightAt(grid, p.lat, p.lon)! - p.ele)).toBeLessThan(45);
      if (i > 0) expect(distance(points[i - 1]!, p)).toBeLessThan(31);
    }
    expect(points[points.length - 1]!.ele).toBeGreaterThan(points[0]!.ele + 800);
  });
  it("has its checkpoints in order, from one end to the other", () => {
    const along = pack.checkpoints.map((point) => point.along);
    expect(along).toEqual([...along].sort((a, b) => a - b));
    expect(along[0]).toBe(0);
    expect(along[along.length - 1]).toBe(pack.track.length);
    expect(nextCheckpoint(pack, 0)).toBe(pack.checkpoints[1]);
    expect(nextCheckpoint(pack, pack.track.length)).toBe(pack.checkpoints[pack.checkpoints.length - 1]);
  });
  it("gives a walker who strays anywhere on the trail an alarm", () => {
    for (let along = 0; along <= pack.track.length; along += pack.track.length / 40) {
      const walker: Walker = { along, back: false, stray: { heading: strayHeading(pack.track, along), metres: STRAY, target: STRAY } };
      expect(nearest(pack.track, fixOf(pack.track, walker, 0)).off).toBeGreaterThan(OFF_TRAIL);
    }
  });
  it("walks the trail in the time that Tobler's function gives", () => {
    let walker = start;
    let seconds = 0;
    while (walker.along < pack.track.length) {
      walker = step(pack.track, walker, 0.25, 120);
      seconds += 30;
      expect(nearest(pack.track, fixOf(pack.track, walker, 0)).off).toBeLessThan(0.5);
    }
    expect(seconds / ahead(pack.track, 0).seconds).toBeGreaterThan(0.97);
    expect(seconds / ahead(pack.track, 0).seconds).toBeLessThan(1.03);
  });
});

describe("known places", () => {
  it("puts the posts of Rinjani at their published heights", () => {
    const { track, checkpoints } = PACKS.rinjani;
    const height = (name: string) => track.points.reduce((best, p, i) => (Math.abs(track.at[i]! - checkpoints.find((c) => c.name === name)!.along) < Math.abs(track.at[best.i]! - checkpoints.find((c) => c.name === name)!.along) ? { i, ele: p.ele } : best), { i: 0, ele: 0 }).ele;
    expect(Math.abs(height("Pos 1") - 1_429)).toBeLessThan(30);
    expect(Math.abs(height("Pos 2") - 1_513)).toBeLessThan(30);
    expect(Math.abs(height("Pos 3") - 1_773)).toBeLessThan(40);
    expect(Math.abs(height("Plawangan camp") - 2_639)).toBeLessThan(60);
  });
  it("ends the Merapi trail well short of the crater", () => expect(distance(PACKS.merapi.track.points[PACKS.merapi.track.points.length - 1]!, PACKS.merapi.hazard!.crater)).toBeGreaterThan(550));
});

describe("access", () => {
  it("never calls Merapi open", () => {
    for (const day of ["2026-12-31T00:00:00", "2027-06-01T12:00:00", "2031-01-01T00:00:00"]) expect(accessNow(PACKS.merapi.access, at(day)).state).toBe("closed");
  });
  it("closes Rinjani at midnight, and does not claim that it reopened", () => {
    const state = (day: string) => accessNow(PACKS.rinjani.access, at(day)).state;
    expect([state("2026-12-31T23:59:00"), state("2027-01-01T00:00:00"), state("2027-03-31T23:59:00"), state("2027-04-01T00:00:00")]).toEqual(["open", "closed", "closed", "ask"]);
  });
  it("copes with a phone whose clock is wrong", () => expect(accessNow(PACKS.merbabu.access, 0).title).toBeTruthy());
});

describe("a simulated walker", () => {
  const { track } = PACKS.merapi;
  it("leaves the trail, stops there, and comes back", () => {
    let walker: Walker = { along: 900, back: false, stray: { heading: 90, metres: 0, target: STRAY } };
    for (let i = 0; i < 20; i++) walker = step(track, walker, 0.25, 60);
    expect(walker).toEqual({ along: 900, back: false, stray: { heading: 90, metres: STRAY, target: STRAY } });
    walker = { ...walker, stray: { ...walker.stray!, target: 0 } };
    for (let i = 0; i < 20 && walker.stray; i++) walker = step(track, walker, 0.25, 60);
    expect(walker).toEqual({ along: 900, back: false, stray: null });
  });
  it("stands still at the end", () => expect(fixOf(track, { along: track.length, back: false, stray: null }, 7)).toMatchObject({ heading: null, speed: 0, at: 7 }));
});
