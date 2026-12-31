"use client";

import { Crosshair, Footprints, LocateFixed, Pause, Play, RotateCcw, Route, Square, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { PACKS } from "@/data/packs";
import { useField, type GpsProblem } from "@/stores/field";
import { useSettings } from "@/stores/settings";

export const PROBLEMS: Record<GpsProblem, string> = {
  denied: "This app may not see your position. Allow location for it in the settings of your browser, then try again.",
  unavailable: "No position yet. Step away from walls and trees, and give it a minute.",
  timeout: "Still looking for satellites. Under open sky it goes faster.",
  unsupported: "This browser can't read a position.",
};

/** Two sources of a position, and it is always clear which one is on. */
export function Controls() {
  const packId = useSettings((state) => state.packId);
  const { source, fix, problem, walker, playing, rate, startGps, stop, simulate, setPlaying, setRate, stray, comeBack } = useField();

  if (source === "simulator") {
    const arrived = !walker.stray && walker.along >= PACKS[packId].track.length;
    const strayed = walker.stray !== null && walker.stray.target > 0;
    return (
      <section aria-label="Simulator" className="rounded-2xl border border-dashed border-line-strong p-3">
        <div className="flex items-center justify-between gap-3">
          <p className="flex items-center gap-2 text-[14px] leading-tight font-bold"><Route className="size-[18px] shrink-0" aria-hidden="true" />Simulated walk</p>
          <Segmented label="Speed" value={String(rate)} onChange={(value) => setRate(value === "1" ? 1 : value === "60" ? 60 : 240)} options={[{ value: "1", label: "1×", name: "Real speed" }, { value: "60", label: "60×", name: "60 times faster" }, { value: "240", label: "240×", name: "240 times faster" }]} />
        </div>
        <div className="mt-3 grid grid-cols-[1fr_1.3fr_auto] gap-2">
          {arrived ? <Button size="sm" onClick={() => simulate(packId)}><RotateCcw />Again</Button> : <Button size="sm" variant="ink" onClick={() => setPlaying(!playing)}>{playing ? <Pause /> : <Play />}{playing ? "Pause" : "Walk"}</Button>}
          <Button size="sm" onClick={strayed ? comeBack : stray} className={strayed ? undefined : "text-orange-ink"}>{strayed ? "Back to the trail" : "Stray 65 m"}</Button>
          <Button size="icon" variant="ghost" aria-label="End the simulation" title="End the simulation" onClick={stop}><X /></Button>
        </div>
      </section>
    );
  }
  return (
    <section aria-label="Position">
      <div className="grid grid-cols-2 gap-2">
        {source === "gps" ? <Button onClick={stop} className="px-3"><Square />Stop GPS</Button> : <Button variant="cyan" onClick={startGps} className="px-3"><LocateFixed />Use my GPS</Button>}
        <Button onClick={() => simulate(packId)} className="px-3"><Footprints />Simulate</Button>
      </div>
      {problem ? <p role="alert" className="mt-2.5 text-[13.5px] leading-snug text-orange-ink">{PROBLEMS[problem]}</p> : source === "gps" ? <p role="status" className="mt-2.5 flex items-center gap-2 text-[13.5px] text-muted"><Crosshair className="size-4 shrink-0" aria-hidden="true" />{fix ? `Your position, within ${Math.round(fix.accuracy)} m` : "Looking for satellites"}</p> : null}
    </section>
  );
}
