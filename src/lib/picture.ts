import { encode } from "uqr";
import type { Row } from "./card";

/** The size of a common phone. Other screens cut a little off at the sides, and nothing important is there. */
const [WIDTH, HEIGHT] = [1_080, 2_340];

/** Breaks a line where a word ends, and a word that is too long for a line anywhere. */
export function wrap(text: string, fits: (part: string) => boolean): string[] {
  const lines: string[] = [];
  let line = "";
  for (const word of text.split(/\s+/)) {
    if (fits(line ? `${line} ${word}` : word)) {
      line = line ? `${line} ${word}` : word;
      continue;
    }
    if (line) lines.push(line);
    line = "";
    for (const letter of word) {
      if (line && !fits(line + letter)) {
        lines.push(line);
        line = letter;
      } else line += letter;
    }
  }
  return line ? [...lines, line] : lines;
}

/** The card as a picture for the lock screen, because nobody can open an app on a locked phone. The clock keeps its place. */
export async function lockScreen(rows: readonly Row[], text: string): Promise<Blob> {
  const canvas = document.createElement("canvas");
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("No canvas");
  const family = getComputedStyle(document.body).fontFamily;
  const font = (weight: number, size: number) => { context.font = `${weight} ${size}px ${family}`; };
  await document.fonts.ready;
  context.fillStyle = "#000";
  context.fillRect(0, 0, WIDTH, HEIGHT);
  context.textBaseline = "top";
  const left = 90;
  const wide = WIDTH - 2 * left;
  const qr = encode(text, { ecc: "M", border: 3 });
  const side = 480;
  // A long card gets smaller letters, until it ends above the code. The buttons at the bottom of a lock screen stay free.
  const [top, bottom] = [720, HEIGHT - 260 - side - 40];
  const draw = (size: number, paint: boolean) => {
    let y = top;
    const say = (words: string, weight: number, px: number, colour: string) => {
      font(weight, px);
      context.fillStyle = colour;
      for (const line of wrap(words, (part) => context.measureText(part).width <= wide)) {
        if (paint) context.fillText(line, left, y);
        y += px * 1.22;
      }
    };
    say("DARURAT / EMERGENCY", 800, 44, "#ff7a38");
    y += 18;
    for (const row of rows) {
      say(`${row.id} / ${row.label}`, 600, Math.max(24, size * 0.56), "#a3adbd");
      say(row.value, 800, size, "#fff");
      y += size * 0.3;
    }
    return y;
  };
  let size = 58;
  while (size > 26 && draw(size, false) > bottom) size -= 2;
  draw(size, true);
  const cell = Math.floor(side / qr.size);
  const [x, y] = [Math.round((WIDTH - cell * qr.size) / 2), HEIGHT - 260 - side];
  context.fillStyle = "#fff";
  context.fillRect(x, y, cell * qr.size, cell * qr.size);
  context.fillStyle = "#000";
  qr.data.forEach((line, row) => line.forEach((dark, column) => { if (dark) context.fillRect(x + column * cell, y + row * cell, cell, cell); }));
  return new Promise((resolve, reject) => canvas.toBlob((blob) => (blob ? resolve(blob) : reject(new Error("No picture"))), "image/png"));
}
