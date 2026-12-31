"use client";

import { Download, Trash2, X } from "lucide-react";
import { useEffect, useMemo } from "react";
import { Button } from "@/components/ui/button";
import { useCanDraw } from "@/hooks/use-can-draw";
import type { Trail } from "@/data/trails";
import { bytes } from "@/lib/format";
import { CORRIDOR, corridor } from "@/lib/tiles";
import { cn } from "@/lib/utils";
import { useTiles } from "@/stores/tiles";

/** Rough size of one picture of a mountain. The real size stands there after the download. */
const TYPICAL = 38_000;

/** The detailed map along one trail: how much it is, how far the download got, and whether it is on the phone. */
export function TileSaver({ trail, className }: { trail: Trail; className?: string }) {
  const set = useTiles((state) => state.sets[trail.id]);
  const { check, save, cancel, remove } = useTiles.getState();
  const drawable = useCanDraw();
  const count = useMemo(() => corridor(trail.track).length, [trail]);
  useEffect(() => {
    void check(trail.id);
  }, [check, trail.id]);
  // Nobody should save megabytes that this browser can never show.
  if (!drawable && set?.state !== "saved") return <p className={cn("text-[13px] leading-snug text-muted", className)}>This browser has no WebGL 2, so it shows the simple map. The detailed one opens in a current Chrome, Edge, Firefox or Safari.</p>;
  const saved = set?.state === "saved";
  const saving = set?.state === "saving";
  return (
    <section aria-label={`Detailed map of ${trail.mountain}`} className={className}>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1 text-[14px] leading-tight">
          <p className="font-bold">Detailed map</p>
          <p role="status" className={cn("mt-0.5 text-[13px] leading-snug", saved ? "font-semibold text-emerald" : "text-muted")}>{saved ? `${bytes(set.bytes)} cached, offline ready` : saving ? `Saving picture ${Math.min(set.done + 1, set.total)} of ${set.total}` : `Paths, streams and names, ${CORRIDOR.metres} m to each side. About ${bytes(count * TYPICAL).replace(" ", "\u00a0")}`}</p>
        </div>
        {saved ? <Button size="icon" variant="ghost" aria-label={`Remove the detailed map of ${trail.mountain}`} onClick={() => void remove(trail)}><Trash2 /></Button> : saving ? <Button size="icon" variant="ghost" aria-label="Stop the download" onClick={() => cancel(trail.id)}><X /></Button> : <Button size="sm" disabled={!set || set.state === "checking"} onClick={() => void save(trail)}><Download />Download</Button>}
      </div>
      {saving ? <div role="progressbar" aria-label="Download" aria-valuemin={0} aria-valuemax={set.total} aria-valuenow={set.done} className="mt-2.5 h-1.5 overflow-hidden rounded-full bg-raised"><div className="h-full rounded-full bg-cyan transition-[width] duration-200" style={{ width: `${(set.done / set.total) * 100}%` }} /></div> : null}
      {set?.state === "failed" ? <p role="alert" className="mt-2 text-[13.5px] leading-snug text-orange-ink">{set.reason}</p> : null}
    </section>
  );
}
