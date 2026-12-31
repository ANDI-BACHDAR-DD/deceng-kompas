// The map library draws in a worker, and its file has to come from this site: that is what the security policy allows,
// and the only place it can come from without a connection. The version is in the name, so an old copy is never reused.
import { copyFileSync, mkdirSync, readFileSync } from "node:fs";

const library = new URL("../node_modules/maplibre-gl/", import.meta.url);
/** @type {{ version: string }} */
const { version } = JSON.parse(readFileSync(new URL("package.json", library), "utf8"));
const folder = new URL("../public/maplibre/", import.meta.url);
mkdirSync(folder, { recursive: true });
copyFileSync(new URL("dist/maplibre-gl-worker.mjs", library), new URL(`worker-${version}.mjs`, folder));
