import React from "react";
import type { Metadata } from "next";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { SkyStage } from "@/components/skills/SkyStage";
import { Reveal } from "@/components/ui/Reveal";
import { ToolchainGrid } from "@/components/skills/ToolchainGrid";

export const metadata: Metadata = {
  title: "Constellations",
  description:
    "A star chart of Piyush Singh's skills: VLSI and digital design, signal and image processing, embedded hardware, programming and research method.",
};

export default function ConstellationsPage() {
  return (
    <>
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
        <div data-skills-hero style={{ willChange: "opacity, transform" }}>
          <SectionHeader
            spaceName="Constellations"
            title="The stars I navigate by"
            subtitle="Each star is something I've learned by building it. The lines show which skills feed into each other, and the brighter a star is, the more hours I've spent with it. Click one to see its story."
          />
        </div>
      </div>

      <SkyStage />

      <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
        <section className="mt-28">
          <Reveal>
            <p className="label">Stack &amp; lab</p>
            <h2 className="font-display mt-4 text-[34px] leading-[1.02] text-bone sm:text-[52px]">The toolchain</h2>
            <p className="mt-4 font-mono-tech text-[12px] tracking-[0.14em] text-sand uppercase">
              <span className="text-gold">✦</span> Hover or tap any tool to see where I&apos;ve used it
            </p>
          </Reveal>
          <ToolchainGrid />
        </section>
      </div>
    </>
  );
}
