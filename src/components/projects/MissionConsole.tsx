"use client";

import React, { useMemo, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { MissionGlyph } from "@/components/projects/MissionGlyph";
import type { ProjectMeta } from "@/lib/content";
import { TOOL_INFO } from "@/lib/toolinfo";
import { mark } from "@/lib/mark";

/* ---------- tracks, stages, parsing ---------- */

const TRACKS: { key: string; label: string; short: string; color: string }[] = [
  { key: "VLSI / ASIC", label: "Silicon · VLSI / ASIC", short: "Silicon", color: "#E3B062" },
  { key: "FPGA & AI", label: "FPGA & AI", short: "FPGA & AI", color: "#8FB3FF" },
  { key: "DSP", label: "Signals · DSP", short: "Signals", color: "#C9DAFE" },
  { key: "PCB & Edge", label: "Edge & Boards", short: "Edge & Boards", color: "#D9822B" },
];
const trackOf = (g: string) => TRACKS.find((t) => t.key === g) ?? TRACKS[0];

const STAGES = ["Design", "Build", "Verify", "Fly"];
/** Where a mission sits on its flight path, read from its status line. */
function stageOf(status: string) {
  const s = status.toLowerCase();
  if (/ranked|deployed|bharat ai-soc 2025|award|won/.test(s)) return 3;
  if (/verified|synthesised|laid out|fabricated|implemented|tested/.test(s)) return 2;
  if (/progress|build|prototype/.test(s)) return 1;
  return 0;
}

const METRIC = /^([≈~><]?\s?\d[\d.,]*(?:\s?[–-]\s?\d[\d.,]*)?\s?(?:×|%|dB|ms|MHz|GHz|W|V)?)\s+([A-Za-z].*)$/;
function splitSpecs(specs: string[]) {
  const metrics: { value: string; label: string }[] = [];
  const tags: string[] = [];
  for (const s of specs) {
    const m = s.match(METRIC);
    if (m) metrics.push({ value: m[1].trim(), label: m[2] });
    else tags.push(s);
  }
  return { metrics, tags };
}

/** Skills from the Constellations toolchain that link back to this mission. */
function skillsFor(slug: string) {
  const href = `/projects/${slug}`;
  return Object.entries(TOOL_INFO)
    .filter(([, v]) => v.used.some((u) => u.href === href))
    .map(([k]) => k);
}

const realRepo = (url?: string) => !!url && !/github\.com\/piyushsingh\//i.test(url);

/* ---------- ongoing CANVAS works ---------- */

const HANGAR = [
  {
    code: "ORBIT",
    what: "Quantum error-correction decoder in hardware: Relay-BP for the gross code on one mid-range FPGA.",
    value: "≤ 1 µs",
    unit: "per decoding round (target)",
    extra: "Target ~9× fewer LUTs than IBM's · aiming at QCE 2027",
    href: "/research#qec-decoder-accelerators",
  },
  {
    code: "SC-CORDIC",
    what: "Contactless heartbeat and breathing from radar, computed with an SC-CORDIC pipeline.",
    value: "4–23×",
    unit: "more accurate than the 2024 TMTT method",
    extra: "In simulation",
    href: "/research",
  },
  {
    code: "SpecAx",
    what: "Approximate FIR filtering for an ECG front end: cut the multiplier, keep the waveform.",
    value: "46 → 59%",
    unit: "of partial-product bits removed",
    extra: "Pilot results",
    href: "/research#approximate-dsp-filters",
  },
  {
    code: "Backprop NN",
    what: "A backpropagation neural network, one of the CANVAS lab's running works. Write-up lands here soon.",
    value: "—",
    unit: "results to come",
    extra: "Spec in progress",
    href: "/timeline",
  },
];

/* ---------- component ---------- */

export function MissionConsole({ projects }: { projects: ProjectMeta[] }) {
  const reduce = useReducedMotion();
  const [filter, setFilter] = useState("All");
  const [active, setActive] = useState(projects[0]?.slug ?? "");
  const indexOf = (slug: string) => projects.findIndex((p) => p.slug === slug);

  const shown = projects.filter((p) => filter === "All" || p.group === filter);
  const flat = shown;
  const current = flat.find((p) => p.slug === active) ?? flat[0];

  const pick = (g: string) => {
    setFilter(g);
    const next = projects.filter((p) => g === "All" || p.group === g);
    if (!next.some((p) => p.slug === active)) setActive(next[0]?.slug ?? "");
  };

  const onKey = (e: React.KeyboardEvent) => {
    if (e.key !== "ArrowDown" && e.key !== "ArrowUp") return;
    e.preventDefault();
    const i = flat.findIndex((p) => p.slug === current?.slug);
    const n = flat[(i + (e.key === "ArrowDown" ? 1 : -1) + flat.length) % flat.length];
    if (n) {
      setActive(n.slug);
      document.getElementById(`m-${n.slug}`)?.focus();
    }
  };

  return (
    <>
      <Telemetry />

      {/* filters */}
      <div role="tablist" aria-label="Filter missions" className="mb-8 mt-16 flex flex-wrap gap-2">
        {["All", ...TRACKS.map((t) => t.key)].map((g) => {
          const n = g === "All" ? projects.length : projects.filter((p) => p.group === g).length;
          const on = filter === g;
          const t = g === "All" ? null : trackOf(g);
          return (
            <button
              key={g}
              role="tab"
              aria-selected={on}
              onClick={() => pick(g)}
              className={`relative h-10 px-4 font-mono-tech text-[12px] uppercase tracking-[0.12em] transition-colors ${
                on ? "text-void" : "border border-line-strong text-sand hover:text-bone"
              }`}
            >
              {on && <motion.span layoutId="mission-tab" className="absolute inset-0 bg-bone" transition={{ duration: 0.35 }} />}
              <span className="relative inline-flex items-center gap-2">
                {t && <span className="h-1.5 w-1.5 rounded-full" style={{ background: t.color }} />}
                {t ? t.label : "All missions"} <span className={on ? "text-void/60" : "text-dust"}>{n}</span>
              </span>
            </button>
          );
        })}
      </div>

      {/* console */}
      <div className="grid gap-px border border-line bg-line lg:grid-cols-12">
        <nav aria-label="Mission list" className="bg-void lg:col-span-5" onKeyDown={onKey}>
          <div className="flex items-center justify-between border-b border-line px-5 py-3">
            <span className="label">Mission log</span>
            <span className="label !text-dust">Click to open · ↑ ↓</span>
          </div>
          <ul>
            {flat.map((p) => {
              const on = p.slug === current?.slug;
              const st = stageOf(p.status);
              const tr = trackOf(p.group);
              return (
                <li key={p.slug} className="border-b border-line last:border-b-0">
                  <button
                    id={`m-${p.slug}`}
                    onClick={() => setActive(p.slug)}
                    aria-current={on}
                    className={`group relative grid w-full grid-cols-[64px_1fr_auto] items-center gap-3 px-5 py-4 text-left transition-colors ${
                      on ? "bg-ink" : "hover:bg-ink/50"
                    }`}
                  >
                    {on && (
                      <motion.span
                        layoutId="mission-bar"
                        className="absolute inset-y-0 left-0 w-[3px] bg-gold"
                        transition={{ duration: reduce ? 0 : 0.35 }}
                      />
                    )}
                    <span className={`font-mono-tech text-[12px] uppercase tracking-[0.16em] ${on ? "text-gold" : "text-dust"}`}>
                      {mark(p.mk)}
                    </span>
                    <span className="min-w-0">
                      <span className={`block truncate text-[16px] font-semibold leading-snug transition-colors ${on ? "text-bone" : "text-sand group-hover:text-bone"}`}>
                        {p.title}
                      </span>
                      <span className="mt-1 flex min-w-0 items-center gap-2 font-mono-tech text-[11px] uppercase tracking-[0.12em] text-dust">
                        <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ background: tr.color }} />
                        <span className="shrink-0" style={{ color: tr.color }}>{tr.short}</span>
                        <span className="truncate">· {p.status}</span>
                      </span>
                    </span>
                    <StageDots stage={st} />
                  </button>
                  {/* mobile: detail opens inline */}
                  <AnimatePresence initial={false}>
                    {on && (
                      <motion.div
                        initial={{ height: 0, opacity: 0 }}
                        animate={{ height: "auto", opacity: 1 }}
                        exit={{ height: 0, opacity: 0 }}
                        transition={{ duration: reduce ? 0 : 0.35 }}
                        className="overflow-hidden border-t border-line lg:hidden"
                      >
                        <Detail meta={p} n={indexOf(p.slug) + 1} reduce={!!reduce} />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        </nav>

        <div className="hidden bg-void lg:col-span-7 lg:block">
          <div className="sticky top-20">
            <AnimatePresence mode="wait">
              {current && (
                <motion.div
                  key={current.slug}
                  initial={{ opacity: 0, clipPath: reduce ? "inset(0 0 0 0)" : "inset(0 0 100% 0)" }}
                  animate={{ opacity: 1, clipPath: "inset(0 0 0% 0)" }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: reduce ? 0 : 0.45, ease: [0.2, 0.7, 0.2, 1] }}
                >
                  <Detail meta={current} n={indexOf(current.slug) + 1} reduce={!!reduce} />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <Hangar />
    </>
  );
}

/* ---------- pieces ---------- */

function StageDots({ stage }: { stage: number }) {
  return (
    <span className="flex items-center gap-1" title={`Stage: ${STAGES[stage]}`} aria-label={`Stage: ${STAGES[stage]}`}>
      {STAGES.map((s, i) => (
        <span key={s} className={`h-1.5 w-3 ${i <= stage ? (i === 3 ? "bg-gold" : "bg-blue") : "bg-line-strong"}`} />
      ))}
    </span>
  );
}

function Detail({ meta, n, reduce }: { meta: ProjectMeta; n: number; reduce: boolean }) {
  const track = trackOf(meta.group);
  const { metrics, tags } = useMemo(() => splitSpecs(meta.specs), [meta.specs]);
  const skills = useMemo(() => skillsFor(meta.slug), [meta.slug]);
  const stage = stageOf(meta.status);

  return (
    <article className="relative overflow-hidden p-6 sm:p-9">
      {/* HUD corners */}
      <span aria-hidden className="pointer-events-none absolute left-3 top-3 h-4 w-4 border-l border-t border-blue/60" />
      <span aria-hidden className="pointer-events-none absolute right-3 top-3 h-4 w-4 border-r border-t border-blue/60" />
      <span aria-hidden className="pointer-events-none absolute bottom-3 left-3 h-4 w-4 border-b border-l border-blue/60" />
      <span aria-hidden className="pointer-events-none absolute bottom-3 right-3 h-4 w-4 border-b border-r border-blue/60" />
      {/* scan line */}
      {!reduce && (
        <motion.span
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-px bg-gradient-to-r from-transparent via-gold to-transparent"
          initial={{ y: 0, opacity: 0.9 }}
          animate={{ y: 520, opacity: 0 }}
          transition={{ duration: 1.1, ease: "easeOut" }}
        />
      )}

      <div className="relative flex items-start gap-6">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
            <span className="font-mono-tech text-[12px] uppercase tracking-[0.18em] text-gold">{mark(n)}</span>
            <span className="h-3 w-px bg-line-strong" />
            <span className="font-mono-tech text-[11.5px] uppercase tracking-[0.16em]" style={{ color: track.color }}>
              {track.short}
            </span>
            <span className="h-3 w-px bg-line-strong" />
            <span className="font-mono-tech text-[11.5px] uppercase tracking-[0.14em] text-sand">{meta.category}</span>
          </div>
          <h2 className="font-display mt-4 text-[30px] leading-[1.02] text-bone sm:text-[40px]">{meta.title}</h2>
        </div>
        <motion.div
          aria-hidden
          className="hidden shrink-0 sm:block"
          animate={reduce ? undefined : { rotate: 360 }}
          transition={{ duration: 60, repeat: Infinity, ease: "linear" }}
        >
          <MissionGlyph seed={meta.slug} color={track.color} className="h-32 w-32 sm:h-40 sm:w-40" />
        </motion.div>
      </div>

      <p className="relative mt-5 max-w-2xl text-[15.5px] leading-relaxed text-sand">{meta.summary}</p>

      {/* flight path */}
      <div className="relative mt-7">
        <div className="flex items-center justify-between">
          <span className="label">Flight path</span>
          <span className="font-mono-tech text-[11px] uppercase tracking-[0.14em] text-bone">{meta.status}</span>
        </div>
        <div className="relative mt-3 grid grid-cols-4">
          <span className="absolute left-0 right-0 top-[5px] h-px bg-line-strong" />
          <motion.span
            className="absolute left-0 top-[5px] h-px bg-gold"
            initial={{ width: reduce ? `${(stage / 3) * 100}%` : 0 }}
            animate={{ width: `${(stage / 3) * 100}%` }}
            transition={{ duration: reduce ? 0 : 0.9, delay: 0.2, ease: "easeOut" }}
          />
          {STAGES.map((s, i) => (
            <div key={s} className={`relative flex flex-col ${i === 0 ? "items-start" : i === 3 ? "items-end" : "items-center"}`}>
              <span className={`h-[11px] w-[11px] rotate-45 border ${i <= stage ? "border-gold bg-gold" : "border-line-strong bg-void"}`} />
              <span className={`mt-2 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] ${i <= stage ? "text-bone" : "text-dust"}`}>{s}</span>
            </div>
          ))}
        </div>
      </div>

      {/* metrics */}
      {metrics.length > 0 && (
        <dl
          className="relative mt-8 grid grid-cols-2 gap-px border border-line bg-line sm:[grid-template-columns:repeat(var(--c),minmax(0,1fr))]"
          style={{ ["--c" as string]: metrics.length > 4 ? 3 : metrics.length }}
        >
          {metrics.slice(0, 6).map((m, i) => (
            <motion.div
              key={m.value + m.label}
              initial={{ opacity: 0, y: reduce ? 0 : 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: reduce ? 0 : 0.4, delay: reduce ? 0 : 0.15 + i * 0.06 }}
              className={`bg-void px-4 py-4 ${i === Math.min(metrics.length, 6) - 1 && i % 2 === 0 ? "col-span-2 sm:col-span-1" : ""}`}
            >
              <dt className="sr-only">{m.label}</dt>
              <dd className="font-display text-[26px] leading-none text-bone sm:text-[30px]">{m.value}</dd>
              <dd className="mt-2 font-mono-tech text-[10.5px] uppercase leading-snug tracking-[0.14em] text-sand">{m.label}</dd>
            </motion.div>
          ))}
        </dl>
      )}
      {tags.length > 0 && (
        <ul className="relative mt-4 flex flex-wrap gap-2">
          {tags.map((t) => (
            <li key={t} className="hud-tag">
              {t}
            </li>
          ))}
        </ul>
      )}

      {/* problem / approach */}
      <div className="relative mt-8 grid gap-6 sm:grid-cols-2">
        <div>
          <p className="label !text-gold/90">The constraint</p>
          <p className="mt-2 text-[14.5px] leading-relaxed text-sand">{meta.problem}</p>
        </div>
        <div>
          <p className="label !text-blue">The build</p>
          <p className="mt-2 line-clamp-6 text-[14.5px] leading-relaxed text-sand">{meta.approach}</p>
        </div>
      </div>

      {/* skills */}
      {skills.length > 0 && (
        <div className="relative mt-8">
          <p className="label">Built with · from my toolchain</p>
          <ul className="mt-3 flex flex-wrap gap-2">
            {skills.map((s) => (
              <li key={s}>
                <Link
                  href="/skills"
                  className="inline-block border border-line-strong px-2.5 py-1 font-mono-tech text-[11.5px] text-bone transition-colors hover:border-blue hover:text-blue"
                >
                  {s}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}

      {/* actions */}
      <div className="relative mt-9 flex flex-wrap items-center gap-3 border-t border-line pt-6">
        <Link
          href={`/projects/${meta.slug}`}
          className="group inline-flex h-11 items-center gap-2 bg-bone px-5 font-mono-tech text-[12px] uppercase tracking-[0.14em] text-void transition-colors hover:bg-gold"
        >
          Open mission file <span className="transition-transform group-hover:translate-x-1">→</span>
        </Link>
        {realRepo(meta.repoUrl) && (
          <a
            href={meta.repoUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center border border-line-strong px-5 font-mono-tech text-[12px] uppercase tracking-[0.14em] text-bone transition-colors hover:border-blue hover:text-blue"
          >
            Code ↗
          </a>
        )}
        {meta.paperUrl && (
          <a
            href={meta.paperUrl}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-11 items-center border border-line-strong px-5 font-mono-tech text-[12px] uppercase tracking-[0.14em] text-bone transition-colors hover:border-blue hover:text-blue"
          >
            Paper ↗
          </a>
        )}
      </div>
    </article>
  );
}

function Telemetry() {
  const reduce = useReducedMotion();
  const cells = [
    { v: "7th", l: "worldwide", s: "IEEE SP Cup 2026", href: "/projects/av-zooming-sp-cup-2026" },
    { v: "10–19×", l: "faster object detection", s: "YOLOv3-Tiny on a ZedBoard", href: "/projects/yolov3-tiny-fpga-accelerator" },
    { v: "RTL→GDS", l: "a processor taken to layout", s: "8-bit Harvard · Genus → Innovus", href: "/projects/harvard-8bit-rtl-to-gdsii" },
    { v: "99%", l: "scam detection, on device", s: "Sajag · on-device", href: "/projects/sajag" },
  ];
  return (
    <section aria-label="Mission highlights" className="grid grid-cols-2 gap-px border border-line bg-line lg:grid-cols-4">
      {cells.map((c, i) => (
        <motion.div
          key={c.v}
          initial={{ opacity: 0, y: reduce ? 0 : 14 }}
          whileInView={{ opacity: 1, y: 0 }}
          viewport={{ once: true, margin: "-40px" }}
          transition={{ duration: reduce ? 0 : 0.5, delay: reduce ? 0 : i * 0.08 }}
          className="bg-void"
        >
          <Link href={c.href} className="group block h-full px-5 py-6 sm:px-7 sm:py-8">
            <span className="font-display block text-[34px] leading-none text-bone transition-colors group-hover:text-gold sm:text-[48px]">{c.v}</span>
            <span className="mt-3 block text-[14px] font-semibold text-bone">{c.l}</span>
            <span className="mt-1 block font-mono-tech text-[10.5px] uppercase tracking-[0.14em] text-dust">{c.s}</span>
          </Link>
        </motion.div>
      ))}
    </section>
  );
}

function Hangar() {
  const reduce = useReducedMotion();
  return (
    <section className="mt-24" aria-labelledby="hangar-h">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="label !text-gold">In the hangar · CANVAS Research Lab</p>
          <h2 id="hangar-h" className="font-display mt-3 text-[34px] leading-[1.02] text-bone sm:text-[48px]">
            Still on the test stand
          </h2>
        </div>
        <p className="max-w-md text-[14.5px] leading-relaxed text-sand">
          Research builds that are running right now. Each gets its own mission file once it flies.
        </p>
      </div>
      <div className="mt-8 grid gap-px border border-line bg-line sm:grid-cols-2 xl:grid-cols-4">
        {HANGAR.map((h, i) => (
          <motion.div
            key={h.code}
            initial={{ opacity: 0, y: reduce ? 0 : 16 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true, margin: "-40px" }}
            transition={{ duration: reduce ? 0 : 0.5, delay: reduce ? 0 : i * 0.08 }}
            className="bg-void"
          >
            <Link href={h.href} className="hud-card group relative flex h-full flex-col p-6">
              <span className="hud-reticle" aria-hidden />
              <div className="flex items-center justify-between">
                <span className="font-mono-tech text-[13px] font-semibold uppercase tracking-[0.18em] text-bone">{h.code}</span>
                <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.14em] text-gold">
                  <span className={`h-1.5 w-1.5 rounded-full bg-gold ${reduce ? "" : "animate-pulse"}`} /> In progress
                </span>
              </div>
              <p className="mt-4 text-[14px] leading-relaxed text-sand">{h.what}</p>
              <div className="mt-auto pt-6">
                <span className="font-display block text-[32px] leading-none text-bone transition-colors group-hover:text-blue">{h.value}</span>
                <span className="mt-2 block text-[13px] text-sand">{h.unit}</span>
                <span className="mt-3 block border-t border-dashed border-line-strong pt-3 font-mono-tech text-[10.5px] uppercase tracking-[0.12em] text-dust">
                  {h.extra}
                </span>
              </div>
            </Link>
          </motion.div>
        ))}
      </div>
    </section>
  );
}
