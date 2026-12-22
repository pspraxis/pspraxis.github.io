import React from "react";
import type { Metadata } from "next";
import { SectionHeader } from "@/components/ui/SectionHeader";
import { Reveal } from "@/components/ui/Reveal";
import { getAllResearch } from "@/lib/content";
import Link from "next/link";
import { AdderSlider } from "@/components/research/AdderSlider";
import { CosetToggle } from "@/components/research/CosetToggle";
import { SpectrumSensing } from "@/components/research/SpectrumSensing";
import { RestrictedBadge, RestrictedLink } from "@/components/research/optimus/Restricted";
import { PaperAccess } from "@/components/research/optimus/PaperAccess";
import { MetalCopy } from "@/components/research/optimus/MetalCopy";
import {
  GOLD,
  MONO,
  VOID,
  duoText,
  goldButton,
  goldText,
  metalCard,
  silverButton,
  silverText,
  softPill,
} from "@/components/research/optimus/theme";
import { WordFill } from "@/components/light/WordFill";

export const metadata: Metadata = {
  title: "CANVAS Lab",
  description:
    "Research by Piyush Singh: an ISVLSI 2026 paper on approximate ripple carry adders, CoMPASS sub-Nyquist wideband spectrum sensing (under review), two ongoing wideband spectrum sensing tracks at DVDT Lab, IIT Mandi, and QEC decoder accelerators.",
};

const STATUS_COLOR: Record<string, string> = {
  Published: GOLD,
  "In Review": "#D8DDE4",
  Ongoing: "#8FB3FF",
};

