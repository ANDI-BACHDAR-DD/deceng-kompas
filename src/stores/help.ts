import { create } from "zustand";
import { readSetting, writeSetting } from "@/db/settings";
import { NOBODY, type Language, type Person } from "@/lib/message";

export type Contact = { id: string; name: string; number: string };
export const BLOOD = ["A+", "A-", "B+", "B-", "AB+", "AB-", "O+", "O-"] as const;

type Kept = { person: Person; people: number; contacts: Contact[]; language: Language };
type Help = Kept & {
  /** Whether the last change reached the storage of the phone. */
  safe: boolean;
  boot: () => Promise<void>;
  change: (part: Partial<Kept>) => void;
};

const KEY = "help";
const text = (value: unknown, most: number) => (typeof value === "string" ? value.slice(0, most) : "");
const record = (value: unknown): Record<string, unknown> => (typeof value === "object" && value !== null ? (value as Record<string, unknown>) : {});

/** Reads what is stored, and leaves out whatever does not look right. */
export function restore(stored: unknown): Partial<Kept> {
  const all = record(stored);
  const person = record(all.person);
  const blood = text(person.blood, 3);
  return {
    person: { name: text(person.name, 40), blood: (BLOOD as readonly string[]).includes(blood) ? blood : "", note: text(person.note, 80), born: text(person.born, 20), allergies: text(person.allergies, 80), conditions: text(person.conditions, 80), medicines: text(person.medicines, 80) },
    people: typeof all.people === "number" && all.people >= 1 && all.people <= 99 ? Math.round(all.people) : 1,
    contacts: (Array.isArray(all.contacts) ? all.contacts : []).map(record).filter((contact) => /^\+\d{8,15}$/.test(text(contact.number, 20))).slice(0, 5).map((contact) => ({ id: text(contact.id, 40) || crypto.randomUUID(), name: text(contact.name, 30), number: text(contact.number, 20) })),
    language: all.language === "en" ? "en" : "id",
  };
}

export const useHelp = create<Help>((set, get) => ({
  person: NOBODY,
  people: 1,
  contacts: [],
  language: "id",
  safe: true,
  async boot() {
    try {
      const stored = await readSetting(KEY);
      if (stored) set(restore(stored));
    } catch {
      set({ safe: false });
    }
  },
  change(part) {
    set(part);
    const { person, people, contacts, language } = get();
    writeSetting(KEY, { person, people, contacts, language }).then(
      () => set({ safe: true }),
      () => set({ safe: false }),
    );
  },
}));
