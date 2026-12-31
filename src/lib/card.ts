import type { Contact } from "@/stores/help";
import type { Person } from "./message";

export type Row = { label: string; id: string; value: string };

/** What somebody who finds a person has to know, the most urgent first. Only what was filled in. */
export function cardRows(person: Person, contacts: readonly Contact[]): Row[] {
  const rows: Row[] = [
    { label: "Name", id: "Nama", value: person.name },
    { label: "Born", id: "Lahir", value: person.born },
    { label: "Blood type", id: "Gol. darah", value: person.blood },
    { label: "Allergies", id: "Alergi", value: person.allergies },
    { label: "Conditions", id: "Penyakit", value: person.conditions },
    { label: "Medicines", id: "Obat rutin", value: person.medicines },
    { label: "Also", id: "Catatan", value: person.note },
    ...contacts.slice(0, 2).map((contact) => ({ label: "Call", id: "Hubungi", value: `${contact.name} ${contact.number}` })),
  ];
  return rows.map((row) => ({ ...row, value: row.value.trim() })).filter((row) => row.value);
}

/** The text in the QR code. Plain words, so that every camera shows them without a connection. */
export const cardText = (rows: readonly Row[]): string => ["KARTU DARURAT / ICE", ...rows.map((row) => `${row.id}: ${row.value}`)].join("\n");
