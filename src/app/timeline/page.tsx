import React from "react";
import type { Metadata } from "next";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { RocketTimeline } from "@/components/timeline/RocketTimeline";
import { getAllTimeline } from "@/lib/content";

export const metadata: Metadata = {
  title: "Trajectory",
  description:
    "Experience: research intern at the DVDT Lab, IIT Mandi; lab lead at CANVAS Research Lab and VLSI lead at the Electronix Club, IIITDM Kurnool; summer intern at BSNL.",
};

export default function TrajectoryPage() {
  const timeline = getAllTimeline().map((t) => t.meta);

  return (
    <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
      <SectionHeader
        spaceName="Trajectory"
        title="The flight path so far"
        subtitle="Research labs, industry and the communities I help run. Scroll to light the path."
      />
      <RocketTimeline items={timeline} />
    </div>
  );
}

