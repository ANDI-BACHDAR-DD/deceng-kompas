"use client";

import { cva, type VariantProps } from "class-variance-authority";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/utils";

const variants = cva(
  "inline-flex shrink-0 select-none items-center justify-center gap-2 whitespace-nowrap font-bold transition-[background-color,border-color,color,scale,opacity] duration-150 active:scale-[0.97] disabled:pointer-events-none disabled:opacity-45 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        cyan: "bg-cyan text-on-accent",
        orange: "bg-orange text-on-accent",
        ink: "bg-ink text-on-accent",
        outline: "border border-line-strong bg-panel text-ink hover:bg-raised",
        ghost: "text-muted hover:bg-raised hover:text-ink",
      },
      // Large on purpose: a glove needs about 12 mm.
      size: {
        sm: "h-11 rounded-xl px-3.5 text-[14px] [&_svg]:size-[18px]",
        md: "h-13 rounded-2xl px-5 text-[15px] [&_svg]:size-5",
        lg: "h-16 rounded-2xl px-6 text-[18px] [&_svg]:size-6",
        icon: "size-11 rounded-xl [&_svg]:size-5",
      },
    },
    defaultVariants: { variant: "outline", size: "md" },
  },
);

export function Button({ className, variant, size, asChild = false, type, ...props }: ComponentProps<"button"> & VariantProps<typeof variants> & { asChild?: boolean }) {
  const Component = asChild ? Slot.Root : "button";
  return <Component className={cn(variants({ variant, size }), className)} {...(asChild ? {} : { type: type ?? "button" })} {...props} />;
}
