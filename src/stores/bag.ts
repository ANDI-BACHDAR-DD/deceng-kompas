import { create } from "zustand";
import { BAG_IDS } from "@/data/bag";
import { readSetting, writeSetting } from "@/db/settings";

type Bag = {
  packed: readonly string[];
  /** How many people the bag is for. Not the group on the mountain, which the SMS counts. */
  people: number;
  /** The last time that something was ticked. */
  at: number | null;
  boot: () => Promise<void>;
  toggle: (id: string) => void;
  setPeople: (people: number) => void;
  empty: () => void;
};
const KEY = "bag";
const keep = ({ packed, people, at }: Bag) => void writeSetting(KEY, { packed, people, at }).catch(() => undefined);

/** Reads what is stored, and leaves out whatever is no longer on the list. */
export function restoreBag(stored: unknown): Pick<Bag, "packed" | "people" | "at"> {
  const { packed, people, at } = (typeof stored === "object" && stored !== null ? stored : {}) as { packed?: unknown; people?: unknown; at?: unknown };
  return {
    packed: Array.isArray(packed) ? BAG_IDS.filter((id) => packed.includes(id)) : [],
    people: typeof people === "number" && people >= 1 && people <= 20 ? Math.round(people) : 1,
    at: typeof at === "number" ? at : null,
  };
}

export const useBag = create<Bag>((set, get) => ({
  packed: [],
  people: 1,
  at: null,
  async boot() {
    const stored = await readSetting(KEY).catch(() => null);
    if (stored) set(restoreBag(stored));
  },
  toggle(id) {
    const { packed } = get();
    set({ packed: packed.includes(id) ? packed.filter((other) => other !== id) : [...packed, id], at: Date.now() });
    keep(get());
  },
  setPeople(people) {
    set({ people: Math.min(20, Math.max(1, people)) });
    keep(get());
  },
  empty() {
    set({ packed: [], at: null });
    keep(get());
  },
}));
