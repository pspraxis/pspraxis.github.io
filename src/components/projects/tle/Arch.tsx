"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { BONE, CARD, CardHead, GOLD, ICE, ICE2, MONO } from "../sajag/kit";

/*
 * The chip as built (src/tt_um_piyushsingh0014_tle.v + src/tle_lane.v):
 * host SPI port and register bus, three identical timed lanes, the pin
 * fabric and the 24 Tiny Tapeout pins. Facts from docs/isa.md and docs/info.md.
 */

type Key = "host" | "regs" | "imem" | "core" | "fifo" | "taps" | "nco" | "chain" | "fabric" | "pads" | "evt";

const INFO: Record<Key, { t: string; d: string; f: string[] }> = {
  host: {
    t: "Host port",
    d: "A 4-pin SPI slave (mode 0) through which the demo board's RP2350 loads programs, configures lanes, streams FIFO data and reads state.",
    f: ["0x02 write · 0x03 read", "16-bit word address, 32-bit words", "reads ≤ ~4 MHz SCK, writes ≤ ~10 MHz", "uo_out[7] = MISO, proven untouchable"],
  },
  regs: {
    t: "Global registers",
    d: "ID, lane enable and restart, event flags and IRQ mask, pad glitch filters, the 24-bit timebase, single-step, host GPIO and the pad routes.",
    f: ["0x00 ID = 0x544C4531 ('TLE1')", "0x05 STEP runs lanes one cycle", "0x08–0x0B PADCFG", "lane L at 0x40 + 0x20·L"],
  },
  imem: {
    t: "Instruction memory",
    d: "32 instructions of 24 bits per lane, built as a latch array with one clock gate per row. Not cleared by reset: load a program, then enable the lane.",
    f: ["32 × 24 bits per lane", "704 latches survive synthesis", "96 row clock gates on the chip", "half the area of flip-flops"],
  },
  core: {
    t: "Lane core",
    d: "A deterministic single-issue machine: one instruction per clock, PIO-style side-set and delays, plus tick tags that make an instruction wait for the lane's own bit clock.",
    f: ["PC 5 bits, wrap target", "X, Y 16-bit · OSR, ISR 32-bit", "autopull / autopush", "flags: match, mismatch, stuff_err, edge"],
  },
  fifo: {
    t: "TX and RX FIFOs",
    d: "Two 4-word queues per lane between the host and the program. A formal proof shows no word is ever lost, duplicated, reordered or corrupted.",
    f: ["4 × 32 bits each", "host writes TX, reads RX", "RX entry popped only after its 32nd bit", "proved by k-induction"],
  },
  taps: {
    t: "Input taps",
    d: "Eight taps per lane, each picking any of 32 sources, so a program can read any pad, another lane's pin (lane chaining) or a shared event flag.",
    f: ["ui_in 0–7 · uio 0–7", "lane k pin j = 16 + 2k + j", "event flags 24–31", "sync tap drives edges + DPLL"],
  },
  nco: {
    t: "NCO and DPLL",
    d: "A 24-bit phase accumulator per lane makes bit-boundary (@b), sample-point (@s) and mid-bit (@m) ticks at any rate. Hard and soft sync let a receiver follow the sender's clock.",
    f: ["inc = round(f_tick / f_clk · 2²⁴)", "3.6 Hz steps at 60 MHz", "soft sync: clamp(e, ±SJW) in a window", "two rate banks (CAN-FD style)"],
  },
  chain: {
    t: "Coding chain",
    d: "TX: CRC → bit stuffer → line encoder → pin. RX: sample → decode → destuff → CRC → holding bit. Each stage is optional; left unconfigured, the lane is a plain PIO-style machine.",
    f: ["CRC/LFSR any poly up to 32 bits", "stuff after N ones or N identical", "NRZ · NRZI · Manchester · diff", "readback mismatch = arbitration"],
  },
  fabric: {
    t: "Pin fabric",
    d: "Every output-capable pad has an 8-bit route: which lane (or host GPIO, or IRQ), which lane pin, and how to drive it. Inputs pass a 2-flop synchroniser and an optional glitch filter.",
    f: ["push-pull · open drain · open source · invert", "after reset every route is off", "open drain proven never to drive high", "glitch filter: N+1 equal cycles"],
  },
  pads: {
    t: "24 pins",
    d: "The Tiny Tapeout slot's pins: 8 inputs (3 used by the host port), 8 outputs (one is MISO) and 8 bidirectional pins for open-drain buses.",
    f: ["ui[0–4] IN0–4 · ui[5–7] host", "uo[0–6] OUT0–6 · uo[7] MISO", "uio[0–7] IO0–7", "60 MHz clock from the demo board"],
  },
  evt: {
    t: "Event flags",
    d: "Eight flags shared by all lanes and the host: lanes set, clear and wait on them to hand work to each other, and the host can take them as an interrupt.",
    f: ["evt set / clr / wait1 / wait0", "readable as tap sources 24–31", "IRQ mask in register 0x02", "e.g. CAN: lost, sent, no ACK"],
  },
};

