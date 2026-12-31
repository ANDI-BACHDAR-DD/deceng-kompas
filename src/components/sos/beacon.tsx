"use client";

import { useEffect, useRef } from "react";
import { usePathname } from "next/navigation";
import { useSignal } from "@/stores/signal";

/** The flashing screen, and a way to stop the signal from any page. */
export function Beacon() {
  const path = usePathname();
  const { sound, light, lit, colour, stop, toggleLight } = useSignal();
  const button = useRef<HTMLButtonElement>(null);
  const flashing = light === "screen";
  useEffect(() => {
    if (!flashing) return;
    button.current?.focus({ preventScroll: true });
    const close = (event: KeyboardEvent) => { if (event.key === "Escape") void toggleLight(); };
    window.addEventListener("keydown", close);
    return () => window.removeEventListener("keydown", close);
  }, [flashing, toggleLight]);
  if (flashing) {
    // Real white, in night vision too: this light is for others.
    const colours = lit ? { backgroundColor: colour === "white" ? "#ffffff" : "#ff5500" } : { backgroundColor: "#000000" };
    return (
      <div role="dialog" aria-modal="true" aria-label="The screen flashes SOS" className="fixed inset-0 z-[80] flex flex-col items-center justify-end gap-3 px-6 pb-[calc(28px+env(safe-area-inset-bottom))]" style={colours}>
        <p className="text-[14px] font-bold" style={{ color: lit ? "#000000" : "#8a8a8a" }}>Hold the screen towards them, at full brightness</p>
        <button ref={button} type="button" onClick={() => void toggleLight()} className="h-16 w-full max-w-[420px] rounded-2xl border-2 text-[18px] font-extrabold outline-none" style={{ backgroundColor: "#000000", borderColor: "#8a8a8a", color: "#ffffff" }}>Stop the light</button>
      </div>
    );
  }
  if ((!sound && !light) || path === "/sos") return null;
  return (
    <div role="status" className="fixed inset-x-3 bottom-[calc(80px+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-[460px] items-center gap-3 rounded-2xl bg-orange py-2 pr-2 pl-4 text-on-accent lg:bottom-28">
      <p className="flex-1 text-[15px] font-extrabold">SOS is {sound && light ? "sounding and flashing" : sound ? "sounding" : "flashing"}</p>
      <button type="button" onClick={stop} className="h-11 rounded-xl border-2 border-on-accent px-4 text-[14px] font-bold">Stop</button>
    </div>
  );
}
