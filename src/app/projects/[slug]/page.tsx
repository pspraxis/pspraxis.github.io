import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { asset } from "@/lib/asset";
import { getAllProjects, getProjectBySlug } from "@/lib/content";
import { MermaidDiagram } from "@/components/mdx/MermaidDiagram";
import { MdxContent } from "@/components/mdx/MdxContent";
import { MetricsChart } from "@/components/projects/MetricsChart";
import { CommunitySection } from "@/components/community/CommunitySection";
import { mark } from "@/lib/mark";
import { ReportViewer } from "@/components/projects/ReportViewer";
import { YoloVisuals } from "@/components/projects/yolo/YoloVisuals";
import { HarvardVisuals } from "@/components/projects/harvard/HarvardVisuals";
import { BeamVisuals } from "@/components/projects/beamformer/BeamVisuals";
import { TwinRailVisuals } from "@/components/projects/twinrail/TwinRailVisuals";
import { SajagVisuals } from "@/components/projects/sajag/SajagVisuals";
import { ShravanVisuals } from "@/components/projects/shravan/ShravanVisuals";
import { AirVisuals } from "@/components/projects/air/AirVisuals";
import { OrbitVisuals } from "@/components/projects/orbit/OrbitVisuals";
import { CordicVisuals } from "@/components/projects/cordic/CordicVisuals";
import { SpecaxVisuals } from "@/components/projects/specax/SpecaxVisuals";
import { AnnVisuals } from "@/components/projects/ann/AnnVisuals";
import { CellsVisuals } from "@/components/projects/cells/CellsVisuals";
import { TleVisuals } from "@/components/projects/tle/TleVisuals";
import { ProjectHero } from "@/components/projects/stage/ProjectHero";
import { ProjectStory, type StoryLine } from "@/components/projects/stage/ProjectStory";
import { ProjectPlates, type Plate } from "@/components/projects/stage/ProjectPlates";

// Old addresses of renamed missions: they forward to the new page instead of breaking.
const MOVED: Record<string, string> = {
  "systolic-array-8x8": "ann-symbol-detection",
  "parakh-edge-scam-classifier": "sajag",
  edgeguardian: "sajag",
  "riscv-rv32i-single-cycle": "rtl-libraries",
};

// Any other unknown slug is a clean 404 (also in `next dev`, instead of the
// "missing param in generateStaticParams" error that output: export raises).
export const dynamicParams = false;

export function generateStaticParams() {
  return [...getAllProjects().map((p) => ({ slug: p.meta.slug })), ...Object.keys(MOVED).map((slug) => ({ slug }))];
}

export async function generateMetadata({ params }: { params: Promise<{ slug: string }> }): Promise<Metadata> {
  const { slug } = await params;
  if (MOVED[slug]) return { title: "Mission moved", robots: { index: false } };
  const item = getProjectBySlug(slug);
  if (!item) return { title: "Mission not found" };
  return { title: `${item.meta.title} · Mission`, description: item.meta.summary };
}

