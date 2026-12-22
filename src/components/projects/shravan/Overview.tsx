"use client";

import React from "react";
import { motion } from "framer-motion";
import { BONE, CARD, CardHead, GOLD, ICE, ICE2, Stat, Tag } from "../sajag/kit";

/*
 * Mk VIII · Shravan is an idea-stage mission. Every fact here comes from the
 * team's two-page proposal ("Shravan: A Low-Cost Hearing Aid That Tests,
 * Fits and Tunes Itself on India's THEJAS32 RISC-V SoC").
 */

/** The banner that tells a visitor nothing has been built yet. */
export function ConceptBanner() {
  return (
    <div className="relative overflow-hidden rounded-[28px] border border-dashed border-[#8FB3FF]/40 bg-[#8FB3FF]/[0.04] px-7 py-6 sm:px-10">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <span className="inline-flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-[0.24em] text-blue">
          <span className="h-2 w-2 rounded-full border border-blue" />
          Concept · not built yet
        </span>
        <p className="max-w-3xl text-[14px] leading-relaxed text-sand">
          Shravan exists as a written proposal and a MATLAB model. There is no firmware, board or hardware yet. Numbers marked{" "}
          <span className="text-bone">simulated</span> come from that model; numbers marked <span className="text-bone">estimated</span> are the team&apos;s own
          estimates; the live demos on this page are simplified models that show how each step works.
        </p>
      </div>
    </div>
  );
}

const MODES = [
  {
    k: "01",
    t: "Self-test",
    d: "Plays pure tones from 250 Hz to 6 kHz into the earphone and finds the wearer's threshold at each one with the clinical Hughson–Westlake method.",
    c: GOLD,
  },
  {
    k: "02",
    t: "Self-fit",
    d: "Turns that audiogram into target gains with the NAL-R rule, then solves all eight band gains together so the overlapping bands add up to the target.",
    c: ICE2,
  },
  {
    k: "03",
    t: "Aid",
    d: "Runs every sample through an 8-band compressive hearing-aid chain inside one 16 kHz interrupt, with noise suppression and a feedback canceller.",
    c: ICE,
  },
];

/** 01 · The idea at a glance. */
export function Glance() {
  return (
    <div className={CARD}>
      <CardHead n="01" kicker="The idea" title="A hearing aid that tests, fits and tunes itself, on Indian silicon">
        <Tag color={ICE}>Proposal · Stage 1</Tag>
      </CardHead>
      <p className="mt-5 max-w-3xl text-[15px] leading-relaxed text-sand">
        Fitting a hearing aid needs a hearing test, a prescription and a tuned device, which usually means an audiologist in a city clinic. Shravan would do all
        three on one board, with no clinic and no phone: C-DAC&apos;s ARIES v3.0 with the THEJAS32 SoC, a VEGA ET1031 RV32IM core at 100 MHz.
      </p>

      <div className="mt-9 grid gap-px overflow-hidden rounded-[18px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-4">
        <Stat v="63 M" k="people in India with significant hearing loss" s="WHO India, 2023" />
        <Stat v="≈1.4 %" k="of them wear a hearing aid" s="industry figure citing WHO data" />
        <Stat v="Rs 40k+" k="per ear for a decent digital aid" color={GOLD} s="plus trips to a city clinic" />
        <Stat v="≈Rs 1.4k" k="planned parts for Shravan" color={ICE} s="≈Rs 1,100 chain + ≈Rs 300 THEJAS32" />
      </div>

      <div className="mt-10 grid gap-4 md:grid-cols-3">
        {MODES.map((m, i) => (
          <motion.div
            key={m.k}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: 0.6, delay: i * 0.12 }}
            className="relative rounded-[20px] border border-white/[0.07] bg-black/30 p-6"
          >
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.24em]" style={{ color: m.c }}>
              Mode {m.k}
            </p>
            <p className="font-display mt-3 text-[24px] leading-none" style={{ color: BONE }}>
              {m.t}
            </p>
            <p className="mt-3 text-[13.5px] leading-relaxed text-sand">{m.d}</p>
            {i < 2 && (
              <span aria-hidden className="absolute -right-3 top-1/2 z-10 hidden h-6 w-6 -translate-y-1/2 place-items-center rounded-full border border-white/10 bg-[#090a0e] text-[12px] text-dust md:grid">
                →
              </span>
            )}
          </motion.div>
        ))}
      </div>
      <p className="mt-6 max-w-3xl text-[13px] leading-relaxed text-dust">
        If the wearer&apos;s hearing changes, they run the test again and the aid retunes itself. Fitting without an audiologist is not far-fetched: a 2024
        crossover trial found two self-fitting methods gave similar results, and another study found self-fitting no worse than a professional fit.
      </p>
    </div>
  );
}

const COST = [
  { k: "Shravan, planned parts", v: 1400, c: ICE, s: "≈Rs 1,100 signal chain + ≈Rs 300 THEJAS32 · estimate" },
  { k: "Reference price, India's health-technology assessment", v: 8000, c: ICE2, s: "basic clinic-fitted aid, before trips" },
  { k: "Decent digital aid, per ear", v: 40000, c: GOLD, s: "plus testing and fitting at a clinic" },
];

/** 12 · Who it is for and what it would cost. */
export function Impact() {
  return (
    <div className={CARD}>
      <CardHead n="12" kicker="Why it matters" title="Both barriers, cost and the clinic, in one device" />
      <div className="mt-9 grid gap-10 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,1fr)]">
        <div className="space-y-6">
          {COST.map((c) => (
            <div key={c.k}>
              <div className="flex items-baseline justify-between gap-3 text-[13px]">
                <span className="text-sand">{c.k}</span>
                <span className="font-mono-tech text-bone">Rs {c.v.toLocaleString("en-IN")}</span>
              </div>
              <div className="lux-track relative mt-2 h-3 overflow-hidden rounded-full bg-white/[0.06]">
                <motion.div
                  className="absolute inset-y-0 left-0 rounded-full"
                  style={{ background: c.c }}
                  initial={{ width: 0 }}
                  whileInView={{ width: `${Math.max(1.5, (c.v / 40000) * 100)}%` }}
                  viewport={{ once: true }}
                  transition={{ duration: 1.2, ease: [0.2, 0.7, 0.2, 1] }}
                />
              </div>
              <p className="mt-1.5 font-mono-tech text-[10px] uppercase tracking-[0.14em] text-dust">{c.s}</p>
            </div>
          ))}
          <p className="text-[13px] leading-relaxed text-dust">
            The electronics need not be expensive: the LoCHAid team built a working aid from parts worth under a dollar. What the proposal could not find is one
            standalone device that tests, fits and amplifies by itself, running on Indian silicon.
          </p>
        </div>
        <div className="space-y-3">
          {[
            ["Hearing aids for the last mile", "An older person in a village is given an aid that fits itself on the spot, at a health camp or through a community health worker, under schemes such as ADIP. If their hearing changes, they test again and it retunes."],
            ["Screening", "Used on its own, the self-test is a cheap screening tool for camps, schools and noisy workplaces."],
            ["Later on", "TV and classroom listening, remote audiology, and speech enhancement for Indian languages."],
            ["Headed for silicon", "The filterbank and compression datapath would be synthesised in Cadence Genus as a hearing-aid DSP block for a future Chips-to-Startup tape-out."],
          ].map(([t, d]) => (
            <div key={t} className="rounded-[18px] border border-white/[0.07] bg-black/30 px-5 py-4">
              <p className="text-[14.5px] text-bone">{t}</p>
              <p className="mt-1.5 text-[13px] leading-relaxed text-sand">{d}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
