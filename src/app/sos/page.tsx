import { Cross, IdCard, Phone } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { PositionCard } from "@/components/field/position-card";
import { Page } from "@/components/shell/page";
import { Message } from "@/components/sos/message";
import { Signals } from "@/components/sos/signals";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = { title: "SOS", description: "Call, whistle, flash or text for help, with your position in the forms that rescuers use." };

export default function Sos() {
  return (
    <Page title="Get help">
      <div className="grid grid-cols-2 gap-3">
        <Button asChild variant="orange" size="lg" className="h-24 flex-col gap-1"><a href="tel:115"><span className="readout flex items-center gap-2 text-[34px] leading-none font-extrabold"><Phone aria-hidden="true" />115</span><span className="text-[13px]">Search and rescue</span></a></Button>
        <Button asChild size="lg" className="h-24 flex-col gap-1"><a href="tel:112"><span className="readout flex items-center gap-2 text-[34px] leading-none font-extrabold"><Phone aria-hidden="true" />112</span><span className="text-[13px]">Any emergency</span></a></Button>
      </div>
      <div className="grid grid-cols-2 gap-3">
        <Button asChild><Link href="/hazards#first-aid"><Cross aria-hidden="true" />First aid</Link></Button>
        <Button asChild><Link href="/medical"><IdCard aria-hidden="true" />Medical card</Link></Button>
      </div>
      <Signals />
      <PositionCard strict />
      <Message />
      <section aria-labelledby="tell" className="rounded-2xl border border-line p-5">
        <h2 id="tell" className="text-[18px] font-extrabold">Tell them, in this order</h2>
        <ol className="mt-3 list-decimal space-y-2 pl-5 text-[15px] leading-relaxed marker:font-mono marker:text-muted">
          <li>Where you are: the position above, the mountain and the route</li>
          <li>What happened, and how many people are hurt</li>
          <li>Whether everybody is awake and breathing</li>
          <li>How much battery you have, and when you will call again</li>
        </ol>
        <p className="mt-4 text-[14.5px] leading-relaxed text-muted">Then stay where you are, together, and get warm.</p>
      </section>
      <p className="text-[13.5px] leading-relaxed text-muted">A call needs a phone signal, but no data. 115 is Basarnas. 112 is answered only in districts that have joined it, so try 115 first on a mountain.</p>
    </Page>
  );
}
