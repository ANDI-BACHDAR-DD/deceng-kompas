"use client";

import { useMemo } from "react";
import { height, lengthText } from "@/lib/format";
import { pointAt } from "@/lib/track";
import type { Navigation } from "@/hooks/use-navigation";

const [WIDTH, HEIGHT] = [400, 92];

/** The climb from the start to the end, and where on it somebody stands. */
export function Profile({ navigation }: { navigation: Navigation }) {
  const { pack, along, where } = navigation;
  const { track } = pack;
  const { line, low, high } = useMemo(() => {
    const heights = track.points.map((p) => p.ele);
    const [low, high] = [Math.min(...heights), Math.max(...heights)];
    const line = track.points.map((p, i) => `${((track.at[i]! / track.length) * WIDTH).toFixed(1)} ${(HEIGHT - 4 - ((p.ele - low) / (high - low)) * (HEIGHT - 12)).toFixed(1)}`).join("L");
    return { line, low, high };
  }, [track]);
  const here = where === "on" || where === "off" ? along : null;
  const x = here === null ? 0 : (here / track.length) * WIDTH;
  const y = here === null ? 0 : HEIGHT - 4 - ((pointAt(track, here).ele - low) / (high - low)) * (HEIGHT - 12);
  return (
    <figure>
      <div className="relative">
        <svg viewBox={`0 0 ${WIDTH} ${HEIGHT}`} preserveAspectRatio="none" className="block h-[58px] w-full lg:h-[110px] overflow-visible" role="img" aria-label={`Elevation from ${height(low)} to ${height(high)} metres over ${lengthText(track.length)}`}>
          <path d={`M0 ${HEIGHT}L${line}L${WIDTH} ${HEIGHT}Z`} fill="var(--cyan)" fillOpacity=".09" />
          {here === null ? null : <svg width={x} height={HEIGHT}><path d={`M0 ${HEIGHT}L${line}L${WIDTH} ${HEIGHT}Z`} fill="var(--cyan)" fillOpacity=".22" /></svg>}
          <path d={`M${line}`} fill="none" stroke="var(--cyan)" strokeWidth="2" vectorEffect="non-scaling-stroke" strokeLinejoin="round" />
          {here === null ? null : <path d={`M${x} 0V${HEIGHT}`} stroke="var(--ink)" strokeWidth="1.5" vectorEffect="non-scaling-stroke" />}
        </svg>
        {here === null ? null : <span className="absolute size-3 -translate-1/2 rounded-full border-2 border-canvas bg-ink" style={{ left: `${(x / WIDTH) * 100}%`, top: `${(y / HEIGHT) * 100}%` }} />}
      </div>
      <figcaption className="readout mt-1 flex justify-between border-t border-line pt-1 text-[12px] text-muted">
        <span>{height(track.points[0]!.ele)} mdpl</span>
        <span>{lengthText(track.length)}</span>
        <span>{height(track.points[track.points.length - 1]!.ele)} mdpl</span>
      </figcaption>
    </figure>
  );
}
