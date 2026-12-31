import { tileKey, type Tile } from "@/lib/tiles";
import { database } from "./client";

export class TileError extends Error {}

/** The server has three names for the same pictures. One place always goes to the same name, so that caches along the way work. */
export const tileUrl = ({ z, x, y }: Tile): string => `https://${"abc"[(x + y) % 3]}.tile.opentopomap.org/${z}/${x}/${y}.png`;

const PNG = [0x89, 0x50, 0x4e, 0x47];
/** A picture and nothing else: the sign-in page of a hotel network also answers with "200 OK". */
export async function fetchTile(tile: Tile, signal: AbortSignal | undefined, load: typeof fetch = fetch): Promise<ArrayBuffer> {
  const response = await load(tileUrl(tile), { signal: signal ?? null, credentials: "omit" });
  if (response.status === 429 || response.status === 403 || response.status >= 500) throw new TileError("The map server is busy. What has arrived is kept, so try again later.");
  if (!response.ok) throw new TileError(`The map server answered ${response.status}.`);
  const bytes = await response.arrayBuffer();
  const head = new Uint8Array(bytes, 0, Math.min(4, bytes.byteLength));
  if (!PNG.every((byte, i) => head[i] === byte)) throw new TileError("This network answers with something else. Open a web page first, then try again.");
  return bytes;
}

export async function readTile(tile: Tile): Promise<ArrayBuffer | undefined> {
  return (await database()).get("tiles", tileKey(tile));
}

export type Tileset = { bytes: number; savedAt: number; count: number };

/** Null unless every single picture is there. */
export async function checkTileset(id: string): Promise<Tileset | null> {
  const db = await database();
  const row = await db.get("tilesets", id);
  if (!row) return null;
  const there = new Set(await db.getAllKeys("tiles"));
  return row.keys.every((key) => there.has(key)) ? { bytes: row.bytes, savedAt: row.savedAt, count: row.keys.length } : null;
}

/**
 * Downloads the pictures that are missing, two at a time and never faster than a person who looks around would.
 * Each one is stored as it arrives, so a download that broke off goes on where it stopped.
 */
export async function saveTileset(id: string, tiles: readonly Tile[], { signal, onProgress, load = fetch }: { signal?: AbortSignal; onProgress?: (done: number) => void; load?: typeof fetch } = {}): Promise<Tileset> {
  const db = await database();
  let done = 0;
  const queue = [...tiles];
  const worker = async () => {
    for (let tile = queue.shift(); tile; tile = queue.shift()) {
      signal?.throwIfAborted();
      const key = tileKey(tile);
      if (!(await db.getKey("tiles", key))) await db.put("tiles", await fetchTile(tile, signal, load), key);
      onProgress?.(++done);
    }
  };
  try {
    await Promise.all([worker(), worker()]);
  } catch (error) {
    queue.length = 0;
    throw error;
  }
  const keys = tiles.map(tileKey);
  let bytes = 0;
  for (const key of keys) bytes += (await db.get("tiles", key))?.byteLength ?? 0;
  const savedAt = Date.now();
  await db.put("tilesets", { id, keys, bytes, savedAt });
  return { bytes, savedAt, count: keys.length };
}

/** Removes the pictures of a trail, except those that another saved trail needs too. */
export async function removeTileset(id: string, tiles: readonly Tile[]): Promise<void> {
  const db = await database();
  const change = db.transaction(["tiles", "tilesets"], "readwrite");
  const sets = change.objectStore("tilesets");
  const others = new Set((await sets.getAll()).filter((set) => set.id !== id).flatMap((set) => set.keys));
  const mine = new Set([...tiles.map(tileKey), ...((await sets.get(id))?.keys ?? [])]);
  await Promise.all([sets.delete(id), ...[...mine].filter((key) => !others.has(key)).map((key) => change.objectStore("tiles").delete(key))]);
  await change.done;
}
