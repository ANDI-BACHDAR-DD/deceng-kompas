"use client";

import { useMotionValueEvent, useSpring } from "framer-motion";
import { Compass as CompassIcon, Minus, Navigation2, Plus } from "lucide-react";
import { useEffect, useRef, type ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Segmented } from "@/components/ui/segmented";
import { useCompassSensor, useDeclination, useHeading } from "@/hooks/use-heading";
import { useNavigation } from "@/hooks/use-navigation";
import { usePlace } from "@/hooks/use-place";
import { advice, between } from "@/lib/compass";
import { bearing, distance, wind } from "@/lib/geo";
import { heading, lengthText } from "@/lib/format";
import { MODEL_ENDS } from "@/lib/magnetic";
import { pointAt } from "@/lib/track";
import { SPRING } from "@/lib/utils";
import { useCompass } from "@/stores/compass";
import { useField } from "@/stores/field";
import { useTarget, type Aim } from "@/stores/target";
import { Readout } from "./readouts";

/** A needle with weight: it swings to a direction the short way round, so from 350° to 10° it goes 20° and not 340°. */
export function Swing({ to, children }: { to: number; children: ReactNode }) {
  const group = useRef<SVGGElement>(null);
  const goal = useRef(to);
  const angle = useSpring(to, SPRING);
  useEffect(() => {
    goal.current += between(goal.current, to);
    angle.set(goal.current);
  }, [to, angle]);
  useMotionValueEvent(angle, "change", (degrees) => group.current?.setAttribute("transform", `rotate(${degrees.toFixed(2)})`));
  return <g ref={group} transform={`rotate(${to})`}>{children}</g>;
}

const TICKS = Array.from({ length: 72 }, (_, i) => i * 5);
const FROM = { sensor: "true north", walk: "direction of travel", hand: "set by hand" } as const;

function Dial({ target }: { target: number | null }) {
  const now = useHeading();
  return (
    <div className="mx-auto max-w-[400px]">
      <svg viewBox="-110 -110 220 220" role="img" aria-label={now === null ? "No heading yet" : `Heading ${heading(now.value)}, ${FROM[now.from]}`} className="w-full">
        <path d="M0-109 6-97H-6Z" fill="var(--orange)" />
        <Swing to={-(now?.value ?? 0)}>
          {TICKS.map((tick) => <path key={tick} d={`M0-94V${tick % 30 ? -88 : -81}`} transform={`rotate(${tick})`} stroke="var(--ink)" strokeOpacity={tick % 30 ? 0.4 : 1} strokeWidth={tick % 30 ? 1 : 2} />)}
          {[30, 60, 120, 150, 210, 240, 300, 330].map((tick) => <text key={tick} transform={`rotate(${tick}) translate(0 -70)`} textAnchor="middle" className="readout text-[8.5px] font-semibold" fill="var(--muted)">{String(tick).padStart(3, "0")}</text>)}
          {(["N", "E", "S", "W"] as const).map((letter, i) => <text key={letter} transform={`rotate(${i * 90}) translate(0 -62)`} textAnchor="middle" className="font-mono text-[17px] font-extrabold" fill={letter === "N" ? "var(--orange-ink)" : "var(--ink)"}>{letter}</text>)}
          {target === null ? null : <Swing to={target}><path d="M0-108 8-91 0-95.5-8-91Z" fill="var(--cyan)" stroke="var(--canvas)" strokeWidth="1.5" /></Swing>}
        </Swing>
        <text y="8" textAnchor="middle" className="readout text-[39px] font-extrabold" fill="var(--ink)">{now === null ? "–––" : String(Math.round(now.value) % 360).padStart(3, "0")}°</text>
        <text y="27" textAnchor="middle" className="font-sans text-[12px] font-bold" fill="var(--ink)">{now === null ? "" : wind(now.value)}</text>
        <text y="41" textAnchor="middle" className="font-sans text-[9.5px] font-semibold" fill="var(--muted)">{now === null ? "no heading yet" : FROM[now.from]}</text>
      </svg>
    </div>
  );
}

/** Where to turn, in words, for eyes that are busy with the ground. */
function Turn({ target }: { target: number }) {
  const now = useHeading();
  return <p className="text-[19px] leading-tight font-extrabold">{now === null ? `Go ${heading(target)}` : advice(between(now.value, target))}</p>;
}

/** What the sensor does, and a way to go on when there is none. */
function Sensor() {
  const { state, accuracy, hand, start, setHand } = useCompass();
  const walking = useField((field) => field.fix?.heading ?? null);
  if (state === "ask") return <Button variant="cyan" className="w-full" onClick={() => void start()}><CompassIcon />Turn on the compass</Button>;
  if (state === "live") {
    const weak = accuracy !== null && (accuracy < 0 || accuracy > 20);
    return weak ? <p role="status" className="text-center text-[14px] leading-snug font-bold text-orange-ink">{accuracy < 0 ? "The compass needs calibrating." : `The compass may be ${Math.round(accuracy)}° off.`} Swing the phone in a figure of eight.</p> : null;
  }
  if (state !== "none" && state !== "refused") return null;
  return (
    <section aria-label="Simulated heading" className="rounded-2xl border border-dashed border-line-strong px-5 py-4">
      <p className="text-[14px] leading-snug text-muted">{state === "refused" ? "The browser may not read the compass. Close the app, open it again, and allow motion and orientation." : "This device has no compass, or the browser hides it."} {walking === null ? "With GPS on, the dial follows the way you walk." : "The dial follows the way you walk."}</p>
      <label className="mt-3 flex items-center gap-3 text-[14px] font-bold">Turn by hand<input type="range" min={0} max={359} value={Math.round(hand ?? 0)} onChange={(event) => setHand(Number(event.target.value))} aria-valuetext={heading(hand ?? 0)} className="h-11 min-w-0 flex-1 accent-ink" /></label>
      {hand === null ? null : <button type="button" onClick={() => setHand(null)} className="py-2 text-[13.5px] font-semibold underline decoration-line-strong underline-offset-4">Let go of the dial</button>}
    </section>
  );
}

