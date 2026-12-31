"use client";

import { motion } from "framer-motion";
import { Compass, Map, Siren, TriangleAlert } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn, SPRING } from "@/lib/utils";

const TABS = [
  { href: "/", label: "Map", Icon: Map },
  { href: "/compass", label: "Compass", Icon: Compass },
  { href: "/sos", label: "SOS", Icon: Siren },
  { href: "/hazards", label: "Hazard & Med", Icon: TriangleAlert },
] as const;

/** The four instruments, in reach of one thumb. */
export function Dock() {
  const path = usePathname();
  return (
    <nav aria-label="Instruments" className="fixed inset-x-0 bottom-0 z-40 border-t border-line bg-canvas pb-[env(safe-area-inset-bottom)] lg:inset-x-auto lg:bottom-6 lg:left-1/2 lg:w-[460px] lg:-translate-x-1/2 lg:rounded-2xl lg:border lg:bg-panel">
      <ul className="mx-auto grid max-w-[560px] grid-cols-4">
        {TABS.map(({ href, label, Icon }) => {
          const here = path === href || (href === "/hazards" && path === "/medical");
          const sos = href === "/sos";
          return (
            <li key={href}>
              <Link href={href} aria-current={here ? "page" : undefined} className={cn("relative flex h-[68px] flex-col items-center justify-center gap-1 text-[12.5px] font-bold tracking-[-0.02em] whitespace-nowrap max-[359px]:text-[11.5px] transition-colors lg:h-16", sos ? "text-orange-ink" : here ? "text-ink" : "text-muted hover:text-ink")}>
                {here ? <motion.span layoutId="dock" transition={SPRING} className={cn("absolute inset-x-5 top-0 h-[3px] rounded-b-full lg:inset-x-8", sos ? "bg-orange" : "bg-ink")} /> : null}
                <Icon className="size-6" strokeWidth={here ? 2.2 : 1.8} aria-hidden="true" />
                {label}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
