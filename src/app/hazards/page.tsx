import type { Metadata } from "next";
import { Hazards } from "@/components/field/hazards";
import { NotYet, Page } from "@/components/shell/page";

export const metadata: Metadata = { title: "Hazards", description: "How far to stay from the crater of Merapi, valley by valley." };

export default function HazardPage() {
  return (
    <Page title="Hazards">
      <Hazards />
      <NotYet>Evacuation shelters, first aid, the emergency bag and the medical card come in phase 4. Shelters are left out until their positions are confirmed, because a wrong arrow is worse than none.</NotYet>
    </Page>
  );
}
