"use client";

import type { ReactNode } from "react";
import type { Navigation } from "@/hooks/use-navigation";
import { duration, heading, height, length } from "@/lib/format";
import { cn } from "@/lib/utils";

export function Readout({ label, value, unit, className }: { label: string; value: ReactNode; unit?: string; className?: string }) {
  return (
    <div className={className}>
      <dt className="text-[12px] font-semibold text-muted">{label}</dt>
      <dd className="readout mt-0.5 text-[21px] leading-none font-bold whitespace-nowrap min-[400px]:text-[23px]">{value}{unit ? <span className="ml-1 text-[13px] font-semibold text-muted">{unit}</span> : null}</dd>
    </div>
  );
}

/** Height first and largest: it is the number that people on a mountain ask for. */
export function Readouts({ navigation }: { navigation: Navigation }) {
  const { trail, fix, ground, where, left, next } = navigation;
  const shown = ground ?? (fix || !trail.heights ? null : trail.track.points[0]!.ele);
  const togo = length(left.distance);
  const following = length(next.distance);
  const near = where === "on" || where === "off";
  return (
    <div>
      <div className="flex items-end justify-between gap-4">
        <div>
          <p className="text-[12px] font-semibold text-muted">{fix ? "Height" : `Height at ${trail.checkpoints[0]!.name}`}</p>
          <p className="readout -ml-1 text-[60px] leading-[0.95] font-extrabold min-[400px]:text-[68px]">{shown === null ? "––––" : height(shown)}<span className="ml-1.5 text-[17px] font-bold tracking-tight text-muted">mdpl</span></p>
        </div>
        <Readout label="Heading" value={fix?.heading == null ? "–––°" : heading(fix.heading)} className="pb-1.5 text-right" />
      </div>
      <dl className={cn("mt-2.5 grid grid-cols-3 gap-3 border-t border-line pt-2.5")}>
        <Readout label={near ? "To go" : "Whole trail"} value={togo.value} unit={togo.unit} />
        <Readout label={near ? "Climb left" : "Climb"} value={`${height(left.climb)}`} unit="m" />
        <Readout label={near ? "Time left" : "Walking time"} value={duration(left.seconds)} />
      </dl>
      {near ? <p className="mt-2 text-[13.5px] text-muted">Next: <strong className="font-bold text-ink">{next.name}</strong>, {following.value} {following.unit} on</p> : null}
      {where === "far" && fix ? <p className="mt-3 text-[13.5px] text-muted">You are {length(next.distance).value} {length(next.distance).unit} from this trail, so these numbers are for the whole route.</p> : null}
    </div>
  );
}
