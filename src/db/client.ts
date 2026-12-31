import { openDB, type DBSchema, type IDBPDatabase } from "idb";
import type { PackId } from "@/data/packs";

/** Everything that has to survive a closed app and a dead signal. */
export interface KompasDB extends DBSchema {
  /** Height grids, still zipped, with the checksum they had when they were saved. */
  terrain: { key: PackId; value: { id: PackId; sha256: string; bytes: ArrayBuffer; savedAt: number } };
  /** Small answers and choices, by name. */
  settings: { key: string; value: unknown };
}

export const DB_NAME = "deceng-kompas";
export const DB_VERSION = 1;

let connection: Promise<IDBPDatabase<KompasDB>> | null = null;

export function database(): Promise<IDBPDatabase<KompasDB>> {
  connection ??= openDB<KompasDB>(DB_NAME, DB_VERSION, {
    upgrade(db, from) {
      if (from < 1) {
        db.createObjectStore("terrain", { keyPath: "id" });
        db.createObjectStore("settings");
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
