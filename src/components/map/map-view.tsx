"use client";

import { Layers, LoaderCircle } from "lucide-react";
import dynamic from "next/dynamic";
import { Component, useState, useSyncExternalStore, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import type { Navigation } from "@/hooks/use-navigation";
import type { Grid } from "@/lib/grid";
import { cn } from "@/lib/utils";
import { useTiles } from "@/stores/tiles";
import { useView } from "@/stores/view";
import { TerrainMap } from "../field/terrain-map";

const TopoMap = dynamic(() => import("./topo-map"), { ssr: false, loading: () => <p role="status" className="absolute inset-0 grid place-items-center text-muted"><LoaderCircle className="size-6 animate-spin" aria-hidden="true" /><span className="sr-only">Opening the map</span></p> });

let able: boolean | null = null;
/** The map needs WebGL 2. Old phones and some locked-down browsers don't have it. */
function canDraw(): boolean {
  if (able === null) {
    const context = document.createElement("canvas").getContext("webgl2");
    able = context !== null;
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return able;
}

/** Catches a map that fails while it starts, so that the simple one can take its place. */
class Guard extends Component<{ children: ReactNode; onBroken: () => void }, { broken: boolean }> {
  override state = { broken: false };
  static getDerivedStateFromError() {
    return { broken: true };
  }
  override componentDidCatch() {
    this.props.onBroken();
  }
  override render() {
    return this.state.broken ? null : this.props.children;
  }
}

const link = "underline decoration-line-strong underline-offset-2";

/** The map, and a simpler drawing of the same trail for phones that can't show it. */
export function MapView({ grid, navigation }: { grid: Grid | undefined; navigation: Navigation }) {
  const [broken, setBroken] = useState(false);
  const drawable = useSyncExternalStore(() => () => undefined, canDraw, () => true);
  const { shown, setShown } = useTiles();
  const span = useView((state) => state.span);
  const simple = broken || !drawable;
  if (simple) return <TerrainMap grid={grid} navigation={navigation} span={span === "area" ? "area" : "trail"} className="absolute inset-0" />;
  return (
    <>
      <Guard onBroken={() => setBroken(true)}><TopoMap grid={grid} navigation={navigation} className="absolute inset-0" onBroken={() => setBroken(true)} /></Guard>
      <Button size="icon" aria-pressed={shown} aria-label="Detailed map" title="Detailed map" onClick={() => setShown(!shown)} className={cn("absolute top-[60px] right-3", shown && "border-ink bg-ink text-on-accent hover:bg-ink")}><Layers /></Button>
      <p className={cn("absolute right-0 bottom-0 max-w-[72%] rounded-tl-lg bg-canvas/80 px-2 py-1 text-right text-[10px] leading-snug", shown ? "text-muted" : "text-faint")}>
        {shown ? <>Map data: © <a className={link} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>, SRTM. Map style: © <a className={link} href="https://opentopomap.org" target="_blank" rel="noreferrer">OpenTopoMap</a> (<a className={link} href="https://creativecommons.org/licenses/by-sa/3.0/" target="_blank" rel="noreferrer">CC-BY-SA</a>)</> : <>© <a className={link} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap</a>, Terrain Tiles</>}
      </p>
      {grid || shown || !navigation.trail.packId ? null : <p className="pointer-events-none absolute inset-x-3 bottom-12 mx-auto w-fit rounded-lg bg-canvas/85 px-3 py-1.5 text-center text-[13px] font-semibold text-muted">Trail only. Save this pack to see the relief.</p>}
    </>
  );
}

