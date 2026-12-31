"use client";

import { AnimatePresence, motion } from "framer-motion";
import { useEffect } from "react";
import { SPRING } from "@/lib/utils";
import { useUi } from "@/stores/ui";

export function Toast() {
  const toast = useUi((state) => state.toast);
  const hush = useUi((state) => state.hush);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(hush, 2_800);
    return () => clearTimeout(timer);
  }, [toast, hush]);
  return (
    <div role="status" className="pointer-events-none fixed inset-x-3 bottom-[calc(84px+env(safe-area-inset-bottom))] z-50 flex justify-center lg:bottom-28">
      <AnimatePresence mode="popLayout">
        {toast ? <motion.p key={toast.id} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={SPRING} className="max-w-[460px] rounded-xl bg-ink px-4 py-3 text-[14px] font-bold text-on-accent">{toast.text}</motion.p> : null}
      </AnimatePresence>
    </div>
  );
}
