"use client";

import { ChevronRight, IdCard } from "lucide-react";
import Link from "next/link";
import { useSyncExternalStore } from "react";
import { Segmented } from "@/components/ui/segmented";
import { Bag } from "./bag";
import { FirstAid } from "./first-aid";
import { Merapi } from "./merapi";

const PARTS = [{ value: "merapi", label: "Merapi" }, { value: "first-aid", label: "First aid" }, { value: "bag", label: "Bag" }] as const;
type Part = (typeof PARTS)[number]["value"];
const CHANGE = "part-change";
function listen(onChange: () => void) {
  window.addEventListener("hashchange", onChange);
  window.addEventListener(CHANGE, onChange);
  return () => {
    window.removeEventListener("hashchange", onChange);
    window.removeEventListener(CHANGE, onChange);
  };
}
const read = (): Part => PARTS.find((part) => `#${part.value}` === location.hash)?.value ?? "merapi";

/** Three parts of one page. Each has an address, so that other pages can open the right one. */
export function HazardView() {
  const part = useSyncExternalStore(listen, read, (): Part => "merapi");
  const open = (next: Part) => {
    window.history.replaceState(window.history.state, "", next === "merapi" ? location.pathname : `#${next}`);
    window.dispatchEvent(new Event(CHANGE));
  };
  return (
    <>
      <Segmented label="Part of this page" value={part} onChange={open} options={PARTS} />
      <Link href="/medical" className="flex min-h-14 items-center gap-3 rounded-2xl border border-line bg-panel px-4 text-[15px] font-bold transition-colors hover:bg-raised"><IdCard className="size-6 text-muted" aria-hidden="true" />Medical card<ChevronRight className="ml-auto size-5 text-muted" aria-hidden="true" /></Link>
      {part === "merapi" ? <Merapi /> : part === "first-aid" ? <FirstAid /> : <Bag />}
    </>
  );
}
