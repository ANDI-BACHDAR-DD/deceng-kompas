"use client";

import Link from "next/link";
import { MapView } from "@/components/map/map-view";
import { GpxDrop } from "@/components/packs/gpx-drop";
import { TileSaver } from "@/components/packs/tile-saver";
import { Segmented } from "@/components/ui/segmented";
import { useCanDraw } from "@/hooks/use-can-draw";
import { useNavigation } from "@/hooks/use-navigation";
import { useField } from "@/stores/field";
import { usePacks } from "@/stores/packs";
import { useSteps } from "@/stores/steps";
import { useView, type Span } from "@/stores/view";
import { AccessNote } from "./access-note";
import { Controls } from "./controls";
import { OffTrail } from "./off-trail";
import { Profile } from "./profile";
import { Readouts } from "./readouts";
import { BackGuide, Steps } from "./steps";

export function Cockpit() {
  const navigation = useNavigation();
  const { trail, fix } = navigation;
  const grid = usePacks((state) => (trail.packId ? state.grids[trail.packId] : undefined));
  const simulated = useField((state) => state.source === "simulator");
  const back = useSteps((state) => state.way !== null);
  const { span, setSpan } = useView();
  const drawable = useCanDraw();
  const spans: { value: Span; label: string; name?: string }[] = [
    { value: "trail", label: "Trail", name: "Whole trail" },
    { value: "area", label: trail.hazard ? "7 km" : "Area", name: trail.hazard ? "Hazard distances" : "Whole area" },
    ...(fix && drawable ? [{ value: "me" as const, label: "Me", name: "Follow my position" }] : []),
  ];
  return (
    <main id="content" className="flex min-h-[calc(100dvh-56px-env(safe-area-inset-top))] flex-col pb-[calc(68px+env(safe-area-inset-bottom))] lg:grid lg:h-[calc(100dvh-64px)] lg:min-h-0 lg:grid-cols-[1fr_420px] lg:pb-0">
      <h1 className="sr-only">{trail.mountain}, {trail.route}</h1>
      <div className="relative min-h-[252px] flex-1 overflow-hidden border-y border-line lg:h-full lg:min-h-0 lg:border-b-0">
        <MapView grid={grid} navigation={navigation} />
        <div className="pointer-events-none absolute inset-x-3 top-3 flex items-start justify-between gap-2 *:pointer-events-auto">
          <Link href="/packs" className="min-w-0 rounded-xl"><AccessNote access={trail.access} brief /></Link>
          <Segmented label="Map shows" value={span} onChange={setSpan} className="shrink-0" options={spans} />
        </div>
        {simulated ? <p className="absolute bottom-12 left-3 rounded-lg bg-ink px-2.5 py-1 text-[12px] font-bold text-on-accent">Simulated position</p> : null}
      </div>
      {/* Below the map on a phone, so that it never hides the place where the person stands. */}
      <div className="px-3 lg:absolute lg:top-32 lg:left-3 lg:z-10 lg:w-[400px] lg:p-0"><OffTrail navigation={navigation} /></div>
      <div className="space-y-3 px-4 py-3 lg:space-y-5 lg:overflow-y-auto lg:border-l lg:border-line lg:px-6 lg:pt-6 lg:pb-32">
        <BackGuide />
        {back ? null : <Readouts navigation={navigation} />}
        <Profile navigation={navigation} />
        <Controls />
        <Steps />
        <TileSaver trail={trail} className="border-t border-line pt-3 lg:pt-5" />
        <AccessNote access={trail.access} className="hidden border-t border-line pt-5 lg:block" />
      </div>
      <GpxDrop />
    </main>
  );
}
