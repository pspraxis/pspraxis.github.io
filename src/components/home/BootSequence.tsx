"use client";

import React, { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { ACCENT } from "@/components/home/core/core";

gsap.registerPlugin(ScrollTrigger);

/**
 * Home, Stage 07: a systems check. Every row is a real, finished or running
 * piece of work, taken from the project, research and timeline files (keep it
 * in step with them). When the section comes into view the rows check in one
 * by one, a dial counts them, and the line at the bottom reads nominal.
 *
 * Same look as Stages 05–06: obsidian, pearl text, one pale aqua accent, and
 * a soft warm amber only for work that is still running.
 */
type Tone = "ok" | "run" | "note";
const LOG: { k: string; title: string; meta: string; s: string; tone: Tone }[] = [
  { k: "Paper", title: "Approximate ripple-carry adder for image processing", meta: "IEEE ISVLSI 2026 · Kolkata", s: "Published", tone: "ok" },
  { k: "Paper", title: "CoMPASS: cooperative wideband spectrum sensing", meta: "IEEE ISCAS 2027 · DVDT Lab, IIT Mandi", s: "Under review", tone: "run" },
  { k: "Silicon", title: "CoMPASS in 45 nm", meta: "GPDK045 · 5.086 mm² · 67.6 mW", s: "GDSII", tone: "ok" },
  { k: "FPGA", title: "CoMPASS datapath on a ZCU104", meta: "8192-point FFT · CORDIC · CFAR · 307.6 MHz", s: "Timing met", tone: "ok" },
  { k: "Silicon", title: "8-bit Harvard RISC processor", meta: "RTL to GDSII · signoff clean", s: "GDSII", tone: "ok" },
  { k: "FPGA", title: "YOLOv3-Tiny accelerator", meta: "Zynq-7020 · 10–19× faster than the ARM core · Bharat AI-SoC 2025", s: "Online", tone: "ok" },
  { k: "DSP", title: "Real-time audio-visual zooming", meta: "IEEE SP Cup 2026 · +10.9 dB SINR · runs on Android", s: "Rank 7 global", tone: "ok" },
  { k: "Board", title: "TwinRail 5 V / 3.3 V supply", meta: "KiCad · 2-layer · 0 DRC, 0 ERC", s: "Fabricated", tone: "ok" },
  { k: "Cells", title: "RTL Libraries", meta: "A 30-cell library, built by script", s: "Built", tone: "ok" },
  { k: "Lab", title: "DVDT Lab, IIT Mandi", meta: "RTL design intern", s: "Jun–Aug 2026", tone: "note" },
  { k: "Track", title: "Wideband + co-operative spectrum sensing", meta: "DVDT Lab, IIT Mandi", s: "Ongoing", tone: "run" },
  { k: "Lab", title: "CANVAS Research Lab", meta: "IIITDM Kurnool · founder", s: "Active", tone: "ok" },
  { k: "Track", title: "ORBIT: real-time QEC decoder hardware", meta: "CANVAS Lab", s: "Ongoing", tone: "run" },
  { k: "Product", title: "Sajag offline scam guard", meta: "Raspberry Pi 4 + Android · Phase 1 submitted", s: "Ongoing", tone: "run" },
  { k: "Degree", title: "B.Tech + M.Tech, ECE", meta: "IIITDM Kurnool · dual degree", s: "In progress", tone: "run" },
];

const AMBER = "#E9C38A";
const STEP_MS = 150;

const toneColor = (t: Tone) => (t === "ok" ? ACCENT : t === "run" ? AMBER : "var(--sand)");

export function BootSequence() {
  const { reducedMotion } = useGraphics();
  const ref = useRef<HTMLElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const [started, setStarted] = useState(false);
  const [count, setCount] = useState(0);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) {
          setStarted(true);
          io.disconnect();
        }
      },
      { threshold: 0.25 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Rows check in one after another.
  useEffect(() => {
    if (!started) return;
    if (reducedMotion) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- show everything at once
      setCount(LOG.length);
      return;
    }
    let n = 0;
    const t = window.setInterval(() => {
      n++;
      setCount(n);
      if (n >= LOG.length) window.clearInterval(t);
    }, STEP_MS);
    return () => window.clearInterval(t);
  }, [started, reducedMotion]);

  // Out of black as it arrives, back to black as it leaves.
  useEffect(() => {
    const section = ref.current;
    const inner = innerRef.current;
    if (!section || !inner || reducedMotion) return;
    const st = ScrollTrigger.create({
      trigger: section,
      start: "top bottom",
      end: "bottom top",
      onUpdate: (self) => {
        const r = section.getBoundingClientRect();
        const vh = window.innerHeight;
        const inP = gsap.utils.clamp(0, 1, (vh - r.top) / (vh * 0.55));
        const outP = gsap.utils.clamp(0, 1, r.bottom / (vh * 0.5));
        const o = Math.min(inP, outP);
        inner.style.opacity = String(o);
        inner.style.transform = `translate3d(0, ${(1 - inP) * 40}px, 0)`;
        void self;
      },
    });
    return () => st.kill();
  }, [reducedMotion]);

  const done = count >= LOG.length;
  const ok = LOG.slice(0, count).filter((l) => l.tone !== "run").length;
  const running = LOG.slice(0, count).filter((l) => l.tone === "run").length;

  return (
    <section ref={ref} aria-label="Systems check" className="relative overflow-hidden bg-void py-24 sm:py-36">
      {/* faint aqua light and a fine grid, fading out at the edges */}
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_55%_45%_at_78%_40%,rgba(158,230,218,0.07),transparent_70%),radial-gradient(ellipse_40%_40%_at_12%_30%,rgba(242,230,210,0.04),transparent_70%)]"
      />
      <div
        aria-hidden
        className="pointer-events-none absolute inset-0 opacity-[0.35] [background-image:linear-gradient(rgba(255,255,255,0.04)_1px,transparent_1px),linear-gradient(90deg,rgba(255,255,255,0.04)_1px,transparent_1px)] [background-size:64px_64px] [mask-image:radial-gradient(ellipse_70%_60%_at_50%_45%,black,transparent_75%)]"
      />

      <div ref={innerRef} className="relative mx-auto max-w-[1440px] px-5 will-change-transform sm:px-8">
        <div className="grid gap-12 lg:grid-cols-12 lg:gap-16">
          {/* Left: heading and the dial, held in place while the log scrolls */}
          <div className="lg:col-span-4">
            <div className="lg:sticky lg:top-28">
              <p className="label" style={{ color: ACCENT }}>
                Stage 07 · Boot
              </p>
              <h2 className="font-display mt-4 max-w-[10ch] text-[40px] leading-[1.0] text-bone sm:text-[64px]">Systems check.</h2>
              <p className="mt-6 max-w-[34ch] text-[16px] leading-relaxed text-sand">
                A Progress Report.
              </p>
              <Dial count={count} total={LOG.length} done={done} ok={ok} running={running} />
            </div>
          </div>

          {/* Right: the log */}
          <div className="lg:col-span-8">
            <div className="relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[linear-gradient(170deg,rgba(255,255,255,0.045),rgba(255,255,255,0.01)_40%,rgba(2,2,3,0.6))] shadow-[inset_0_1px_0_rgba(255,255,255,0.07),0_40px_80px_-40px_rgba(0,0,0,0.9)] backdrop-blur-xl">
              <div className="flex items-center justify-between border-b border-white/[0.06] px-5 py-4 font-mono-tech text-[10px] tracking-[0.22em] text-dust uppercase sm:px-7">
                <span>ps-core · boot log</span>
                <span className="flex items-center gap-2">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${done ? "" : "animate-pulse"}`}
                    style={{ background: done ? ACCENT : AMBER, boxShadow: `0 0 10px ${done ? ACCENT : AMBER}` }}
                  />
                  {done ? "Nominal" : "Checking"}
                </span>
              </div>
              <ol className="divide-y divide-white/[0.05]">
                {LOG.map((l, i) => {
                  const on = i < count;
                  const c = toneColor(l.tone);
                  return (
                    <li
                      key={l.title}
                      className="group relative grid grid-cols-[4.2rem_1fr] items-center gap-x-4 gap-y-1 px-5 py-3.5 transition-[opacity,transform] duration-700 ease-out sm:grid-cols-[4.6rem_1fr_auto] sm:px-7"
                      style={{ opacity: on ? 1 : 0.12, transform: on ? "none" : "translateX(10px)" }}
                    >
                      {/* sweep of light as the row checks in */}
                      <span
                        aria-hidden
                        className="pointer-events-none absolute inset-y-0 left-0 w-full origin-left transition-[transform,opacity] duration-[900ms] ease-out"
                        style={{
                          background: `linear-gradient(90deg, transparent, ${ACCENT}14 40%, transparent)`,
                          transform: on ? "scaleX(1)" : "scaleX(0)",
                          opacity: on && i === count - 1 && !done ? 1 : 0,
                        }}
                      />
                      <span className="font-mono-tech text-[10px] tracking-[0.2em] text-dust uppercase">{l.k}</span>
                      <span className="min-w-0">
                        <span className="block text-[15px] leading-snug text-bone sm:text-[16px]">{l.title}</span>
                        <span className="mt-0.5 block font-mono-tech text-[11px] tracking-[0.04em] text-dust">{l.meta}</span>
                      </span>
                      <span className="col-start-2 flex items-center gap-2 whitespace-nowrap font-mono-tech text-[11px] tracking-[0.12em] uppercase sm:col-start-auto sm:justify-end">
                        <StatusMark on={on} tone={l.tone} />
                        <span style={{ color: on ? c : "var(--dust)" }}>{on ? l.s : "···"}</span>
                      </span>
                    </li>
                  );
                })}
              </ol>
              <div className="flex items-center justify-between border-t border-white/[0.06] px-5 py-4 sm:px-7">
                <p
                  className={`font-mono-tech text-[12px] tracking-[0.2em] text-bone uppercase transition-opacity duration-700 ${done ? "opacity-100" : "opacity-0"}`}
                >
                  All systems nominal
                  <span className="ml-1.5 inline-block h-[1.05em] w-[0.55em] animate-pulse align-[-0.15em]" style={{ background: ACCENT }} />
                </p>
                <span className="font-mono-tech text-[10px] tracking-[0.2em] text-dust uppercase tabular-nums">
                  {String(count).padStart(2, "0")} / {LOG.length}
                </span>
              </div>
            </div>
          </div>
        </div>

        <Telemetry />
      </div>
    </section>
  );
}

/** A small mark per row: a faint ring while waiting, a check when done, a pulse while still running. */
function StatusMark({ on, tone }: { on: boolean; tone: Tone }) {
  if (!on) return <span className="h-3.5 w-3.5 rounded-full border border-white/15" />;
  if (tone === "run")
    return (
      <span className="relative grid h-3.5 w-3.5 place-items-center">
        <span className="absolute inset-0 animate-ping rounded-full opacity-30" style={{ background: AMBER }} />
        <span className="h-1.5 w-1.5 rounded-full" style={{ background: AMBER }} />
      </span>
    );
  const c = tone === "ok" ? ACCENT : "var(--sand)";
  return (
    <svg viewBox="0 0 14 14" className="h-3.5 w-3.5" aria-hidden>
      <circle cx="7" cy="7" r="6.25" fill="none" stroke={c} strokeOpacity="0.45" />
      <path d="M4.2 7.3l1.9 1.8 3.7-4" fill="none" stroke={c} strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

/** The dial: one tick per system, filling as they check in. */
function Dial({ count, total, done, ok, running }: { count: number; total: number; done: boolean; ok: number; running: number }) {
  const R = 74;
  const C = 2 * Math.PI * R;
  const ticks = 60;
  return (
    <div className="mt-12 hidden items-center gap-8 lg:flex">
      <div className="relative h-[180px] w-[180px] shrink-0">
        <svg viewBox="0 0 180 180" className="absolute inset-0 -rotate-90" aria-hidden>
          {Array.from({ length: ticks }, (_, i) => {
            const a = (i / ticks) * Math.PI * 2;
            const lit = i / ticks < count / total;
            const r0 = 84;
            const r1 = i % 5 === 0 ? 89 : 87;
            return (
              <line
                key={i}
                x1={(90 + Math.cos(a) * r0).toFixed(2)}
                y1={(90 + Math.sin(a) * r0).toFixed(2)}
                x2={(90 + Math.cos(a) * r1).toFixed(2)}
                y2={(90 + Math.sin(a) * r1).toFixed(2)}
                stroke={lit ? ACCENT : "rgba(255,255,255,0.14)"}
                strokeWidth="1"
                style={{ transition: "stroke 400ms" }}
              />
            );
          })}
          <circle cx="90" cy="90" r={R} fill="none" stroke="rgba(255,255,255,0.06)" strokeWidth="2" />
          <circle
            cx="90"
            cy="90"
            r={R}
            fill="none"
            stroke={ACCENT}
            strokeWidth="2"
            strokeLinecap="round"
            strokeDasharray={C}
            strokeDashoffset={C * (1 - count / total)}
            style={{ transition: "stroke-dashoffset 500ms cubic-bezier(.2,.7,.2,1)", filter: `drop-shadow(0 0 6px ${ACCENT}88)` }}
          />
        </svg>
        <div className="absolute inset-0 grid place-items-center text-center">
          <div>
            <p className="font-display text-[44px] leading-none text-bone tabular-nums">{count}</p>
            <p className="mt-1 font-mono-tech text-[10px] tracking-[0.22em] uppercase" style={{ color: done ? ACCENT : "var(--dust)" }}>
              {done ? "Nominal" : "Checking"}
            </p>
          </div>
        </div>
      </div>
      <dl className="space-y-3 font-mono-tech text-[11px] tracking-[0.16em] uppercase">
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: ACCENT }} />
          <dt className="text-dust">Done</dt>
          <dd className="text-bone tabular-nums">{ok}</dd>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full" style={{ background: AMBER }} />
          <dt className="text-dust">Running</dt>
          <dd className="text-bone tabular-nums">{running}</dd>
        </div>
        <div className="flex items-center gap-3">
          <span className="h-1.5 w-1.5 rounded-full bg-white/20" />
          <dt className="text-dust">Faults</dt>
          <dd className="text-bone tabular-nums">0</dd>
        </div>
      </dl>
    </div>
  );
}

function Telemetry() {
  const [now, setNow] = useState<Date | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- start the clock on the client
    setNow(new Date());
    const t = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(t);
  }, []);
  const fmt = (tz: string) => (now ? now.toLocaleTimeString("en-GB", { timeZone: tz, hour12: false }) : "--:--:--");
  const cells = [
    { k: "Position", v: "Kurnool, IN" },
    { k: "Site", v: "IIITDM Kurnool" },
    { k: "Condition", v: "Building" },
    { k: "Local · IST", v: fmt("Asia/Kolkata") },
    { k: "Zulu", v: fmt("UTC") },
  ];
  return (
    <dl className="mt-14 grid grid-cols-2 overflow-hidden rounded-[22px] border border-white/[0.07] bg-white/[0.02] backdrop-blur-md sm:mt-20 sm:grid-cols-5">
      {cells.map((c, i) => (
        <div
          key={c.k}
          className={`px-5 py-5 sm:px-6 ${i > 0 ? "sm:border-l sm:border-white/[0.06]" : ""} ${i % 2 ? "border-l border-white/[0.06] sm:border-l" : ""} ${i >= 2 ? "border-t border-white/[0.06] sm:border-t-0" : ""} ${i === 4 ? "col-span-2 sm:col-span-1" : ""}`}
        >
          <dt className="flex items-center gap-2 font-mono-tech text-[10px] tracking-[0.22em] text-dust uppercase">
            {i >= 3 && <span className="h-1 w-1 animate-pulse rounded-full" style={{ background: ACCENT }} />}
            {c.k}
          </dt>
          <dd className="mt-2 font-mono-tech text-[13px] tracking-[0.1em] text-bone uppercase tabular-nums">{c.v}</dd>
        </div>
      ))}
    </dl>
  );
}
