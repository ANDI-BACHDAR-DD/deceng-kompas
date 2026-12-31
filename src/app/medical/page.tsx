import type { Metadata } from "next";
import { MedicalCard } from "@/components/medical/card";
import { Page } from "@/components/shell/page";

export const metadata: Metadata = { title: "Medical card", description: "An emergency card with a QR code that works without a connection and stays on your phone." };

export default function MedicalPage() {
  return <Page title="Medical card"><MedicalCard /></Page>;
}
