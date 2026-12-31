"use client";

import { ChevronDown, CloudDownload, Eye, HardDriveDownload, Moon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Mark } from "@/components/logo";
import { Button } from "@/components/ui/button";
import { SITE } from "@/lib/site";
import { cn } from "@/lib/utils";
import { useTrail } from "@/hooks/use-trail";
import { usePacks } from "@/stores/packs";
import { useSettings } from "@/stores/settings";
import { useUi } from "@/stores/ui";

/** Whether the phone could be switched to flight mode now. Says yes only when the app and the map were both checked. */
export function useReady(): "yes" | "busy" | "no" {
  const { packId } = useTrail();
  // A trail of one's own is in the storage already. Outside the packs there is no relief to wait for.
  const pack = usePacks((state) => (packId ? state.packs[packId].state : "saved"));
  const shell = useUi((state) => state.shell);
  if (shell === "ready" && (pack === "saved" || pack === "old")) return "yes";
  if (pack === "missing" || pack === "failed" || shell === "unsupported") return "no";
  return "busy";
}

export function Header() {
  const trail = useTrail();
  const vision = useSettings((state) => state.vision);
  const setVision = useSettings((state) => state.setVision);
  const ready = useReady();
  const path = usePathname();
  return (
    <header className="sticky top-0 z-40 bg-canvas pt-[env(safe-area-inset-top)]">
      <div className="flex h-14 items-center gap-2 px-3 lg:h-16 lg:px-6">
        <Link href="/" className="flex shrink-0 items-center gap-2.5 rounded-lg p-1 text-[17px] font-extrabold tracking-[-0.04em]" aria-label={SITE.name}>
          <Mark className="size-7" /><span className="hidden sm:inline">{SITE.name}</span>
        </Link>
        <Link href="/packs" aria-current={path === "/packs" ? "page" : undefined} className="ml-1 flex h-11 min-w-0 items-center gap-2 rounded-xl border border-line bg-panel pr-2.5 pl-3.5 transition-colors hover:bg-raised">
          <span className="truncate text-[15px] font-bold max-lg:max-w-[38vw]">{trail.mountain}</span>
          <span className="hidden truncate text-[14px] text-muted min-[400px]:inline">{trail.route}</span>
          <ChevronDown className="size-4 shrink-0 text-muted" aria-hidden="true" />
          <span className="sr-only">Choose a mountain</span>
        </Link>
        <Link href="/packs" role="status" className={cn("ml-auto flex h-11 shrink-0 items-center whitespace-nowrap gap-2 rounded-xl px-2 text-[13px] font-bold", ready === "yes" ? "text-emerald" : ready === "no" ? "text-orange-ink" : "text-muted")}>
          {ready === "yes" ? <HardDriveDownload className="size-5" aria-hidden="true" /> : <CloudDownload className={cn("size-5", ready === "busy" && "animate-pulse")} aria-hidden="true" />}
          <span className="max-[359px]:sr-only">{ready === "yes" ? "Offline ready" : ready === "busy" ? "Saving" : "Not saved"}</span>
        </Link>
        <Button size="icon" aria-pressed={vision === "night"} aria-label="Night vision" title="Night vision" onClick={() => setVision(vision === "night" ? "day" : "night")} className={vision === "night" ? "border-ink" : undefined}>
          {vision === "night" ? <Eye /> : <Moon />}
        </Button>
      </div>
    </header>
  );
}
