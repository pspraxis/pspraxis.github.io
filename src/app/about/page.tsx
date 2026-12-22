import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { ParallaxLayer } from "@/components/about/ParallaxLayer";
import { Reveal } from "@/components/ui/Reveal";
import { ScaleZoom, CausalTiming, WhatIfTree } from "@/components/about/PullArt";
import { SiliconJourney } from "@/components/about/journey/SiliconJourney";
import { PartsFigure } from "@/components/about/parts/PartsFigure";
import { Chapters } from "@/components/about/Chapters";
import { CHAPTERS } from "@/lib/chapters";

export const metadata: Metadata = {
  title: "Event Horizon",
  description:
    "About Piyush Singh, dual-degree ECE student at IIITDM Kurnool, fascinated by space, time as a dimension and the multiverse, and by engineers who build, break and rebuild until it works.",
};

const CURIOSITIES = [
  {
    title: "Space & scale",
    art: <ScaleZoom />,
    text: "From nanometre CMOS gates to nebulae light-years wide, the same physics decides how energy and information move. I like working at both ends of that ruler.",
  },
  {
    title: "Time as a dimension",
    art: <CausalTiming />,
    text: "In a circuit, time is a clock edge. In relativity, it is geometry. Timing closure and causality turn out to be the same argument at different scales.",
  },
  {
    title: "The multiverse",
    art: <WhatIfTree />,
    text: "Branching worlds are a good habit of mind: always ask what if. It is how experiments get designed and how bugs get found.",
  },
];

export default function EventHorizonPage() {
  return (
    <>
    <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
      <ParallaxLayer>
        <SectionHeader
          spaceName="Event Horizon"
          legible
          title={
            <>
              Past the point of
              <br />
              <em className="font-editorial-italic whitespace-nowrap text-gold-soft [text-shadow:0_0_28px_rgba(227,176,98,0.38)]">
                no return
              </em>
            </>
          }
          subtitle="Who I am, what I build, and where my curiosity stopped being casual."
          subtitleClassName="font-sans text-[13.5px] font-light leading-relaxed tracking-[0.02em] text-bone/80 sm:text-[15px]"
          scrollCue={
            <div className="pointer-events-none mt-8 flex justify-end">
              <div className="flex flex-col items-end">
                <span className="label !text-[10px] !tracking-[0.22em] !text-bone/65">
                  SCROLL · r = 1.00 r<sub className="text-[8px]">s</sub>
                </span>
                <span className="relative mt-2.5 mr-1 block h-10 w-px overflow-hidden bg-white/15">
                  <span className="cue-line absolute inset-x-0 top-0 block h-1/2 bg-gold-soft/80" />
                </span>
              </div>
            </div>
          }
        />
      </ParallaxLayer>
    </div>

    <PartsFigure />

    <div className="mx-auto mt-32 max-w-[1440px] px-5 sm:px-8">
      <section className="grid gap-16 lg:grid-cols-12">
        <div className="lg:col-span-8 lg:col-start-3">
          <Reveal>
            <p className="font-display text-[24px] leading-[1.15] text-bone sm:text-[32px]">
              I&apos;m Piyush Singh, a dual-degree (B.Tech + M.Tech) student in Electronics &amp; Communication Engineering at IIITDM
              Kurnool.
            </p>
          </Reveal>
          <Reveal delay={0.08}>
            <div className="mt-10 space-y-6 text-[17px] leading-[1.8] text-sand">
              <p>
                I work across the full stack of modern hardware engineering—bridging mathematical algorithms, digital
                microarchitecture, and physical implementation. Rather than treating signal processing, computation, and
                circuits as separate layers, I focus on <span className="text-bone">algorithm-hardware co-design</span>:
                rethinking how demanding workloads translate into fast, low-power silicon across{" "}
                <span className="text-bone">approximate computing</span>,{" "}
                <span className="text-bone">ASIC ML accelerators</span>, and{" "}
                <span className="text-bone">neuromorphic and biomedical VLSI</span>.
              </p>
              <p>
                My work spans the full path from equations to physical systems—covering architectural exploration, RTL
                design and verification, end-to-end ASIC synthesis and physical layout, FPGA hardware acceleration, and
                board-level embedded and PCB design. That same systems lens drives my research in{" "}
                <span className="text-bone">spectrum sensing</span>,{" "}
                <span className="text-bone">radar vital-sign sensing</span>, and emerging frontiers in{" "}
                <span className="text-bone">QPU control and quantum-cryptographic hardware</span>—domains where silicon
                area, power dissipation, timing closure, and real-time throughput have to hold up against physical
                reality.
              </p>
              <p>
                Beyond independent and collaborative research, I lead the{" "}
                <span className="text-bone">CANVAS Research Lab</span> and coordinate the{" "}
                <span className="text-bone">Electronix Club</span> at IIITDM Kurnool—mentoring student teams and
                running hands-on EDA and hardware workshops so more engineers get comfortable building past simulation.
              </p>
            </div>
          </Reveal>
        </div>
      </section>

    </div>

    <SiliconJourney />

    <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
      {/* Temporarily hidden — uncomment to restore Three gravitational pulls
      <section className="mt-36">
        <Reveal>
          <p className="label">Three gravitational pulls</p>
        </Reveal>
        <div className="mt-8 grid gap-px bg-line md:grid-cols-3">
          {CURIOSITIES.map((c, i) => (
            <Reveal key={c.title} delay={i * 0.08} className="bg-void">
              <div className="flex h-full flex-col p-8 sm:p-10">
                <div className="aspect-[32/21] w-full">{c.art}</div>
                <h2 className="font-display mt-8 text-[27px] leading-[1.02] text-bone">{c.title}</h2>
                <p className="mt-4 text-[15.5px] leading-relaxed text-sand">{c.text}</p>
              </div>
            </Reveal>
          ))}
        </div>
      </section>
      */}

      <Chapters chapters={CHAPTERS} />

      <section className="mt-40 grid gap-12 lg:grid-cols-12">
        <Reveal className="lg:col-span-4">
          <p className="label">Build it, break it, build it better</p>
          <p className="mt-4 text-[15px] leading-relaxed text-sand">The MARK I principle.</p>
        </Reveal>
        <div className="lg:col-span-8">
          <Reveal>
            <blockquote className="font-display text-[40px] leading-[1.02] text-bone sm:text-[69px]">
              Prototype first. <em className="text-gilded">Iterate until it flies.</em>
            </blockquote>
          </Reveal>
          <Reveal delay={0.1}>
            <p className="mt-10 max-w-2xl text-[17px] leading-[1.8] text-sand">
              Every leap that later looks inevitable began as a rough attempt that barely held together. Invention is never a performance of perfection; it is a dialogue with reality, where each unfinished version strips away another illusion. We tend to treat the era we live in as a fixed clock, yet time is not a constant—it is a variable whose pace bends to how you choose to act. What you create doesn&apos;t just occupy this space; it changes the curvature of what comes next.
            </p>
            <p className="mt-4 max-w-2xl text-right font-editorial-italic text-[20px] tracking-[0.04em] text-gold-soft/90">
              — P.S
            </p>
          </Reveal>
          <Reveal delay={0.15} className="mt-12 flex flex-wrap gap-3">
            <Link href="/skills" className="btn btn-solid">
              Constellations →
            </Link>
            <Link href="/timeline" className="btn">
              Trajectory
            </Link>
          </Reveal>
        </div>
      </section>
    </div>
    </>
  );
}
