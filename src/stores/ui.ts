import { create } from "zustand";

/** What Chrome hands over when the app can be installed. Not in the DOM types yet. */
export interface InstallPromptEvent extends Event {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
}
/** "ready" means that the browser confirmed every page and file of the app as stored. */
export type Shell = "checking" | "saving" | "ready" | "unsupported";

type Ui = {
  toast: { id: number; text: string } | null;
  install: InstallPromptEvent | null;
  shell: Shell;
  /** Whether the browser promised not to clean up the storage by itself. Null while unknown. */
  kept: boolean | null;
  say: (text: string) => void;
  hush: () => void;
  set: (part: Partial<Pick<Ui, "install" | "shell" | "kept">>) => void;
};

export const useUi = create<Ui>((set) => ({
  toast: null,
  install: null,
  shell: "checking",
  kept: null,
  say: (text) => set({ toast: { id: Date.now(), text } }),
  hush: () => set({ toast: null }),
  set: (part) => set(part),
}));
