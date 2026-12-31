import type { Metadata } from "next";
import { Course } from "@/components/field/course";
import { NotYet, Page } from "@/components/shell/page";

export const metadata: Metadata = { title: "Compass", description: "Direction of travel, and the bearing to the next checkpoint." };

export default function Compass() {
  return (
    <Page title="Compass">
      <Course />
      <NotYet>The dial follows the way you walk, from GPS, so it stands still when you do. The magnetic compass and coordinates for rescuers in DMS and UTM come in phase 3.</NotYet>
    </Page>
  );
}
