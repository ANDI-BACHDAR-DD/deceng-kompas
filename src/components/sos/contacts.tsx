"use client";

import { UserPlus } from "lucide-react";
import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { box, label } from "@/components/ui/field";
import { phoneNumber } from "@/lib/message";
import { useHelp } from "@/stores/help";

/** Adds somebody to call or to text. The SOS message and the medical card share the same people. */
export function AddContact() {
  const { contacts, change } = useHelp();
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState("");
  const [number, setNumber] = useState("");
  const [wrong, setWrong] = useState(false);
  function add(event: FormEvent) {
    event.preventDefault();
    const clean = phoneNumber(number);
    if (!clean) return setWrong(true);
    change({ contacts: [...contacts, { id: crypto.randomUUID(), name: name.trim() || clean, number: clean }] });
    setName("");
    setNumber("");
    setWrong(false);
    setAdding(false);
  }
  if (!adding) return contacts.length < 5 ? <Button variant="ghost" className="w-full" onClick={() => setAdding(true)}><UserPlus />Add a contact</Button> : null;
  return (
    <form onSubmit={add} className="space-y-3 rounded-xl border border-line p-4">
      <div><label htmlFor="contact-name" className={label}>Name</label><input id="contact-name" className={box} value={name} maxLength={30} autoComplete="off" onChange={(event) => setName(event.target.value)} /></div>
      <div><label htmlFor="contact-number" className={label}>Mobile number</label><input id="contact-number" className={box} value={number} type="tel" inputMode="tel" autoComplete="off" placeholder="0812 3456 7890" aria-invalid={wrong} aria-describedby={wrong ? "contact-wrong" : undefined} onChange={(event) => { setNumber(event.target.value); setWrong(false); }} />{wrong ? <p id="contact-wrong" role="alert" className="mt-1.5 text-[13px] text-orange-ink">This is not a full phone number.</p> : null}</div>
      <div className="flex gap-2"><Button type="submit" size="sm" variant="ink" className="flex-1">Save contact</Button><Button size="sm" variant="ghost" onClick={() => setAdding(false)}>Cancel</Button></div>
    </form>
  );
}
