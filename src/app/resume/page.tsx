import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { getAllProjects, getAllResearch, getAllTimeline } from "@/lib/content";
import { STACK } from "@/lib/stack";
import { PROFILE } from "@/lib/profile";
import { asset } from "@/lib/asset";
import { mark } from "@/lib/mark";
import { LightSection } from "@/components/light/LightSection";
import { WordFill } from "@/components/light/WordFill";

export const metadata: Metadata = {
  title: "Resume",
  description: "Piyush Singh: dual-degree ECE at IIITDM Kurnool. Research, experience, builds and toolchain on one page.",
};

/**
 * The resume as a light page (Vast style): one column of facts, read top to
 * bottom, all pulled from the same content files as the rest of the site.
 * The PDF stays the source of truth and is one click away.
 */
export default function ResumePage() {
  const research = getAllResearch().map((r) => r.meta);
  const timeline = getAllTimeline()
    .map((t) => t.meta)
    .sort((a, b) => b.order - a.order);
  const projects = getAllProjects()
    .map((p) => p.meta)
    .slice(0, 8);

  return (
    <LightSection className="min-h-screen pt-32 pb-28 sm:pt-40">
      <div className="mx-auto max-w-[1180px] px-5 sm:px-8">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div>
            <p className="label">Resume</p>
            <h1 className="font-name mt-5 text-[13vw] leading-[0.9] sm:text-[96px]">Piyush Singh</h1>
            <p className="mt-5 font-mono-tech text-[12px] tracking-[0.14em] text-sand uppercase">
              B.Tech + M.Tech ECE · IIITDM Kurnool
            </p>
          </div>
          <div className="flex flex-wrap gap-3">
            <a href={asset(PROFILE.cv)} download className="btn btn-solid">
              Download PDF ↓
            </a>
            <a href={`mailto:${PROFILE.email}`} className="btn">
              Email
            </a>
            {PROFILE.links.map((l) => (
              <a key={l.name} href={l.href} target="_blank" rel="noreferrer" className="btn">
                {l.name} ↗
              </a>
            ))}
          </div>
        </div>

        <WordFill
          className="font-display mt-20 max-w-4xl text-[26px] leading-[1.15] sm:text-[38px]"
          text="I work from equations to silicon: approximate arithmetic, ML and DSP accelerators, RTL to GDSII and FPGA builds, and the boards they run on."
        />

        <Block title="Research">
          {research.map((r) => (
            <Row key={r.slug} left={r.status} title={r.title} sub={r.venue} href={`/research#${r.slug}`} />
          ))}
        </Block>

        <Block title="Experience">
          {timeline.map((t) => (
            <Row key={t.title + t.institution} left={t.year} title={t.title} sub={t.institution} body={t.summary} />
          ))}
        </Block>

        <Block title="Builds">
          {projects.map((p, i) => (
            <Row key={p.slug} left={mark(i + 1)} title={p.title} sub={p.status} href={`/projects/${p.slug}`} />
          ))}
        </Block>

        <Block title="Toolchain">
          <div className="grid gap-8 sm:grid-cols-2">
            {STACK.map((g) => (
              <div key={g.title}>
                <p className="font-mono-tech text-[10.5px] tracking-[0.2em] text-dust uppercase">{g.title}</p>
                <p className="mt-2 text-[15px] leading-relaxed text-sand">{g.items.join(" · ")}</p>
              </div>
            ))}
          </div>
        </Block>
      </div>
    </LightSection>
  );
}

function Block({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="mt-24 grid gap-8 border-t border-line-strong pt-8 lg:grid-cols-12">
      <h2 className="label lg:col-span-3">{title}</h2>
      <div className="lg:col-span-9">{children}</div>
    </section>
  );
}

function Row({ left, title, sub, body, href }: { left: string; title: string; sub?: string; body?: string; href?: string }) {
  const inner = (
    <div className="grid gap-2 border-b border-line py-5 sm:grid-cols-[140px_1fr] sm:gap-6">
      <span className="font-mono-tech text-[11px] tracking-[0.14em] text-dust uppercase">{left}</span>
      <span>
        <span className="font-display block text-[19px] leading-snug sm:text-[22px]">{title}</span>
        {sub && <span className="mt-1 block text-[14px] text-sand">{sub}</span>}
        {body && <span className="mt-2 block text-[15px] leading-relaxed text-sand">{body}</span>}
      </span>
    </div>
  );
  return href ? (
    <Link href={href} className="block transition-colors hover:bg-black/[0.03]">
      {inner}
    </Link>
  ) : (
    inner
  );
}
