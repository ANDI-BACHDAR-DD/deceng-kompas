"use client";

import { Download, LoaderCircle, Map, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { AccessNote } from "@/components/field/access-note";
import { Button } from "@/components/ui/button";
import { PACKS, type PackId } from "@/data/packs";
import { TRAILS } from "@/data/trails";
import { bytes, duration, height, lengthText } from "@/lib/format";
import { ahead } from "@/lib/track";
import { cn } from "@/lib/utils";
import { useField } from "@/stores/field";
import { usePacks } from "@/stores/packs";
import { useSettings } from "@/stores/settings";
import { TileSaver } from "./tile-saver";

export function PackCard({ id }: { id: PackId }) {
  const router = useRouter();
  const pack = PACKS[id];
  const stored = usePacks((state) => state.packs[id]);
  const { save, remove } = usePacks.getState();
  const current = useSettings((state) => state.ready && !state.routeId && state.packId === id);
  const setPack = useSettings((state) => state.setPack);
  const whole = ahead(pack.track, 0);
  const have = stored.state === "saved" || stored.state === "old";
  function openMap() {
    if (useField.getState().source === "simulator") useField.getState().stop();
    setPack(id);
    router.push("/");
  }
  return (
    <article className={cn("rounded-2xl border bg-panel p-5", current ? "border-ink" : "border-line")}>
      <div className="flex items-start justify-between gap-4">
        <div><h3 className="text-[24px] leading-tight font-extrabold">{pack.mountain}</h3><p className="mt-0.5 text-[14px] text-muted">{pack.route}, {pack.region}</p></div>
        <p className="readout text-right text-[24px] leading-tight font-bold">{height(pack.summit)}<span className="block text-[12px] font-semibold tracking-normal text-muted">mdpl</span></p>
      </div>
      <AccessNote access={pack.access} className="mt-4 border-t border-line pt-4" />
      <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-line pt-4 text-[12px] font-semibold text-muted">
        {([["Trail", lengthText(pack.track.length)], ["Climb", `${height(whole.climb)} m`], ["Up, no breaks", duration(whole.seconds)]] as const).map(([label, value]) => <div key={label}><dt>{label}</dt><dd className="readout mt-0.5 text-[17px] font-bold text-ink">{value}</dd></div>)}
      </dl>
      {pack.note ? <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{pack.note}.</p> : null}
      <div className="mt-5 flex items-center gap-2">
        <Button variant={current ? "ink" : "outline"} size="sm" onClick={openMap} className="flex-1"><Map />{current ? "On the map now" : "Open on the map"}</Button>
        {have ? <Button size="icon" variant="ghost" aria-label={`Remove ${pack.mountain} from this phone`} onClick={() => void remove(id)}><Trash2 /></Button> : <Button size="sm" variant="cyan" disabled={stored.state === "saving" || stored.state === "checking"} onClick={() => void save(id)}>{stored.state === "saving" ? <LoaderCircle className="animate-spin" /> : <Download />}Save</Button>}
      </div>
      <p role="status" className={cn("mt-3 text-[13px] font-semibold", have ? "text-emerald" : stored.state === "failed" ? "text-orange-ink" : "text-muted")}>
        {have ? `On this phone, ${bytes(pack.terrain.bytes)}` : stored.state === "failed" ? stored.reason : stored.state === "saving" ? "Saving to this phone" : stored.state === "checking" ? "Looking on this phone" : `Not on this phone, ${bytes(pack.terrain.bytes)}`}
      </p>
      <TileSaver trail={TRAILS[id]} className="mt-4 border-t border-line pt-4" />
    </article>
  );
}
