"use client";

import { FileUp, LoaderCircle, Map, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useRef } from "react";
import { Button } from "@/components/ui/button";
import type { Trail } from "@/data/trails";
import { duration, height, lengthText } from "@/lib/format";
import { ahead } from "@/lib/track";
import { cn } from "@/lib/utils";
import { useField } from "@/stores/field";
import { useRoutes } from "@/stores/routes";
import { useSettings } from "@/stores/settings";
import { TileSaver } from "./tile-saver";

function OwnCard({ trail }: { trail: Trail }) {
  const router = useRouter();
  const current = useSettings((state) => state.routeId === trail.id);
  const whole = ahead(trail.track, 0);
  function openMap() {
    if (useField.getState().source === "simulator") useField.getState().stop();
    useSettings.getState().setRoute(trail.id);
    router.push("/");
  }
  return (
    <li className={cn("rounded-2xl border bg-panel p-5", current ? "border-ink" : "border-line")}>
      <h3 className="text-[19px] leading-tight font-extrabold [overflow-wrap:anywhere]">{trail.mountain}</h3>
      <p className="readout mt-1.5 text-[14px] text-muted">{lengthText(trail.track.length)}, {trail.heights ? `climb ${height(whole.climb)} m` : "no heights"}, {duration(whole.seconds)}</p>
      {trail.note ? <p className="mt-2 text-[13.5px] leading-relaxed text-muted">{trail.note}.</p> : null}
      <TileSaver trail={trail} className="mt-4 border-t border-line pt-4" />
      <div className="mt-4 flex gap-2"><Button size="sm" variant={current ? "ink" : "outline"} className="flex-1" onClick={openMap}><Map />{current ? "On the map now" : "Open on the map"}</Button><Button size="icon" variant="ghost" aria-label={`Remove ${trail.mountain}`} onClick={() => void useRoutes.getState().remove(trail)}><Trash2 /></Button></div>
    </li>
  );
}

/** Trails that people bring along. The file is read here and goes nowhere. */
export function OwnTrails() {
  const router = useRouter();
  const input = useRef<HTMLInputElement>(null);
  const { own, busy, open } = useRoutes();
  return (
    <section aria-labelledby="own" className="lg:col-span-3">
      <div className="flex flex-wrap items-center justify-between gap-x-6 gap-y-3 rounded-2xl border border-dashed border-line-strong p-5">
        <div className="min-w-0 flex-[1_1_260px]"><h2 id="own" className="text-[20px] font-extrabold">Your own trail</h2><p className="mt-1 max-w-[62ch] text-[14px] leading-relaxed text-muted">Open a GPX file from Wikiloc, Strava, Garmin or a friend, or drop it on this page. It is read on this phone and sent nowhere.</p></div>
        <Button variant="cyan" size="sm" disabled={busy} onClick={() => input.current?.click()}>{busy ? <LoaderCircle className="animate-spin" /> : <FileUp />}Open GPX file</Button>
        <input ref={input} type="file" accept=".gpx,application/gpx+xml,application/xml,text/xml,application/octet-stream" className="sr-only" tabIndex={-1} aria-label="GPX file" onChange={(event) => { const file = event.target.files?.[0]; event.target.value = ""; if (file) void open(file).then((done) => { if (done) router.push("/"); }); }} />
      </div>
      {own.length ? <ul className="mt-4 grid gap-4 md:grid-cols-2 lg:grid-cols-3">{own.map((trail) => <OwnCard key={trail.id} trail={trail} />)}</ul> : null}
    </section>
  );
}
