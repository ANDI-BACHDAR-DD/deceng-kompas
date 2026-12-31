import { useMemo } from "react";
import { TRAILS, type Trail } from "@/data/trails";
import { useRoutes } from "@/stores/routes";
import { useSettings } from "@/stores/settings";

/** The trail that the instruments follow now. */
export function useTrail(): Trail {
  const packId = useSettings((state) => state.packId);
  const routeId = useSettings((state) => state.routeId);
  const own = useRoutes((state) => state.own);
  return useMemo(() => own.find((trail) => trail.id === routeId) ?? TRAILS[packId], [own, routeId, packId]);
}
