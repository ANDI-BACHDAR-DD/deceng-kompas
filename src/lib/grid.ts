/**
 * Ground heights as they lie in a pack: a grid in Web Mercator, one height every 38 m or so (zoom 12).
 * On disk each height is the difference from the one to its left, as one or two bytes, and the whole is gzipped.
 */
export type Grid = {
  /** Position of the top left height, in pixels of the world map at zoom 12. */
  x0: number;
  y0: number;
  width: number;
  height: number;
  /** Metres above sea level, row by row from the north. */
  metres: Int16Array;
};

const WORLD = 256 * 2 ** 12;

/** Position on the grid. Whole numbers are the places that were measured. */
export function toGrid(grid: Pick<Grid, "x0" | "y0">, lat: number, lon: number): { x: number; y: number } {
  const s = Math.sin((lat * Math.PI) / 180);
  return { x: ((lon + 180) / 360) * WORLD - 0.5 - grid.x0, y: (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * WORLD - 0.5 - grid.y0 };
}

export function fromGrid(grid: Pick<Grid, "x0" | "y0">, x: number, y: number): { lat: number; lon: number } {
  const n = Math.PI * (1 - (2 * (y + 0.5 + grid.y0)) / WORLD);
  return { lat: (Math.atan(Math.sinh(n)) * 180) / Math.PI, lon: ((x + 0.5 + grid.x0) / WORLD) * 360 - 180 };
}

/** How many metres one step of the grid is on the ground. */
export const gridStep = (lat: number): number => (40_075_016.686 * Math.cos((lat * Math.PI) / 180)) / WORLD;

/** The height of the ground, between the four measured places around a position. Null outside the pack. */
export function heightAt(grid: Grid, lat: number, lon: number): number | null {
  const { x, y } = toGrid(grid, lat, lon);
  const [column, row] = [Math.floor(x), Math.floor(y)];
  if (column < 0 || row < 0 || column + 1 >= grid.width || row + 1 >= grid.height) return null;
  const at = (dx: number, dy: number) => grid.metres[(row + dy) * grid.width + column + dx]!;
  const [u, v] = [x - column, y - row];
  return (at(0, 0) * (1 - u) + at(1, 0) * u) * (1 - v) + (at(0, 1) * (1 - u) + at(1, 1) * u) * v;
}

export const MAGIC = "DKG1";

/** Reads the unzipped file. Throws when it is not complete, so half a download never becomes a map. */
export function decodeGrid(bytes: Uint8Array): Grid {
  const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength);
  if (bytes.length < 16 || String.fromCharCode(...bytes.subarray(0, 4)) !== MAGIC) throw new Error("Not a height grid");
  const [x0, y0, width, height] = [view.getUint32(4), view.getUint32(8), view.getUint16(12), view.getUint16(14)];
  const metres = new Int16Array(width * height);
  let place = 16;
  for (let row = 0; row < height; row++) {
    let value = row > 0 ? metres[(row - 1) * width]! : 0;
    for (let column = 0; column < width; column++) {
      let code = 0;
      let shift = 0;
      let byte: number;
      do {
        if (place >= bytes.length) throw new Error("The height grid is cut off");
        byte = bytes[place++]!;
        code |= (byte & 127) << shift;
        shift += 7;
      } while (byte & 128);
      value += (code >>> 1) ^ -(code & 1);
      metres[row * width + column] = value;
    }
  }
  if (place !== bytes.length) throw new Error("The height grid has bytes left over");
  return { x0, y0, width, height, metres };
}

export function encodeGrid(grid: Grid): Uint8Array {
  const bytes: number[] = [...MAGIC].map((letter) => letter.charCodeAt(0));
  const head = new DataView(new ArrayBuffer(12));
  head.setUint32(0, grid.x0);
  head.setUint32(4, grid.y0);
  head.setUint16(8, grid.width);
  head.setUint16(10, grid.height);
  bytes.push(...new Uint8Array(head.buffer));
  for (let row = 0; row < grid.height; row++) {
    let before = row > 0 ? grid.metres[(row - 1) * grid.width]! : 0;
    for (let column = 0; column < grid.width; column++) {
      const value = grid.metres[row * grid.width + column]!;
      const step = value - before;
      let code = ((step << 1) ^ (step >> 31)) >>> 0;
      while (code > 127) {
        bytes.push((code & 127) | 128);
        code >>>= 7;
      }
      bytes.push(code);
      before = value;
    }
  }
  return Uint8Array.from(bytes);
}

export async function unzip(bytes: Uint8Array<ArrayBuffer>): Promise<Uint8Array<ArrayBuffer>> {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

/** Straight pieces of the lines that join equal heights, as x1, y1, x2, y2 on the grid, split into thin lines and every fifth one. */
export function contours(grid: Grid, step: number): { thin: Float32Array; bold: Float32Array } {
  const out: [number[], number[]] = [[], []];
  const { metres, width, height } = grid;
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const i = y * width + x;
      const [a, b, c, d] = [metres[i]!, metres[i + 1]!, metres[i + width + 1]!, metres[i + width]!];
      const low = Math.min(a, b, c, d);
      const high = Math.max(a, b, c, d);
      // Half a metre up, so that a line never runs exactly through a measured place.
      for (let level = Math.ceil((low - 0.5) / step) * step; level + 0.5 <= high; level += step) {
        const l = level + 0.5;
        const cut: number[] = [];
        if (a < l !== b < l) cut.push(x + (l - a) / (b - a), y);
        if (b < l !== c < l) cut.push(x + 1, y + (l - b) / (c - b));
        if (d < l !== c < l) cut.push(x + (l - d) / (c - d), y + 1);
        if (a < l !== d < l) cut.push(x, y + (l - a) / (d - a));
        const target = out[level % (step * 5) === 0 ? 1 : 0];
        for (let k = 0; k + 3 < cut.length; k += 4) target.push(cut[k]!, cut[k + 1]!, cut[k + 2]!, cut[k + 3]!);
      }
    }
  }
  return { thin: Float32Array.from(out[0]), bold: Float32Array.from(out[1]) };
}

