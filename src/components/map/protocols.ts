import { addProtocol, getVersion, setWorkerUrl } from "maplibre-gl";
import { isPackId } from "@/data/packs";
import { fetchTile, readTile } from "@/db/tiles";
import type { Grid } from "@/lib/grid";
import { usePacks } from "@/stores/packs";

const SIZE = 256;

function canvas(): { surface: HTMLCanvasElement; context: CanvasRenderingContext2D } {
  const surface = document.createElement("canvas");
  surface.width = surface.height = SIZE;
  const context = surface.getContext("2d", { willReadFrequently: true });
  if (!context) throw new Error("This browser can't draw");
  return { surface, context };
}

/** A square of the height grid in the form that the map library reads: metres above -32,768 in red and green. */
function heights(grid: Grid, z: number, x: number, y: number): ImageData {
  const picture = new ImageData(SIZE, SIZE);
  const step = 2 ** (12 - z);
  for (let row = 0; row < SIZE; row++) {
    // Beyond the edge the last height goes on, so that no false cliff stands around the pack.
    const v = Math.min(grid.height - 1, Math.max(0, Math.round((y * SIZE + row + 0.5) * step - 0.5) - grid.y0));
    for (let column = 0; column < SIZE; column++) {
      const u = Math.min(grid.width - 1, Math.max(0, Math.round((x * SIZE + column + 0.5) * step - 0.5) - grid.x0));
      const value = grid.metres[v * grid.width + u]! + 32_768;
      const i = (row * SIZE + column) * 4;
      picture.data[i] = value >> 8;
      picture.data[i + 1] = value & 255;
      picture.data[i + 3] = 255;
    }
  }
  return picture;
}

/** The same map in dim red, for eyes that are used to the dark. */
async function redden(bytes: ArrayBuffer): Promise<ImageBitmap> {
  const picture = await createImageBitmap(new Blob([bytes], { type: "image/png" }));
  const { surface, context } = canvas();
  context.drawImage(picture, 0, 0, SIZE, SIZE);
  picture.close();
  const image = context.getImageData(0, 0, SIZE, SIZE);
  for (let i = 0; i < image.data.length; i += 4) {
    const light = 0.3 * image.data[i]! + 0.59 * image.data[i + 1]! + 0.11 * image.data[i + 2]!;
    image.data[i] = light * 0.42;
    image.data[i + 1] = image.data[i + 2] = 0;
  }
  context.putImageData(image, 0, 0);
  return createImageBitmap(surface);
}

const parts = (url: string) => {
  const [, name = "", z, x, y] = /^\w+:\/\/(\w+)\/(\d+)\/(\d+)\/(\d+)$/.exec(url) ?? [];
  return { name, z: Number(z), x: Number(x), y: Number(y) };
};

let done = false;
/** Teaches the map library to read from this phone. Both sources end in IndexedDB, not in the network. */
export function register() {
  if (done) return;
  done = true;
  setWorkerUrl(`/maplibre/worker-${getVersion()}.mjs`);
  addProtocol("relief", async ({ url }) => {
    const { name, z, x, y } = parts(url);
    const grid = isPackId(name) ? usePacks.getState().grids[name] : undefined;
    if (!grid) throw new Error("This pack is not open");
    const { surface, context } = canvas();
    context.putImageData(heights(grid, z, x, y), 0, 0);
    return { data: await createImageBitmap(surface, { colorSpaceConversion: "none", premultiplyAlpha: "none" }) };
  });
  // Stored pictures first. The network is asked only for places that nobody downloaded, while there is one.
  addProtocol("topo", async ({ url }, abort) => {
    const { name, ...tile } = parts(url);
    const bytes = (await readTile(tile)) ?? (navigator.onLine ? await fetchTile(tile, abort.signal) : null);
    if (!bytes) throw new Error("Not on this phone");
    return { data: name === "night" ? await redden(bytes) : bytes };
  });
}
