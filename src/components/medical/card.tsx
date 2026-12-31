"use client";

import { ImageDown, Phone, Trash2 } from "lucide-react";
import { Fragment, useMemo, useState } from "react";
import { encode } from "uqr";
import { AddContact } from "@/components/sos/contacts";
import { Button } from "@/components/ui/button";
import { box, label } from "@/components/ui/field";
import { cardRows, cardText } from "@/lib/card";
import type { Person } from "@/lib/message";
import { lockScreen } from "@/lib/picture";
import { BLOOD, useHelp } from "@/stores/help";
import { useUi } from "@/stores/ui";

/** Black squares on a light ground, also at night, because a camera needs the contrast. */
function Code({ text }: { text: string }) {
  const { path, size } = useMemo(() => {
    const qr = encode(text, { ecc: "M", border: 3 });
    return { size: qr.size, path: qr.data.flatMap((line, y) => line.map((dark, x) => (dark ? `M${x} ${y}h1v1h-1z` : ""))).join("") };
  }, [text]);
  return <svg data-testid="code" viewBox={`0 0 ${size} ${size}`} role="img" aria-label="QR code with the text of this card" className="mx-auto w-full max-w-[300px] rounded-xl bg-ink" shapeRendering="crispEdges"><path d={path} fill="#000" /></svg>;
}

const FIELDS: { key: Exclude<keyof Person, "blood">; name: string; most: number; hint: string; wide?: boolean; fill?: string }[] = [
  { key: "name", name: "Full name", most: 40, hint: "As on your KTP", wide: true, fill: "name" },
  { key: "born", name: "Born", most: 20, hint: "12 May 1994" },
  { key: "allergies", name: "Allergies", most: 80, hint: "Penicillin, peanuts, bee stings", wide: true },
  { key: "conditions", name: "Conditions", most: 80, hint: "Asthma, diabetes, epilepsy, pregnant", wide: true },
  { key: "medicines", name: "Medicines you take", most: 80, hint: "Name and dose", wide: true },
  { key: "note", name: "What else rescuers should know", most: 80, hint: "Contact lenses, speaks Javanese", wide: true },
];

export function MedicalCard() {
  const { person, contacts, safe, change } = useHelp();
  const [busy, setBusy] = useState(false);
  const rows = cardRows(person, contacts);
  const text = cardText(rows);
  const say = useUi((state) => state.say);
  async function save() {
    setBusy(true);
    try {
      const url = URL.createObjectURL(await lockScreen(rows, text));
      const link = document.createElement("a");
      link.href = url;
      link.download = "emergency-card.png";
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      say("Picture saved. Set it as your lock screen");
    } catch {
      say("This browser can't make the picture. Take a screenshot instead");
    }
    setBusy(false);
  }
  return (
    <>
      {rows.length ? (
        <section aria-label="Card" className="overflow-hidden rounded-2xl border-2 border-orange">
          <p className="bg-orange px-5 py-2.5 text-[15px] font-extrabold text-on-accent">Kartu darurat / Emergency card</p>
          <dl className="divide-y divide-line px-5">
            {rows.map((row, i) => (
              <div key={`${row.label}-${i}`} className="py-3.5">
                <dt className="text-[13px] font-semibold text-muted">{row.id} / {row.label}</dt>
                <dd className={row.label === "Blood type" ? "readout mt-0.5 text-[40px] leading-none font-extrabold" : "mt-0.5 text-[20px] leading-snug font-extrabold [overflow-wrap:anywhere]"}>
                  {row.label === "Call" ? <a href={`tel:${row.value.split(" ").pop()}`} className="flex min-h-11 items-center gap-3"><Phone className="size-5 shrink-0 text-orange-ink" aria-hidden="true" /><span>{row.value}</span></a> : row.value}
                </dd>
              </div>
            ))}
          </dl>
          <div className="border-t border-line p-5"><Code text={text} /><p className="mt-3 text-center text-[13.5px] leading-relaxed text-muted">Any phone camera reads this, without a connection. So can anybody who sees it.</p></div>
        </section>
      ) : <p className="rounded-2xl border border-line bg-panel p-5 text-[15px] leading-relaxed">Fill in what you want a stranger to know if you can&apos;t speak. The card and its QR code appear here as you type.</p>}

      {rows.length ? (
        <section aria-labelledby="lock" className="rounded-2xl border border-line bg-panel p-5">
          <h2 id="lock" className="text-[18px] font-extrabold">On the lock screen</h2>
          <p className="mt-1.5 text-[14.5px] leading-relaxed text-muted">Nobody can open this app while your phone is locked. Save the card as a picture and set it as your lock screen before you leave. Everybody who picks up the phone can then read it.</p>
          <Button className="mt-4 w-full" disabled={busy} onClick={() => void save()}><ImageDown aria-hidden="true" />{busy ? "Making the picture" : "Save as lock screen"}</Button>
          <p className="mt-3 text-[13.5px] leading-relaxed text-muted">Your phone has a place for this too: Medical ID in Health on an iPhone, and Emergency information in the settings of most Android phones. Rescuers look there first.</p>
        </section>
      ) : null}

      <section aria-labelledby="about" className="pt-4">
        <h2 id="about" className="text-[20px] font-extrabold">What the card says</h2>
        <p className="mt-1.5 text-[14px] leading-relaxed text-muted">{safe ? "Kept on this phone only. Nothing is sent. Leave out whatever you don't want others to read." : "This browser can't store it, so it is gone when you close the app."}</p>
        <div className="mt-4 grid gap-4 min-[400px]:grid-cols-2">
          {FIELDS.map((field) => (
            <Fragment key={field.key}>
              {/* Next to the date of birth, before the long lines. */}
              {field.key === "allergies" ? <div><label htmlFor="card-blood" className={label}>Blood type</label><select id="card-blood" className={box} value={person.blood} onChange={(event) => change({ person: { ...person, blood: event.target.value } })}><option value="">Leave out</option>{BLOOD.map((type) => <option key={type}>{type}</option>)}</select></div> : null}
              <div className={field.wide ? "min-[400px]:col-span-2" : undefined}>
              <label htmlFor={`card-${field.key}`} className={label}>{field.name}</label>
              <input id={`card-${field.key}`} className={box} value={person[field.key]} maxLength={field.most} placeholder={field.hint} autoComplete={field.fill ?? "off"} onChange={(event) => change({ person: { ...person, [field.key]: event.target.value } })} />
              </div>
            </Fragment>
          ))}
        </div>
        <h3 className="mt-6 text-[16px] font-bold tracking-normal">Who to call</h3>
        <p className="mt-1 text-[13.5px] text-muted">The first two go on the card. The SOS message uses the same people.</p>
        <ul className="mt-2">
          {contacts.map((contact) => <li key={contact.id} className="flex min-h-14 items-center gap-3 border-t border-line"><p className="min-w-0 flex-1 truncate text-[15px] font-bold">{contact.name}<span className="readout ml-2.5 font-semibold text-muted">{contact.number}</span></p><Button size="icon" variant="ghost" aria-label={`Remove ${contact.name}`} onClick={() => change({ contacts: contacts.filter((other) => other.id !== contact.id) })}><Trash2 /></Button></li>)}
        </ul>
        <div className="mt-2"><AddContact /></div>
      </section>
    </>
  );
}
