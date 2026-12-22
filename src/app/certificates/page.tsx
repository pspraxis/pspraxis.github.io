import React from "react";
import type { Metadata } from "next";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { CertificatesGrid } from "@/components/certificates/CertificatesGrid";
import { getAllCertificates } from "@/lib/content";

export const metadata: Metadata = {
  title: "Achievements",
  description:
    "Verified certificates, technical tracks, and milestones earned by Piyush Singh.",
};

export default function AchievementsPage() {
  const certificates = getAllCertificates().map((c) => c.meta);

  return (
    <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
      <SectionHeader
        spaceName="Achievements"
        title="Marks along the way"
        subtitle="Certificates, credentials and milestones. Open any card to see the full certificate."
      />
      <CertificatesGrid certificates={certificates} />
    </div>
  );
}

