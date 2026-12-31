import type { Point } from "@/lib/geo";
import generated from "./merapi.generated.json";

/** 3 is the most dangerous. 0 means outside all zones, which is not the same as safe. */
export type ZoneLevel = 0 | 1 | 2 | 3;
export type Shelter = Point & { name: string; place: string; /** People it holds, 0 when the list does not say. */ people: number; zone: ZoneLevel };

export const CRATER: Point = { lat: -7.54, lon: 110.4464 };
/** Outlines as longitude and latitude. An outline inside another one is a hole. */
export const ZONES: Record<1 | 2 | 3, readonly (readonly (readonly number[])[])[]> = { 1: generated.zones["1"], 2: generated.zones["2"], 3: generated.zones["3"] };
export const SHELTERS: readonly Shelter[] = generated.shelters.map((shelter) => ({ ...shelter, zone: shelter.zone as ZoneLevel }));

export const ZONE_TEXT: Record<1 | 2 | 3, { title: string; detail: string }> = {
  3: { title: "KRB III", detail: "Often hit by hot clouds, lava, falling rock and poisonous gas. Nobody should live here." },
  2: { title: "KRB II", detail: "Can be hit by hot clouds, gas, glowing rock and lahars." },
  1: { title: "KRB I", detail: "River valleys. Lahars and floods come down here, and hot clouds may reach them." },
};
/** The same map draws a circle where glowing stones of more than 2 cm and heavy ash can fall. */
export const FALLOUT_KM = 10;

/** The farthest that a place can be while the shelters still mean something to it. */
export const REACH_KM = 40;

export const ZONE_SOURCE = { label: "Hazard map of the geological agency, 2010", url: "https://kspservices.big.go.id/satupeta/rest/services/PUBLIK/SUMBER_DAYA_ALAM_DAN_LINGKUNGAN/MapServer/11" };
export const SHELTER_SOURCE = { label: "BPBD Sleman, 2020", url: "https://geoportal.slemankab.go.id" };

/** Where the names of the zones begin on the small map: inside the zone that they name, or right beside the river for the narrow one. */
export const LABELS: readonly (Point & { name: string })[] = [
  { name: ZONE_TEXT[3].title, lat: -7.556, lon: 110.38 },
  { name: ZONE_TEXT[2].title, lat: -7.614, lon: 110.366 },
  { name: ZONE_TEXT[1].title, lat: -7.569, lon: 110.258 },
];
