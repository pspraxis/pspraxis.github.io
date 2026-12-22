"use client";

import React from "react";
import Link from "next/link";
import { motion } from "framer-motion";
import type { ResearchMeta } from "@/lib/content";
import { MetalCopy } from "../optimus/MetalCopy";
import { PaperAccess } from "../optimus/PaperAccess";
import { GOLD, MONO, VOID, duoText, goldText, silverButton, silverText, softPill } from "../optimus/theme";
import { HeroRace } from "./HeroRace";
import { Chapter } from "./kit";
import { CarryLab } from "./CarryLab";
import { CellLab } from "./CellLab";
import { Architecture } from "./Architecture";
import { Family } from "./Family";
import { Results } from "./Results";
import { ImageLab } from "./ImageLab";
import { BuildFlow, References } from "./BuildFlow";

const HEADLINES = [
  { v: "64.06 %", k: "accuracy at 4 approximate bits", s: "next best of 9 existing cells: 42.19 %" },
  { v: "−27 %", k: "critical path", s: "584 ps vs 800 ps exact RCA" },
  { v: "−18.7 %", k: "switching power", s: "3058 nW vs 3763 nW" },
  { v: "35.41 dB", k: "box filter, exact vs approximate", s: "512 × 512 image, k = 4" },
];

const TOC = [
  ["01", "The carry problem", "carry"],
  ["02", "The proposed cell", "cell"],
  ["03", "Architecture", "arch"],
  ["04", "Ten cells, one test", "family"],
  ["05", "Results", "results"],
  ["06", "Image processing", "image"],
  ["07", "How it was built", "build"],
  ["08", "References", "refs"],
];

