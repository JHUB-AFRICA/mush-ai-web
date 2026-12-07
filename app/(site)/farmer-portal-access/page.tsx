import type { Metadata } from "next";
import LegalDocument from "@/components/legal/LegalDocument";
import { OUTGROWER } from "@/lib/legal/outgrower";

export const metadata: Metadata = {
  title: "Outgrower Agreement | SmartMushroom Kenya",
  description:
    "SmartMushroom outgrower collaboration framework for mushroom farmers, spawn supply, pumice grow rooms, and Mush AI monitoring.",
};

export default function OutgrowerAgreementPage() {
  return <LegalDocument doc={OUTGROWER} />;
}
