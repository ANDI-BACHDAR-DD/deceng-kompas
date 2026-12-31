"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { ZONES } from "@/data/merapi";
import type { Checkpoint } from "@/data/packs";
import { lengthText } from "@/lib/format";
import { contours, gridStep, hillshade, toGrid, type Grid } from "@/lib/grid";
import { part, stretches } from "@/lib/slope";
import { pointAt } from "@/lib/track";
import type { Navigation } from "@/hooks/use-navigation";
import { useField } from "@/stores/field";
import { useSettings } from "@/stores/settings";
import { useSteps } from "@/stores/steps";
import { useView } from "@/stores/view";

type Span = "trail" | "area";
type Size = { width: number; height: number };
type Lines = { thin: Path2D; bold: Path2D };

const drawn = new WeakMap<Grid, { light: Uint8ClampedArray<ArrayBuffer>; lines: Lines }>();
function relief(grid: Grid, lat: number) {
  let made = drawn.get(grid);
  if (!made) {
    const { thin, bold } = contours(grid, 50);
    const path = (pieces: Float32Array) => {
      const line = new Path2D();
      for (let i = 0; i < pieces.length; i += 4) {
        line.moveTo(pieces[i]!, pieces[i + 1]!);
        line.lineTo(pieces[i + 2]!, pieces[i + 3]!);
      }
      return line;
    };
    made = { light: hillshade(grid, lat), lines: { thin: path(thin), bold: path(bold) } };
    drawn.set(grid, made);
  }
  return made;
}

/** The mountain as light on black, with a line every 50 m. Shadows stay black, so most of the screen stays off. */
function paint(canvas: HTMLCanvasElement, grid: Grid, lat: number, size: Size, view: { scale: number; x: number; y: number }) {
  const context = canvas.getContext("2d");
  if (!context) return;
  const ratio = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(size.width * ratio);
  canvas.height = Math.round(size.height * ratio);
  const { light, lines } = relief(grid, lat);
  const rgb = getComputedStyle(document.documentElement).getPropertyValue("--relief").trim().split(/\s+/).map(Number);
  const picture = new ImageData(grid.width, grid.height);
  for (let i = 0; i < light.length; i++) {
    const strength = Math.max(0, (light[i]! - 108) / 147) ** 1.8 * 0.46;
    picture.data[i * 4] = (rgb[0] ?? 0) * strength;
    picture.data[i * 4 + 1] = (rgb[1] ?? 0) * strength;
    picture.data[i * 4 + 2] = (rgb[2] ?? 0) * strength;
    picture.data[i * 4 + 3] = 255;
  }
  const shade = document.createElement("canvas");
  shade.width = grid.width;
  shade.height = grid.height;
  shade.getContext("2d")?.putImageData(picture, 0, 0);
  context.setTransform(1, 0, 0, 1, 0, 0);
  context.fillStyle = "#000";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.setTransform(view.scale * ratio, 0, 0, view.scale * ratio, view.x * ratio, view.y * ratio);
  context.imageSmoothingEnabled = true;
  context.imageSmoothingQuality = "high";
  // Each height is the middle of its cell, so the picture starts half a cell earlier.
  context.drawImage(shade, -0.5, -0.5);
  const colour = (alpha: number) => `rgb(${rgb.join(" ")} / ${alpha})`;
  if (view.scale > 1.4) {
    context.lineWidth = 0.8 / view.scale;
    context.strokeStyle = colour(0.34);
    context.stroke(lines.thin);
  }
  context.lineWidth = 1.1 / view.scale;
  context.strokeStyle = colour(view.scale > 1.4 ? 0.72 : 0.42);
  context.stroke(lines.bold);
}

/** A round distance for the scale bar that is at most a third of the map wide. */
function scaleBar(metresPerPixel: number, width: number): { metres: number; pixels: number } {
  const steps = [50, 100, 200, 500, 1_000, 2_000, 5_000, 10_000];
  const metres = [...steps].reverse().find((m) => m / metresPerPixel <= Math.min(130, width / 3)) ?? 50;
  return { metres, pixels: metres / metresPerPixel };
}

