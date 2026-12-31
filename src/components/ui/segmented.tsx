"use client";

import { motion } from "framer-motion";
import { RadioGroup } from "radix-ui";
import { useId, type ReactNode } from "react";
import { cn, SPRING } from "@/lib/utils";

/** One choice out of a few, all of them in view. */
export function Segmented<T extends string>({ label, value, onChange, options, className }: { label: string; value: T | null; onChange: (value: T) => void; options: readonly { value: T; label: ReactNode; name?: string }[]; className?: string }) {
  const id = useId();
  return (
    <RadioGroup.Root aria-label={label} value={value ?? ""} onValueChange={(next) => onChange(next as T)} className={cn("grid auto-cols-fr grid-flow-col rounded-xl border border-line bg-panel p-1", className)}>
      {options.map((option) => (
        <RadioGroup.Item key={option.value} value={option.value} aria-label={option.name} className={cn("relative h-9 min-w-11 rounded-lg px-2.5 text-[13px] font-bold transition-colors", value === option.value ? "text-on-accent" : "text-muted hover:text-ink")}>
          {value === option.value ? <motion.span layoutId={`${id}-thumb`} transition={SPRING} className="absolute inset-0 rounded-lg bg-ink" /> : null}
          <span className="relative">{option.label}</span>
        </RadioGroup.Item>
      ))}
    </RadioGroup.Root>
  );
}
