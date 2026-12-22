import React from "react";
import type { Metadata } from "next";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { MissionList } from "@/components/projects/MissionList";
import { getAllProjects } from "@/lib/content";

export const metadata: Metadata = {
  title: "Missions",
  description:
    "Hardware by Piyush Singh: a YOLOv3-Tiny FPGA accelerator, an 8-bit processor taken RTL to GDSII, a script-built transistor cell library, neural networks built from scratch, audio-visual zooming, PCBs and an edge scam classifier.",
};


export default function MissionsPage() {
  const projects = getAllProjects();

  return (
    <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
      <SectionHeader
        spaceName="Missions"
        title="Flown and in flight"
        subtitle="To build is to find out where your certainty ends."
        aside={
          <>
            <div>{String(projects.length).padStart(2, "0")} missions logged</div>
            <div>VLSI · FPGA · DSP · PCB</div>
          </>
        }
      />

      <MissionList projects={projects.map((p) => p.meta)} />
    </div>
  );
}
