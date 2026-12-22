"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BONE, CARD, CardHead, GOLD, ICE, ICE2, Pills, Tag } from "../sajag/kit";

/*
 * 02 · The block diagram from the proposal's Fig. 1, made clickable: analog
 * front end, the per-sample chain on the THEJAS32, and the self-test /
 * self-fit path. Pick a mode to see which blocks it uses.
 */

type Mode = "all" | "aid" | "test" | "fit";
type Zone = "analog" | "isr" | "fit" | "main";

const R1 = 70;
const R2 = 200;
const R3 = 330;
const H = 70;
const AX = [24, 132, 240];
const SX = [376, 532, 688, 844];
const AW = 96;
const SW = 128;

type Block = { id: string; x: number; y: number; w: number; t: string[]; zone: Zone; modes: Mode[]; what: string; facts?: string[] };

const BLOCKS: Block[] = [
  { id: "mic", x: AX[0], y: R1, w: AW, t: ["Electret", "microphone"], zone: "analog", modes: ["aid"], what: "Picks up the sound at the wearer's ear." },
  { id: "pre", x: AX[1], y: R1, w: AW, t: ["Preamp +", "anti-alias LPF"], zone: "analog", modes: ["aid"], what: "Lifts the tiny microphone signal to the converter's range and filters out everything that would fold back when it is sampled at 16 kHz." },
  { id: "adc", x: AX[2], y: R1, w: AW, t: ["SPI ADC", "12-bit · 16 kS/s"], zone: "analog", modes: ["aid"], what: "The timer interrupt reads one sample from it every 62.5 µs.", facts: ["12-bit", "16,000 samples/s", "SPI port 1"] },
  { id: "dc", x: SX[0], y: R1, w: SW, t: ["Σ − feedback", "estimate · DC block"], zone: "isr", modes: ["aid"], what: "Subtracts the feedback canceller's prediction of the earphone sound leaking back into the microphone, then removes any DC offset." },
  { id: "fb", x: SX[1], y: R1, w: SW, t: ["8-band LR4 IIR", "filterbank"], zone: "isr", modes: ["aid"], what: "Fourth-order Linkwitz–Riley crossovers split the sound into eight bands. IIR filters work one sample at a time, so nothing waits for a frame.", facts: ["8 bands", "28 biquads", "LR4 crossovers"] },
  { id: "env", x: SX[2], y: R1, w: SW, t: ["Band envelope +", "noise-floor track"], zone: "isr", modes: ["aid"], what: "Follows each band's loudness, and more slowly the steady noise underneath it." },
  { id: "ns", x: SX[3], y: R1, w: SW, t: ["Noise-suppression", "gain per band"], zone: "isr", modes: ["aid"], what: "Turns a band down when it holds mostly steady noise, like a fan, and leaves it alone when speech is on top." },
  { id: "nlms", x: SX[0], y: R2, w: SW, t: ["Feedback canceller", "32-tap NLMS"], zone: "isr", modes: ["aid"], what: "Learns the leak from earphone to microphone, the cause of whistling, and predicts it so it can be subtracted at the input.", facts: ["32 taps", "normalised LMS"] },
  { id: "lim", x: SX[1], y: R2, w: SW, t: ["Output limiter", "max output level"], zone: "isr", modes: ["aid"], what: "A hard cap on the output level, so the aid can never play dangerously loud." },
  { id: "sum", x: SX[2], y: R2, w: SW, t: ["Sum of bands", "alternating polarity"], zone: "isr", modes: ["aid"], what: "Adds the eight bands back together. Flipping every other band keeps neighbouring crossovers in phase, so the sum stays flat." },
  { id: "wdrc", x: SX[3], y: R2, w: SW, t: ["WDRC gain per band", "log2 / exp2 tables"], zone: "isr", modes: ["aid", "fit"], what: "Wide dynamic range compression: soft sounds get the full prescribed gain, loud ones get less. Worked out in the log domain with lookup tables, so divisions become subtractions." },
  { id: "dac", x: AX[2], y: R2, w: AW, t: ["SPI DAC", "12-bit"], zone: "analog", modes: ["aid", "test"], what: "On a second SPI port. The processed sample leaves in the same interrupt it arrived in, so the delay is fixed." },
  { id: "drv", x: AX[1], y: R2, w: AW, t: ["Headphone", "driver"], zone: "analog", modes: ["aid", "test"], what: "Drives the earphone." },
  { id: "ear", x: AX[0], y: R2, w: AW, t: ["Earphone /", "headphone"], zone: "analog", modes: ["aid", "test"], what: "Plays the aided sound, or the test tones in self-test mode." },
  { id: "ui", x: AX[0], y: R3, w: 220, t: ["Buttons · OLED · volume pot", "battery on the on-board ADC"], zone: "main", modes: ["test"], what: "Slow jobs live in the main loop: the respond, mode and volume buttons, an I²C OLED showing the audiogram, volume and battery on the board's own ADC, the profile in flash, and band levels over UART.", facts: ["I²C OLED", "flash profile", "UART levels"] },
  { id: "tone", x: SX[0], y: R3, w: SW, t: ["Tone generator", "DDS + sine table"], zone: "fit", modes: ["test"], what: "A direct digital synthesiser steps a phase counter through a sine table to make pure tones from 250 Hz to 6 kHz. Levels are calibrated once with a sound-level meter." },
  { id: "hw", x: SX[1], y: R3, w: SW, t: ["Threshold search", "Hughson–Westlake"], zone: "fit", modes: ["test"], what: "Down 10 dB after each “heard”, up 5 dB after each miss. The threshold is the lowest level heard on two upward runs, minus 2.5 dB for the method's known bias.", facts: ["−10 / +5 dB steps", "2 upward runs", "−2.5 dB correction"] },
  { id: "aud", x: SX[2], y: R3, w: SW, t: ["Audiogram", "250 Hz – 6 kHz"], zone: "fit", modes: ["test", "fit"], what: "The wearer's thresholds, kept as a profile in flash and drawn on the OLED." },
  { id: "nal", x: SX[3], y: R3, w: SW, t: ["NAL-R fit: gains", "on summed response"], zone: "fit", modes: ["fit"], what: "NAL-R turns the audiogram into target gains. Because the bands overlap, all eight gains are solved together by least squares on their sum. Compression ratios rise with the loss." },
];

