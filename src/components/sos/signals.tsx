"use client";

import { Flashlight, Volume2 } from "lucide-react";
import { useEffect, useRef } from "react";
import { Segmented } from "@/components/ui/segmented";
import { roundLength, SOS, SOS_LENGTH, WHISTLE } from "@/lib/morse";
import { cn } from "@/lib/utils";
import { useSignal } from "@/stores/signal";

/** The nine signs, and a line that runs over them in time with the sound. */
function Trace() {
  const since = useSignal((state) => state.since);
  const pace = useSignal((state) => state.pace);
  const line = useRef<HTMLSpanElement>(null);
  const bars = useRef<(HTMLSpanElement | null)[]>([]);
  useEffect(() => {
    if (since === null) return;
    let frame = 0;
    const all = bars.current;
    const run = line.current;
    const draw = () => {
      const t = ((performance.now() - since) / 1_000) % roundLength(pace);
      if (run) run.style.transform = `scaleX(${Math.min(1, t / SOS_LENGTH)})`;
      SOS.forEach(({ from, to }, i) => { const bar = all[i]; if (bar) bar.style.transform = `scaleY(${t >= from && t < to ? 1 : 0.42})`; });
      frame = requestAnimationFrame(draw);
    };
    frame = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(frame);
      all.forEach((bar) => { if (bar) bar.style.transform = "scaleY(0.42)"; });
      if (run) run.style.transform = "scaleX(0)";
    };
  }, [since, pace]);
  return (
    <div aria-hidden="true">
      <div className="relative h-14">
        {SOS.map(({ from, to }, i) => <span key={from} ref={(element) => { bars.current[i] = element; }} className="absolute inset-y-0 origin-center rounded-[4px] bg-orange" style={{ left: `${(from / SOS_LENGTH) * 100}%`, width: `${((to - from) / SOS_LENGTH) * 100}%`, transform: "scaleY(0.42)" }} />)}
      </div>
      <span className="mt-2 block h-0.5 bg-line"><span ref={line} className="block h-full origin-left bg-ink" style={{ transform: "scaleX(0)" }} /></span>
    </div>
  );
}

function Tile({ on, label, detail, onClick, children }: { on: boolean; label: string; detail: string; onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" aria-pressed={on} onClick={onClick} className={cn("flex min-h-24 flex-col items-center justify-center gap-1 rounded-2xl border px-3 py-3 text-center transition-[background-color,scale] active:scale-[0.98] [&_svg]:size-8", on ? "border-orange bg-orange text-on-accent" : "border-line-strong bg-panel text-ink hover:bg-raised")}>
      {children}
      <span className="text-[17px] leading-tight font-extrabold">{label}</span>
      <span className={cn("text-[12.5px] leading-tight font-semibold", !on && "text-muted")}>{detail}</span>
    </button>
  );
}

/** Two ways to be found without a signal. Both give SOS in Morse, in the same rhythm. */
export function Signals() {
  const { sound, light, pace, colour, problem, toggleSound, toggleLight, showScreen, setPace, setColour } = useSignal();
  const running = sound || light !== null;
  return (
    <section aria-label="Signals" className="space-y-3">
      <div className="grid grid-cols-2 gap-3">
        <Tile on={sound} label={sound ? "Stop whistle" : "Whistle"} detail={sound ? "SOS is sounding" : "SOS as sound"} onClick={() => void toggleSound()}><Volume2 aria-hidden="true" /></Tile>
        <Tile on={light !== null} label={light ? "Stop light" : "Light"} detail={light === "torch" ? "The lamp is flashing" : light === "screen" ? "The screen is flashing" : "SOS as light"} onClick={() => void toggleLight()}><Flashlight aria-hidden="true" /></Tile>
      </div>
      <div className="rounded-2xl border border-line bg-panel p-5">
        <Trace />
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <Segmented label="Rhythm" value={pace} onChange={setPace} options={[{ value: "steady", label: "Without rest" }, { value: "listen", label: "Rest and listen" }]} />
          <Segmented label="Colour of the screen" value={colour} onChange={setColour} options={[{ value: "white", label: "White" }, { value: "orange", label: "Orange" }]} />
        </div>
        {problem ? <p role="alert" className="mt-3 text-[13.5px] leading-snug text-orange-ink">{problem}</p> : null}
        {light === "torch" ? <button type="button" onClick={showScreen} className="mt-3 text-[14px] font-semibold underline decoration-line-strong underline-offset-4">Flash the screen instead</button> : null}
        <p className="mt-3 text-[13.5px] leading-relaxed text-muted">{running ? "Keep the app open. The screen stays on by itself." : pace === "listen" ? "One SOS every 30 seconds. It saves battery, and you can hear an answer." : `The whistle sounds at ${WHISTLE.toLocaleString("en-US")} Hz. Turn the volume all the way up and point the speaker away from your ears.`} A real whistle is louder and needs no battery, so use it first.</p>
        <p className="mt-2 text-[13.5px] leading-relaxed text-muted">For the lamp, the browser asks for the camera. No picture is taken. Phones without a lamp flash the screen.</p>
      </div>
    </section>
  );
}
