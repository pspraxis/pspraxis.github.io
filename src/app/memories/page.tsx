import React from "react";
import type { Metadata } from "next";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { MemoriesGallery } from "@/components/memories/MemoriesGallery";
import { getAllMemories } from "@/lib/content";

export const metadata: Metadata = {
  title: "Time Capsule",
  description:
    "Photo memories and milestones along Piyush Singh's timeline, grouped by year.",
};

export default function TimeCapsulePage() {
  const memories = getAllMemories().map((m) => m.meta);

  return (
    <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
      <SectionHeader
        spaceName="Time Capsule"
        title="Light from earlier"
        subtitle="Every photograph is old light, like every star."
      />
      <MemoriesGallery memories={memories} />
      <div className="mt-20 flex items-center justify-center gap-4 pb-6">
        <span className="h-px w-10 bg-bone/20" aria-hidden="true" />
        <p className="label">More uploading soon</p>
        <span className="h-px w-10 bg-bone/20" aria-hidden="true" />
      </div>
    </div>
  );
}

