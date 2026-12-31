"use client";

import { Check, ChevronDown, HeartPulse, Phone, Square, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { TOPICS } from "@/data/first-aid";
import { beat, PRESSES, ROUND } from "@/lib/beat";
import { useUi } from "@/stores/ui";

/** Keeps the rhythm, because nobody counts well while pressing on a chest. */
function Beat() {
  const [count, setCount] = useState<number | null>(null);
  const stop = useRef<(() => void) | null>(null);
  const alive = useRef(true);
  useEffect(() => {
    alive.current = true;
    return () => { alive.current = false; stop.current?.(); };
  }, []);
  async function start() {
    setCount(0);
    try {
      const end = await beat(setCount);
      if (alive.current) stop.current = end;
      else end();
    } catch {
      setCount(null);
      useUi.getState().say("This browser can't play the beat");
    }
  }
  const end = () => { stop.current?.(); stop.current = null; setCount(null); };
  if (count === null) return <Button variant="orange" className="w-full" onClick={() => void start()}><HeartPulse aria-hidden="true" />Give me the beat, {PRESSES} a minute</Button>;
  const now = count === 0 ? 0 : ((count - 1) % ROUND) + 1;
  return (
    <div className="flex items-center gap-4 rounded-2xl border border-orange p-3">
      <span key={count} className="readout grid size-20 shrink-0 animate-[press_0.5s_ease-out] place-items-center rounded-full bg-orange text-[34px] font-extrabold text-on-accent" aria-hidden="true">{now}</span>
      <p className="flex-1 text-[14px] leading-snug font-semibold">Press on every click. The tone rises for the last five of {ROUND}.</p>
      <Button size="icon" className="size-13" aria-label="Stop the beat" onClick={end}><Square className="fill-current" /></Button>
    </div>
  );
}

/** One topic open at a time, so that nobody scrolls through the wrong one. */
export function FirstAid() {
  return (
    <>
      <p className="text-[14.5px] leading-relaxed text-muted">Make sure that you are safe yourself. Then help, and call as early as you can. This is a reminder for people who took a course, and no replacement for one or for a doctor.</p>
      <div className="grid grid-cols-2 gap-3">
        <Button asChild variant="orange"><a href="tel:115"><Phone aria-hidden="true" />115 rescue</a></Button>
        <Button asChild><a href="tel:119"><Phone aria-hidden="true" />119 ambulance</a></Button>
      </div>
      <div className="border-b border-line">
        {TOPICS.map((topic) => (
          <details key={topic.id} name="first-aid" className="group border-t border-line">
            <summary className="flex min-h-16 cursor-pointer list-none items-center justify-between gap-4 py-2 [&::-webkit-details-marker]:hidden"><h2 className="text-[19px] font-extrabold">{topic.title}</h2><ChevronDown className="size-6 shrink-0 text-muted transition-transform group-open:rotate-180" aria-hidden="true" /></summary>
            <div className="space-y-5 pt-1 pb-7">
              <p className="text-[15px] leading-relaxed text-muted">{topic.signs}</p>
              {topic.id === "cpr" ? <Beat /> : null}
              <ol className="space-y-3">
                {topic.steps.map((step, i) => <li key={step} className="grid grid-cols-[30px_1fr] text-[16px] leading-relaxed"><span className="readout font-bold text-muted" aria-hidden="true">{i + 1}</span>{step}</li>)}
              </ol>
              <ul className="space-y-2.5 rounded-2xl border border-orange p-4">
                {topic.never.map((never) => <li key={never} className="grid grid-cols-[30px_1fr] text-[15.5px] leading-relaxed font-semibold"><X className="mt-1 size-5 text-orange-ink" strokeWidth={2.8} aria-label="Not:" />{never}</li>)}
              </ul>
              <p className="text-[15px] leading-relaxed font-bold">{topic.urgent}</p>
              <p className="flex flex-wrap items-center gap-x-1.5 text-[13px] text-muted"><Check className="size-4" aria-hidden="true" />After {topic.sources.map(({ label, url }, i) => <span key={url}>{i ? "and " : ""}<a href={url} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-ink">{label}</a></span>)}</p>
            </div>
          </details>
        ))}
      </div>
    </>
  );
}
