// Turns the hazard map and the list of shelters into the file that the app reads. Run with `npm run hazards`.
import { readFileSync, writeFileSync } from "node:fs";
import { fromUtm } from "../src/lib/coordinates.ts";

const lines = (/** @type {string} */ name) => readFileSync(new URL(`source/${name}`, import.meta.url), "utf8").split("\n").filter((line) => line && !line.startsWith("#"));

/** @type {Record<string, number[][][]>} */
const zones = {};
let zone = "";
for (const line of lines("krb-merapi.txt")) {
  if (line.startsWith("zone ")) {
    zone = line.slice(5);
    zones[zone] = [];
    continue;
  }
  const digits = line.trim().split(/\s+/);
  if (digits.length % 2) throw new Error(`A corner of zone ${zone} has only one number`);
  const ring = Array.from({ length: digits.length / 2 }, (_, i) => [Number(`110.${digits[i * 2]}`), -Number(`7.${digits[i * 2 + 1]}`)]);
  if (ring.length < 4 || String(ring[0]) !== String(ring[ring.length - 1])) throw new Error(`An outline of zone ${zone} is not closed`);
  zones[zone]?.push(ring);
}
const shelters = lines("barak-sleman.txt").map((line) => {
  const [x, y, name, place, people, krb] = line.split("|");
  const { lat, lon } = fromUtm(49, true, Number(x), Number(y));
  return { name, place, lat: Number(lat.toFixed(5)), lon: Number(lon.toFixed(5)), people: Number(people), zone: Number(krb) };
});
writeFileSync(new URL("../src/data/merapi.generated.json", import.meta.url), `${JSON.stringify({ zones, shelters })}\n`);
console.log(Object.entries(zones).map(([name, rings]) => `zone ${name}: ${rings.length} outlines, ${rings.flat().length} corners`).join(" | "), `| ${shelters.length} shelters`);
