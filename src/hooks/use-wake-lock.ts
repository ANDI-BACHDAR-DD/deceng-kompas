import { useEffect, useSyncExternalStore } from "react";
import { useField } from "@/stores/field";
import { useSignal } from "@/stores/signal";

const quiet = () => () => undefined;
export const useCanStayAwake = (): boolean => useSyncExternalStore(quiet, () => "wakeLock" in navigator, () => false);

/**
 * Keeps the screen on while GPS runs and somebody wants that, and while SOS is sounding or flashing, on every page. The browser lets go of the lock
 * whenever the app goes to the background, so it is asked for again when somebody comes back.
 */
export function useWakeLock() {
  const walking = useField((state) => state.awake && state.source === "gps");
  const calling = useSignal((state) => state.sound || state.light !== null);
  const on = walking || calling;
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | null = null;
    let over = false;
    const hold = async () => {
      if (document.visibilityState !== "visible") return;
      try {
        lock = await navigator.wakeLock.request("screen");
        if (over) await lock.release();
      } catch {
        // An almost empty battery makes the browser refuse. The switch then shows the truth.
        if (!over) useField.getState().setAwake(false);
      }
    };
    void hold();
    const back = () => void hold();
    document.addEventListener("visibilitychange", back);
    return () => {
      over = true;
      document.removeEventListener("visibilitychange", back);
      void lock?.release().catch(() => undefined);
    };
  }, [on]);
}
