import { useMemo } from "react";
import type { Point } from "@/lib/geo";
import { useField } from "@/stores/field";
import { useSteps } from "@/stores/steps";
import { useNavigation } from "./use-navigation";

export type Place = Point & { accuracy: number | null; at: number; height: number | null; kind: "now" | "last" | "simulated" };

/** The best known position: the one from GPS, or else the last step that was recorded. */
export function usePlace(): Place | null {
  const source = useField((state) => state.source);
  const { fix, ground } = useNavigation();
  const last = useSteps((state) => state.real[state.real.length - 1]);
  return useMemo(() => {
    if (fix) return { lat: fix.lat, lon: fix.lon, accuracy: fix.accuracy, at: fix.at, height: ground, kind: source === "simulator" ? "simulated" : "now" };
    return last ? { lat: last.lat, lon: last.lon, accuracy: null, at: last.at, height: last.ele || null, kind: "last" } : null;
  }, [fix, ground, last, source]);
}
