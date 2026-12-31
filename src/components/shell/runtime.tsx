"use client";

import { useEffect } from "react";
import { useTrail } from "@/hooks/use-trail";
import { useWakeLock } from "@/hooks/use-wake-lock";
import { useBag } from "@/stores/bag";
import { useField } from "@/stores/field";
import { useHelp } from "@/stores/help";
import { usePacks } from "@/stores/packs";
import { useRoutes } from "@/stores/routes";
import { useSettings } from "@/stores/settings";
import { useSteps } from "@/stores/steps";
import { useTarget } from "@/stores/target";
import { useUi, type InstallPromptEvent } from "@/stores/ui";

const TICK = 200;

/** Things that run once for the whole app: storage, the service worker, the walker of the simulator. */
export function Runtime() {
  const { packId } = useTrail();
  const ready = useSettings((state) => state.ready);
  const saved = usePacks((state) => packId !== null && ["saved", "old"].includes(state.packs[packId].state));
  const walking = useField((state) => state.source === "simulator" && state.playing);

  useEffect(() => {
    useSettings.getState().boot();
    void usePacks.getState().boot();
    void useRoutes.getState().boot();
    void useSteps.getState().boot();
    void useHelp.getState().boot();
    void useTarget.getState().boot();
    void useBag.getState().boot();
    const { set } = useUi.getState();
    const offer = (event: Event) => {
      event.preventDefault();
      set({ install: event as InstallPromptEvent });
    };
    const installed = () => set({ install: null });
    window.addEventListener("beforeinstallprompt", offer);
    window.addEventListener("appinstalled", installed);
    void navigator.storage?.persisted?.().then((kept) => set({ kept })).catch(() => undefined);

    if (!("serviceWorker" in navigator)) set({ shell: "unsupported" });
    else if (process.env.NODE_ENV === "production") {
      // The worker becomes active only after it has stored every page and file, so "ready" is a fact and not a hope.
      navigator.serviceWorker.register("/sw.js").then(
        (registration) => {
          if (!registration.active) set({ shell: "saving" });
          return navigator.serviceWorker.ready.then(() => set({ shell: "ready" }));
        },
        () => navigator.serviceWorker.getRegistration().then((old) => set({ shell: old?.active ? "ready" : "unsupported" })),
      );
    } else set({ shell: "unsupported" });
    return () => {
      window.removeEventListener("beforeinstallprompt", offer);
      window.removeEventListener("appinstalled", installed);
    };
  }, []);

  useEffect(() => {
    if (ready && saved && packId) void usePacks.getState().open(packId);
  }, [ready, saved, packId]);

  useWakeLock();

  useEffect(() => {
    if (!walking) return;
    let last = performance.now();
    const timer = setInterval(() => {
      const now = performance.now();
      // A tab in the background sleeps. The walker does not make up for that in one leap.
      useField.getState().tick(Math.min(1, (now - last) / 1_000));
      last = now;
    }, TICK);
    return () => clearInterval(timer);
  }, [walking]);
  return null;
}
