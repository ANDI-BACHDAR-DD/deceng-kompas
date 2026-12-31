"use client";

import { AnimatePresence, motion } from "framer-motion";
import { Navigation2, TriangleAlert } from "lucide-react";
import { useEffect } from "react";
import { useGuidance } from "@/hooks/use-guidance";
import type { Navigation } from "@/hooks/use-navigation";
import { heading, lengthText } from "@/lib/format";
import { OFF_TRAIL } from "@/lib/track";
import { SPRING } from "@/lib/utils";

/** Says it once with a buzz, and stays on the screen until the trail is found again. */
export function OffTrail({ navigation }: { navigation: Navigation }) {
  const { fix, where, back } = navigation;
  const steps = useGuidance();
  // Somebody who goes back over the own steps has to stay on those, wherever the trail is.
  const lost = steps ? steps.off > Math.max(OFF_TRAIL, fix?.accuracy ?? 0) : where === "off";
  const off = steps ? steps.off : navigation.off;
  const to = steps ? steps.bearing : back;
  const what = steps ? "your steps" : "the trail";
  useEffect(() => {
    if (lost) navigator.vibrate?.([300, 100, 300]);
  }, [lost]);
  return (
    <div role="alert">
      <AnimatePresence>
        {lost && to !== null ? (
          <motion.div initial={{ y: -20, opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: -20, opacity: 0 }} transition={SPRING} className="mt-3 flex items-center gap-3 rounded-2xl bg-orange p-3 pr-4 text-on-accent">
            <TriangleAlert className="size-7 shrink-0" strokeWidth={2.2} aria-hidden="true" />
            <p className="min-w-0 flex-1 text-[15px] leading-tight font-bold">Off {what} by {lengthText(off)}<span className="block text-[13px] font-semibold">Stop. {steps ? "They are" : "The trail is"} at {heading(to)}</span></p>
            <Navigation2 className="size-8 shrink-0" fill="currentColor" style={{ rotate: `${to}deg` }} aria-hidden="true" />
          </motion.div>
        ) : null}
      </AnimatePresence>
    </div>
  );
}
