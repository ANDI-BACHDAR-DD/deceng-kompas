"use client";

import { ArrowUp, Navigation2 } from "lucide-react";
import Link from "next/link";
import { useMemo } from "react";
import { AccessNote } from "@/components/field/access-note";
import { Button } from "@/components/ui/button";
import { FALLOUT_KM, REACH_KM, SHELTERS, SHELTER_SOURCE, ZONE_SOURCE, ZONE_TEXT } from "@/data/merapi";
import { PACKS } from "@/data/packs";
import { usePlace } from "@/hooks/use-place";
import { useTrail } from "@/hooks/use-trail";
import { day, heading, lengthText } from "@/lib/format";
import { bearing, distance, type Point } from "@/lib/geo";
import { inFallout, SAFE_SHELTERS, sheltersFrom, zoneAt, type Way } from "@/lib/zones";
import { useField } from "@/stores/field";
import { useSettings } from "@/stores/settings";
import { useTarget } from "@/stores/target";
import { ZoneMap } from "./zone-map";

const link = "underline decoration-line-strong underline-offset-4 hover:text-ink";
const clock = new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
const RISKY = SHELTERS.filter((shelter) => !SAFE_SHELTERS.includes(shelter));

function ShelterRow({ way, from }: { way: Way; from: Point }) {
  const setPlace = useTarget((state) => state.setPlace);
  const course = bearing(from, way);
  return (
    <li className="py-4">
      <div className="flex items-start gap-3.5">
        <span className="grid size-12 shrink-0 place-items-center rounded-full border-2 border-emerald text-emerald"><ArrowUp className="size-6" strokeWidth={2.6} style={{ transform: `rotate(${course.toFixed(0)}deg)` }} aria-hidden="true" /></span>
        <div className="min-w-0 flex-1">
          <h3 className="text-[17px] leading-snug font-bold tracking-normal">{way.name}</h3>
          <p className="mt-0.5 text-[14px] leading-snug text-muted">{way.place}{way.people ? `. Room for ${way.people}` : ""}</p>
          <p className="readout mt-1.5 text-[16px] font-bold">{lengthText(way.metres)} <span className="ml-1.5 text-muted">{heading(course)}</span></p>
          {way.crosses ? <p className="mt-1.5 text-[13.5px] leading-snug text-orange-ink">The straight line crosses a more dangerous zone. Go around it on the road.</p> : null}
        </div>
      </div>
      <Button asChild size="sm" className="mt-3 w-full"><Link href="/compass" onClick={() => setPlace({ lat: way.lat, lon: way.lon, name: way.name })}><Navigation2 aria-hidden="true" />Point the compass there</Link></Button>
    </li>
  );
}