/** A still drawing of the trail for phones without WebGL 2. */
export function TerrainMap({ grid, navigation, span, className }: { grid: Grid | undefined; navigation: Navigation; span: Span; className?: string }) {
  const { trail: pack, fix, along, where } = navigation;
  const vision = useSettings((state) => state.vision);
  const box = useRef<HTMLDivElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const [size, setSize] = useState<Size | null>(null);

  useEffect(() => {
    const element = box.current;
    if (!element) return;
    const observer = new ResizeObserver(([entry]) => {
      if (entry && entry.contentRect.width > 0) setSize({ width: entry.contentRect.width, height: entry.contentRect.height });
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  const origin = pack.frame;
  const lat = pack.track.points[0]!.lat;
  const slopes = useMemo(() => stretches(pack.track).map(({ from, to, steepness }) => ({ from, steepness, points: part(pack.track, from, to).map((p) => toGrid(origin, p.lat, p.lon)) })), [pack, origin]);
  const simulated = useField((state) => state.source === "simulator");
  const crumbs = useSteps((state) => (simulated ? state.practice : state.real));
  const way = useSteps((state) => state.way);
  const probe = useView((state) => state.probe);
  const line = useMemo(() => pack.track.points.map((p) => toGrid(origin, p.lat, p.lon)), [pack, origin]);
  const view = useMemo(() => {
    if (!size) return null;
    let [left, top, right, bottom] = [0, 0, origin.width - 1, origin.height - 1];
    const wide = window.innerWidth >= 1_024;
    // Room for the buttons above the map, and for the dock below it on a large screen.
    let room = { top: 0, side: 0, bottom: 0 };
    if (span === "trail") {
      left = Math.min(...line.map((p) => p.x));
      right = Math.max(...line.map((p) => p.x));
      top = Math.min(...line.map((p) => p.y));
      bottom = Math.max(...line.map((p) => p.y));
      room = { top: 70, side: wide ? 90 : 48, bottom: wide ? 116 : 34 };
    } else if (pack.hazard) {
      const crater = toGrid(origin, pack.hazard.crater.lat, pack.hazard.crater.lon);
      const reach = (pack.hazard.rings[pack.hazard.rings.length - 1]!.km * 1_000) / gridStep(lat);
      [left, right, top, bottom] = [crater.x - reach, crater.x + reach, crater.y - reach, crater.y + reach];
      room = { top: wide ? 20 : 12, side: 12, bottom: wide ? 104 : 12 };
    }
    const fit = Math.min((size.width - 2 * room.side) / (right - left), (size.height - room.top - room.bottom) / (bottom - top));
    // The whole pack fills the frame. A trail or the rings fit inside it.
    const scale = span === "area" && !pack.hazard ? Math.max(size.width / origin.width, size.height / origin.height) : fit;
    // Where the pack is larger than the frame, its edge never comes into view.
    const hold = (offset: number, frame: number, cells: number) => (cells * scale >= frame ? Math.min(0, Math.max(frame - cells * scale, offset)) : offset);
    return {
      scale,
      x: hold(size.width / 2 - ((left + right) / 2) * scale, size.width, origin.width - 1),
      y: hold(room.top + (size.height - room.top - room.bottom) / 2 - ((top + bottom) / 2) * scale, size.height, origin.height - 1),
    };
  }, [size, span, line, pack, origin, lat]);

  useEffect(() => {
    if (canvas.current && grid && size && view) paint(canvas.current, grid, lat, size, view);
  }, [grid, size, view, lat, vision]);

  const put = (p: { x: number; y: number }) => ({ x: p.x * (view?.scale ?? 1) + (view?.x ?? 0), y: p.y * (view?.scale ?? 1) + (view?.y ?? 0) });
  const spot = (p: { lat: number; lon: number }) => put(toGrid(origin, p.lat, p.lon));
  const path = (points: { x: number; y: number }[]) => points.map((p, i) => { const { x, y } = put(p); return `${i ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; }).join("");
  const me = fix && where !== "far" ? spot(fix) : null;
  const metresPerPixel = view ? gridStep(lat) / view.scale : 1;
  const bar = size ? scaleBar(metresPerPixel, size.width) : null;

  return (
    <div ref={box} className={className} role="group" aria-label={`Map of ${pack.mountain}, ${pack.route}`}>
      <canvas ref={canvas} aria-hidden="true" className="absolute inset-0 size-full" />
      {size && view ? (
        <svg width={size.width} height={size.height} className="absolute inset-0" role="img" aria-label={`Trail from ${pack.checkpoints[0]!.name} to ${pack.checkpoints[pack.checkpoints.length - 1]!.name}, ${lengthText(pack.track.length)}${me ? `. Your position is ${lengthText(along)} from the start` : ""}`}>
          {pack.hazard && span === "area" ? [...pack.hazard.rings].reverse().map((ring) => {
            const centre = spot(pack.hazard!.crater);
            const radius = (ring.km * 1_000) / metresPerPixel;
            return (
              <g key={ring.km}>
                <circle cx={centre.x} cy={centre.y} r={radius} fill="var(--orange)" fillOpacity={0.07} stroke="var(--orange)" strokeWidth={ring.km === 3 ? 2 : 1.4} strokeDasharray={ring.km === 3 ? undefined : "2 6"} strokeLinecap="round" />
                <text x={centre.x} y={centre.y + radius - 8} textAnchor="middle" className="fill-ink font-mono text-[12px] font-bold" stroke="var(--canvas)" strokeWidth="4" paintOrder="stroke">{ring.km} km</text>
              </g>
            );
          }) : null}
          {pack.hazard && span === "area" ? ([1, 2, 3] as const).map((level) => <path key={level} d={ZONES[level].map((ring) => `${path(ring.map(([lon, lat]) => toGrid(origin, lat!, lon!)))}Z`).join("")} fill={level === 3 ? "var(--orange)" : "var(--moderate)"} fillOpacity={level === 1 ? 0.2 : 0.08} fillRule="evenodd" stroke={level === 3 ? "var(--orange)" : "var(--moderate)"} strokeWidth={level === 3 ? 1.6 : 1} />) : null}
          <path d={path(line)} fill="none" stroke="var(--canvas)" strokeWidth={span === "trail" ? 8 : 5} strokeLinejoin="round" strokeLinecap="round" opacity=".75" />
          {slopes.map(({ from, steepness, points }) => <path key={from} d={path(points)} fill="none" stroke={["var(--gentle)", "var(--moderate)", "var(--steep)"][steepness]} strokeWidth={(span === "trail" ? 3.5 : 2.5) + (steepness === 2 ? 1 : 0)} strokeLinejoin="round" strokeLinecap={steepness === 2 ? "butt" : "round"} strokeDasharray={steepness === 2 ? "5 2" : undefined} />)}
          {crumbs.length > 1 ? <path d={crumbs.map((crumb, i) => { const { x, y } = spot(crumb); return `${i && !crumb.gap ? "L" : "M"}${x.toFixed(1)} ${y.toFixed(1)}`; }).join("")} fill="none" stroke="var(--ink)" strokeWidth="2.6" strokeDasharray="0.1 5" strokeLinecap="round" /> : null}
          {way ? <><path d={path(way.track.points.map((p) => toGrid(origin, p.lat, p.lon)))} fill="none" stroke="var(--canvas)" strokeWidth="9" strokeLinejoin="round" /><path d={path(way.track.points.map((p) => toGrid(origin, p.lat, p.lon)))} fill="none" stroke="var(--ink)" strokeWidth="4.5" strokeLinejoin="round" strokeLinecap="round" /></> : null}
          {probe ? (() => { const p = spot(pointAt(pack.track, probe.along)); return <circle cx={p.x} cy={p.y} r="6" fill="var(--cyan)" stroke="var(--ink)" strokeWidth="2.5" />; })() : null}
          {span === "trail" ? pack.checkpoints.map((point) => {
            const p = spot(pointAt(pack.track, point.along));
            // Of two points that lie on top of each other, the higher one keeps its name.
            const close = (other: Checkpoint) => { const q = spot(pointAt(pack.track, other.along)); return Math.hypot(q.x - p.x, q.y - p.y) < 20; };
            const crowded = pack.checkpoints.some((other) => other.along > point.along && close(other));
            const below = pack.checkpoints.some((other) => other.along < point.along && close(other));
            const left = p.x + 16 + point.name.length * 7.2 > size.width;
            const gap = left && below ? 26 : 11;
            return (
              <g key={point.name}>
                <circle cx={p.x} cy={p.y} r={point.kind === "start" || point.kind === "end" ? 5.5 : 4} fill="var(--canvas)" stroke="var(--ink)" strokeWidth="2.2" />
                {crowded ? null : <text x={p.x + (left ? -gap : gap)} y={p.y + 4.5} textAnchor={left ? "end" : "start"} className="fill-ink font-sans text-[12.5px] font-bold" stroke="var(--canvas)" strokeWidth="4" strokeLinejoin="round" paintOrder="stroke">{point.name}</text>}
              </g>
            );
          }) : null}
          {me && fix ? (
            <g transform={`translate(${me.x.toFixed(1)} ${me.y.toFixed(1)})`}>
              <circle r={Math.max(15, fix.accuracy / metresPerPixel)} fill={where === "off" ? "var(--orange)" : "var(--ink)"} fillOpacity=".2" />
              {fix.heading === null ? <circle r="6.5" fill={where === "off" ? "var(--orange)" : "var(--ink)"} stroke="var(--canvas)" strokeWidth="2" /> : <path transform={`rotate(${fix.heading.toFixed(0)})`} d="M0-11 8 8.5 0 4.5-8 8.5Z" fill={where === "off" ? "var(--orange)" : "var(--ink)"} stroke="var(--canvas)" strokeWidth="2" strokeLinejoin="round" />}
            </g>
          ) : null}
        </svg>
      ) : null}
      {bar && size ? (
        <div className="absolute bottom-2.5 left-3 text-[11px] font-semibold text-muted" aria-hidden="true">
          <span className="readout">{bar.metres < 1_000 ? `${bar.metres} m` : `${bar.metres / 1_000} km`}</span>
          <span className="mt-0.5 block h-1.5 border-x border-b border-muted" style={{ width: bar.pixels }} />
        </div>
      ) : null}
      <p className="absolute right-3 bottom-2 text-[10.5px] text-faint">© OpenStreetMap · Terrain Tiles</p>
      {grid || !pack.packId ? null : <p className="absolute inset-x-3 bottom-12 text-center text-[13.5px] font-semibold text-muted">Trail only. Save this pack to see the relief.</p>}
    </div>
  );
}