const WHERE: Record<Zone, { label: string; c: string; d: string }> = {
  analog: { label: "Analog front end", c: BONE, d: "Off-chip parts around the board." },
  isr: { label: "16 kHz interrupt", c: ICE, d: "Runs once per sample, every 62.5 µs." },
  fit: { label: "Test & fit path", c: GOLD, d: "Runs when the wearer starts a self-test." },
  main: { label: "Main loop", c: ICE2, d: "Slow jobs between interrupts." },
};

type Edge = { d: string; modes: Mode[]; dashed?: boolean };
const EDGES: Edge[] = [
  { d: "M120 105 H132", modes: ["aid"] },
  { d: "M228 105 H240", modes: ["aid"] },
  { d: "M336 105 H376", modes: ["aid"] },
  { d: "M504 105 H532", modes: ["aid"] },
  { d: "M660 105 H688", modes: ["aid"] },
  { d: "M816 105 H844", modes: ["aid"] },
  { d: "M908 140 V200", modes: ["aid"] },
  { d: "M844 235 H816", modes: ["aid"] },
  { d: "M688 235 H660", modes: ["aid"] },
  { d: "M532 235 H504", modes: ["aid"] },
  { d: "M518 235 V300 H288 V270", modes: ["aid"] },
  { d: "M440 200 V140", modes: ["aid"] },
  { d: "M240 235 H228", modes: ["aid", "test"] },
  { d: "M132 235 H120", modes: ["aid", "test"] },
  { d: "M376 365 H312 V270", modes: ["test"], dashed: true },
  { d: "M134 400 V440 H596 V400", modes: ["test"], dashed: true },
  { d: "M504 365 H532", modes: ["test"] },
  { d: "M660 365 H688", modes: ["test"] },
  { d: "M816 365 H844", modes: ["fit"] },
  { d: "M908 330 V270", modes: ["fit"], dashed: true },
];

/** Paths the little packets travel along, one per mode. */
const FLOWS: { mode: Mode; d: string; c: string; dur: number }[] = [
  { mode: "aid", d: "M72 105 H908 V235 H518 V300 H288 V235 H72", c: ICE, dur: 5 },
  { mode: "aid", d: "M518 235 H440 V105", c: GOLD, dur: 1.6 },
  { mode: "test", d: "M440 365 H312 V235 H72", c: GOLD, dur: 2.6 },
  { mode: "test", d: "M134 400 V440 H596 V365 H752", c: ICE2, dur: 2.6 },
  { mode: "fit", d: "M752 365 H908 V235", c: GOLD, dur: 1.8 },
];

const on = (modes: Mode[], m: Mode) => m === "all" || modes.includes(m);

