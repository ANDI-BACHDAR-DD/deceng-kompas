"use client";

import { Flag, Footprints, MoveUp, Sun, Undo2, X } from "lucide-react";
import { motion } from "framer-motion";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useGuidance } from "@/hooks/use-guidance";
import { useCanStayAwake } from "@/hooks/use-wake-lock";
import { distance, wind } from "@/lib/geo";
import { duration, lengthText } from "@/lib/format";
import { cn, SPRING } from "@/lib/utils";
import { useField } from "@/stores/field";
import { useSteps } from "@/stores/steps";

/** What to do with the feet, as long as the phone knows which way they go. */
function turnFor(bearing: number, course: number | null): string {
  if (course === null) return "Walk a few steps, then compare";
  const turn = ((((bearing - course) % 360) + 540) % 360) - 180;
  if (Math.abs(turn) < 25) return "Straight on";
  if (Math.abs(turn) > 135) return "Turn around";
  return `${Math.abs(turn) < 60 ? "Bear" : "Turn"} ${turn > 0 ? "right" : "left"}`;
}

/** The way back: one arrow, one number, and a warning where the steps are missing. */
export function BackGuide() {
  const guidance = useGuidance();
  const arrived = useSteps((state) => state.arrived);
  const stopBack = useSteps((state) => state.stopBack);
  const course = useField((state) => state.fix?.heading ?? null);
  const box = useRef<HTMLElement>(null);
  const shown = guidance !== null;
  // The button is far down on a phone, and the arrow is above it.
  useEffect(() => {
    if (!shown) return;
    window.scrollTo(0, 0);
    box.current?.scrollIntoView({ block: "nearest" });
  }, [shown]);
  if (!guidance) return null;
  const { bearing, left, seconds, off, gap } = guidance;
  if (arrived) return (
    <section aria-label="Way back" role="status" className="flex items-center gap-4 rounded-2xl bg-ink p-4 text-on-accent">
      <Flag className="size-10 shrink-0" strokeWidth={2.4} aria-hidden="true" />
      <p className="flex-1 text-[19px] leading-tight font-extrabold">You are back where you set out</p>
      <button type="button" className="h-11 rounded-xl border-2 border-on-accent px-4 text-[14px] font-bold" onClick={stopBack}>Done</button>
    </section>
  );
  return (
    <section ref={box} aria-label="Way back" className="scroll-mt-20 scroll-mb-24 rounded-2xl bg-ink p-3.5 text-on-accent">
      <div className="flex items-center gap-3.5">
        <div className="relative grid size-[88px] shrink-0 place-items-center rounded-full bg-on-accent text-ink">
          <span aria-hidden="true" className="absolute top-0.5 text-[10px] font-extrabold">N</span>
          <MoveUp aria-hidden="true" className="size-[58px]" strokeWidth={3.2} style={{ rotate: `${bearing}deg` }} />
        </div>
        <div className="min-w-0 flex-1">
          <p className="readout text-[33px] leading-none font-extrabold min-[400px]:text-[38px]">{String(Math.round(bearing) % 360).padStart(3, "0")}° {wind(bearing)}</p>
          <p className="mt-1.5 text-[16px] leading-tight font-extrabold">{turnFor(bearing, course)}</p>
          <p className="mt-1 text-[13.5px] leading-tight font-semibold">{lengthText(left)} left, {duration(seconds).replaceAll(" ", "\u00a0")}</p>
        </div>
        <button type="button" aria-label="Stop going back" onClick={stopBack} className="grid size-11 shrink-0 place-items-center self-start rounded-xl"><X className="size-6" strokeWidth={2.6} aria-hidden="true" /></button>
      </div>
      {off > 15 || gap !== null ? <p role="status" className="mt-3 border-t-2 border-on-accent/25 pt-2.5 text-[13.5px] leading-snug font-bold">{gap === 0 ? "No steps were recorded here. The line ahead is a guess, so trust the ground more than the arrow." : gap !== null ? `In ${lengthText(gap)} some steps are missing, and the line is a guess.` : `You are ${lengthText(off)} beside your own steps.`}</p> : null}
    </section>
  );
}

/** The recorder of the steps, and the switch that turns them around. */
export function Steps() {
  const { source, fix, awake, setAwake } = useField();
  const { real, practice, way, safe, turnBack, forget } = useSteps();
  const canStayAwake = useCanStayAwake();
  const simulated = source === "simulator";
  const crumbs = simulated ? practice : real;
  if (way || (source === "off" && !crumbs.length)) return null;
  let walked = 0;
  let missing = 0;
  for (let i = 1; i < crumbs.length; i++) {
    const metres = distance(crumbs[i - 1]!, crumbs[i]!);
    if (crumbs[i]!.gap) missing += metres;
    else walked += metres;
  }
  return (
    <section aria-label="Your steps" className="border-t border-line pt-3 lg:pt-5">
      <div className="flex items-center gap-3">
        <Footprints className="size-5 shrink-0 text-muted" aria-hidden="true" />
        <p className="min-w-0 flex-1 text-[14px] leading-tight"><strong className="font-bold">{simulated ? "Simulated steps" : "Your steps"}</strong><span className="block text-[13px] text-muted">{crumbs.length > 1 ? `${lengthText(walked)}${missing > 60 ? `, and ${lengthText(missing)} without a record` : ""}` : source === "off" ? "One place" : "None yet"}</span></p>
        <Button size="sm" disabled={!fix || crumbs.length < 2} onClick={turnBack}><Undo2 />Backtrack to trailhead</Button>
      </div>
      {safe || simulated ? null : <p role="alert" className="mt-2.5 text-[13.5px] leading-snug text-orange-ink">These steps can&apos;t be written to the phone. Keep the app open.</p>}
      {source === "gps" ? (
        <div className="mt-3 flex items-center gap-3">
          <p className="flex-1 text-[13px] leading-snug text-muted">{awake ? "The screen stays on, so every step is recorded. This takes battery." : "With the screen off, the browser stops GPS and steps are missing."}</p>
          {canStayAwake ? (
            <button type="button" role="switch" aria-checked={awake} aria-label="Keep the screen on" onClick={() => setAwake(!awake)} className={cn("flex h-11 w-[74px] shrink-0 items-center rounded-full border border-line-strong p-1 transition-colors", awake ? "justify-end bg-ink" : "justify-start bg-panel")}>
              <motion.span layout transition={SPRING} className={cn("grid size-[34px] place-items-center rounded-full", awake ? "bg-on-accent text-ink" : "bg-raised text-muted")}><Sun className="size-[18px]" aria-hidden="true" /></motion.span>
            </button>
          ) : null}
        </div>
      ) : null}
      {source === "off" && real.length ? <p className="mt-2.5 text-[13px] leading-snug text-muted">Switch GPS on to go back over them. <button type="button" className="py-2 font-semibold text-ink underline decoration-line-strong underline-offset-4" onClick={() => void forget()}>Clear these steps</button></p> : null}
    </section>
  );
}
