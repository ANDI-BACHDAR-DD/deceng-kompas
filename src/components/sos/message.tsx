"use client";

import { Minus, Plus, Send, Trash2 } from "lucide-react";
import Link from "next/link";
import { AddContact } from "@/components/sos/contacts";
import { Button } from "@/components/ui/button";
import { CopyButton } from "@/components/ui/copy-button";
import { box, label } from "@/components/ui/field";
import { Segmented } from "@/components/ui/segmented";
import { useNavigation } from "@/hooks/use-navigation";
import { usePlace } from "@/hooks/use-place";
import { compose, parts, smsLink } from "@/lib/message";
import { BLOOD, useHelp } from "@/stores/help";

/** A text message with everything that rescuers ask first. The phone sends it, over the voice network, without data. */
export function Message() {
  const { person, people, contacts, language, safe, change } = useHelp();
  const { trail, along, where } = useNavigation();
  const place = usePlace();
  const practice = place?.kind === "simulated";
  const text = compose({ place, trail: { name: `${trail.mountain}, ${trail.route}`, along: (where === "on" || where === "off") && place && place.kind !== "last" ? along : null, start: trail.checkpoints[0]!.name }, person, people, practice, offset: -new Date(place?.at ?? 0).getTimezoneOffset() }, language);
  const count = parts(text);
  return (
    <section aria-labelledby="message" className="rounded-2xl border border-line bg-panel p-5">
      <div className="flex items-center justify-between gap-3"><h2 id="message" className="text-[20px] font-extrabold">Text message</h2><Segmented label="Language of the message" value={language} onChange={(next) => change({ language: next })} options={[{ value: "id", label: "ID", name: "Indonesian" }, { value: "en", label: "EN", name: "English" }]} /></div>
      <p className="mt-1.5 text-[14px] leading-relaxed text-muted">An SMS often gets through where a call breaks off. 115 is for calls, so send this to people who can call for you, and to your basecamp.</p>
      <div className="relative mt-4 rounded-xl border border-line bg-canvas p-4 pr-13">
        <p data-testid="sms" className="text-[14.5px] leading-relaxed whitespace-pre-line [overflow-wrap:anywhere]">{text}</p>
        <CopyButton text={text} name="Message" className="absolute top-1.5 right-1.5" />
      </div>
      <p className="mt-2 text-[13px] text-muted">{practice ? "The simulator is on, so this is marked as practice. " : ""}{count === 1 ? "Goes out as one SMS." : `Goes out as ${count} SMS.`}</p>
      <div className="mt-4 space-y-2">
        {contacts.map((contact) => (
          <div key={contact.id} className="flex gap-2">
            <Button asChild variant="orange" className="min-w-0 flex-1 justify-start"><a href={smsLink(contact.number, text)}><Send aria-hidden="true" /><span className="truncate">{contact.name}</span></a></Button>
            <Button size="icon" variant="ghost" className="size-13" aria-label={`Remove ${contact.name}`} onClick={() => change({ contacts: contacts.filter((other) => other.id !== contact.id) })}><Trash2 /></Button>
          </div>
        ))}
        <Button asChild variant={contacts.length ? "outline" : "orange"} className="w-full"><a href={smsLink("", text)}><Send aria-hidden="true" />{contacts.length ? "Send to somebody else" : "Open in messages"}</a></Button>
        <AddContact />
      </div>
      <details className="mt-4 border-t border-line pt-1">
        <summary className="flex min-h-12 cursor-pointer list-none items-center justify-between text-[15px] font-bold">About you<span className="text-[13.5px] font-semibold text-muted">{[person.name, person.blood].filter(Boolean).join(", ") || "Fill in before you leave"}</span></summary>
        <div className="grid gap-3 pt-1 pb-2 min-[400px]:grid-cols-2">
          <div className="min-[400px]:col-span-2"><label htmlFor="me" className={label}>Your name</label><input id="me" className={box} value={person.name} maxLength={40} autoComplete="name" onChange={(event) => change({ person: { ...person, name: event.target.value } })} /></div>
          <div><label htmlFor="blood" className={label}>Blood type</label><select id="blood" className={box} value={person.blood} onChange={(event) => change({ person: { ...person, blood: event.target.value } })}><option value="">Leave out</option>{BLOOD.map((type) => <option key={type}>{type}</option>)}</select></div>
          <div role="group" aria-labelledby="people"><p id="people" className={label}>People with you, and you</p><div className="flex items-center gap-1"><Button size="icon" className="size-12" aria-label="One person less" disabled={people <= 1} onClick={() => change({ people: people - 1 })}><Minus /></Button><p className="readout flex-1 text-center text-[20px] font-bold" aria-live="polite">{people}</p><Button size="icon" className="size-12" aria-label="One person more" disabled={people >= 99} onClick={() => change({ people: people + 1 })}><Plus /></Button></div></div>
          <div className="min-[400px]:col-span-2"><label htmlFor="note" className={label}>What rescuers should know</label><input id="note" className={box} value={person.note} maxLength={80} placeholder="Broken ankle, allergic to penicillin" autoComplete="off" onChange={(event) => change({ person: { ...person, note: event.target.value } })} /></div>
        </div>
        <p className="pb-2 text-[13px] leading-relaxed text-muted">{safe ? "Kept on this phone only. It leaves the phone in the message that you send yourself, and on the medical card if you show it." : "This browser can't store it, so it is gone when you close the app."} <Link href="/medical" className="font-semibold text-ink underline decoration-line-strong underline-offset-4">Fill in the medical card</Link></p>
      </details>
    </section>
  );
}
