import { useMemo } from "react";
import { guide, type Guidance } from "@/lib/crumbs";
import { useField } from "@/stores/field";
import { useSteps } from "@/stores/steps";

/** Which way to walk to stay on one's own steps. Null while nobody goes back. */
export function useGuidance(): Guidance | null {
  const fix = useField((state) => state.fix);
  const way = useSteps((state) => state.way);
  const along = useSteps((state) => state.along);
  const off = useSteps((state) => state.off);
  return useMemo(() => (way && fix ? guide(way, along, off, fix) : null), [way, fix, along, off]);
}
