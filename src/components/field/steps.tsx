"use client";

import { Flag, Footprints, Sun, Undo2, X } from "lucide-react";
import { motion } from "framer-motion";
import { Swing } from "./course";
import { useEffect, useRef } from "react";
import { Button } from "@/components/ui/button";
import { useCompassSensor, useHeading } from "@/hooks/use-heading";
import { useGuidance } from "@/hooks/use-guidance";
import { useCanStayAwake } from "@/hooks/use-wake-lock";
import { advice, between } from "@/lib/compass";
import { distance, wind } from "@/lib/geo";
import { duration, lengthText } from "@/lib/format";
import { cn, SPRING } from "@/lib/utils";
import { useCompass } from "@/stores/compass";
import { useField } from "@/stores/field";
import { useSteps } from "@/stores/steps";

/** The arrow. With a live compass it turns with the phone, so it points at the real path. Without one, north is up. */
function Arrow({ bearing }: { bearing: number }) {
  useCompassSensor();
  const now = useHeading();
  const live = now?.from === "sensor" ? now.value : 0;
  return (
    <svg viewBox="-50 -50 100 100" aria-hidden="true" className="size-[92px] shrink-0">
      <circle r="49" fill="var(--on-accent)" />
      <Swing to={-live}>
        <text y="-35" textAnchor="middle" className="font-sans text-[11px] font-extrabold" fill="var(--ink)">N</text>
        <Swing to={bearing}><path d="M0-31 20-7H7V31H-7V-7H-20Z" fill="var(--ink)" /></Swing>
      </Swing>
    </svg>
  );
}

function Advice({ bearing }: { bearing: number }) {
  const now = useHeading();
  const ask = useCompass((state) => state.state === "ask");
  if (ask) return <button type="button" className="mt-1.5 h-9 rounded-lg border-2 border-on-accent px-2.5 text-[13.5px] font-bold" onClick={() => void useCompass.getState().start()}>Turn the arrow with me</button>;
  return <p className="mt-1.5 text-[16px] leading-tight font-extrabold">{now === null ? "Walk a few steps, then compare" : advice(between(now.value, bearing))}</p>;
}

/** The way back: one arrow, one number, and a warning where the steps are missing. */
export function BackGuide() {
  const guidance = useGuidance();
  const arrived = useSteps((state) => state.arrived);
  const stopBack = useSteps((state) => state.stopBack);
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
        <Arrow bearing={bearing} />
        <div className="min-w-0 flex-1">
          <p className="readout text-[33px] leading-none font-extrabold min-[400px]:text-[38px]">{String(Math.round(bearing) % 360).padStart(3, "0")}° {wind(bearing)}</p>
          <Advice bearing={bearing} />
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
