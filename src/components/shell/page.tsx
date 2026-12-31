import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export function Page({ title, lead, children, className }: { title: string; lead?: string; children: ReactNode; className?: string }) {
  return (
    <main id="content" className={cn("mx-auto w-full max-w-[720px] px-4 pt-5 pb-[calc(96px+env(safe-area-inset-bottom))] lg:pt-10 lg:pb-36", className)}>
      <h1 className="text-[34px] leading-none font-extrabold tracking-[-0.045em] lg:text-[44px]">{title}</h1>
      {lead ? <p className="mt-3 max-w-[56ch] text-[15.5px] leading-relaxed text-muted">{lead}</p> : null}
      <div className="mt-6 space-y-4">{children}</div>
    </main>
  );
}

/** Says what a page can't do yet, so nobody counts on it up there. */
export function NotYet({ children }: { children: ReactNode }) {
  return <p className="rounded-2xl border border-dashed border-line-strong px-5 py-4 text-[14px] leading-relaxed text-muted"><strong className="font-bold text-ink">Not in this version yet.</strong> {children}</p>;
}
