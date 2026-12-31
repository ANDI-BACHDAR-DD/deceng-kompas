import { useEffect, useMemo } from "react";
import { turn } from "@/lib/compass";
import { declination } from "@/lib/magnetic";
import { useCompass } from "@/stores/compass";
import { useField } from "@/stores/field";
import { useTrail } from "./use-trail";

/** Keeps the sensor on while a part of the app is on the screen. */
export function useCompassSensor() {
  useEffect(() => useCompass.getState().watch(), []);
}

const DAY = 86_400_000;
/** The difference between a needle and true north here, to a tenth of a degree. It hardly changes on a walk. */
export function useDeclination(): number {
  const lat = useField((state) => (state.fix ? Math.round(state.fix.lat * 4) / 4 : null));
  const lon = useField((state) => (state.fix ? Math.round(state.fix.lon * 4) / 4 : null));
  const start = useTrail().track.points[0]!;
  const day = useField((state) => (state.fix ? Math.floor(state.fix.at / DAY) : null));
  // Without a position the day comes from the clock, which is good enough for an angle that moves a minute a year.
  return useMemo(() => declination(lat === null || lon === null ? start : { lat, lon }, 0, (day ?? Math.floor(Date.now() / DAY)) * DAY), [lat, lon, start, day]);
}

export type Heading = { value: number; from: "sensor" | "walk" | "hand" };
/** Where the phone points, from true north. Without a sensor it is the way that somebody walks, or a heading set by hand. */
export function useHeading(): Heading | null {
  const magnetic = useCompass((state) => state.magnetic);
  const offset = useCompass((state) => state.offset);
  const hand = useCompass((state) => state.hand);
  const course = useField((state) => state.fix?.heading ?? null);
  const correction = useDeclination();
  if (magnetic !== null) return { value: turn(magnetic + correction + offset), from: "sensor" };
  if (hand !== null) return { value: turn(hand), from: "hand" };
  return course === null ? null : { value: course, from: "walk" };
}
