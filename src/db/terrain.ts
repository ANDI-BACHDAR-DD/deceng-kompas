import { PACKS, type PackId } from "@/data/packs";
import { decodeGrid, unzip, type Grid } from "@/lib/grid";
import { database } from "./client";

export async function sha256(bytes: ArrayBuffer): Promise<string> {
  const hash = new Uint8Array(await crypto.subtle.digest("SHA-256", bytes));
  return Array.from(hash, (byte) => byte.toString(16).padStart(2, "0")).join("");
}

/** Downloads a pack and keeps it. Nothing is written until the file is complete and is the right one. */
export async function saveTerrain(id: PackId, load: typeof fetch = fetch): Promise<number> {
  const { terrain } = PACKS[id];
  const response = await load(terrain.url, { cache: "no-cache" });
  if (!response.ok) throw new Error(`The server answered ${response.status}`);
  const bytes = await response.arrayBuffer();
  if ((await sha256(bytes)) !== terrain.sha256) throw new Error("The file arrived damaged");
  const savedAt = Date.now();
  await (await database()).put("terrain", { id, sha256: terrain.sha256, bytes, savedAt });
  return savedAt;
}

/**
 * Looks at what is really stored. "old" is a complete file of an earlier release: still good on the mountain,
 * and replaced as soon as there is a connection.
 */
export async function checkTerrain(id: PackId): Promise<{ state: "saved" | "old"; savedAt: number } | { state: "missing" }> {
  const db = await database();
  const row = await db.get("terrain", id);
  if (!row) return { state: "missing" };
  if ((await sha256(row.bytes)) !== row.sha256) {
    await db.delete("terrain", id);
    return { state: "missing" };
  }
  return { state: row.sha256 === PACKS[id].terrain.sha256 ? "saved" : "old", savedAt: row.savedAt };
}

export async function loadTerrain(id: PackId): Promise<Grid | null> {
  const row = await (await database()).get("terrain", id);
  return row ? decodeGrid(await unzip(new Uint8Array(row.bytes))) : null;
}

export async function removeTerrain(id: PackId): Promise<void> {
  await (await database()).delete("terrain", id);
}
