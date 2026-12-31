import type { Metadata } from "next";
import { HazardView } from "@/components/hazards/view";
import { Page } from "@/components/shell/page";

export const metadata: Metadata = { title: "Hazards", description: "Official hazard zones and shelters of Merapi, first aid, and the emergency bag. All of it without a connection." };

export default function HazardPage() {
  return <Page title="Hazard & Med"><HazardView /></Page>;
}
