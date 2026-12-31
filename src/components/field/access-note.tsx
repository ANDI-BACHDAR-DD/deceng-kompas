"use client";

import { Ban, CircleCheck, CircleHelp } from "lucide-react";
import { useSyncExternalStore } from "react";
import { accessNow, type Access } from "@/data/packs";
import { day, daysSince } from "@/lib/format";
import { cn } from "@/lib/utils";

/** The time on this device, once an hour. The server has another clock, so it renders without one. */
const HOUR = 3_600_000;
export function useNow(): number | null {
  return useSyncExternalStore(
    (changed) => { const timer = setInterval(changed, HOUR); return () => clearInterval(timer); },
    () => Math.floor(Date.now() / HOUR) * HOUR,
    () => null,
  );
}

const UNKNOWN = { state: "ask", title: "Ask if it is open", detail: "This app knows nothing about this trail. Ask the park or the basecamp before you go." } as const;

/** Whether people may go there. It comes before everything else about a mountain, with the age of the information. */
export function AccessNote({ access: note, brief = false, className }: { access: Access | null; brief?: boolean; className?: string }) {
  const now = useNow();
  if (now === null) return <div className={cn(brief ? "h-9" : "h-24", className)} />;
  const access = note ? accessNow(note, now) : UNKNOWN;
  const age = note ? daysSince(note.checked, now) : 0;
  const Icon = access.state === "open" ? CircleCheck : access.state === "closed" ? Ban : CircleHelp;
  const tone = access.state === "open" ? "text-emerald" : "text-orange-ink";
  if (brief) return <p className={cn("inline-flex h-9 max-w-full items-center gap-2 rounded-xl bg-canvas/85 px-3 text-[13px] font-bold", tone, className)}><Icon className="size-4 shrink-0" strokeWidth={2.4} aria-hidden="true" /><span className="truncate">{access.title}</span></p>;
  return (
    <div className={className}>
      <p className={cn("flex items-center gap-2 text-[15px] font-bold", tone)}><Icon className="size-[18px] shrink-0" strokeWidth={2.4} aria-hidden="true" />{access.title}</p>
      <p className="mt-1 text-[14px] leading-relaxed text-ink/90">{access.detail}</p>
      {note ? <p className="mt-1.5 text-[12.5px] leading-relaxed text-muted">Checked {day(note.checked)}{age > 14 ? `, ${age} days ago. Ask again before you go.` : "."} <a href={note.source.url} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-ink">{note.source.label}</a></p> : null}
    </div>
  );
}
