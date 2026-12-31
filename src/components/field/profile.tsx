"use client";

import { X } from "lucide-react";
import dynamic from "next/dynamic";
import { useEffect, useRef, type KeyboardEvent, type PointerEvent } from "react";
import type { Navigation } from "@/hooks/use-navigation";
import { duration, height, lengthText } from "@/lib/format";
import { slopeAt, STEEP } from "@/lib/slope";
import { ahead, pointAt } from "@/lib/track";
import { useField } from "@/stores/field";
import { useSteps } from "@/stores/steps";
import { useView } from "@/stores/view";

const Chart = dynamic(() => import("./chart"), { ssr: false });
/** The plot begins right of the heights and ends before the margin, as chart.tsx draws it. */
const [LEFT, RIGHT] = [40, 8];

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

/** The climb from the start to the end. A finger on it asks how far, how high and how long to any place. */
export function Profile({ navigation }: { navigation: Navigation }) {
  const { trail, along, where, fix } = navigation;
  const { track } = trail;
  const { probe, setProbe } = useView();
  const simulated = useField((state) => state.source === "simulator");
  const plot = useRef<HTMLDivElement>(null);
  const here = where === "on" || where === "off" ? along : null;
  useEffect(() => () => setProbe(null), [trail, setProbe]);

  const placeOf = (event: PointerEvent) => {
    const box = plot.current!.getBoundingClientRect();
    return Math.min(track.length, Math.max(0, ((event.clientX - box.left - LEFT) / (box.width - LEFT - RIGHT)) * track.length));
  };
  function onKey(event: KeyboardEvent) {
    const from = probe?.along ?? here ?? 0;
    const small = Math.max(10, track.length / 100);
    const to = { ArrowRight: from + small, ArrowUp: from + small, ArrowLeft: from - small, ArrowDown: from - small, PageUp: from + small * 10, PageDown: from - small * 10, Home: 0, End: track.length }[event.key];
    if (event.key === "Escape") setProbe(null);
    if (to === undefined) return;
    event.preventDefault();
    setProbe({ along: Math.min(track.length, Math.max(0, to)), pinned: true });
  }

  const at = probe ? Math.min(track.length, probe.along) : null;
  const spot = at === null ? null : pointAt(track, at);
  const slope = at === null ? 0 : slopeAt(track, at);
  const from = here ?? 0;
  const way = at === null ? null : ahead(track, from, at);
  const grade = `${Math.round(Math.abs(slope) * 100)}% ${slope >= 0 ? "up" : "down"}`;
  const time = way ? duration(way.seconds) : "";
  return (
    <figure aria-label="Elevation profile">
      <div
        ref={plot}
        role="slider"
        tabIndex={0}
        aria-label="Place on the trail"
        aria-valuemin={0}
        aria-valuemax={Math.round(track.length)}
        aria-valuenow={Math.round(at ?? from)}
        aria-valuetext={spot && at !== null ? `${lengthText(at)} from the start, ${height(spot.ele)} metres high, ${grade}, ${time} away` : `Elevation over ${lengthText(track.length)}`}
        onKeyDown={onKey}
        onPointerDown={(event) => { event.currentTarget.setPointerCapture(event.pointerId); setProbe({ along: placeOf(event), pinned: true }); }}
        onPointerMove={(event) => {
          const held = event.currentTarget.hasPointerCapture(event.pointerId);
          if (held || (event.pointerType === "mouse" && !probe?.pinned)) setProbe({ along: placeOf(event), pinned: held });
        }}
        onPointerLeave={() => { if (probe && !probe.pinned) setProbe(null); }}
        className="h-[104px] cursor-crosshair touch-pan-y rounded-lg select-none lg:h-[176px]"
      >
        <Chart trail={trail} here={here} probe={at} />
      </div>
      <figcaption className="mt-1.5 min-h-[44px] text-[13px] text-muted">
        {spot && at !== null && way ? (
          <div className="flex items-center gap-2">
            <p className="min-w-0 flex-1 leading-snug">
              <span className="readout font-bold text-ink">{lengthText(at)}, {height(spot.ele)} mdpl</span>, {grade}
              <span className="block">{here === null ? "From the start" : at >= from ? "From you" : "Back from you"}: {lengthText(way.distance)}, climb {height(way.climb)} m, {time}{here !== null && fix && !simulated ? `, there at ${clock.format(fix.at + way.seconds * 1_000)}` : ""}</span>
            </p>
            {probe?.pinned && simulated ? <button type="button" className="h-11 shrink-0 rounded-xl border border-line-strong px-3 text-[13px] font-bold text-ink" onClick={() => { useField.getState().seek(at); useSteps.getState().practiceUpTo(track, at); setProbe(null); }}>Walk from here</button> : null}
            {probe?.pinned ? <button type="button" aria-label="Stop looking at this place" className="grid size-11 shrink-0 place-items-center rounded-xl text-muted" onClick={() => setProbe(null)}><X className="size-5" aria-hidden="true" /></button> : null}
          </div>
        ) : (
          <ul className="flex flex-wrap gap-x-4 gap-y-1 text-[12px]" aria-label="How steep">
            {([["bg-gentle", `Under ${STEEP[0]}%`], ["bg-moderate", `${STEEP[0]} to ${STEEP[1]}%`], ["bg-steep", `Over ${STEEP[1]}%`]] as const).map(([colour, label], i) => <li key={label} className="flex items-center gap-1.5"><span aria-hidden="true" className={`h-1 w-5 rounded-full ${colour}`} style={i === 2 ? { maskImage: "repeating-linear-gradient(90deg,#000 0 5px,transparent 5px 7px)" } : undefined} />{label}</li>)}
          </ul>
        )}
      </figcaption>
    </figure>
  );
}
