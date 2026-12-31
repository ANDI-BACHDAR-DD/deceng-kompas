import { describe, expect, it } from "vitest";
import { contours, decodeGrid, encodeGrid, fromGrid, gridStep, heightAt, hillshade, toGrid, type Grid } from "@/lib/grid";

/** A cone of 1,000 m in the middle of a square. */
const cone = (size = 41): Grid => ({ x0: 845_000, y0: 546_000, width: size, height: size, metres: Int16Array.from({ length: size * size }, (_, i) => Math.round(1_000 - 40 * Math.hypot((i % size) - 20, Math.floor(i / size) - 20))) });

describe("height grids", () => {
  it("survives being written and read, with jumps and heights below the sea", () => {
    const grid: Grid = { x0: 1, y0: 2, width: 4, height: 2, metres: Int16Array.of(0, -1, 3_726, -200, 32_767, -32_768, 5, 5) };
    expect(decodeGrid(encodeGrid(grid))).toEqual(grid);
    expect(decodeGrid(encodeGrid(cone()))).toEqual(cone());
  });
  it("refuses half a file, extra bytes and other files", () => {
    const bytes = encodeGrid(cone());
    expect(() => decodeGrid(bytes.subarray(0, bytes.length - 3))).toThrow(/cut off/);
    expect(() => decodeGrid(Uint8Array.of(...bytes, 0))).toThrow(/left over/);
    expect(() => decodeGrid(new TextEncoder().encode("<!doctype html><title>404</title>"))).toThrow(/Not a height grid/);
  });
  it("goes from a position to the grid and back", () => {
    const grid = cone();
    const { x, y } = toGrid(grid, -7.54, 110.4464);
    const back = fromGrid(grid, x, y);
    expect(back.lat).toBeCloseTo(-7.54, 9);
    expect(back.lon).toBeCloseTo(110.4464, 9);
    expect(gridStep(-7.54)).toBeCloseTo(37.89, 1);
  });
  it("reads heights between the measured places, and nothing outside", () => {
    const grid = cone();
    const top = fromGrid(grid, 20, 20);
    expect(heightAt(grid, top.lat, top.lon)).toBeCloseTo(1_000, 1);
    const half = fromGrid(grid, 20.5, 20);
    expect(heightAt(grid, half.lat, half.lon)).toBeCloseTo(980, 1);
    const outside = fromGrid(grid, -1, 5);
    expect(heightAt(grid, outside.lat, outside.lon)).toBeNull();
  });
  it("draws contours where the height is right", () => {
    const { thin, bold } = contours(cone(), 50);
    expect(thin.length).toBeGreaterThan(0);
    expect(bold.length).toBeGreaterThan(0);
    for (let i = 0; i < bold.length; i += 2) {
      const height = 1_000 - 40 * Math.hypot(bold[i]! - 20, bold[i + 1]! - 20);
      expect(Math.abs(height - Math.round(height / 250) * 250)).toBeLessThan(6);
    }
  });
  it("lights the side that faces the sun", () => {
    const light = hillshade(cone(), 0);
    const at = (x: number, y: number) => light[y * 41 + x]!;
    expect(at(12, 12)).toBeGreaterThan(at(28, 28));
    expect(hillshade({ ...cone(), metres: new Int16Array(41 * 41) }, 0)[500]).toBe(180);
  });
});