export function Architecture() {
  const [mode, setMode] = useState<Mode>("aid");
  const [sel, setSel] = useState<string>("fb");
  const b = BLOCKS.find((x) => x.id === sel) ?? BLOCKS[0];
  const where = WHERE[b.zone];

  return (
    <div className={CARD}>
      <CardHead n="02" kicker="Architecture · planned" title="Three modes, one chip">
        <Pills
          id="shr-arch"
          value={mode}
          onChange={setMode}
          items={[
            { k: "aid", label: "Aid" },
            { k: "test", label: "Self-test" },
            { k: "fit", label: "Self-fit" },
            { k: "all", label: "All" },
          ]}
        />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        The proposal&apos;s block diagram. Everything time-critical sits in one 16 kHz timer interrupt on the THEJAS32: read a sample, run the chain, write the
        result. Nothing waits for a frame. Click any block.
      </p>

      <div className="mt-8 overflow-x-auto">
        <svg viewBox="0 0 1000 460" className="min-w-[760px] w-full" role="img" aria-label="Shravan block diagram">
          <defs>
            <marker id="shr-ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0 L8 4 L0 8 z" fill="#C9DAFE" />
            </marker>
          </defs>

          {/* SoC boundary */}
          <rect x="356" y="30" width="630" height="402" rx="22" fill="#8FB3FF" fillOpacity="0.025" stroke="#8FB3FF" strokeOpacity="0.3" />
          <text x="671" y="52" textAnchor="middle" fontSize="11.5" letterSpacing="2" fill="#8FB3FF" style={{ fontFamily: "var(--font-plex-mono), monospace" }}>
            ARIES v3.0 · THEJAS32 SoC · VEGA ET1031 RV32IM · 100 MHz
          </text>
          <text x="24" y="52" fontSize="10.5" letterSpacing="2" fill="#8d8a83" style={{ fontFamily: "var(--font-plex-mono), monospace" }}>
            ANALOG FRONT END
          </text>
          <text x="676" y="316" textAnchor="middle" fontSize="9.5" letterSpacing="1.5" fill="#E3B062" fillOpacity="0.8" style={{ fontFamily: "var(--font-plex-mono), monospace" }}>
            SELF-TEST · SELF-FIT
          </text>
          <text x="676" y="174" textAnchor="middle" fontSize="9.5" letterSpacing="1.5" fill="#8FB3FF" fillOpacity="0.8" style={{ fontFamily: "var(--font-plex-mono), monospace" }}>
            PER-SAMPLE CHAIN · 16 kHz ISR
          </text>

          {EDGES.map((e, i) => {
            const lit = on(e.modes, mode);
            return (
              <path
                key={i}
                d={e.d}
                fill="none"
                stroke={lit ? "#C9DAFE" : "#ffffff"}
                strokeOpacity={lit ? 0.75 : 0.12}
                strokeWidth={1.4}
                strokeDasharray={e.dashed ? "5 4" : undefined}
                markerEnd="url(#shr-ar)"
                style={{ transition: "stroke-opacity .4s" }}
              />
            );
          })}
          <circle cx="518" cy="235" r="3.5" fill="#C9DAFE" fillOpacity={on(["aid"], mode) ? 0.9 : 0.2} />

          {BLOCKS.map((bl) => {
            const lit = on(bl.modes, mode);
            const c = WHERE[bl.zone].c;
            const active = bl.id === sel;
            return (
              <g key={bl.id} onClick={() => setSel(bl.id)} className="cursor-pointer" style={{ opacity: lit ? 1 : 0.28, transition: "opacity .4s" }}>
                <rect
                  x={bl.x}
                  y={bl.y}
                  width={bl.w}
                  height={H}
                  rx="12"
                  fill={c}
                  fillOpacity={active ? 0.16 : 0.06}
                  stroke={c}
                  strokeOpacity={active ? 0.95 : 0.4}
                  strokeWidth={active ? 1.6 : 1}
                />
                {bl.t.map((line, k) => (
                  <text
                    key={k}
                    x={bl.x + bl.w / 2}
                    y={bl.y + 31 + k * 16}
                    textAnchor="middle"
                    fontSize={k === 0 ? 12 : 10.5}
                    fill={k === 0 ? "#F4F3EF" : "#b9b6ae"}
                  >
                    {line}
                  </text>
                ))}
              </g>
            );
          })}

          {FLOWS.filter((f) => on([f.mode], mode)).map((f, i) => (
            <circle key={`${mode}-${i}`} r="4.5" fill={f.c} style={{ filter: `drop-shadow(0 0 6px ${f.c})` }}>
              <animateMotion dur={`${f.dur}s`} repeatCount="indefinite" path={f.d} />
            </circle>
          ))}
        </svg>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={b.id}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25 }}
          className="mt-6 grid gap-5 rounded-[20px] border border-white/[0.07] bg-black/30 p-6 md:grid-cols-[minmax(0,1fr)_260px]"
        >
          <div>
            <p className="font-display text-[22px] leading-tight text-bone">{b.t.join(" ").replace(" · ", " · ")}</p>
            <p className="mt-2.5 text-[14px] leading-relaxed text-sand">{b.what}</p>
            {b.facts && (
              <div className="mt-4 flex flex-wrap gap-2">
                {b.facts.map((f) => (
                  <Tag key={f}>{f}</Tag>
                ))}
              </div>
            )}
          </div>
          <div className="border-white/[0.07] md:border-l md:pl-5">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-dust">Where it runs</p>
            <p className="mt-2 flex items-center gap-2 text-[14px]" style={{ color: where.c }}>
              <span className="h-2 w-2 rounded-full" style={{ background: where.c }} />
              {where.label}
            </p>
            <p className="mt-1.5 text-[13px] text-sand">{where.d}</p>
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-dust">
        {Object.values(WHERE).map((w) => (
          <span key={w.label} className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-sm" style={{ background: w.c, opacity: 0.8 }} />
            {w.label}
          </span>
        ))}
        <span>Everything fits in under 8 KB of SRAM · estimate</span>
      </div>
    </div>
  );
}
