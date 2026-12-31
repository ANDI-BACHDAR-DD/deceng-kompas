"use client";

import { useState } from "react";
import Link from "next/link";
import { Segmented } from "@/components/ui/segmented";
import { useNavigation } from "@/hooks/use-navigation";
import { useField } from "@/stores/field";
import { usePacks } from "@/stores/packs";
import { useSettings } from "@/stores/settings";
import { AccessNote } from "./access-note";
import { Controls } from "./controls";
import { OffTrail } from "./off-trail";
import { Profile } from "./profile";
import { Readouts } from "./readouts";
import { TerrainMap, type Span } from "./terrain-map";

export function Cockpit() {
  const [span, setSpan] = useState<Span>("trail");
  const packId = useSettings((state) => state.packId);
  const grid = usePacks((state) => state.grids[packId]);
  const simulated = useField((state) => state.source === "simulator");
  const navigation = useNavigation();
  return (
    <main id="content" className="flex min-h-[calc(100dvh-56px-env(safe-area-inset-top))] flex-col pb-[calc(68px+env(safe-area-inset-bottom))] lg:grid lg:h-[calc(100dvh-64px)] lg:min-h-0 lg:grid-cols-[1fr_420px] lg:pb-0">
      <h1 className="sr-only">{navigation.pack.mountain}, {navigation.pack.route}</h1>
      <div className="relative min-h-[236px] flex-1 overflow-hidden border-y border-line lg:h-full lg:min-h-0 lg:border-b-0">
        <TerrainMap grid={grid} navigation={navigation} span={span} className="absolute inset-0" />
        <div className="absolute inset-x-3 top-3 flex items-start justify-between gap-2">
          <Link href="/packs" className="min-w-0 rounded-xl"><AccessNote pack={navigation.pack} brief /></Link>
          <Segmented label="Map shows" value={span} onChange={setSpan} className="shrink-0" options={[{ value: "trail", label: "Trail" }, { value: "area", label: navigation.pack.hazard ? "7 km" : "Area", name: navigation.pack.hazard ? "Hazard distances" : "Whole area" }]} />
        </div>
        {simulated ? <p className="absolute bottom-12 left-3 rounded-lg bg-ink px-2.5 py-1 text-[12px] font-bold text-on-accent">Simulated position</p> : null}
      </div>
      {/* Below the map on a phone, so that it never hides the place where the person stands. */}
      <div className="px-3 lg:absolute lg:top-32 lg:left-3 lg:z-10 lg:w-[400px] lg:p-0"><OffTrail navigation={navigation} /></div>
      <div className="space-y-3 px-4 py-3 lg:space-y-5 lg:overflow-y-auto lg:border-l lg:border-line lg:px-6 lg:pt-6 lg:pb-32">
        <Readouts navigation={navigation} />
        <Profile navigation={navigation} />
        <Controls />
        <AccessNote pack={navigation.pack} className="hidden border-t border-line pt-5 lg:block" />
      </div>
    </main>
  );
}