const LANE_Y = [70, 228, 386];
const LANE_X = 330;
const LANE_W = 470;
const LANE_H = 132;

function Blk({ x, y, w, h, label, sub, k, sel, setSel, color = ICE }: { x: number; y: number; w: number; h: number; label: string; sub?: string; k: Key; sel: Key; setSel: (k: Key) => void; color?: string }) {
  const on = sel === k;
  return (
    <g onMouseEnter={() => setSel(k)} onClick={() => setSel(k)} style={{ cursor: "pointer" }}>
      <rect x={x} y={y} width={w} height={h} rx={10} fill={on ? `${color}22` : "#0c0e14"} stroke={on ? color : "rgba(255,255,255,0.14)"} strokeWidth={on ? 1.6 : 1} />
      <text x={x + w / 2} y={y + h / 2 - (sub ? 5 : -4)} textAnchor="middle" fill={on ? BONE : "#cfd3dc"} fontSize={12.5} style={MONO}>
        {label}
      </text>
      {sub && (
        <text x={x + w / 2} y={y + h / 2 + 13} textAnchor="middle" fill="#7d8494" fontSize={10} style={MONO}>
          {sub}
        </text>
      )}
    </g>
  );
}

export function Arch() {
  const [sel, setSel] = useState<Key>("nco");
  const info = INFO[sel];
  const flowHost = "M 150 296 L 205 296";
  return (
    <div className={CARD}>
      <CardHead n="04" kicker="Architecture · as built" title="Three timed lanes between a host port and 24 pins" />
      <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-sand">
        Hover or tap any block. The host loads each lane&apos;s program over SPI; from then on the lanes run on their own, one instruction per clock, each with its own
        bit clock and coding chain, and the pin fabric decides which pad each lane pin reaches and how it is driven.
      </p>

      <div className="mt-8 overflow-x-auto">
        <svg viewBox="0 0 1100 560" className="min-w-[760px] w-full" role="img" aria-label="Block diagram of the Timed-Lane Engine">
          <defs>
            <linearGradient id="tle-bus" x1="0" x2="1">
              <stop offset="0" stopColor={ICE} stopOpacity="0.15" />
              <stop offset="1" stopColor={ICE} stopOpacity="0.5" />
            </linearGradient>
          </defs>

          {/* host */}
          <Blk x={20} y={236} w={130} h={120} label="RP2350" sub="demo-board host" k="host" sel={sel} setSel={setSel} color={GOLD} />
          <text x={85} y={378} textAnchor="middle" fill="#7d8494" fontSize={10} style={MONO}>
            SCK · CS_n · MOSI · MISO
          </text>
          <path d={flowHost} stroke={GOLD} strokeOpacity={0.5} strokeWidth={2} />

          {/* host port + regs */}
          <Blk x={205} y={150} w={100} h={130} label="Host port" sub="SPI mode 0" k="host" sel={sel} setSel={setSel} color={GOLD} />
          <Blk x={205} y={300} w={100} h={130} label="Registers" sub="ID · CTRL · pads" k="regs" sel={sel} setSel={setSel} color={GOLD} />

          {/* register bus */}
          <path d={`M 305 215 L 318 215 L 318 ${LANE_Y[2] + 66} L ${LANE_X} ${LANE_Y[2] + 66} M 318 ${LANE_Y[0] + 66} L ${LANE_X} ${LANE_Y[0] + 66} M 318 ${LANE_Y[1] + 66} L ${LANE_X} ${LANE_Y[1] + 66} M 305 365 L 318 365`} stroke={GOLD} strokeOpacity={0.45} strokeWidth={1.6} fill="none" />

          {/* lanes */}
          {LANE_Y.map((y, i) => (
            <g key={i}>
              <rect x={LANE_X} y={y} width={LANE_W} height={LANE_H} rx={16} fill="#07080c" stroke="rgba(143,179,255,0.25)" strokeDasharray={i === 0 ? undefined : "0"} />
              <text x={LANE_X + 14} y={y - 8} fill={ICE} fontSize={11} style={{ ...MONO, letterSpacing: "0.18em" }}>
                LANE {i}
              </text>
              <Blk x={LANE_X + 12} y={y + 12} w={96} h={50} label="IMEM" sub="32 × 24 latch" k="imem" sel={sel} setSel={setSel} color={GOLD} />
              <Blk x={LANE_X + 118} y={y + 12} w={150} h={50} label="Core" sub="PC · X · Y · OSR · ISR" k="core" sel={sel} setSel={setSel} />
              <Blk x={LANE_X + 278} y={y + 12} w={180} h={50} label="TX / RX FIFO" sub="4 × 32 each" k="fifo" sel={sel} setSel={setSel} />
              <Blk x={LANE_X + 12} y={y + 70} w={96} h={50} label="Taps ×8" sub="any of 32" k="taps" sel={sel} setSel={setSel} />
              <Blk x={LANE_X + 118} y={y + 70} w={150} h={50} label="NCO + DPLL" sub="@b · @s · @m ticks" k="nco" sel={sel} setSel={setSel} />
              <Blk x={LANE_X + 278} y={y + 70} w={180} h={50} label="Coding chain" sub="CRC · stuff · NRZI · Man." k="chain" sel={sel} setSel={setSel} />
              <path d={`M ${LANE_X + LANE_W} ${y + 66} L 850 ${y + 66}`} stroke={ICE} strokeOpacity={0.4} strokeWidth={1.6} />
              {/* bits leaving the lane */}
              <circle r={3.2} fill={i === 1 ? GOLD : ICE2}>
                <animateMotion dur={`${1.4 + i * 0.35}s`} repeatCount="indefinite" path={`M ${LANE_X + LANE_W} ${y + 66} L 850 ${y + 66}`} />
              </circle>
            </g>
          ))}

          {/* program load dots */}
          {[0, 1, 2].map((i) => (
            <circle key={i} r={3} fill={GOLD} opacity={0.9}>
              <animateMotion
                dur="3.2s"
                begin={`${i * 1.05}s`}
                repeatCount="indefinite"
                path={`M 150 296 L 205 296 M 305 215 L 318 215 L 318 ${LANE_Y[i] + 66} L ${LANE_X + 12} ${LANE_Y[i] + 66} L ${LANE_X + 12} ${LANE_Y[i] + 37}`}
              />
            </circle>
          ))}

          {/* fabric + pads */}
          <Blk x={850} y={70} w={100} h={448} label="Pin fabric" sub="route · filter" k="fabric" sel={sel} setSel={setSel} />
          <g>
            {Array.from({ length: 24 }, (_, j) => {
              const y = 72 + j * 18.6;
              const grp = j < 8 ? "ui" : j < 16 ? "uo" : "uio";
              const col = grp === "ui" ? "#7d8494" : grp === "uo" ? ICE : GOLD;
              return (
                <g key={j} onMouseEnter={() => setSel("pads")} onClick={() => setSel("pads")} style={{ cursor: "pointer" }}>
                  <path d={`M 950 ${y + 6} L 990 ${y + 6}`} stroke={col} strokeOpacity={0.35} />
                  <rect x={990} y={y} width={16} height={12} rx={2} fill={sel === "pads" ? col : "#0c0e14"} stroke={col} strokeOpacity={0.7} />
                  <text x={1014} y={y + 10} fill="#9aa1af" fontSize={9.5} style={MONO}>
                    {grp}[{j % 8}]
                  </text>
                </g>
              );
            })}
          </g>

          {/* event flags bus */}
          <g onMouseEnter={() => setSel("evt")} onClick={() => setSel("evt")} style={{ cursor: "pointer" }}>
            <rect x={205} y={532} width={745} height={18} rx={9} fill={sel === "evt" ? `${ICE}33` : "#0c0e14"} stroke={sel === "evt" ? ICE : "rgba(255,255,255,0.14)"} />
            <text x={577} y={545} textAnchor="middle" fill="#cfd3dc" fontSize={10.5} style={{ ...MONO, letterSpacing: "0.16em" }}>
              8 EVENT FLAGS · SHARED BY LANES AND HOST
            </text>
            {LANE_Y.map((y, i) => (
              <path key={y} d={`M ${LANE_X + 60 + i * 170} ${LANE_Y[2] + LANE_H} L ${LANE_X + 60 + i * 170} 532`} stroke={ICE} strokeOpacity={0.3} strokeDasharray="3 4" />
            ))}
          </g>
          <text x={LANE_X} y={36} fill="#7d8494" fontSize={10} style={MONO}>
            slot 3 kept in the register map · not built (did not route)
          </text>
        </svg>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={sel}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -6 }}
          transition={{ duration: 0.25 }}
          className="mt-6 grid gap-6 rounded-[20px] border border-white/[0.08] bg-white/[0.02] p-6 md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]"
        >
          <div>
            <p className="font-display text-[26px] leading-none text-bone">{info.t}</p>
            <p className="mt-3 text-[14px] leading-relaxed text-sand">{info.d}</p>
          </div>
          <ul className="grid gap-2 sm:grid-cols-2">
            {info.f.map((f) => (
              <li key={f} className="rounded-[12px] border border-white/[0.07] bg-black/30 px-3 py-2.5 text-[12.5px] leading-snug text-blue-soft" style={MONO}>
                {f}
              </li>
            ))}
          </ul>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}
