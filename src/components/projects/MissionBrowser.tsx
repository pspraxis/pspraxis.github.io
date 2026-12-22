"use client";

import React, { useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion } from "framer-motion";
import { MissionGlyph } from "@/components/projects/MissionGlyph";
import type { ProjectMeta } from "@/lib/content";
import { mark } from "@/lib/mark";

const GROUPS = ["All", "VLSI / ASIC", "FPGA & AI", "DSP", "PCB & Edge"];
const PATCH = ["#E3B062", "#8FB3FF", "#C9DAFE", "#D9822B", "#F4F3EF", "#B8893F"];

/** Missions grouped into flagship case studies and compact builds, filterable by track. */
export function MissionBrowser({ projects }: { projects: ProjectMeta[] }) {
  const [group, setGroup] = useState("All");
  const shown = projects.filter((p) => group === "All" || p.group === group);
  const flagship = shown.filter((p) => p.tier === "flagship");
  const compact = shown.filter((p) => p.tier === "compact");
  const indexOf = (slug: string) => projects.findIndex((p) => p.slug === slug);

  return (
    <>
      <div role="tablist" aria-label="Filter missions" className="mb-12 flex flex-wrap gap-2">
        {GROUPS.map((g) => {
          const n = g === "All" ? projects.length : projects.filter((p) => p.group === g).length;
          const active = group === g;
          return (
            <button
              key={g}
              role="tab"
              aria-selected={active}
              onClick={() => setGroup(g)}
              className={`relative h-10 px-4 font-mono-tech text-[12px] tracking-[0.12em] uppercase transition-colors ${
                active ? "text-void" : "border border-line-strong text-sand hover:text-bone"
              }`}
            >
              {active && <motion.span layoutId="mission-tab" className="absolute inset-0 bg-bone" transition={{ duration: 0.35 }} />}
              <span className="relative">
                {g} <span className={active ? "text-void/60" : "text-dust"}>{n}</span>
              </span>
            </button>
          );
        })}
      </div>

      {flagship.length > 0 && (
        <section>
          <p className="label mb-5">Flagship case studies</p>
          <motion.div layout className="grid gap-px bg-line md:grid-cols-2">
            <AnimatePresence mode="popLayout">
              {flagship.map((meta) => (
                <motion.div
                  layout
                  key={meta.slug}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.35 }}
                  className="bg-void"
                >
                  <Link href={`/projects/${meta.slug}`} className="hud-card group relative flex h-full flex-col p-7 sm:p-10">
                    <span className="hud-reticle" aria-hidden />
                    <div className="flex items-start justify-between gap-6">
                      <span className="font-mono-tech text-[12px] uppercase tracking-[0.18em] text-dust">{mark(meta.mk)}</span>
                      <MissionGlyph
                        seed={meta.slug}
                        color={PATCH[indexOf(meta.slug) % PATCH.length]}
                        className="h-28 w-28 transition-transform duration-[1600ms] ease-out group-hover:rotate-[24deg] sm:h-36 sm:w-36"
                      />
                    </div>
                    <ul className="mt-4 flex flex-wrap gap-2">
                      {meta.specs.slice(0, 3).map((s) => (
                        <li key={s} className="hud-tag">
                          {s}
                        </li>
                      ))}
                    </ul>
                    <h2 className="font-display mt-5 text-[29px] leading-[1.02] text-bone transition-colors duration-500 group-hover:text-blue sm:text-[37px]">
                      {meta.title}
                    </h2>
                    <p className="mt-4 max-w-lg text-[15.5px] leading-relaxed text-sand">{meta.summary}</p>
                    <div className="mt-auto flex flex-wrap items-center gap-x-4 gap-y-2 pt-10">
                      <span className="label !text-gold/80">{meta.category}</span>
                      <span className="label ml-auto !text-sand transition-transform duration-500 group-hover:translate-x-1">
                        Open file →
                      </span>
                    </div>
                  </Link>
                </motion.div>
              ))}
            </AnimatePresence>
          </motion.div>
        </section>
      )}

      {compact.length > 0 && (
        <section className={flagship.length > 0 ? "mt-20" : ""}>
          <p className="label mb-5">Compact builds</p>
          <motion.ol layout className="border-t border-line">
            <AnimatePresence mode="popLayout">
              {compact.map((meta) => (
                <motion.li
                  layout
                  key={meta.slug}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.3 }}
                  className="border-b border-line"
                >
                  <Link href={`/projects/${meta.slug}`} className="group grid items-baseline gap-x-8 gap-y-3 py-7 md:grid-cols-12">
                    <span className="font-display text-[24px] leading-[1.05] text-bone transition-colors group-hover:text-blue sm:text-[28px] md:col-span-5">
                      {meta.title}
                    </span>
                    <span className="flex flex-wrap gap-2 md:col-span-6">
                      {meta.specs.slice(0, 4).map((s) => (
                        <span key={s} className="hud-tag">
                          {s}
                        </span>
                      ))}
                      {meta.specs.length === 0 && <span className="text-[14px] text-sand">{meta.summary}</span>}
                    </span>
                    <span className="label text-right transition-transform group-hover:translate-x-1 md:col-span-1" aria-hidden>
                      →
                    </span>
                  </Link>
                </motion.li>
              ))}
            </AnimatePresence>
          </motion.ol>
        </section>
      )}
    </>
  );
}
