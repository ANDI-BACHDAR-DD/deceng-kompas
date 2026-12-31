import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { PackId } from "@/data/packs";
import type { OwnRoute } from "@/data/trails";
import type { Crumb } from "@/lib/crumbs";

/** Everything that has to survive a closed app and a dead signal. */
export interface KompasDB extends DBSchema {
  /** Height grids, still zipped, with the checksum they had when they were saved. */
  terrain: { key: PackId; value: { id: PackId; sha256: string; bytes: ArrayBuffer; savedAt: number } };
  /** Pictures of the detailed map, by zoom/x/y. Trails that lie close together share them. */
  tiles: { key: string; value: ArrayBuffer };
  /** Which pictures belong to a trail. It is written last, so a row here means that the download is complete. */
  tilesets: { key: string; value: { id: string; keys: string[]; bytes: number; savedAt: number } };
  /** Trails from GPX files. */
  routes: { key: string; value: OwnRoute };
  /** Where the person really walked, in order. */
  crumbs: { key: number; value: Crumb };
  /** Small answers and choices, by name. */
  settings: { key: string; value: unknown };
}

export const DB_NAME = "deceng-kompas";
export const DB_VERSION = 2;

let connection: Promise<IDBPDatabase<KompasDB>> | null = null;

export function database(): Promise<IDBPDatabase<KompasDB>> {
  connection ??= openDB<KompasDB>(DB_NAME, DB_VERSION, {
    upgrade(db, from) {
      if (from < 1) {
        db.createObjectStore("terrain", { keyPath: "id" });
        db.createObjectStore("settings");
      }
      if (from < 2) {
        db.createObjectStore("tiles");
        db.createObjectStore("tilesets", { keyPath: "id" });
        db.createObjectStore("routes", { keyPath: "id" });
        db.createObjectStore("crumbs", { autoIncrement: true });
      }
    },
    // A newer version of the app is waiting in another tab. Let it in, and open again when needed.
    blocking() {
      void connection?.then((db) => db.close());
      connection = null;
    },
    terminated() {
      connection = null;
    },
  }).catch((error: unknown) => {
    connection = null;
    throw error;
  });
  return connection;
}
