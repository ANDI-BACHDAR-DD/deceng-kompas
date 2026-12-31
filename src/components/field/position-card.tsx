"use client";

import { Footprints, LocateFixed } from "lucide-react";
import { Button } from "@/components/ui/button";
import { usePlace } from "@/hooks/use-place";
import { useTrail } from "@/hooks/use-trail";
import { height } from "@/lib/format";
import { cn } from "@/lib/utils";
import { useField } from "@/stores/field";
import { PROBLEMS } from "./controls";
import { Coordinates } from "./coordinates";

const clock = new Intl.DateTimeFormat("en-GB", { hour: "2-digit", minute: "2-digit" });

/** The position, in forms that can be read out over the phone. Where help is called, a simulated one is refused. */
export function PositionCard({ strict = false }: { strict?: boolean }) {
  const { source, problem, startGps, simulate } = useField();
  const trail = useTrail();
  const place = usePlace();
  if (source === "simulator" && strict) return (
    <section aria-label="Your position" className="rounded-2xl border border-orange p-5">
      <p className="text-[17px] font-bold">The simulator is on</p>
      <p className="mt-1 text-[14.5px] leading-relaxed text-muted">Its position is not where you are, so it is not shown here.</p>
      <Button variant="cyan" className="mt-4 w-full" onClick={startGps}><LocateFixed />Use my real position</Button>
    </section>
  );
  const looking = source === "gps" && place?.kind !== "now";
  const old = place?.kind === "last";
  return (
    <section aria-label="Your position" className={cn("rounded-2xl border bg-panel p-5", old ? "border-orange" : "border-line")}>
      <p className={cn("text-[15px] font-bold", place && !old && "text-muted")}>
        {!place ? (looking ? "Looking for satellites" : "Your position") : place.kind === "simulated" ? "Simulated position" : old ? `Last recorded place, from ${clock.format(place.at)}` : `Your position, within ${Math.round(place.accuracy ?? 0)} m`}
      </p>
      {place ? <div className="mt-3"><Coordinates point={place} /></div> : null}
      {place && place.height !== null ? <p className="readout border-t border-line pt-3 text-[15px] font-semibold text-muted">{height(place.height)} mdpl</p> : null}
      {place && !old ? null : (
        <>
          <p role="status" className="mt-2 text-[14.5px] leading-relaxed text-muted">{problem ? PROBLEMS[problem] : looking ? "Stay under open sky. This can take a minute without a signal." : old ? "You may have walked on since. Get a new position if you can." : "Rescuers need it first. GPS works without a phone signal."}</p>
          {source === "gps" ? null : <div className="mt-4 flex flex-wrap gap-2"><Button variant="cyan" className="flex-1" onClick={startGps}><LocateFixed />Get my position</Button>{strict ? null : <Button onClick={() => simulate(trail)}><Footprints />Simulate</Button>}</div>}
        </>
      )}
    </section>
  );
}

