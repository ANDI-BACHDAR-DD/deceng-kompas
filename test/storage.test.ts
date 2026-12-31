import "fake-indexeddb/auto";
import { openDB } from "idb";
import { describe, expect, it } from "vitest";
import { ownTrail, packUnder, TRAILS, type OwnRoute } from "@/data/trails";
import { addCrumb, allCrumbs, clearCrumbs } from "@/db/crumbs";
import { allRoutes, deleteRoute, putRoute } from "@/db/routes";
import { checkTileset, readTile, removeTileset, saveTileset, tileUrl } from "@/db/tiles";
import { database, DB_NAME } from "@/db/client";
import { move } from "@/lib/geo";
import { tileKey, type Tile } from "@/lib/tiles";

const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3, 4]);
const tiles = (from: number, count: number): Tile[] => Array.from({ length: count }, (_, i) => ({ z: 14, x: from + i, y: 8_537 }));

describe("the database", () => {
  it("keeps the packs and settings of version 1", async () => {
    // What a phone holds that has the first release.
    const old = await openDB(DB_NAME, 1, { upgrade(db) { db.createObjectStore("terrain", { keyPath: "id" }); db.createObjectStore("settings"); } });
    await old.put("terrain", { id: "merapi", sha256: "abc", bytes: new ArrayBuffer(3), savedAt: 7 });
    old.close();
    const db = await database();
    expect(db.version).toBe(2);
    expect((await db.get("terrain", "merapi"))?.savedAt).toBe(7);
    expect([...db.objectStoreNames].sort()).toEqual(["crumbs", "routes", "settings", "terrain", "tiles", "tilesets"]);
  });
});

describe("pictures of the detailed map", () => {
  it("downloads two at a time, reports, and is complete only at the end", async () => {
    let [busy, most, asked] = [0, 0, 0];
    const load: typeof fetch = async () => { asked++; most = Math.max(most, ++busy); await new Promise((next) => setTimeout(next, 2)); busy--; return new Response(png); };
    const progress: number[] = [];
    expect(await checkTileset("a")).toBeNull();
    const set = await saveTileset("a", tiles(1, 9), { load, onProgress: (done) => progress.push(done) });
    expect(set).toMatchObject({ bytes: 72, count: 9 });
    expect([most, asked]).toEqual([2, 9]);
    expect(progress).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(await checkTileset("a")).toEqual(set);
    expect((await readTile(tiles(3, 1)[0]!))?.byteLength).toBe(8);
  });
  it("goes on where it stopped", async () => {
    let asked = 0;
    const breaks: typeof fetch = async () => { if (++asked > 4) throw new TypeError("Failed to fetch"); return new Response(png); };
    await expect(saveTileset("b", tiles(100, 8), { load: breaks })).rejects.toThrow(TypeError);
    expect(await checkTileset("b")).toBeNull();
    let again = 0;
    await saveTileset("b", tiles(100, 8), { load: async () => { again++; return new Response(png); } });
    expect(again).toBe(4);
  });
  it("stops at once when the server is busy, or when a network answers with its sign-in page", async () => {
    let asked = 0;
    await expect(saveTileset("c", tiles(200, 50), { load: async () => { asked++; return new Response("", { status: 429 }); } })).rejects.toThrow(/busy/);
    expect(asked).toBeLessThanOrEqual(2);
    await expect(saveTileset("c", tiles(200, 5), { load: async () => new Response("<html>Sign in</html>") })).rejects.toThrow(/something else/);
    expect(await readTile(tiles(200, 1)[0]!)).toBeUndefined();
  });
  it("stops when asked to", async () => {
    const stop = new AbortController();
    await expect(saveTileset("d", tiles(300, 20), { signal: stop.signal, load: async () => new Response(png), onProgress: (done) => { if (done === 3) stop.abort(); } })).rejects.toThrow();
    expect(await checkTileset("d")).toBeNull();
  });
  it("removes only what no other trail needs", async () => {
    const load: typeof fetch = async () => new Response(png);
    await saveTileset("e", tiles(400, 6), { load });
    await saveTileset("f", tiles(403, 6), { load });
    await removeTileset("e", tiles(400, 6));
    expect(await checkTileset("e")).toBeNull();
    expect((await checkTileset("f"))?.count).toBe(6);
    expect(await readTile(tiles(401, 1)[0]!)).toBeUndefined();
  });
  it("asks the same name of the server for the same place", () => {
    expect(tileUrl({ z: 14, x: 13_217, y: 8_537 })).toBe("https://b.tile.opentopomap.org/14/13217/8537.png");
    expect(tileKey({ z: 1, x: 2, y: 3 })).toBe("1/2/3");
  });
});

describe("steps and own trails", () => {
  it("keeps steps in order until they are cleared", async () => {
    for (let i = 0; i < 12; i++) await addCrumb({ lat: i, lon: 0, ele: 0, at: i, gap: false });
    expect((await allCrumbs()).map((crumb) => crumb.at)).toEqual([0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11]);
    await clearCrumbs();
    expect(await allCrumbs()).toEqual([]);
  });
  const far = { lat: -6.79, lon: 106.98 };
  const route = (start: { lat: number; lon: number }): OwnRoute => ({ id: "r", name: "Mine", addedAt: 1, heights: "file", points: Array.from({ length: 50 }, (_, i) => ({ ...move(start, 0, i * 20), ele: i })), waypoints: [{ name: "Shelter", ...move(move(start, 0, 400), 90, 20) }, { name: "Shop in town", ...move(start, 90, 5_000) }] });
  it("stores and removes a trail", async () => {
    await putRoute(route(far));
    expect((await allRoutes())[0]?.name).toBe("Mine");
    await deleteRoute("r");
    expect(await allRoutes()).toEqual([]);
  });
  it("knows nothing about access and hazards of a mountain without a pack", () => {
    const trail = ownTrail(route(far));
    expect(trail).toMatchObject({ access: null, hazard: null, packId: null, own: true });
    expect(trail.checkpoints.map((point) => point.name)).toEqual(["Start", "Shelter", "End"]);
    expect(trail.checkpoints[1]!.along).toBeCloseTo(400, 0);
  });
  it("takes over the closure, the hazard and the relief of Merapi for another way up", () => {
    const { points } = TRAILS.merapi.track;
    const trail = ownTrail({ ...route(far), points: [...points], waypoints: [] });
    expect(trail).toMatchObject({ packId: "merapi", access: { periods: [{ state: "closed" }] } });
    expect(trail.hazard?.rings).toHaveLength(3);
    expect(packUnder([...points, far])).toBeNull();
  });
});
