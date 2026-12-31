import { useSyncExternalStore } from "react";

let able: boolean | null = null;
/** The large map needs WebGL 2. Old phones and some locked-down browsers don't have it. */
function canDraw(): boolean {
  if (able === null) {
    const context = document.createElement("canvas").getContext("webgl2");
    able = context !== null;
    context?.getExtension("WEBGL_lose_context")?.loseContext();
  }
  return able;
}

const quiet = () => () => undefined;
export const useCanDraw = (): boolean => useSyncExternalStore(quiet, canDraw, () => true);
