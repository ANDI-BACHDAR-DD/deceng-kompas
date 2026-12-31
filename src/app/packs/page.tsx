import type { Metadata } from "next";
import { Install } from "@/components/packs/install";
import { GpxDrop } from "@/components/packs/gpx-drop";
import { OwnTrails } from "@/components/packs/own-trails";
import { PackCard } from "@/components/packs/pack-card";
import { Readiness } from "@/components/packs/readiness";
import { Page } from "@/components/shell/page";
import { PACK_IDS } from "@/data/packs";
import { SITE } from "@/lib/site";

export const metadata: Metadata = { title: "Mountain packs", description: "Merapi, Merbabu and Rinjani on your phone, for places without a signal." };

const link = "underline decoration-line-strong underline-offset-4 hover:text-ink";

export default function Packs() {
  return (
    <Page title="Mountain packs" lead="Relief, trail and checkpoints of each mountain, kept on this phone. All three together are smaller than one photo. The detailed map is a download of its own." className="max-w-[1180px]">
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <div className="space-y-4 lg:col-span-3 lg:grid lg:grid-cols-[2fr_1fr] lg:items-start lg:gap-4 lg:space-y-0"><Readiness /><Install /></div>
        {PACK_IDS.map((id) => <PackCard key={id} id={id} />)}
        <OwnTrails />
      </div>
      <GpxDrop />
      <section aria-labelledby="sources" className="max-w-[70ch] pt-6 text-[14px] leading-relaxed text-muted">
        <h2 id="sources" className="text-[18px] font-extrabold text-ink">Where this comes from</h2>
        <p className="mt-2">Trails and checkpoints: © <a className={link} href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>, read on 31 December 2026. The posts of Rinjani: GPS points published by <a className={link} href="https://rinjanidawnadventures.com/mount-rinjani-trek-distance-elevation/" target="_blank" rel="noreferrer">Rinjani Dawn Adventures</a>. Heights: <a className={link} href="https://registry.opendata.aws/terrain-tiles/" target="_blank" rel="noreferrer">Terrain Tiles</a> on AWS, one height every 38 m, so cliffs and small gullies are smoother here than in reality. Detailed map: map data © OpenStreetMap contributors, SRTM; map style © <a className={link} href="https://opentopomap.org" target="_blank" rel="noreferrer">OpenTopoMap</a> (CC-BY-SA). Volunteers run its server, so the app saves only a narrow strip along each trail.</p>
        <p className="mt-3">This app helps a map, a guide and good judgement. It does not replace them.</p>
        <p className="mt-6 border-t border-line pt-5">Made by <a className={link} href={SITE.author.url} target="_blank" rel="noreferrer">{SITE.author.name}</a>. <a className={link} href={SITE.author.linkedin} target="_blank" rel="noreferrer">LinkedIn</a>, <a className={link} href={SITE.repo} target="_blank" rel="noreferrer">source code</a>.</p>
      </section>
    </Page>
  );
}
