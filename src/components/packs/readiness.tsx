"use client";

import { Check, CircleDashed, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useTrail } from "@/hooks/use-trail";
import { usePacks } from "@/stores/packs";
import { useTiles } from "@/stores/tiles";
import { useUi } from "@/stores/ui";
import { useReady } from "@/components/shell/header";

type State = "yes" | "busy" | "no";
function Item({ state, title, detail, children }: { state: State; title: string; detail: string; children?: React.ReactNode }) {
  const Icon = state === "yes" ? Check : state === "busy" ? CircleDashed : X;
  return (
    <li className="flex gap-3 py-3.5">
      <Icon className={state === "yes" ? "mt-0.5 size-5 shrink-0 text-emerald" : state === "busy" ? "mt-0.5 size-5 shrink-0 animate-spin text-muted" : "mt-0.5 size-5 shrink-0 text-orange-ink"} strokeWidth={2.6} aria-hidden="true" />
      <div className="min-w-0 flex-1"><p className="text-[15px] font-bold"><span className="sr-only">{state === "yes" ? "Done: " : state === "busy" ? "Working: " : "Missing: "}</span>{title}</p><p className="mt-0.5 text-[13.5px] leading-relaxed text-muted">{detail}</p></div>
      {children}
    </li>
  );
}

/** What was really checked on this phone, one line for each thing that could leave somebody with an empty screen. */
export function Readiness() {
  const trail = useTrail();
  const pack = usePacks((state) => (trail.packId ? state.packs[trail.packId] : null));
  const detailed = useTiles((state) => state.sets[trail.id]?.state === "saved");
  const { shell, kept, set, say } = useUi();
  const ready = useReady();
  async function keep() {
    const granted = (await navigator.storage?.persist?.().catch(() => false)) ?? false;
    set({ kept: granted });
    say(granted ? "The browser will keep the maps" : "The browser refused. Installing the app usually helps");
  }
  return (
    <section aria-labelledby="ready" className="rounded-2xl border border-line bg-panel px-5 pt-5 pb-2">
      <h2 id="ready" className="text-[22px] font-extrabold">{ready === "yes" ? "Ready for flight mode" : ready === "busy" ? "Getting ready" : "Not ready yet"}</h2>
      <ul className="mt-2 divide-y divide-line">
        <Item state={shell === "ready" ? "yes" : shell === "unsupported" ? "no" : "busy"} title="The app" detail={shell === "ready" ? "Every page opens without a connection." : shell === "unsupported" ? "This browser can't keep the app. Open it in Chrome, Edge, Firefox or Safari, outside a private window." : "Storing every page. Keep the connection for a moment."} />
        {pack ? <Item state={pack.state === "saved" || pack.state === "old" ? "yes" : pack.state === "saving" || pack.state === "checking" ? "busy" : "no"} title={trail.own ? "The relief under your trail" : `The map of ${trail.mountain}`} detail={pack.state === "saved" ? "Complete, and compared with its checksum." : pack.state === "old" ? "Complete, but from an earlier release. It is replaced when you are online." : pack.state === "failed" ? pack.reason : pack.state === "missing" ? "Save it below." : "One moment."} /> : <Item state="yes" title={trail.mountain} detail={detailed ? "The trail and its detailed map are here." : "The trail is here. There is no relief for this area, so the detailed map below is worth it."} />}
        <Item state={kept ? "yes" : "no"} title="Protected storage" detail={kept ? "The browser won't delete the maps to make room." : "When the phone is full, the browser may delete the maps. Ask it not to."}>
          {kept ? null : <Button size="sm" onClick={() => void keep()}>Protect</Button>}
        </Item>
      </ul>
    </section>
  );
}