/** How much light each place gets from a sun in the north west, from 0 to 255. Flat ground gets 180. */
export function hillshade(grid: Grid, lat: number): Uint8ClampedArray<ArrayBuffer> {
  const { metres, width, height } = grid;
  const light = new Uint8ClampedArray(width * height);
  const cell = gridStep(lat) * 2;
  const up = Math.sin(Math.PI / 4);
  const flat = 180 / up;
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const [w, e] = [Math.max(0, x - 1), Math.min(width - 1, x + 1)];
      const [n, s] = [Math.max(0, y - 1), Math.min(height - 1, y + 1)];
      const dx = (metres[y * width + e]! - metres[y * width + w]!) / cell;
      const dy = (metres[s * width + x]! - metres[n * width + x]!) / cell;
      // The sun stands at 45 degrees, seen from the north west: half its flat part points east, half south.
      light[y * width + x] = (flat * (up + (dx + dy) * 0.5)) / Math.sqrt(1 + dx * dx + dy * dy);
    }
  }
  return light;
}

export type ContourLine = { level: number; bold: boolean; points: [number, number][] };

/**
 * The same contours as whole lines instead of loose pieces, so that a map can bend them smoothly and write heights on them.
 * Two pieces belong together where they leave and enter the same edge of the grid.
 */
export function contourLines(grid: Grid, step: number): ContourLine[] {
  const { metres, width, height } = grid;
  type End = { piece: number; side: 0 | 1 };
  const levels = new Map<number, { pieces: [number, number, number, number][]; ends: Map<number, End[]> }>();
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const i = y * width + x;
      const [a, b, c, d] = [metres[i]!, metres[i + 1]!, metres[i + width + 1]!, metres[i + width]!];
      const low = Math.min(a, b, c, d);
      const high = Math.max(a, b, c, d);
      for (let level = Math.ceil((low - 0.5) / step) * step; level + 0.5 <= high; level += step) {
        const l = level + 0.5;
        const cuts: { x: number; y: number; edge: number }[] = [];
        // Each edge of the grid has one number: twice its first corner, and one more when it runs down.
        if (a < l !== b < l) cuts.push({ x: x + (l - a) / (b - a), y, edge: i * 2 });
        if (b < l !== c < l) cuts.push({ x: x + 1, y: y + (l - b) / (c - b), edge: (i + 1) * 2 + 1 });
        if (d < l !== c < l) cuts.push({ x: x + (l - d) / (c - d), y: y + 1, edge: (i + width) * 2 });
        if (a < l !== d < l) cuts.push({ x, y: y + (l - a) / (d - a), edge: i * 2 + 1 });
        let set = levels.get(level);
        if (!set) levels.set(level, (set = { pieces: [], ends: new Map() }));
        for (let k = 0; k + 1 < cuts.length; k += 2) {
          const [p, q] = [cuts[k]!, cuts[k + 1]!];
          const piece = set.pieces.push([p.x, p.y, q.x, q.y]) - 1;
          for (const [edge, side] of [[p.edge, 0], [q.edge, 1]] as const) {
            const list = set.ends.get(edge);
            if (list) list.push({ piece, side });
            else set.ends.set(edge, [{ piece, side }]);
          }
        }
      }
    }
  }
  const lines: ContourLine[] = [];
  for (const [level, { pieces, ends }] of levels) {
    const neighbours = pieces.map((): (End | null)[] => [null, null]);
    for (const list of ends.values()) {
      if (list.length !== 2) continue;
      const [p, q] = [list[0]!, list[1]!];
      neighbours[p.piece]![p.side] = q;
      neighbours[q.piece]![q.side] = p;
    }
    const used = new Uint8Array(pieces.length);
    const walk = (start: number, side: 0 | 1) => {
      const points: [number, number][] = [];
      let at: End | null = { piece: start, side };
      while (at && !used[at.piece]) {
        used[at.piece] = 1;
        const [x1, y1, x2, y2] = pieces[at.piece]!;
        if (!points.length) points.push(at.side === 0 ? [x1, y1] : [x2, y2]);
        points.push(at.side === 0 ? [x2, y2] : [x1, y1]);
        at = neighbours[at.piece]![at.side === 0 ? 1 : 0] ?? null;
      }
      if (points.length > 1) lines.push({ level, bold: level % (step * 5) === 0, points });
    };
    // Lines that end at the border first, closed ones after that.
    for (let i = 0; i < pieces.length; i++) if (!used[i]) for (const side of [0, 1] as const) if (!neighbours[i]![side] && !used[i]) walk(i, side);
    for (let i = 0; i < pieces.length; i++) if (!used[i]) walk(i, 0);
  }
  return lines;
}