export function Merapi() {
  const trail = useTrail();
  const place = usePlace();
  const source = useField((state) => state.source);
  const startGps = useField((state) => state.startGps);
  const setPack = useSettings((state) => state.setPack);
  const lat = place?.lat;
  const lon = place?.lon;
  const seen = useMemo(() => {
    if (lat === undefined || lon === undefined) return null;
    const point = { lat, lon };
    return { point, zone: zoneAt(point), ways: sheltersFrom(point), fallout: inFallout(point) };
  }, [lat, lon]);
  const { hazard } = PACKS.merapi;
  if (!hazard) return null;
  const away = seen ? distance(seen.point, hazard.crater) : null;
  const near = away !== null && away <= REACH_KM * 1_000;
  const inside = away === null ? null : hazard.rings.find((ring) => away <= ring.km * 1_000);
  return (
    <>
      <section aria-labelledby="merapi" className="rounded-2xl border border-orange p-5">
        <h2 id="merapi" className="text-[24px] leading-tight font-extrabold">Merapi: {hazard.level}</h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-muted">As of {day(hazard.checked)}, from <a href={hazard.source.url} target="_blank" rel="noreferrer" className={link}>{hazard.source.label}</a>. Levels change within hours. When you have a signal, look at <a href="https://magma.esdm.go.id" target="_blank" rel="noreferrer" className={link}>magma.esdm.go.id</a>.</p>
        <div className="mt-5 border-t border-line pt-4" aria-live="polite">
          {!seen || away === null ? <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-[15px] font-bold">Are you in a hazard zone?</p><Button size="sm" variant="cyan" onClick={startGps}>{source === "gps" ? "Looking for satellites" : "Use my GPS"}</Button></div> : (
            <>
              <p className="text-[12.5px] font-semibold text-muted">{place?.kind === "simulated" ? "Simulated position" : place?.kind === "last" ? `Last recorded place, from ${clock.format(place.at)}` : "Where you are"}</p>
              <p data-testid="zone" className={seen.zone >= 2 ? "text-[38px] leading-tight font-extrabold tracking-[-0.04em] text-orange-ink" : "text-[38px] leading-tight font-extrabold tracking-[-0.04em]"}>{seen.zone ? ZONE_TEXT[seen.zone].title : near ? "Outside the zones" : "Far from Merapi"}</p>
              <p className="readout mt-1 text-[16px] font-bold">{lengthText(away)} <span className="font-sans text-[14px] font-semibold tracking-normal text-muted">to the crater</span></p>
              <p className="mt-2 text-[14.5px] leading-relaxed">{seen.zone ? ZONE_TEXT[seen.zone].detail : near ? "Outside is not the same as safe. Ash reaches farther, and so did hot clouds in 2010." : "The shelters below are of no use to you here."}{seen.zone && seen.fallout ? " Glowing stones and heavy ash can fall here." : ""}{inside ? ` You are also inside the ${inside.km} km distance${inside.km === 3 ? ", where nobody should be" : ""}.` : ""}</p>
              {place?.kind === "last" ? <Button size="sm" variant="cyan" className="mt-3" onClick={startGps}>{source === "gps" ? "Looking for satellites" : "Use my GPS"}</Button> : null}
            </>
          )}
        </div>
      </section>

      <ZoneMap place={near && seen ? seen.point : null} goal={near ? (seen?.ways[0] ?? null) : null} />

      <section aria-labelledby="shelters" className="pt-4">
        <h2 id="shelters" className="text-[20px] font-extrabold">Evacuation shelters</h2>
        <p className="mt-2 text-[14.5px] leading-relaxed text-muted">Where BPBD sends you comes first. They know which roads and shelters are open today. An arrow is a straight line, so take the road, and stay out of river valleys and off low bridges.</p>
        {seen && near ? (seen.ways.length ? <ul className="mt-2 divide-y divide-line border-y border-line">{seen.ways.map((way) => <ShelterRow key={way.name} way={way} from={seen.point} />)}</ul> : seen.zone === 0 && away !== null && away > 12_000 ? <p className="mt-4 rounded-2xl border border-line bg-panel p-5 text-[15px] leading-relaxed">You are farther from the crater than these shelters, and outside the zones. Don&apos;t go closer unless BPBD tells you to.</p> : (
          <div className="mt-4 rounded-2xl border border-orange p-5"><p className="text-[16px] leading-snug font-bold">No arrow from here.</p><p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">The straight line to every shelter on this list comes closer to the crater than you are now. They all lie in Sleman, on the south side. Go down on your own side, away from the crater, and ask the village office, your basecamp or 112 for the nearest shelter.</p></div>
        )) : null}
        <details className="mt-4 border-y border-line">
          <summary className="flex min-h-13 cursor-pointer items-center text-[15px] font-bold">All {SAFE_SHELTERS.length} shelters outside the zones</summary>
          <ul className="grid gap-x-6 pb-4 sm:grid-cols-2">{[...SAFE_SHELTERS].sort((a, b) => a.name.localeCompare(b.name)).map((shelter) => <li key={shelter.name} className="border-t border-line py-2.5"><p className="text-[14.5px] font-bold">{shelter.name}</p><p className="text-[13px] text-muted">{shelter.place}{shelter.people ? `. Room for ${shelter.people}` : ""}</p></li>)}</ul>
        </details>
        <p className="mt-3 text-[13.5px] leading-relaxed text-muted">The list is from <a className={link} href={SHELTER_SOURCE.url} target="_blank" rel="noreferrer">{SHELTER_SOURCE.label}</a>, and covers only Sleman. Shelters in Magelang, Boyolali and Klaten are missing, because no public list with positions was found. {RISKY.length} more shelters in Sleman lie inside a zone or at its edge, and are never suggested here: {RISKY.map((shelter) => shelter.name.replace(/^Barak (Desa )?/, "")).join(", ")}.</p>
      </section>

      <section aria-labelledby="erupts" className="pt-4">
        <h2 id="erupts" className="text-[20px] font-extrabold">If it erupts</h2>
        <ol className="mt-3 list-decimal space-y-2.5 pl-5 text-[15px] leading-relaxed marker:font-mono marker:text-muted">
          <li>Leave as soon as you are told to. Don&apos;t wait to see something.</li>
          <li>Get out of the valley, uphill and to the side. Hot clouds and lahars follow the rivers, faster than you can run.</li>
          <li>Go away from the crater, on a ridge or a road, not along a stream.</li>
          <li>Cover your skin. Wear a mask, or hold a damp cloth over nose and mouth, and protect your eyes.</li>
          <li>If ash falls and you are outside the danger area, stay in a solid building with doors and windows shut.</li>
          <li>For weeks after it, watch out for lahars whenever it rains higher up.</li>
        </ol>
      </section>

      <section aria-labelledby="zones" className="pt-4">
        <h2 id="zones" className="text-[20px] font-extrabold">The official zones</h2>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {([3, 2, 1] as const).map((level) => <li key={level} className="grid grid-cols-[84px_1fr] gap-4 py-4"><p className={level === 3 ? "text-[18px] font-extrabold text-orange-ink" : "text-[18px] font-extrabold text-moderate"}>{ZONE_TEXT[level].title}</p><p className="text-[14.5px] leading-relaxed text-muted">{ZONE_TEXT[level].detail}</p></li>)}
        </ul>
        <p className="mt-3 text-[13.5px] leading-relaxed text-muted">From the <a className={link} href={ZONE_SOURCE.url} target="_blank" rel="noreferrer">{ZONE_SOURCE.label.toLowerCase()}</a>, as the national map service shows it. The mountain has changed since then. Lines are drawn within about 55 m, so anything closer than 100 m to a zone counts as inside. The same map draws a circle of {FALLOUT_KM} km where glowing stones can fall.</p>
      </section>

      <section aria-labelledby="rings" className="pt-4">
        <h2 id="rings" className="text-[20px] font-extrabold">Distances at this level</h2>
        <ul className="mt-3 divide-y divide-line border-y border-line">
          {hazard.rings.map((ring) => (
            <li key={ring.km} className="grid grid-cols-[84px_1fr] gap-4 py-4">
              <p className="readout text-[30px] leading-none font-extrabold text-orange-ink">{ring.km}<span className="ml-1 text-[14px]">km</span></p>
              <div><h3 className="text-[16px] font-bold tracking-normal">{ring.title}</h3><p className="mt-1 text-[14.5px] leading-relaxed text-muted">{ring.detail}</p></div>
            </li>
          ))}
        </ul>
        {trail.hazard ? null : <Button size="sm" className="mt-4" asChild><Link href="/" onClick={() => setPack("merapi")}>Show them on the map</Link></Button>}
      </section>
      {trail.hazard ? null : <section aria-label={trail.mountain} className="rounded-2xl border border-line bg-panel p-5"><h2 className="mb-2 text-[20px] font-extrabold">{trail.mountain}</h2><AccessNote access={trail.access} /><p className="mt-3 text-[13.5px] leading-relaxed text-muted">The zones and shelters on this page are those of Merapi.</p></section>}
    </>
  );
}
