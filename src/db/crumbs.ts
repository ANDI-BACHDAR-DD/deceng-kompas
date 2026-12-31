import type { Crumb } from "@/lib/crumbs";
import { database } from "./client";

/** Every crumb is written by itself and at once, because a phone in a pocket can end the app at any moment. */
export async function addCrumb(crumb: Crumb): Promise<void> {
  await (await database()).add("crumbs", crumb);
}
export async function allCrumbs(): Promise<Crumb[]> {
  return (await database()).getAll("crumbs");
}
export async function clearCrumbs(): Promise<void> {
  await (await database()).clear("crumbs");
}
