"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import type { ProjectMeta } from "@/lib/content";
import { TOOL_INFO } from "@/lib/toolinfo";
import { mark } from "@/lib/mark";
import { useRatingOrder } from "@/lib/ratingOrder";
import { ReportViewer } from "@/components/projects/ReportViewer";
import { metalCard } from "@/components/research/optimus/theme";

const TRACKS = [
  { key: "VLSI / ASIC", label: "Silicon · VLSI", color: "#E3B062" },
  { key: "FPGA & AI", label: "FPGA & AI", color: "#8FB3FF" },
  { key: "DSP", label: "Signals · DSP", color: "#C9DAFE" },
  { key: "PCB & Edge", label: "Edge & Boards", color: "#D9822B" },
];
const trackOf = (g: string) => TRACKS.find((t) => t.key === g) ?? TRACKS[0];

/** The same gold → silver frame as the Optimus cards on /research. */
const FRAME = { ...metalCard("rgba(10,10,12,0.88)"), borderRadius: 30 };

const METRIC = /^[≈~><]?\s?\d[\d.,]*(?:\s?[–-]\s?\d[\d.,]*)?\s?(?:×|%|dB|ms|MHz|GHz|W|V)?\s+[A-Za-z]/;

/** Explicit achievements, or the status line plus any numeric specs. */
function achievementsOf(p: ProjectMeta) {
  if (p.achievements?.length) return p.achievements;
  return [...(ongoing(p) || concept(p) ? [] : [p.status]), ...p.specs.filter((s) => METRIC.test(s))].filter(Boolean).slice(0, 4);
}

/** Skills from the Constellations toolchain that link back to this project. */
function skillsFor(slug: string) {
  const href = `/projects/${slug}`;
  return Object.entries(TOOL_INFO)
    .filter(([, v]) => v.used.some((u) => u.href === href))
    .map(([k]) => k);
}

const ongoing = (p: ProjectMeta) => /ongoing|in progress/i.test(p.status);
/** Idea-stage missions: nothing built yet, numbers are design targets. */
const concept = (p: ProjectMeta) => /concept|idea/i.test(p.status);

const realRepo = (url?: string) => !!url && !/github\.com\/piyushsingh\//i.test(url);

export function GitHubIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M12 .3a12 12 0 0 0-3.8 23.4c.6.1.8-.3.8-.6v-2c-3.3.7-4-1.6-4-1.6-.6-1.4-1.4-1.8-1.4-1.8-1-.7.1-.7.1-.7 1.2.1 1.8 1.2 1.8 1.2 1.1 1.8 2.8 1.3 3.5 1 .1-.8.4-1.3.8-1.6-2.7-.3-5.5-1.3-5.5-5.9 0-1.3.5-2.4 1.2-3.2-.1-.3-.5-1.5.1-3.2 0 0 1-.3 3.3 1.2a11.5 11.5 0 0 1 6 0c2.3-1.5 3.3-1.2 3.3-1.2.6 1.7.2 2.9.1 3.2.8.8 1.2 1.9 1.2 3.2 0 4.6-2.8 5.6-5.5 5.9.4.4.8 1.1.8 2.2v3.3c0 .3.2.7.8.6A12 12 0 0 0 12 .3" />
    </svg>
  );
}

export function LinkedInIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M20.45 20.45h-3.55v-5.57c0-1.33-.03-3.04-1.85-3.04-1.86 0-2.14 1.45-2.14 2.94v5.67H9.35V9h3.41v1.56h.05c.48-.9 1.64-1.85 3.37-1.85 3.6 0 4.27 2.37 4.27 5.46v6.28zM5.34 7.43a2.06 2.06 0 1 1 0-4.13 2.06 2.06 0 0 1 0 4.13zm1.78 13.02H3.56V9h3.56v11.45zM22.22 0H1.77C.79 0 0 .77 0 1.73v20.54C0 23.23.79 24 1.77 24h20.45c.98 0 1.78-.77 1.78-1.73V1.73C24 .77 23.2 0 22.22 0z" />
    </svg>
  );
}

export function PlayIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor" aria-hidden>
      <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.2 3.6-6.2 3.6z" />
    </svg>
  );
}

export function GlobeIcon({ className = "h-5 w-5" }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden>
      <circle cx="12" cy="12" r="9.5" />
      <path d="M2.5 12h19M12 2.5c2.6 2.6 3.9 5.8 3.9 9.5s-1.3 6.9-3.9 9.5c-2.6-2.6-3.9-5.8-3.9-9.5S9.4 5.1 12 2.5z" />
    </svg>
  );
}

