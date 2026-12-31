import type { Metadata } from "next";
import { Converter } from "@/components/field/converter";
import { Course } from "@/components/field/course";
import { PositionCard } from "@/components/field/position-card";
import { Page } from "@/components/shell/page";

export const metadata: Metadata = { title: "Compass", description: "A compass for true north, the bearing to a target, and positions in DMS, UTM and Plus Code." };

export default function Compass() {
  return (
    <Page title="Compass">
      <Course />
      <PositionCard />
      <Converter />
    </Page>
  );
}
