"use client";

import { FileUp, X } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { useRoutes } from "@/stores/routes";

const hasFile = (event: DragEvent) => event.dataTransfer?.types.includes("Files") ?? false;

/** Lets somebody drop a GPX file anywhere on the page. */
export function GpxDrop() {
  const router = useRouter();
  const [over, setOver] = useState(false);
  const { problem, open, clear } = useRoutes();
  useEffect(() => {
    let depth = 0;
    const enter = (event: DragEvent) => { if (hasFile(event)) { depth++; setOver(true); } };
    const leave = (event: DragEvent) => { if (hasFile(event) && --depth <= 0) { depth = 0; setOver(false); } };
    const move = (event: DragEvent) => { if (hasFile(event)) event.preventDefault(); };
    const drop = (event: DragEvent) => {
      if (!hasFile(event)) return;
      event.preventDefault();
      depth = 0;
      setOver(false);
      const file = event.dataTransfer?.files[0];
      if (file) void open(file).then((done) => { if (done) router.push("/"); });
    };
    window.addEventListener("dragenter", enter);
    window.addEventListener("dragleave", leave);
    window.addEventListener("dragover", move);
    window.addEventListener("drop", drop);
    return () => {
      window.removeEventListener("dragenter", enter);
      window.removeEventListener("dragleave", leave);
      window.removeEventListener("dragover", move);
      window.removeEventListener("drop", drop);
    };
  }, [open, router]);
  return (
    <>
      {over ? <div className="pointer-events-none fixed inset-0 z-50 grid place-items-center bg-canvas/85"><p className="flex flex-col items-center gap-4 rounded-3xl border-2 border-dashed border-ink px-12 py-10 text-[20px] font-extrabold"><FileUp className="size-10" aria-hidden="true" />Drop the GPX file here</p></div> : null}
      {problem ? <div role="alert" className="fixed inset-x-3 bottom-[calc(84px+env(safe-area-inset-bottom))] z-50 mx-auto flex max-w-[460px] items-center gap-3 rounded-xl bg-orange py-1.5 pr-1.5 pl-4 text-[14px] font-bold text-on-accent lg:bottom-28"><p className="flex-1 leading-snug">{problem}</p><button type="button" aria-label="Close" onClick={clear} className="grid size-11 place-items-center"><X className="size-5" aria-hidden="true" /></button></div> : null}
    </>
  );
}
