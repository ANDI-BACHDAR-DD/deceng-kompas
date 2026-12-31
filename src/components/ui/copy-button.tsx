"use client";

import { Copy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useUi } from "@/stores/ui";

export function CopyButton({ text, name, className }: { text: string; name: string; className?: string }) {
  const say = useUi((state) => state.say);
  async function copy() {
    try {
      await navigator.clipboard.writeText(text);
      say(`${name} copied`);
    } catch {
      say("Copying was refused. Write it down instead");
    }
  }
  return <Button size="icon" variant="ghost" aria-label={`Copy ${name}`} title={`Copy ${name}`} onClick={() => void copy()} className={className}><Copy /></Button>;
}
