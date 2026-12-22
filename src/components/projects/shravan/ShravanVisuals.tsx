"use client";

import React from "react";
import { ConceptBanner, Glance, Impact } from "./Overview";
import { Architecture } from "./Architecture";
import { SelfTest } from "./SelfTest";
import { Compression, SelfFit } from "./SelfFit";
import { AidLive, Feedback } from "./AidChain";
import { FixedPoint, Realtime } from "./Realtime";
import { Checks, References, Roadmap } from "./Plan";
import { FitProvider } from "./state";

/*
 * Mk VIII · Shravan, an idea-stage mission: a hearing aid that tests, fits
 * and tunes itself on C-DAC's ARIES v3.0 (THEJAS32 RISC-V). Everything comes
 * from the team's two-page proposal. Nothing has been built, so results are
 * marked simulated or estimated, and the live demos are simplified models.
 */

/** Visual section for the Shravan mission page. */
export function ShravanVisuals() {
  return (
    <section className="py-10">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="label">03 · Engineering · concept</p>
          <h2 className="font-display mt-4 text-[34px] leading-none text-bone sm:text-[52px]">Inside Shravan</h2>
        </div>
        <p className="max-w-[400px] text-[13.5px] leading-relaxed text-dust md:text-right">
          The architecture and every algorithm from the proposal, as live models: the self-test, the NAL-R fit, compression, the feedback canceller and the
          real-time budget. Click, drag and switch.
        </p>
      </div>
      <FitProvider>
        <div className="space-y-4">
          <ConceptBanner />
          <Glance />
          <Architecture />
          <SelfTest />
          <SelfFit />
          <Compression />
          <AidLive />
          <Feedback />
          <Realtime />
          <FixedPoint />
          <Checks />
          <Roadmap />
          <Impact />
          <References />
        </div>
      </FitProvider>
    </section>
  );
}
