import "fake-indexeddb/auto";
import { readFileSync } from "node:fs";
import { beforeEach, describe, expect, it } from "vitest";
import { PACKS } from "@/data/packs";
import { database } from "@/db/client";
import { checkTerrain, loadTerrain, removeTerrain, saveTerrain } from "@/db/terrain";

const file = readFileSync(new URL("../public/terrain/merbabu.dkg", import.meta.url));
const answer = (body: Uint8Array | string, status = 200): typeof fetch => async () => new Response(typeof body === "string" ? body : new Uint8Array(body), { status });

describe("packs on the phone", () => {
  beforeEach(() => removeTerrain("merbabu"));

  it("saves a pack, checks it, reads it and removes it", async () => {
    expect(await checkTerrain("merbabu")).toEqual({ state: "missing" });
    expect(await loadTerrain("merbabu")).toBeNull();
    const savedAt = await saveTerrain("merbabu", answer(file));
    expect(await checkTerrain("merbabu")).toEqual({ state: "saved", savedAt });
    const grid = await loadTerrain("merbabu");
    expect([grid?.width, grid?.height]).toEqual([PACKS.merbabu.terrain.width, PACKS.merbabu.terrain.height]);
    await removeTerrain("merbabu");
    expect(await checkTerrain("merbabu")).toEqual({ state: "missing" });
  });
  it("keeps nothing of a download that broke off, was changed, or was an error page", async () => {
    await expect(saveTerrain("merbabu", answer(file.subarray(0, 40_000)))).rejects.toThrow(/damaged/);
    await expect(saveTerrain("merbabu", answer("<h1>Sign in to the hotel Wi-Fi</h1>"))).rejects.toThrow(/damaged/);
    await expect(saveTerrain("merbabu", answer("", 503))).rejects.toThrow(/503/);
    expect(await checkTerrain("merbabu")).toEqual({ state: "missing" });
  });
  it("a failed update leaves the old pack in place", async () => {
    await saveTerrain("merbabu", answer(file));
    await expect(saveTerrain("merbabu", async () => Promise.reject(new TypeError("Failed to fetch")))).rejects.toThrow();
    expect((await checkTerrain("merbabu")).state).toBe("saved");
  });
  it("does not call a damaged pack saved", async () => {
    await saveTerrain("merbabu", answer(file));
    const db = await database();
    const row = (await db.get("terrain", "merbabu"))!;
    const bytes = row.bytes.slice(0);
    new Uint8Array(bytes)[5_000]! ^= 1;
    await db.put("terrain", { ...row, bytes });
    expect(await checkTerrain("merbabu")).toEqual({ state: "missing" });
  });
  it("tells a pack of an earlier release apart", async () => {
    const other = new Uint8Array(readFileSync(new URL("../public/terrain/merapi.dkg", import.meta.url)));
    await (await database()).put("terrain", { id: "merbabu", sha256: PACKS.merapi.terrain.sha256, bytes: other.buffer, savedAt: 5 });
    expect(await checkTerrain("merbabu")).toEqual({ state: "old", savedAt: 5 });
  });
});
