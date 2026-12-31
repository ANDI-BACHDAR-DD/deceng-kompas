"use client";

import { Navigation2 } from "lucide-react";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { usePlace } from "@/hooks/use-place";
import { useTrail } from "@/hooks/use-trail";
import { readCoordinates } from "@/lib/coordinates";
import { bearing, distance } from "@/lib/geo";
import { heading, lengthText } from "@/lib/format";
import { useTarget } from "@/stores/target";
import { Coordinates } from "./coordinates";

/** Reads a position in any form and writes it in all of them. It can also become the target of the compass. */
export function Converter() {
  const [text, setText] = useState("");
  const here = usePlace();
  const start = useTrail().track.points[0]!;
  const setPlace = useTarget((state) => state.setPlace);
  const read = readCoordinates(text, here ?? start);
  return (
    <section aria-labelledby="converter" className="rounded-2xl border border-line bg-panel p-5">
      <h2 id="converter" className="text-[18px] font-extrabold">Convert a position</h2>
      <label htmlFor="position" className="mt-1 block text-[14px] leading-relaxed text-muted">Type or paste what somebody gave you: decimal, DMS, UTM or Plus Code.</label>
      <input id="position" value={text} onChange={(event) => setText(event.target.value)} placeholder="49M 438926 9166516" autoComplete="off" autoCapitalize="characters" spellCheck={false} className="readout mt-3 h-13 w-full rounded-xl border border-line-strong bg-canvas px-4 text-[17px] font-semibold text-ink outline-none placeholder:text-faint focus-visible:border-ink" />
      {read ? (
        <div className="mt-4">
          <p role="status" className="mb-3 text-[13.5px] font-semibold text-muted">Read as {read.format}{here ? `, ${lengthText(distance(here, read.point))} from you at ${heading(bearing(here, read.point))}` : ""}</p>
          <Coordinates point={read.point} />
          <Button size="sm" variant="ink" className="mt-3 w-full" onClick={() => { setPlace(read.point); window.scrollTo({ top: 0, behavior: "smooth" }); }}><Navigation2 />Point the compass there</Button>
        </div>
      ) : text.trim().length > 5 ? <p role="status" className="mt-3 text-[13.5px] leading-relaxed text-orange-ink">This is not a position yet. Examples: -7.54, 110.4464 or 7°32&apos;24&quot;S 110°26&apos;47&quot;E.</p> : null}
    </section>
  );
}
