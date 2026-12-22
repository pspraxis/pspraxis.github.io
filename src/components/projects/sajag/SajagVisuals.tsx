"use client";

import React from "react";
import { Architecture, Environment, Glance, Journey } from "./System";
import { FileChecker, LinkChecker, MessageChecker } from "./Checkers";
import { DnsBlock, NetworkMonitor } from "./Network";
import { Grounding, LlamaEngine } from "./Llama";
import { AppShowcase } from "./AppMock";
import { BuildStory, MessageResults, Responsible } from "./Results";

/*
 * Mk VII · Sajag (सजग), the offline scam and threat guard built for the Arm
 * Bharat AI-SoC Student Challenge 2026–27 (PS3). Facts and numbers come from
 * github.com/PiyushSingh0014/ps3-guardian-arm (main + dev branches): README,
 * results/, docs/, the Android app's resources and the Phase 1 report.
 */

/** Visual section for the Sajag mission page. */
export function SajagVisuals() {
  return (
    <section className="py-10">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="label">03 · Engineering</p>
          <h2 className="font-display mt-4 text-[34px] leading-none text-bone sm:text-[52px]">Inside Sajag</h2>
        </div>
        <p className="max-w-[400px] text-[13.5px] leading-relaxed text-dust md:text-right">
          The set-up, the architecture, every checker&apos;s algorithm, Llama on two Arm CPUs, the app and every measured number, from the project repository and
          its Phase 1 report. Click, hover and switch.
        </p>
      </div>
      <div className="space-y-4">
        <Glance />
        <Environment />
        <Architecture />
        <Journey />
        <MessageChecker />
        <LinkChecker />
        <FileChecker />
        <NetworkMonitor />
        <DnsBlock />
        <LlamaEngine />
        <Grounding />
        <AppShowcase />
        <MessageResults />
        <BuildStory />
        <Responsible />
      </div>
    </section>
  );
}