/** Corrections: the one of the earth, which is calculated, and the one of this phone, which only its owner can know. */
function Calibration() {
  const { state, magnetic, offset, setOffset } = useCompass();
  const correction = useDeclination();
  const course = useField((field) => (field.source === "gps" ? (field.fix?.heading ?? null) : null));
  const now = useField((field) => field.fix?.at ?? null);
  return (
    <details className="group rounded-2xl border border-line px-5">
      <summary className="flex min-h-13 cursor-pointer list-none items-center justify-between gap-3 py-3 text-[15px] font-bold">Accuracy and calibration<span className="readout text-[14px] font-semibold text-muted">{offset ? `${offset > 0 ? "+" : ""}${offset}°` : ""}</span></summary>
      <div className="space-y-4 border-t border-line py-4 text-[14px] leading-relaxed text-muted">
        <p>A needle here points {Math.abs(correction).toFixed(1)}° {correction < 0 ? "west" : "east"} of true north. The dial has this corrected already{now !== null && now > MODEL_ENDS ? ", with a model that ended in 2030" : ""}, so it matches the map.</p>
        <p>Steel, magnets, power banks, car keys and dark lava rock turn a compass away. Hold the phone flat, a metre from them, and swing it in a figure of eight first.</p>
        {state === "live" && magnetic !== null ? (
          <div>
            <p className="font-bold text-ink">Correct this phone</p>
            <p>Point it at something whose direction you know, then move the dial until it is right.</p>
            <div className="mt-2 flex items-center gap-2">
              <Button size="icon" aria-label="One degree to the left" onClick={() => setOffset(offset - 1)}><Minus /></Button>
              <p className="readout w-20 text-center text-[20px] font-bold text-ink">{offset > 0 ? "+" : ""}{offset}°</p>
              <Button size="icon" aria-label="One degree to the right" onClick={() => setOffset(offset + 1)}><Plus /></Button>
              {offset ? <Button size="sm" variant="ghost" onClick={() => setOffset(0)}>Reset</Button> : null}
            </div>
            {course === null ? null : <Button size="sm" className="mt-3" onClick={() => setOffset(between(magnetic + correction, course))}>I walk straight, phone ahead: use GPS</Button>}
          </div>
        ) : null}
      </div>
    </details>
  );
}

export function Course() {
  useCompassSensor();
  const { trail, fix, next, along, where } = useNavigation();
  const here = usePlace();
  const { aim, place, setAim } = useTarget();
  const from = here ?? pointAt(trail.track, 0);
  const goal = aim === "place" && place ? { name: place.name ?? "Your own place", point: place, along: null } : aim === "start" ? { name: trail.checkpoints[0]!.name, point: pointAt(trail.track, 0), along: where === "on" || where === "off" ? along : null } : { name: next.name, point: pointAt(trail.track, next.along), along: where === "on" || where === "off" ? next.distance : null };
  const straight = distance(from, goal.point);
  const target = here && straight > 5 ? bearing(from, goal.point) : null;
  const aims: { value: Aim; label: string }[] = [{ value: "next", label: "Next point" }, { value: "start", label: "Start" }, ...(place ? [{ value: "place" as const, label: place.name ? "Shelter" : "My place" }] : [])];
  return (
    <>
      <Dial target={target} />
      {here?.kind === "simulated" ? <p className="mx-auto w-fit rounded-lg bg-ink px-2.5 py-1 text-[12.5px] font-bold text-on-accent">Simulated position</p> : null}
      <Sensor />
      <section aria-label="Target" className="rounded-2xl border border-line bg-panel p-5">
        <Segmented label="Point the compass at" value={aim === "place" && !place ? "next" : aim} onChange={setAim} options={aims} />
        <div className="mt-4 flex items-center gap-3">
          <Navigation2 className="size-6 shrink-0 text-cyan" fill="currentColor" aria-hidden="true" />
          <div className="min-w-0"><p className="truncate text-[14px] font-semibold text-muted">{goal.name}</p>{target === null ? <p className="text-[17px] font-bold">{here ? "You are there" : "Needs your position"}</p> : <Turn target={target} />}</div>
        </div>
        <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-line pt-4">
          <Readout label="Bearing" value={target === null ? "–––°" : heading(target)} />
          <Readout label={goal.along === null ? "Straight line" : "On the trail"} value={here ? lengthText(goal.along ?? straight) : "–––"} />
        </dl>
        {target !== null && goal.along !== null ? <p className="mt-3 text-[13px] leading-snug text-muted">The arrow is a straight line. The trail may bend, so follow the trail and check with the arrow.</p> : null}
        {fix && where === "far" && aim !== "place" ? <p className="mt-3 text-[13px] leading-snug text-muted">You are far from this trail.</p> : null}
      </section>
      <Calibration />
    </>
  );
}
