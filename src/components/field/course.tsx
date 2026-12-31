"use client";

import { useMotionValueEvent, useSpring } from "framer-motion";
import { Navigation2 } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { useNavigation } from "@/hooks/use-navigation";
import { heading, height, lengthText } from "@/lib/format";
import { SPRING } from "@/lib/utils";
import { useField } from "@/stores/field";
import { Controls } from "./controls";
import { Readout } from "./readouts";

/** A needle with weight: it swings to a direction the short way round, so from 350° to 10° it goes 20° and not 340°. */
function Swing({ to, children }: { to: number; children: ReactNode }) {
  const group = useRef<SVGGElement>(null);
  const goal = useRef(to);
  const angle = useSpring(to, SPRING);
  useEffect(() => {
    goal.current += ((((to - goal.current) % 360) + 540) % 360) - 180;
    angle.set(goal.current);
  }, [to, angle]);
  useMotionValueEvent(angle, "change", (degrees) => group.current?.setAttribute("transform", `rotate(${degrees.toFixed(2)})`));
  return <g ref={group} transform={`rotate(${to})`}>{children}</g>;
}

const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);

export function Course() {
  const { trail, fix, ground, next, along, where } = useNavigation();
  const source = useField((state) => state.source);
  const course = fix?.heading ?? null;
  return (
    <>
      <div className="mx-auto max-w-[400px]">
        <svg viewBox="-110 -110 220 220" role="img" aria-label={course === null ? "No direction yet" : `Direction of travel ${heading(course)}`} className="w-full">
          <path d="M0-109 6-97H-6Z" fill="var(--orange)" />
          <Swing to={-(course ?? 0)}>
            {TICKS.map((tick) => <path key={tick} d={`M0-94V${tick % 30 ? -88 : -81}`} transform={`rotate(${tick})`} stroke="var(--ink)" strokeOpacity={tick % 30 ? 0.4 : 1} strokeWidth={tick % 30 ? 1 : 2} />)}
            {(["N", "E", "S", "W"] as const).map((letter, i) => <text key={letter} transform={`rotate(${i * 90}) translate(0 -62)`} textAnchor="middle" className="font-mono text-[17px] font-extrabold" fill={letter === "N" ? "var(--orange-ink)" : "var(--ink)"}>{letter}</text>)}
            {fix ? <Swing to={next.bearing}><path d="M0-107 7-92 0-96-7-92Z" fill="var(--cyan)" /></Swing> : null}
          </Swing>
          <text y="8" textAnchor="middle" className="readout text-[39px] font-extrabold" fill="var(--ink)">{course === null ? "–––" : String(Math.round(course) % 360).padStart(3, "0")}°</text>
          <text y="27" textAnchor="middle" className="font-sans text-[10.5px] font-semibold" fill="var(--muted)">{course === null ? "walk a few steps" : "direction of travel"}</text>
        </svg>
      </div>
      {source === "simulator" ? <p className="mx-auto w-fit rounded-lg bg-ink px-2.5 py-1 text-[12.5px] font-bold text-on-accent">Simulated position</p> : null}
      <section aria-label="Next checkpoint" className="rounded-2xl border border-line bg-panel p-5">
        <p className="flex items-center gap-2 text-[17px] font-bold"><Navigation2 className="size-5 text-cyan" fill="currentColor" aria-hidden="true" />{next.name}</p>
        <dl className="mt-4 grid grid-cols-3 gap-3">
          <Readout label="Bearing" value={fix ? heading(next.bearing) : "–––°"} />
          <Readout label={where === "far" ? "Straight line" : "On the trail"} value={lengthText(next.distance)} />
          <Readout label="Height now" value={ground === null ? "––––" : height(ground)} unit="m" />
        </dl>
        {fix && where !== "far" ? <p className="mt-4 text-[13.5px] text-muted">{lengthText(along)} from {trail.checkpoints[0]!.name}</p> : null}
      </section>
      <Controls />
    </>
  );
}
