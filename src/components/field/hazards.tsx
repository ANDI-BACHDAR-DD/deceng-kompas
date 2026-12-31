"use client";

import Link from "next/link";
import { AccessNote } from "@/components/field/access-note";
import { Button } from "@/components/ui/button";
import { useNavigation } from "@/hooks/use-navigation";
import { PACKS } from "@/data/packs";
import { distance } from "@/lib/geo";
import { day, lengthText } from "@/lib/format";
import { useField } from "@/stores/field";
import { useSettings } from "@/stores/settings";

export function Hazards() {
  const { pack, fix } = useNavigation();
  const source = useField((state) => state.source);
  const startGps = useField((state) => state.startGps);
  const setPack = useSettings((state) => state.setPack);
  const { hazard } = PACKS.merapi;
  if (!hazard) return null;
  const away = fix ? distance(fix, hazard.crater) : null;
  const inside = away === null ? null : hazard.rings.find((ring) => away <= ring.km * 1_000);
  return (
    <>
      <section aria-labelledby="merapi" className="rounded-2xl border border-orange p-5">
        <h2 id="merapi" className="text-[24px] leading-tight font-extrabold">Merapi: {hazard.level}</h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-muted">As of {day(hazard.checked)}, from <a href={hazard.source.url} target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-ink">{hazard.source.label}</a>. Levels change within hours. When you have a signal, look at <a href="https://magma.esdm.go.id" target="_blank" rel="noreferrer" className="underline decoration-line-strong underline-offset-4 hover:text-ink">magma.esdm.go.id</a>.</p>
        <div className="mt-5 border-t border-line pt-4">
          {away === null ? <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-[15px] font-bold">How far are you from the crater?</p><Button size="sm" variant="cyan" onClick={startGps}>{source === "gps" ? "Looking for satellites" : "Use my GPS"}</Button></div> : (
            <>
              <p className="text-[12.5px] font-semibold text-muted">{source === "simulator" ? "Simulated distance to the crater" : "You to the crater"}</p>
              <p className="readout text-[46px] leading-tight font-extrabold">{lengthText(away)}</p>
              <p className="mt-1 text-[14.5px] leading-relaxed">{inside ? `Inside the ${inside.km} km distance. ${inside.km === 3 ? "Nobody should be here." : "Get out of the river valleys and away from their banks."}` : "Outside the distances below. Ash and lahars reach farther, so follow what BPBD says."}</p>
            </>
          )}
        </div>
      </section>
      <section aria-labelledby="rings">
        <h2 id="rings" className="mt-8 text-[20px] font-extrabold">Distances to respect</h2>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {hazard.rings.map((ring) => (
            <li key={ring.km} className="grid grid-cols-[84px_1fr] gap-4 py-4">
              <p className="readout text-[30px] leading-none font-extrabold text-orange-ink">{ring.km}<span className="ml-1 text-[14px]">km</span></p>
              <div><h3 className="text-[16px] font-bold tracking-normal">{ring.title}</h3><p className="mt-1 text-[14.5px] leading-relaxed text-muted">{ring.detail}</p></div>
            </li>
          ))}
        </ul>
        <p className="mt-3 text-[14px] leading-relaxed text-muted">The circles on the map show distance, not the official hazard zones. Those zones (KRB I to III) follow the valleys and reach much farther along some rivers: in 2010 people were moved back to 20 km.</p>
        {pack.id === "merapi" ? null : <Button size="sm" className="mt-4" asChild><Link href="/" onClick={() => setPack("merapi")}>Show them on the map</Link></Button>}
      </section>
      {pack.id === "merapi" ? null : <section aria-label={pack.mountain} className="rounded-2xl border border-line bg-panel p-5"><h2 className="mb-2 text-[20px] font-extrabold">{pack.mountain}</h2><AccessNote pack={pack} /></section>}
    </>
  );
}