/** Plain project list: abstract, skills, achievements and icon links per project. */
export function MissionList({ projects }: { projects: ProjectMeta[] }) {
  const reduce = useReducedMotion();
  const [filter, setFilter] = useState("All");
  // best-rated first once visitors rate; the owner's order until then
  const { ranked, scores } = useRatingOrder(projects);
  const shown = ranked.filter((p) => filter === "All" || p.group === filter);

  return (
    <>
      <div className="mb-12 flex">
        <div
          role="tablist"
          aria-label="Filter projects"
          className="glass-pill flex max-w-full items-center gap-1 overflow-x-auto rounded-full p-1.5 [scrollbar-width:none]"
        >
          {["All", ...TRACKS.map((t) => t.key)].map((g) => {
            const n = g === "All" ? projects.length : projects.filter((p) => p.group === g).length;
            const on = filter === g;
            const t = g === "All" ? null : trackOf(g);
            return (
              <button
                key={g}
                role="tab"
                aria-selected={on}
                onClick={() => setFilter(g)}
                className={`relative h-10 shrink-0 rounded-full px-5 font-mono-tech text-[11px] uppercase tracking-[0.24em] transition-colors duration-300 ${
                  on ? "text-void" : "text-sand hover:text-bone"
                }`}
              >
                {on && (
                  <motion.span
                    layoutId="mission-tab"
                    className="absolute inset-0 rounded-full bg-bone shadow-[0_6px_24px_-6px_rgba(244,243,239,0.45)]"
                    transition={{ type: "spring", stiffness: 380, damping: 34 }}
                  />
                )}
                <span className="relative inline-flex items-center gap-2.5 whitespace-nowrap">
                  {t && (
                    <span
                      className="h-[5px] w-[5px] rounded-full"
                      style={{ background: t.color, boxShadow: on ? "none" : `0 0 8px ${t.color}` }}
                    />
                  )}
                  {t ? t.label : "All"}
                  <sup className={`text-[9px] tracking-[0.1em] ${on ? "text-void/55" : "text-dust"}`}>
                    {String(n).padStart(2, "0")}
                  </sup>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <ol className="flex flex-col gap-8">
        <AnimatePresence mode="popLayout" initial={false}>
          {shown.map((p) => {
            const t = trackOf(p.group);
            const skills = skillsFor(p.slug);
            const wins = achievementsOf(p);
            const repo = realRepo(p.repoUrl) ? p.repoUrl : undefined;
            return (
              <motion.li
                layout={!reduce}
                key={p.slug}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: reduce ? 0 : 0.3 }}
                className="group relative overflow-hidden"
                style={FRAME}
              >
                {/* whole row opens the project page; icons sit above it */}
                <Link href={`/projects/${p.slug}`} className="absolute inset-0 z-0" aria-label={`Open ${p.title}`} />
                <span
                  aria-hidden
                  className="pointer-events-none absolute -top-32 -left-32 h-72 w-72 rounded-full opacity-60 transition-opacity duration-500 group-hover:opacity-100"
                  style={{ background: "radial-gradient(circle, rgba(227,176,98,0.12), transparent 70%)" }}
                />
                {/* hover: the metal edge lights up */}
                <span
                  aria-hidden
                  className="pointer-events-none absolute inset-0 rounded-[29px] opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                  style={{ boxShadow: "inset 0 0 0 1px rgba(227,176,98,0.45)" }}
                />

                <div className="pointer-events-none relative z-[1] grid gap-x-10 gap-y-8 p-6 sm:p-10 md:grid-cols-12">
                  {/* left: identity + abstract + skills */}
                  <div className="md:col-span-8">
                    <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono-tech text-[11.5px] uppercase tracking-[0.16em]">
                      <span className="text-gold">{mark(p.mk)}</span>
                      {scores[p.slug]?.n > 0 && (
                        <span className="text-sand normal-case tracking-[0.1em]" title={`${scores[p.slug].n} ratings`}>
                          ★ {scores[p.slug].avg.toFixed(1)} · {scores[p.slug].n}
                        </span>
                      )}
                      {ongoing(p) && (
                        <span className="inline-flex items-center gap-1.5 border border-gold/50 px-2 py-0.5 text-[10.5px] text-gold">
                          <span className={`h-1.5 w-1.5 rounded-full bg-gold ${reduce ? "" : "animate-pulse"}`} />
                          {/work in progress/i.test(p.status) ? "Work in progress" : "Ongoing"}
                        </span>
                      )}
                      {concept(p) && (
                        <span className="inline-flex items-center gap-1.5 border border-dashed border-blue/60 px-2 py-0.5 text-[10.5px] text-blue">
                          <span className="h-1.5 w-1.5 rounded-full border border-blue" />
                          Concept
                        </span>
                      )}
                      <span className="h-3 w-px bg-line-strong" />
                      <span className="inline-flex items-center gap-2 text-sand">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: t.color }} />
                        {p.category}
                      </span>
                    </div>
                    <h2 className="font-display mt-3 text-[26px] leading-[1.05] text-bone transition-colors duration-300 group-hover:text-blue sm:text-[34px]">
                      {p.title}
                    </h2>
                    <p className="mt-3 max-w-3xl text-[15.5px] leading-relaxed text-sand">{p.summary}</p>

                    {skills.length > 0 && (
                      <ul
                        className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-2.5 font-mono-tech text-[11.5px] uppercase tracking-[0.18em] text-sand"
                        aria-label="Skills"
                      >
                        {skills.map((s) => (
                          <li key={s} className="inline-flex items-center gap-2.5">
                            <span aria-hidden className="h-[3px] w-[3px] rounded-full bg-[#8FB3FF]/70" />
                            <span className="transition-colors duration-300 group-hover:text-bone">{s}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* right: achievements + icon links */}
                  <div className="flex flex-col md:col-span-4">
                    <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-3">
                      <p className="label">
                        {wins.length ? (concept(p) ? "Design targets · simulated" : wins.every((w) => /^(target|aiming|early)/i.test(w)) ? (wins.some((w) => /^early/i.test(w)) ? "Targets · early simulation" : "Targets") : "Achievements") : ""}
                      </p>
                      <div className="pointer-events-auto flex flex-wrap items-center gap-2">
                        {p.reportUrl && <ReportViewer src={p.reportUrl} title={p.title} variant="chip" />}
                        {repo && (
                          <a
                            href={repo}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`${p.title} on GitHub`}
                            title="GitHub"
                            className="grid h-9 w-9 place-items-center border border-line-strong text-sand transition-colors hover:border-bone hover:text-bone"
                          >
                            <GitHubIcon className="h-[18px] w-[18px]" />
                          </a>
                        )}
                        {p.siteUrl && (
                          <a
                            href={p.siteUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`${p.title} website`}
                            title="Website"
                            className="grid h-9 w-9 place-items-center border border-line-strong text-sand transition-colors hover:border-bone hover:text-bone"
                          >
                            <GlobeIcon className="h-[17px] w-[17px]" />
                          </a>
                        )}
                        {p.videoUrl && (
                          <a
                            href={p.videoUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`${p.title} demo video`}
                            title="Demo video"
                            className="grid h-9 w-9 place-items-center border border-line-strong text-sand transition-colors hover:border-bone hover:text-bone"
                          >
                            <PlayIcon className="h-[17px] w-[17px]" />
                          </a>
                        )}
                        {p.linkedinUrl && (
                          <a
                            href={p.linkedinUrl}
                            target="_blank"
                            rel="noreferrer"
                            aria-label={`${p.title} post on LinkedIn`}
                            title="LinkedIn post"
                            className="grid h-9 w-9 place-items-center border border-line-strong text-sand transition-colors hover:border-blue hover:text-blue"
                          >
                            <LinkedInIcon className="h-[17px] w-[17px]" />
                          </a>
                        )}
                      </div>
                    </div>
                    <ul className="mt-3 space-y-2.5">
                      {wins.map((w) => (
                        <li key={w} className="flex gap-3 text-[14.5px] leading-snug text-bone">
                          <span className="mt-[3px] text-[11px] text-gold" aria-hidden>
                            ✦
                          </span>
                          {w}
                        </li>
                      ))}
                    </ul>
                    <span className="label mt-auto hidden pt-6 !text-sand transition-transform duration-300 group-hover:translate-x-1 md:block">
                      Read more →
                    </span>
                  </div>
                </div>
              </motion.li>
            );
          })}
        </AnimatePresence>
      </ol>

    </>
  );
}
