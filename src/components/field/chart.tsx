"use client";

import { useMemo } from "react";
import { Area, AreaChart, ReferenceDot, ReferenceLine, ResponsiveContainer, XAxis, YAxis } from "recharts";
import type { Trail } from "@/data/trails";
import { height } from "@/lib/format";
import { slopeAt, steepness, stretches } from "@/lib/slope";
import { pointAt } from "@/lib/track";

const SAMPLES = 180;
export const MARGIN = { top: 8, right: 8, bottom: 0, left: 0 } as const;
export const AXIS = 40;
const COLOURS = ["var(--gentle)", "var(--moderate)", "var(--steep)"] as const;
/** Steeper is also fuller, so the picture still reads in one colour. */
const TONES = [0.1, 0.24, 0.5] as const;

/** Round steps along an axis: at most five of them. */
function ticks(low: number, high: number, sizes: readonly number[]): number[] {
  const size = sizes.find((candidate) => (high - low) / candidate <= 4.5) ?? sizes[sizes.length - 1]!;
  const first = Math.ceil(low / size) * size;
  return Array.from({ length: Math.floor((high - first) / size) + 1 }, (_, i) => first + i * size);
}

/** The climb from the start to the end, coloured by how steep it is. */
export default function Chart({ trail, here, probe }: { trail: Trail; here: number | null; probe: number | null }) {
  const { track, checkpoints } = trail;
  const { rows, low, high, stops } = useMemo(() => {
    const rows = Array.from({ length: SAMPLES + 1 }, (_, i) => { const along = (track.length * i) / SAMPLES; return { along, ele: pointAt(track, along).ele }; });
    const heights = rows.map((row) => row.ele);
    const [low, high] = [Math.min(...heights), Math.max(...heights)];
    const room = Math.max(15, (high - low) * 0.06);
    const stops = stretches(track).flatMap(({ from, to, steepness: kind }) => [{ at: from / track.length, kind }, { at: to / track.length, kind }]);
    return { rows, low: low - room, high: high + room, stops };
  }, [track]);
  const gradient = (id: string, tone: (kind: 0 | 1 | 2) => number) => (
    <linearGradient id={id} x1="0" x2="1" y1="0" y2="0">
      {stops.map(({ at, kind }, i) => <stop key={i} offset={at} stopColor={COLOURS[kind]} stopOpacity={tone(kind)} />)}
    </linearGradient>
  );
  const probed = probe === null ? null : pointAt(track, probe);
  return (
    <ResponsiveContainer width="100%" height="100%">
      <AreaChart data={rows} margin={MARGIN} accessibilityLayer={false}>
        <defs>{gradient("slope-line", () => 1)}{gradient("slope-fill", (kind) => TONES[kind])}</defs>
        <XAxis dataKey="along" type="number" domain={[0, track.length]} ticks={ticks(0, track.length, [200, 500, 1_000, 2_000, 5_000, 10_000, 20_000, 50_000, 100_000])} tickFormatter={(metres: number) => (metres === 0 ? "0" : `${metres / 1_000} km`)} height={20} tickLine={false} axisLine={{ stroke: "var(--line-strong)" }} tick={{ fill: "var(--muted)", fontSize: 11, fontFamily: "var(--font-mono)" }} interval={0} />
        <YAxis dataKey="ele" type="number" domain={[low, high]} ticks={ticks(low, high, [20, 50, 100, 200, 250, 500, 1_000, 2_000])} tickFormatter={height} width={AXIS} tickLine={false} axisLine={false} tick={{ fill: "var(--muted)", fontSize: 11, fontFamily: "var(--font-mono)" }} interval={0} />
        <Area dataKey="ele" type="linear" baseValue={low} stroke="url(#slope-line)" strokeWidth={2.5} fill="url(#slope-fill)" fillOpacity={1} isAnimationActive={false} dot={false} activeDot={false} />
        {checkpoints.slice(1, -1).map(({ name, along }) => <ReferenceDot key={`${name}-${along}`} x={along} y={pointAt(track, along).ele} r={2.6} fill="var(--canvas)" stroke="var(--ink)" strokeWidth={1.6} />)}
        {here === null ? null : <ReferenceLine x={here} stroke="var(--ink)" strokeWidth={1.5} />}
        {here === null ? null : <ReferenceDot x={here} y={pointAt(track, here).ele} r={5} fill="var(--ink)" stroke="var(--canvas)" strokeWidth={2} />}
        {probe === null || !probed ? null : <ReferenceLine x={probe} stroke="var(--ink)" strokeWidth={1.5} strokeDasharray="3 3" />}
        {probe === null || !probed ? null : <ReferenceDot x={probe} y={probed.ele} r={5.5} fill={COLOURS[steepness(slopeAt(track, probe))]} stroke="var(--ink)" strokeWidth={2} />}
      </AreaChart>
    </ResponsiveContainer>
  );
}
