"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { asset } from "@/lib/asset";

/* Shared heading for each card: a small numbered kicker and a display title. */
function CardHead({ n, kicker, title, children }: { n: string; kicker: string; title?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-5">
      <div>
        <p className="flex items-center gap-3 font-mono-tech text-[10.5px] uppercase tracking-[0.3em] text-dust">
          <span className="text-gold">{n}</span>
          <span className="h-px w-8 bg-line-strong" />
          {kicker}
        </p>
        {title && <h3 className="font-display mt-4 text-[26px] leading-[1.05] text-bone sm:text-[34px]">{title}</h3>}
      </div>
      {children}
    </div>
  );
}

/* ---------------- 1. Speed race, in real time ---------------- */

const ARM_MS = 7500; // ARM Cortex-A9 software: 5–10 s, average 7.5 s
const FPGA_MS = 536; // measured on the ZedBoard

function SpeedRace() {
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, { once: true, margin: "-80px" });
  const reduce = useReducedMotion();
  const [t, setT] = useState(0);
  const [run, setRun] = useState(0);

  useEffect(() => {
    if (!inView) return;
    if (reduce) {
      // eslint-disable-next-line react-hooks/set-state-in-effect -- reduced motion: show the finished race
      setT(ARM_MS);
      return;
    }
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      const e = now - start;
      setT(Math.min(e, ARM_MS));
      if (e < ARM_MS) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, run, reduce]);

  const lanes = [
    { name: "ARM Cortex-A9", sub: "software", ms: ARM_MS, fill: "linear-gradient(90deg, rgba(201,218,254,0.15), rgba(201,218,254,0.55))", glow: "#C9DAFE", note: "5 – 10 s / frame" },
    { name: "FPGA accelerator", sub: "Q8.8", ms: FPGA_MS, fill: "linear-gradient(90deg, rgba(227,176,98,0.35), #E3B062)", glow: "#E3B062", note: "536 ms / frame" },
  ];
  const frames = Math.round(t / FPGA_MS);

  return (
    <div ref={ref} className="lux-card relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#090a0e] lux-card--gold p-7 sm:p-12">
      <CardHead n="01" kicker="One frame, two engines · real time">
        <button
          type="button"
          onClick={() => {
            setT(0);
            setRun((r) => r + 1);
          }}
          className="glass-pill rounded-full px-5 py-2.5 font-mono-tech text-[10.5px] uppercase tracking-[0.24em] text-sand transition-colors hover:text-bone"
        >
          ↻ Race again
        </button>
      </CardHead>

      <div className="mt-8 grid items-end gap-10 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.6fr)]">
        <div>
          <p className="font-display text-[72px] leading-[0.85] tracking-[-0.03em] text-bone sm:text-[112px]">
            10–19<span className="text-gold">×</span>
          </p>
          <p className="mt-4 font-mono-tech text-[11px] uppercase tracking-[0.3em] text-sand">faster than the ARM alone</p>
        </div>

        <div className="space-y-8">
          {lanes.map((l) => {
            const pct = Math.min(1, t / l.ms);
            const done = pct >= 1;
            return (
              <div key={l.name}>
                <div className="flex items-baseline justify-between gap-4">
                  <span className="text-[15px] text-bone">
                    {l.name} <span className="ml-2 font-mono-tech text-[10.5px] uppercase tracking-[0.22em] text-dust">{l.sub}</span>
                  </span>
                  <span className="font-mono-tech text-[12px] tabular-nums tracking-[0.12em]" style={{ color: done ? l.glow : "var(--dust)" }}>
                    {done ? `✓ ${l.note}` : `${(Math.min(t, l.ms) / 1000).toFixed(2)} s`}
                  </span>
                </div>
                <div className="lux-track relative mt-3 h-[6px] rounded-full">
                  <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${pct * 100}%`, background: l.fill }} />
                  <span
                    aria-hidden
                    className="absolute top-1/2 h-3 w-3 -translate-x-1/2 -translate-y-1/2 rounded-full"
                    style={{ left: `${pct * 100}%`, background: l.glow, boxShadow: `0 0 16px 2px ${l.glow}`, opacity: pct > 0 ? 1 : 0 }}
                  />
                </div>
              </div>
            );
          })}
          <p className="font-mono-tech text-[11px] uppercase tracking-[0.22em] text-dust">
            FPGA frames finished: <span className="text-gold tabular-nums">{String(frames).padStart(2, "0")}</span>
          </p>
        </div>
      </div>

      <div className="mt-10 grid gap-px overflow-hidden rounded-[18px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-3">
        {[
          { v: "≈14", k: "FPGA frames in the time the ARM spends on one" },
          { v: "1.07 J", k: "per frame on the FPGA, instead of 7.5–15 J" },
          { v: "Zynq-7020", k: "the same chip both times" },
        ].map((x) => (
          <div key={x.v} className="bg-[#07080c]/90 px-6 py-5">
            <p className="font-display text-[26px] leading-none text-bone">{x.v}</p>
            <p className="mt-2 text-[13px] leading-snug text-sand">{x.k}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ---------------- 2. Pipeline ---------------- */

const STAGES = [
  { k: "01", t: "Input frame", d: "768×576 photo" },
  { k: "02", t: "Pre-process", d: "Letterbox to 416×416, quantise to Q8.8, reorder CHW → HWC, pad RGB → RGBA" },
  { k: "03", t: "FPGA inference", d: "13 layer groups on 5 HLS IP blocks: conv + BN + leaky ReLU, max-pool, upsample, YOLO, route. 100 MHz" },
  { k: "04", t: "DDR dump", d: "216,320 outputs pulled from DDR in 2–3 s, not 30–60 s over UART" },
  { k: "05", t: "Post-process", d: "Decode 13×13 and 26×26 heads, boxes, NMS over 80 COCO classes" },
];

const ON_BOARD = new Set(["03", "04"]);

function Pipeline() {
  const reduce = useReducedMotion();
  return (
    <div className="lux-card relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#090a0e] p-7 sm:p-12">
      <CardHead n="02" kicker="How a frame travels" title="Host → board → host, in five hops">
        <div className="flex gap-2 font-mono-tech text-[10px] uppercase tracking-[0.22em]">
          <span className="inline-flex items-center gap-2 rounded-full border border-white/10 px-3.5 py-2 text-blue">
            <span className="h-1.5 w-1.5 rounded-full bg-blue" /> Host PC
          </span>
          <span className="inline-flex items-center gap-2 rounded-full border border-gold/30 px-3.5 py-2 text-gold">
            <span className="h-1.5 w-1.5 rounded-full bg-gold" /> ZedBoard
          </span>
        </div>
      </CardHead>

      <div className="relative mt-12">
        <span aria-hidden className="absolute left-[22px] right-[22px] top-[22px] hidden h-px md:block" style={{ background: "linear-gradient(90deg, rgba(143,179,255,0.5), rgba(227,176,98,0.7) 50%, rgba(143,179,255,0.5))" }} />
        {!reduce && (
          <motion.span
            aria-hidden
            className="absolute top-[19px] hidden h-[7px] w-[7px] rounded-full bg-gold shadow-[0_0_14px_3px_#E3B062] md:block"
            animate={{ left: ["22px", "calc(100% - 29px)"] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: "easeInOut" }}
          />
        )}
        <ol className="grid gap-8 md:grid-cols-5 md:gap-6">
          {STAGES.map((s) => {
            const board = ON_BOARD.has(s.k);
            return (
              <li key={s.k} className="relative">
                <span
                  className={`relative z-[1] grid h-11 w-11 place-items-center rounded-full border font-mono-tech text-[11px] tracking-[0.08em] backdrop-blur ${
                    board ? "border-gold/60 bg-[#1a1408] text-gold shadow-[0_0_24px_-4px_rgba(227,176,98,0.6)]" : "border-blue/40 bg-[#0a0d16] text-blue"
                  }`}
                >
                  {s.k}
                </span>
                <p className="font-display mt-5 text-[19px] leading-tight text-bone">{s.t}</p>
                <p className="mt-2 text-[13.5px] leading-relaxed text-sand">{s.d}</p>
              </li>
            );
          })}
        </ol>
      </div>
    </div>
  );
}

/* ---------------- 3. Resources ---------------- */

const RES = [
  { r: "DSP48E1", used: "161", of: "220", pct: 73.2 },
  { r: "BRAM 18Kb", used: "184", of: "280", pct: 65.7 },
  { r: "LUT", used: "~45K", of: "53.2K", pct: 85 },
  { r: "FF", used: "~35K", of: "106.4K", pct: 33 },
];

function Resources() {
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  const reduce = useReducedMotion();
  return (
    <div ref={ref} className="lux-card relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#090a0e] flex flex-col p-7 sm:p-12">
      <CardHead n="04" kicker="What it costs" title="On a Zynq-7020" />
      <div className="mt-9 space-y-7">
        {RES.map((x, i) => (
          <div key={x.r}>
            <div className="flex items-baseline justify-between gap-4">
              <span className="font-mono-tech text-[11.5px] uppercase tracking-[0.2em] text-bone">{x.r}</span>
              <span className="flex items-baseline gap-3">
                <span className="font-mono-tech text-[11px] tracking-[0.1em] text-dust">
                  {x.used} / {x.of}
                </span>
                <span className="font-display w-[3.2ch] text-right text-[22px] leading-none text-bone">{Math.round(x.pct)}%</span>
              </span>
            </div>
            <div className="lux-track relative mt-3 h-[6px] rounded-full">
              <motion.div
                className="absolute inset-y-0 left-0 rounded-full"
                style={{ background: "linear-gradient(90deg, rgba(143,179,255,0.25), #8FB3FF)", boxShadow: "0 0 14px -2px rgba(143,179,255,0.7)" }}
                initial={{ width: reduce ? `${x.pct}%` : 0 }}
                animate={inView ? { width: `${x.pct}%` } : {}}
                transition={{ duration: reduce ? 0 : 1.1, delay: reduce ? 0 : i * 0.12, ease: [0.22, 1, 0.36, 1] }}
              />
              <span aria-hidden className="absolute -top-[5px] bottom-[-5px] left-[90%] w-px bg-gold/70" title="90% budget" />
            </div>
          </div>
        ))}
      </div>
      <div className="mt-10 grid grid-cols-2 gap-3">
        {[
          { v: "62.4%", k: "of the theoretical maximum (1.86 of 2.98 fps)" },
          { v: "~2 W", k: "at 100 MHz, about the same as the ARM alone" },
        ].map((x) => (
          <div key={x.v} className="rounded-[18px] border border-white/[0.07] bg-white/[0.025] p-5">
            <p className="font-display text-[34px] leading-none text-bone">{x.v}</p>
            <p className="mt-2.5 text-[13px] leading-snug text-sand">{x.k}</p>
          </div>
        ))}
      </div>
      <p className="mt-auto flex items-center gap-2.5 pt-6 text-[12.5px] text-dust">
        <span className="inline-block h-3 w-px bg-gold/70" /> marks the 90% budget I left for timing headroom.
      </p>
    </div>
  );
}

/* ---------------- 4. Detection plate with YOLO grids ---------------- */

function DetectionPlate() {
  const [grid, setGrid] = useState<0 | 13 | 26>(13);
  return (
    <div className="lux-card relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#090a0e] flex flex-col p-7 sm:p-12">
      <CardHead n="03" kicker="Live output from the board" title="What the board sees">
        <div className="glass-pill flex gap-1 rounded-full p-1" role="group" aria-label="Detection grid overlay">
          {([0, 13, 26] as const).map((g) => (
            <button
              key={g}
              type="button"
              onClick={() => setGrid(g)}
              aria-pressed={grid === g}
              className={`relative h-8 rounded-full px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] transition-colors ${
                grid === g ? "text-void" : "text-sand hover:text-bone"
              }`}
            >
              {grid === g && <motion.span layoutId="yolo-grid" className="absolute inset-0 rounded-full bg-bone" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
              <span className="relative">{g === 0 ? "Off" : `${g}×${g}`}</span>
            </button>
          ))}
        </div>
      </CardHead>
      <div className="relative mx-auto mt-9 aspect-square w-full max-w-[500px] overflow-hidden rounded-[20px] border border-white/10 shadow-[0_30px_70px_-30px_rgba(0,0,0,0.9)]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/projects/yolov3/sample-prediction.jpg")} alt="YOLOv3-Tiny detections from the ZedBoard: dog, bicycle, car and truck" className="h-full w-full object-cover" loading="lazy" />
        {grid > 0 && (
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0"
            style={{
              backgroundImage: `linear-gradient(to right, rgba(143,179,255,.5) 1px, transparent 1px), linear-gradient(to bottom, rgba(143,179,255,.5) 1px, transparent 1px)`,
              backgroundSize: `${100 / grid}% ${100 / grid}%`,
            }}
          />
        )}
        <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1.5 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-bone backdrop-blur">
          {grid === 0 ? "416 × 416" : `${grid} × ${grid} head`}
        </span>
      </div>
      <p className="mt-6 text-center text-[13.5px] leading-relaxed text-sand">
        {grid === 13 && "The 13×13 head looks for large objects (anchors up to 344×319 px)."}
        {grid === 26 && "The 26×26 head looks for small objects (anchors from 10×14 px)."}
        {grid === 0 && "416×416 input · 80 COCO classes · boxes after NMS."}
      </p>
    </div>
  );
}

/* ---------------- 5. Debug log ---------------- */

const BUGS = [
  { id: "BUG-001", t: "Zero detections", fix: "The board wanted HWC data, the host sent CHW. Reordered the input." },
  { id: "BUG-002", t: "The sigmoid mystery", fix: "The FPGA already applies sigmoid; the script applied it twice. Removed the second one." },
  { id: "BUG-003", t: "Segfault in draw_box", fix: "Image buffer was allocated before its size was known. Moved the allocation." },
];

function DebugLog() {
  return (
    <div className="lux-card relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#090a0e] p-7 sm:p-12">
      <CardHead n="05" kicker="Debug log" title="What broke, and why" />
      <ul className="mt-9 grid gap-3 md:grid-cols-3">
        {BUGS.map((b) => (
          <li
            key={b.id}
            className="group/bug relative overflow-hidden rounded-[20px] border border-white/[0.07] bg-white/[0.02] p-6 transition-colors duration-300 hover:border-gold/35 hover:bg-white/[0.035]"
          >
            <span className="inline-flex items-center gap-2 rounded-full border border-gold/30 bg-gold/[0.06] px-3 py-1 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-gold">
              <span className="h-1.5 w-1.5 rounded-full bg-gold" />
              {b.id}
            </span>
            <p className="font-display mt-5 text-[21px] leading-tight text-bone">{b.t}</p>
            <p className="mt-3 text-[14px] leading-relaxed text-sand">{b.fix}</p>
            <span className="mt-5 inline-flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">
              <span className="text-[#7fd1a8]">●</span> Fixed
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** Visual section for the YOLOv3-Tiny mission page. */
export function YoloVisuals() {
  return (
    <section className="py-10">
      <div className="mb-10 flex items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="label">03 · Engineering</p>
          <h2 className="font-display mt-4 text-[34px] leading-none text-bone sm:text-[52px]">Inside the build</h2>
        </div>
        <p className="hidden max-w-[320px] text-right text-[13.5px] leading-relaxed text-dust md:block">
          Measured on a ZedBoard (Zynq-7020) at 100 MHz.
        </p>
      </div>
      <div className="space-y-4">
        <SpeedRace />
        <Pipeline />
        <div className="grid gap-4 lg:grid-cols-2">
          <DetectionPlate />
          <Resources />
        </div>
        <DebugLog />
      </div>
    </section>
  );
}
