"use client";

import { Check, Minus, Plus } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { BAG, BAG_IDS, BAG_SOURCE, LITRES } from "@/data/bag";
import { cn } from "@/lib/utils";
import { useBag } from "@/stores/bag";

const date = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "long", year: "numeric" });

/** The bag that stands by the door. The ticks stay on the phone. */
export function Bag() {
  const { packed, people, at, toggle, setPeople, empty } = useBag();
  const [sure, setSure] = useState(false);
  const done = packed.length;
  return (
    <>
      <section aria-label="Progress" className="rounded-2xl border border-line bg-panel p-5">
        <div className="flex items-end justify-between gap-4">
          <p className="readout text-[46px] leading-none font-extrabold"><span data-testid="packed" className={done === BAG_IDS.length ? "text-emerald" : undefined}>{done}</span><span className="text-[22px] text-muted">/{BAG_IDS.length}</span></p>
          <div role="group" aria-label="People that the bag is for" className="flex items-center gap-1"><Button size="icon" aria-label="One person less" disabled={people <= 1} onClick={() => setPeople(people - 1)}><Minus /></Button><p className="min-w-20 text-center text-[14px] font-bold" aria-live="polite">{people} {people === 1 ? "person" : "people"}</p><Button size="icon" aria-label="One person more" disabled={people >= 20} onClick={() => setPeople(people + 1)}><Plus /></Button></div>
        </div>
        <div className="mt-4 h-2 overflow-hidden rounded-full bg-raised" aria-hidden="true"><div className="h-full origin-left bg-emerald transition-transform duration-300" style={{ transform: `scaleX(${done / BAG_IDS.length})` }} /></div>
        <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{at ? `Last change on ${date.format(at)}. ` : ""}Enough for three days, by the door, light enough to run with. Look at food, water, medicines and batteries twice a year.</p>
      </section>
      {BAG.map((group) => (
        <section key={group.title} aria-label={group.title} className="pt-3">
          <h2 className="text-[18px] font-extrabold">{group.title}</h2>
          <ul className="mt-2 divide-y divide-line border-y border-line">
            {group.items.map((item) => {
              const on = packed.includes(item.id);
              const detail = item.id === "water" ? `${people * LITRES} litres for ${people === 1 ? "one person" : `${people} people`}. What is too heavy stays by the car or the motorbike` : item.detail;
              return (
                <li key={item.id}>
                  <label className="flex min-h-16 cursor-pointer items-center gap-4 py-3">
                    <input type="checkbox" className="peer sr-only" checked={on} onChange={() => toggle(item.id)} />
                    <span className={cn("grid size-8 shrink-0 place-items-center rounded-lg border-2 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-ink", on ? "border-emerald bg-emerald text-on-accent" : "border-line-strong")}>{on ? <Check className="size-5" strokeWidth={3.2} aria-hidden="true" /> : null}</span>
                    <span className="min-w-0"><span className={cn("block text-[16px] leading-snug font-bold", on && "text-muted")}>{item.name}</span>{detail ? <span className="mt-0.5 block text-[13.5px] leading-snug text-muted">{detail}</span> : null}</span>
                  </label>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
      {done ? (sure ? <div className="flex gap-2"><Button variant="orange" className="flex-1" onClick={() => { empty(); setSure(false); }}>Yes, untick all {done}</Button><Button variant="ghost" onClick={() => setSure(false)}>Keep them</Button></div> : <Button variant="ghost" className="w-full" onClick={() => setSure(true)}>Start again</Button>) : null}
      <p className="text-[13.5px] leading-relaxed text-muted">The list follows <a href={BAG_SOURCE.url} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-ink">{BAG_SOURCE.label}</a>. The water is up to 3 litres a day to drink and cook with, after the Sphere standards. The last group is an addition for hikers.</p>
    </>
  );
}