export default async function MissionDetailPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  if (MOVED[slug]) {
    // Static export has no server redirects: a meta refresh forwards the old
    // address on GitHub Pages too, and the link covers the rest.
    const to = `/projects/${MOVED[slug]}`;
    return (
      <div className="mx-auto flex min-h-[70svh] max-w-[1440px] flex-col justify-center px-5 pt-32 sm:px-8">
        <meta httpEquiv="refresh" content={`0; url=${asset(to)}/`} />
        <link rel="canonical" href={asset(to)} />
        <span className="label !text-blue">Mission moved</span>
        <p className="mt-4 text-base text-sand">
          This mission has a new address.{" "}
          <Link href={to} className="text-bone underline underline-offset-4">
            Go to the mission
          </Link>
        </p>
      </div>
    );
  }
  const project = getProjectBySlug(slug);
  if (!project) notFound();
  const { meta, content } = project;
  const all = getAllProjects();
  const idx = all.findIndex((p) => p.meta.slug === slug);
  const next = all[(idx + 1) % all.length];

  const links = [
    meta.repoUrl && !/github\.com\/piyushsingh\//i.test(meta.repoUrl) && { href: meta.repoUrl, label: "GitHub", external: true },
    meta.siteUrl && { href: meta.siteUrl, label: "Website", external: true },
    meta.videoUrl && { href: meta.videoUrl, label: "Demo video", external: true },
    meta.linkedinUrl && { href: meta.linkedinUrl, label: "LinkedIn post", external: true },
    meta.demoUrl && { href: meta.demoUrl, label: "Live demo", external: true },
    meta.paperUrl && { href: meta.paperUrl, label: "Research notes", external: meta.paperUrl.startsWith("http") },
  ].filter(Boolean) as { href: string; label: string; external: boolean }[];

  const accent = meta.group === "VLSI / ASIC" || meta.group === "PCB & Edge" ? "#E3B062" : "#8FB3FF";
  const story: StoryLine[] = [
    meta.problem && { kicker: "The constraint", text: meta.problem },
    meta.approach && { kicker: "The approach", text: meta.approach },
    ...(meta.achievements ?? []).slice(0, 4).map((a) => ({
      // ongoing work lists targets and goals, not results
      kicker: /^target/i.test(a) ? "Target" : /^aiming/i.test(a) ? "Goal" : /^early simulation/i.test(a) ? "Early simulation" : "Result",
      text: a.replace(/^(target|early simulation):\s*/i, ""),
    })),
  ].filter(Boolean) as StoryLine[];

  const plates: Plate[] = [
    {
      kind: "facts",
      title: "Mission file",
      facts: [
        { k: "Build", v: mark(idx + 1) },
        { k: "Status", v: meta.status },
        { k: "Track", v: meta.group },
        { k: "Field", v: meta.category },
      ],
    },
    ...(meta.specs.length >= 2 ? [{ kind: "list" as const, title: "By the numbers", items: meta.specs, big: true }] : []),
    ...(meta.tags.length ? [{ kind: "list" as const, title: "Built with", items: meta.tags }] : []),
    ...(meta.gallery ?? []).map((g) => ({ kind: "image" as const, title: g.caption, src: g.src })),
  ];

  return (
    <article>
      <ProjectHero
        slug={slug}
        mk={mark(idx + 1)}
        title={meta.title}
        category={meta.category}
        status={meta.status}
        specs={meta.specs.slice(0, 4)}
        video={meta.heroVideo}
      >
        {links.map((l, i) =>
          l.external ? (
            <a key={l.label} href={l.href} target="_blank" rel="noreferrer" className={`btn ${i === 0 ? "btn-solid" : ""}`}>
              {l.label} ↗
            </a>
          ) : (
            <Link key={l.label} href={l.href} className={`btn ${i === 0 ? "btn-solid" : ""}`}>
              {l.label} →
            </Link>
          )
        )}
        {meta.reportUrl && <ReportViewer src={meta.reportUrl} title={meta.title} />}
      </ProjectHero>

      <section className="mx-auto max-w-[1440px] px-5 py-20 sm:px-8 sm:py-28">
        <p className="label">Abstract</p>
        <p className="font-display mt-5 max-w-4xl text-[22px] leading-[1.25] text-bone sm:text-[30px]">{meta.summary}</p>
      </section>

      {story.length >= 2 && <ProjectStory lines={story} cards={meta.specs} accent={accent} />}

      {plates.length >= 2 && <ProjectPlates plates={plates} />}

      <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
        {slug === "yolov3-tiny-fpga-accelerator" && <YoloVisuals />}
        {slug === "harvard-8bit-rtl-to-gdsii" && <HarvardVisuals />}
        {slug === "av-zooming-sp-cup-2026" && <BeamVisuals />}
        {slug === "pcb-power-electronics" && <TwinRailVisuals />}
        {slug === "sajag" && <SajagVisuals />}
        {slug === "shravan-hearing-aid" && <ShravanVisuals />}
        {slug === "air-purifier" && <AirVisuals />}
        {slug === "orbit-qec-decoder" && <OrbitVisuals />}
        {slug === "sc-cordic-radar-vital-signs" && <CordicVisuals />}
        {slug === "specax-approximate-fir" && <SpecaxVisuals />}
        {slug === "ann-symbol-detection" && <AnnVisuals />}
          {slug === "rtl-libraries" && <CellsVisuals />}
          {slug === "timed-lane-engine" && <TleVisuals />}

        {meta.diagram && (
          <section className="pt-16">
            <p className="label mb-2">Architecture</p>
            <MermaidDiagram chart={meta.diagram} caption={`${meta.title}: system blocks and signal path`} />
          </section>
        )}

        {meta.metrics && meta.metrics.length > 0 && (
          <section className="py-10">
            <MetricsChart metrics={meta.metrics} />
          </section>
        )}

        {content.trim() && (
          <section className="mx-auto grid max-w-[1180px] gap-10 border-t border-line py-20 lg:grid-cols-[300px_minmax(0,1fr)] lg:gap-16">
            <div className="lg:sticky lg:top-32 lg:self-start">
              <p className="flex items-center gap-3 font-mono-tech text-[10.5px] uppercase tracking-[0.3em] text-dust">
                <span className="text-gold">✦</span>
                <span className="h-px w-8 bg-line-strong" />
                Build notes
              </p>
              <h2 className="font-display mt-4 text-[30px] leading-[1.02] text-bone sm:text-[40px]">How it came together</h2>
            </div>
            <div className="max-w-[760px]">
              <MdxContent source={content} />
            </div>
          </section>
        )}

        <div className="mx-auto max-w-[900px]">
          <CommunitySection contentType="project" slug={meta.slug} allowContributions />
        </div>

        {next && next.meta.slug !== slug && (
          <Link href={`/projects/${next.meta.slug}`} className="group mt-24 block border-t border-line pt-10">
            <span className="label">Next build · {mark(((idx + 1) % all.length) + 1)}</span>
            <span className="font-display mt-4 block text-[32px] leading-[1.02] text-bone transition-colors group-hover:text-blue sm:text-[52px]">
              {next.meta.title} →
            </span>
          </Link>
        )}

        <div className="mt-14 border-t border-line pt-10">
          <Link href="/projects" className="btn">
            <span aria-hidden>←</span> Back to MK&apos;s list
          </Link>
        </div>
      </div>
    </article>
  );
}