export function RcaPaper({ meta }: { meta: ResearchMeta }) {
  return (
    <div className="relative text-[#F4F3EF]" style={{ background: VOID }}>
      {/* ambient metal light */}
      <div
        className="pointer-events-none absolute inset-x-0 top-0 h-[1400px]"
        style={{ background: "radial-gradient(60% 40% at 78% 8%, rgba(227,176,98,0.12), transparent 70%), radial-gradient(50% 35% at 10% 30%, rgba(201,206,214,0.07), transparent 70%)" }}
      />

      {/* HERO */}
      <header className="relative mx-auto flex min-h-[100svh] max-w-[1440px] flex-col px-5 pt-28 pb-10 sm:px-8 sm:pt-32">
        <motion.div initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}>
          <Link href="/research" className="inline-flex items-center gap-2 text-[11px] tracking-[0.26em] text-[#8E949D] uppercase hover:text-[#E3B062]" style={MONO}>
            ← CANVAS Lab
          </Link>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <span className="text-[12px] tracking-[0.32em] uppercase" style={{ ...MONO, ...goldText }}>
              Optimus-01
            </span>
            <span className="h-px w-12" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
            <span className="rounded-full px-3 py-1 text-[10.5px] tracking-[0.2em] uppercase" style={{ ...MONO, ...softPill, color: GOLD }}>
              ● {meta.status}
            </span>
            <span className="text-[12px] text-[#9EA4AD]">{meta.venue}</span>
          </div>
          <h1 className="font-display mt-7 max-w-6xl text-[40px] leading-[0.98] tracking-[-0.01em] sm:text-[60px] lg:text-[74px]" style={duoText}>
            {meta.title}
          </h1>
          <p className="mt-6 text-[14px] text-[#B7BCC4]" style={MONO}>
            {meta.authors}
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <PaperAccess slug={meta.slug} title={meta.title} pdf={meta.paperPdf} />
            {meta.bibtex && (
              <MetalCopy text={meta.bibtex} label="Copy BibTeX" done="BibTeX copied" />
            )}
            {meta.repoUrl && (
              <a href={meta.repoUrl} target="_blank" rel="noreferrer" className="rounded-full px-5 py-3 text-[11px] tracking-[0.18em] uppercase" style={{ ...MONO, ...silverButton }}>
                Code on GitHub ↗
              </a>
            )}
          </div>
        </motion.div>
        <div className="relative mt-auto h-[260px] pt-10 sm:h-[330px]">
          <HeroRace />
        </div>
      </header>

      <div className="relative mx-auto max-w-[1440px] px-5 sm:px-8">
        {/* abstract + headline numbers */}
        <section className="grid gap-10 border-t border-white/5 py-16 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="text-[10.5px] tracking-[0.3em] uppercase" style={{ ...MONO, ...silverText }}>
              Abstract
            </p>
            <p className="mt-5 text-[18px] leading-[1.7] text-[#D8DDE4]">{meta.abstract}</p>
            <nav className="mt-10 grid grid-cols-2 gap-x-6 gap-y-2">
              {TOC.map(([n, t, id]) => (
                <a key={id} href={`#${id}`} className="group flex items-baseline gap-3 py-1 text-[13px] text-[#9EA4AD] hover:text-[#F4F3EF]">
                  <span className="text-[11px]" style={{ ...MONO, ...goldText }}>
                    {n}
                  </span>
                  <span className="underline decoration-transparent underline-offset-4 transition-colors group-hover:decoration-[#E3B062]/60">{t}</span>
                </a>
              ))}
            </nav>
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:col-span-7">
            {HEADLINES.map((h, i) => (
              <motion.div
                key={h.k}
                initial={{ opacity: 0, y: 24 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true }}
                transition={{ duration: 0.8, delay: i * 0.08, ease: [0.16, 1, 0.3, 1] }}
                className="rounded-[24px] p-6"
                style={softPill}
              >
                <p className="font-display text-[44px] leading-none sm:text-[52px]" style={i === 0 ? goldText : silverText}>
                  {h.v}
                </p>
                <p className="mt-3 text-[11px] tracking-[0.2em] text-[#C9CED6] uppercase" style={MONO}>
                  {h.k}
                </p>
                <p className="mt-1.5 text-[12.5px] text-[#80868F]">{h.s}</p>
              </motion.div>
            ))}
          </div>
        </section>

        <Chapter
          id="carry"
          n="01"
          kicker="Motivation"
          title="The carry problem"
          lead={
            <>
              A ripple carry adder is the smallest adder there is, and the slowest: bit 11 can&apos;t finish until a carry has walked up from bit 0. Image
              filters add thousands of pixels a frame, and the eye forgives a small error in the lowest bits. So the low bits can stop waiting for the
              carry, as long as the error stays small.
            </>
          }
        >
          <CarryLab />
        </Chapter>

        <Chapter
          id="cell"
          n="02"
          kicker="Approach"
          title="The proposed cell"
          lead={
            <>
              Keep the sum exact, and make the carry depend only on the bit&apos;s own inputs: <span style={goldText}>Cout = A · B</span>. A generated carry
              is never lost; only a carry that would have been passed along from below is dropped. Two gates instead of six, and no path from Cin to
              Cout.
            </>
          }
        >
          <CellLab />
        </Chapter>

        <Chapter
          id="arch"
          n="03"
          kicker="Architecture"
          title="A 12-bit hybrid adder"
          lead={<>The k low bits use the proposed cell and the rest stay exact full adders. Slide k from 4 to 8 to see the critical path shorten and the synthesised area and power fall.</>}
        >
          <Architecture />
        </Chapter>

        <Chapter
          id="family"
          n="04"
          kicker="Comparison"
          title="Ten cells, one exhaustive test"
          lead={<>The paper compares the proposed cell with nine existing approximate cells (EAL1–EAL9) at every depth from 4 to 8 bits. Every number comes from testing all 16.8 million input pairs, and you can rerun that test here.</>}
        >
          <Family />
        </Chapter>

        <Chapter
          id="results"
          n="05"
          kicker="Results"
          title="Accuracy where it counts"
          lead={<>At every depth the proposed adder has the highest accuracy of the ten and a low mean error, while its delay matches the OR-based cells. It spends slightly more area than the crudest cells to keep the sum exact.</>}
        >
          <Results />
        </Chapter>

        <Chapter
          id="image"
          n="06"
          kicker="Application"
          title="On a real image"
          lead={<>Smoothing and edge detection, with every addition done by the approximate adder. Pick an adder and a depth: the image below is recomputed in your browser with the same bit-level model.</>}
        >
          <ImageLab />
        </Chapter>

        <Chapter id="build" n="07" kicker="Method" title="How it was built" lead={<>From gate-level Verilog to synthesis in 45 nm, with every error figure measured exhaustively rather than sampled.</>}>
          <BuildFlow />
        </Chapter>

        <Chapter id="refs" n="08" kicker="Reading" title="References">
          <References />
        </Chapter>

        <section className="flex flex-col items-center gap-6 border-t border-white/5 py-24 text-center">
          <p className="font-display max-w-3xl text-[32px] leading-[1.08] sm:text-[44px]" style={duoText}>
            Read the full paper
          </p>
          <PaperAccess slug={meta.slug} title={meta.title} pdf={meta.paperPdf} />
          <Link href="/research" className="mt-4 text-[11px] tracking-[0.26em] text-[#8E949D] uppercase hover:text-[#E3B062]" style={MONO}>
            ← Back to CANVAS Lab
          </Link>
        </section>
      </div>
    </div>
  );
}
