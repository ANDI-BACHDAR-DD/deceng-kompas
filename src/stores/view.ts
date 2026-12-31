import { create } from "zustand";

/** What the map is fitted to. Null as soon as somebody moves it by hand. */
export type Span = "trail" | "area" | "me";

type View = {
  span: Span | null;
  setSpan: (span: Span | null) => void;
  /** A place on the trail that somebody points at in the profile, in metres from the start. */
  probe: { along: number; pinned: boolean } | null;
  setProbe: (probe: View["probe"]) => void;
};

export const useView = create<View>((set) => ({ span: "trail", setSpan: (span) => set({ span }), probe: null, setProbe: (probe) => set({ probe }) }));
