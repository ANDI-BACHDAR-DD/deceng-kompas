"use client";

import { Copy, LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { decimal, height } from "@/lib/format";
import { useNavigation } from "@/hooks/use-navigation";
import { useField } from "@/stores/field";
import { useUi } from "@/stores/ui";
import { PROBLEMS } from "./controls";

/** The real position, in a form that can be read out over the phone. A simulated one is refused here. */
export function PositionCard() {
  const { source, fix, problem, startGps } = useField();
  const { ground } = useNavigation();
  const say = useUi((state) => state.say);
  if (source === "simulator") return (
    <section aria-label="Your position" className="rounded-2xl border border-orange p-5">
      <p className="text-[17px] font-bold">The simulator is on</p>
      <p className="mt-1 text-[14.5px] leading-relaxed text-muted">Its position is not where you are, so it is not shown here.</p>
      <Button variant="cyan" className="mt-4 w-full" onClick={startGps}><LocateFixed />Use my real position</Button>
    </section>
  );
  if (!fix) return (
    <section aria-label="Your position" className="rounded-2xl border border-line bg-panel p-5">
      <p className="text-[17px] font-bold">{source === "gps" ? "Looking for satellites" : "Your position"}</p>
      <p role="status" className="mt-1 text-[14.5px] leading-relaxed text-muted">{problem ? PROBLEMS[problem] : source === "gps" ? "Stay under open sky. This can take a minute without a signal." : "Rescuers need it first. GPS works without a phone signal."}</p>
      {source === "gps" ? null : <Button variant="cyan" className="mt-4 w-full" onClick={startGps}><LocateFixed />Get my position</Button>}
    </section>
  );
  const { lat, lon } = decimal(fix.lat, fix.lon);
  async function copy() {
    try {
      await navigator.clipboard.writeText(`${fix!.lat.toFixed(5)}, ${fix!.lon.toFixed(5)}`);
      say("Position copied");
    } catch {
      say("Copying was refused. Write it down instead");
    }
  }
  return (
    <section aria-label="Your position" className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex items-center justify-between gap-3"><p className="text-[14px] font-bold text-muted">Your position, within {Math.round(fix.accuracy)} m</p><Button size="icon" aria-label="Copy position" onClick={() => void copy()}><Copy /></Button></div>
      <p className="readout mt-2 text-[29px] leading-[1.2] font-bold min-[400px]:text-[34px]">{lat}<br />{lon}</p>
      {ground === null ? null : <p className="readout mt-2 text-[17px] font-semibold text-muted">{height(ground)} mdpl</p>}
    </section>
  );
}
