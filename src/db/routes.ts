import type { OwnRoute } from "@/data/trails";
import { database } from "./client";

export async function allRoutes(): Promise<OwnRoute[]> {
  return (await (await database()).getAll("routes")).sort((a, b) => b.addedAt - a.addedAt);
}
export async function putRoute(route: OwnRoute): Promise<void> {
  await (await database()).put("routes", route);
}
export async function deleteRoute(id: string): Promise<void> {
  await (await database()).delete("routes", id);
}