export default function ResearchLabPage() {
  const papers = getAllResearch();

  return (
    <>
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
        <SectionHeader
          spaceName="CANVAS Lab"
          title="Findings optimus"
          subtitle="Computational Architectures, Nano-devices, VLSI, and Analog Systems"
        />
      </div>

      <section className="relative overflow-hidden pt-24 pb-28 sm:pt-32" style={{ background: VOID }}>
        <div
          className="pointer-events-none absolute inset-0"
          style={{
            background:
              "radial-gradient(55% 30% at 85% 0%, rgba(227,176,98,0.13), transparent 70%), radial-gradient(45% 25% at 0% 35%, rgba(201,206,214,0.07), transparent 70%)",
          }}
        />
        <div
          className="pointer-events-none absolute inset-x-0 top-0 h-px"
          style={{ background: "linear-gradient(90deg, transparent, rgba(227,176,98,0.6), rgba(232,236,240,0.5), transparent)" }}
        />
        <div className="relative mx-auto max-w-[1440px] px-5 sm:px-8">
          <p className="text-[11px] tracking-[0.3em] uppercase" style={{ ...MONO, ...silverText }}>
            CANVAS Lab · {papers.length} entries
          </p>
          <WordFill
            className="font-display mt-6 mb-4 max-w-5xl text-[28px] leading-[1.12] sm:text-[44px]"
            text="Research is an experiment, and every experiment is research. Every reality is a thought, a perception of existence. Going past its limits is what we call novelty."
          />
          <p className="mb-16 max-w-5xl text-right font-editorial-italic text-[22px] tracking-[0.04em] sm:text-[26px]" style={goldText}>
            — P.S
          </p>
          <ol className="flex flex-col gap-8">
            {papers.map(({ meta }, i) => {
              const href = meta.detailPage ? `/research/${meta.slug}` : null;
              const color = STATUS_COLOR[meta.status];
              return (
                <Reveal as="li" key={meta.slug} delay={i * 0.06}>
                  <article
                    id={meta.slug}
                    className="group/paper relative grid scroll-mt-28 gap-8 overflow-hidden rounded-[30px] p-6 sm:p-10 lg:grid-cols-12 lg:gap-10"
                    style={metalCard("rgba(10,10,12,0.88)")}
                  >
                    <div
                      className="pointer-events-none absolute -top-32 -left-32 h-72 w-72 rounded-full opacity-60"
                      style={{ background: "radial-gradient(circle, rgba(227,176,98,0.12), transparent 70%)" }}
                    />
                    <div className="relative lg:col-span-3">
                      <p className="text-[13px] font-semibold tracking-[0.28em] uppercase" style={{ ...MONO, ...goldText }}>
                        Optimus-{String(i + 1).padStart(2, "0")}
                      </p>
                      <p
                        className="mt-5 inline-flex items-center gap-2 rounded-full px-3 py-1 text-[10.5px] tracking-[0.18em] uppercase"
                        style={{ ...MONO, ...softPill, color }}
                      >
                        <span className="h-1.5 w-1.5 rounded-full" style={{ background: color, boxShadow: `0 0 8px ${color}` }} />
                        {meta.status}
                      </p>
                      {meta.restricted && (
                        <div className="mt-3">
                          <RestrictedBadge />
                        </div>
                      )}
                      <p className="mt-4 text-[14px] leading-relaxed text-[#B7BCC4]">{meta.venue}</p>
                      {meta.note && (
                        <p className="mt-3 text-[13px] leading-relaxed" style={goldText}>
                          {meta.note}
                        </p>
                      )}
                    </div>
                    <div className="relative lg:col-span-9">
                      {meta.specs.length > 0 && (
                        <ul className="mb-6 flex flex-wrap gap-2">
                          {meta.specs.map((s) => (
                            <li
                              key={s}
                              className="rounded-full px-3 py-1 text-[11px] tracking-[0.04em]"
                              style={{ ...MONO, ...softPill }}
                            >
                              {s}
                            </li>
                          ))}
                        </ul>
                      )}
                      {href && meta.restricted ? (
                        <RestrictedLink slug={meta.slug} title={meta.title} href={href} className="block">
                          <h2
                            className="font-display text-[28px] leading-[1.04] transition-[background-position] duration-[1200ms] group-hover/paper:[background-position:100%_0] sm:text-[40px]"
                            style={duoText}
                          >
                            {meta.title}
                          </h2>
                        </RestrictedLink>
                      ) : href ? (
                        <Link href={href} className="block">
                          <h2
                            className="font-display text-[28px] leading-[1.04] transition-[background-position] duration-[1200ms] group-hover/paper:[background-position:100%_0] sm:text-[40px]"
                            style={duoText}
                          >
                            {meta.title}
                          </h2>
                        </Link>
                      ) : (
                        <h2 className="font-display text-[28px] leading-[1.04] sm:text-[40px]" style={silverText}>
                          {meta.title}
                        </h2>
                      )}
                      {meta.authors && (
                        <p className="mt-3 text-[13px] text-[#9EA4AD]" style={MONO}>
                          {meta.authors}
                        </p>
                      )}
                      {href && meta.restricted ? (
                        <RestrictedLink slug={meta.slug} title={meta.title} href={href} className="group/abs mt-5 block max-w-3xl">
                          <p className="text-[16.5px] leading-[1.75] text-[#C9CED6] transition-colors group-hover/abs:text-[#F4F3EF]">
                            {meta.abstract}
                          </p>
                          <span className="mt-4 inline-flex items-center gap-2 text-[11px] tracking-[0.22em] uppercase" style={{ ...MONO, color: GOLD }}>
                            Open the paper&apos;s page · authorised readers
                            <span className="transition-transform duration-300 group-hover/abs:translate-x-1.5">→</span>
                          </span>
                        </RestrictedLink>
                      ) : href ? (
                        <Link href={href} className="group/abs mt-5 block max-w-3xl">
                          <p className="text-[16.5px] leading-[1.75] text-[#C9CED6] transition-colors group-hover/abs:text-[#F4F3EF]">
                            {meta.abstract}
                          </p>
                          <span
                            className="mt-4 inline-flex items-center gap-2 text-[11px] tracking-[0.22em] uppercase"
                            style={{ ...MONO, color: GOLD }}
                          >
                            Open the paper&apos;s page
                            <span className="transition-transform duration-300 group-hover/abs:translate-x-1.5">→</span>
                          </span>
                        </Link>
                      ) : (
                        <p className="mt-5 max-w-3xl text-[16.5px] leading-[1.75] text-[#C9CED6]">{meta.abstract}</p>
                      )}
                      <div className="mt-6 flex flex-wrap items-center gap-x-5 gap-y-2">
                        {meta.tags.map((tag) => (
                          <span key={tag} className="text-[11px] tracking-[0.08em] text-[#80868F]" style={MONO}>
                            {tag}
                          </span>
                        ))}
                      </div>
                      {(meta.paperUrl || meta.paperPdf || meta.requestCopy || meta.bibtex || meta.repoUrl) && (
                        <div className="mt-8 flex flex-wrap items-center gap-3">
                          {meta.paperUrl ? (
                            <a
                              href={meta.paperUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded-full px-6 py-3 text-[11.5px] font-semibold tracking-[0.18em] uppercase"
                              style={{ ...MONO, ...goldButton }}
                            >
                              Read paper ↗
                            </a>
                          ) : meta.paperPdf || meta.requestCopy ? (
                            <PaperAccess slug={meta.slug} title={meta.title} pdf={meta.paperPdf} />
                          ) : null}
                          {meta.bibtex && <MetalCopy text={meta.bibtex} label="Copy BibTeX" done="BibTeX copied" />}
                          {meta.repoUrl && (
                            <a
                              href={meta.repoUrl}
                              target="_blank"
                              rel="noreferrer"
                              className="rounded-full px-5 py-3 text-[11px] tracking-[0.18em] uppercase"
                              style={{ ...MONO, ...silverButton }}
                            >
                              Code on GitHub ↗
                            </a>
                          )}
                        </div>
                      )}
                      {meta.demo === "adder-slider" && (
                        <div className="mt-10">
                          <AdderSlider />
                        </div>
                      )}
                      {meta.demo === "spectrum-sensing" && (
                        <div className="mt-10">
                          <SpectrumSensing />
                        </div>
                      )}
                      {meta.demo === "coset-toggle" && (
                        <div className="mt-10">
                          <CosetToggle />
                        </div>
                      )}
                    </div>
                  </article>
                </Reveal>
              );
            })}
          </ol>
        </div>
      </section>
    </>
  );
}
