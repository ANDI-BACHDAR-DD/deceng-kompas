import { database } from "./client";

export async function readSetting(key: string): Promise<unknown> {
  return (await database()).get("settings", key);
}
export async function writeSetting(key: string, value: unknown): Promise<void> {
  await (await database()).put("settings", value, key);
}
