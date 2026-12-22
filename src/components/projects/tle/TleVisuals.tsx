"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Bar, BONE, CARD, CardHead, GOLD, ICE, ICE2, MONO } from "../sajag/kit";
import { WipBanner } from "../wip/Wip";
import { useFrameLoop } from "../air/useFrameLoop";
import { Arch } from "./Arch";
import { LaneStep } from "./LaneStep";
import { NcoDpll } from "./NcoDpll";
import { Chain } from "./Chain";
import { Isa } from "./Isa";
import { Protocols } from "./Protocols";
import { Die } from "./Die";
import {
  AREA,
  BUGS,
  BUILDS,
  CORE_AREA,
  CORNERS,
  COVERAGE,
  DEADLINE,
  DIMS,
  MATRIX,
  MATRIX_COLS,
  PLAN,
  PLAN_END,
  PLAN_START,
  PLAN_VS_BUILT,
  PRIOR,
  SCORE,
  TAXO,
  TODAY,
  VLAYERS,
} from "./data";

/*
 * Mk XIV · Timed-Lane Engine, the entry for the Jane Street × Tiny Tapeout
 * protocol-emulator ASIC challenge. Ongoing: due 18 Jan 2027, not fabricated.
 * Sources: github.com/PiyushSingh0014/ttihp-timed-lane-engine and the approach
 * report of 5 Dec 2026.
 */

/* ------------------------------------------------------------------ */
/* 01 · Glance                                                         */
/* ------------------------------------------------------------------ */

function Glance() {
  return (
    <div className={CARD}>
      <CardHead n="01" kicker="At a glance" title="A chip that learns protocols after it is made" />
      <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-sand">
        Jane Street and Tiny Tapeout asked for an open-source protocol-emulator ASIC: a small programmable engine that drives and samples pins with precise
        timing, so that new communication protocols can be added in firmware after fabrication. The main judging criterion is how well it handles protocols its
        designers did not plan for. The Timed-Lane Engine is my answer: three PIO-like lanes that each carry their own bit clock with clock recovery and a hardware
        coding chain, on the IHP 130 nm process in an 8 × 4-tile slot.
      </p>
      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { v: "3", k: "timed lanes" },
          { v: "16", k: "protocols in the test suite" },
          { v: "+2.98 ns", k: "slack at 60 MHz (typical)" },
          { v: "175/176", k: "coverage bins hit" },
        ].map((s) => (
          <div key={s.k} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-5 py-4">
            <p className="font-display text-[34px] leading-none text-bone sm:text-[38px]">{s.v}</p>
            <p className="mt-2 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-dust">{s.k}</p>
          </div>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap gap-x-8 gap-y-3 text-[12.5px]" style={MONO}>
        {[
          ["process", "IHP SG13CMOS5L 130 nm"],
          ["slot", "8 × 4 tiles · 1.72 × 0.71 mm"],
          ["clock", "60 MHz demo board"],
          ["pins", "24 (8 in · 8 out · 8 io)"],
          ["top", "tt_um_piyushsingh0014_tle"],
        ].map(([k, v]) => (
          <span key={k}>
            <span className="text-dust">{k} </span>
            <span className="text-bone">{v}</span>
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 02 · Approach: the taxonomy                                         */
/* ------------------------------------------------------------------ */

function Taxonomy() {
  const [p, setP] = useState(1);
  const t = TAXO[p];
  return (
    <div className={CARD}>
      <CardHead n="02" kicker="Approach · the key idea" title="A protocol is a choice along seven dimensions" />
      <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-sand">
        The approach report started from the judging criterion. Serial protocols, it found, are built from a handful of independent choices: how the clock is
        found, how bits look on the wire, how they are transformed, framed, checked, how the bus is shared, and what the transaction logic does. Give each
        dimension one generic, programmable mechanism, and a protocol nobody planned for becomes a matter of picking values. Pick a protocol:
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {TAXO.map((x, i) => (
          <button
            key={x.k}
            type="button"
            onClick={() => setP(i)}
            className={`rounded-full border px-3.5 py-1.5 font-mono-tech text-[11px] uppercase tracking-[0.12em] ${i === p ? "border-gold/60 bg-gold/10 text-gold" : "border-white/10 text-sand hover:text-bone"}`}
          >
            {x.k}
          </button>
        ))}
      </div>
      <div className="mt-6 grid gap-2">
        {DIMS.map((d, i) => (
          <motion.div
            key={d.k}
            layout
            className="grid items-center gap-3 rounded-[14px] border border-white/[0.07] bg-white/[0.02] px-4 py-3 md:grid-cols-[150px_minmax(0,0.8fr)_minmax(0,1.2fr)]"
          >
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-dust">
              {i + 1} · {d.k}
            </span>
            <motion.span key={`${p}-${i}`} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: i * 0.05 }} className="text-[14px] text-gold" style={MONO}>
              {t.v[i]}
            </motion.span>
            <span className="text-[13px] leading-snug text-sand">{d.mech}</span>
          </motion.div>
        ))}
      </div>
      <p className="mt-4 text-[13px] text-dust">{t.note}</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 03 · Design space                                                   */
/* ------------------------------------------------------------------ */

const symCol = (s: string) => (s === "++" ? GOLD : s === "+" ? ICE2 : s === "o" ? "#7d8494" : s === "-" ? "#a77a54" : "#8c5a3c");

function DesignSpace() {
  const [col, setCol] = useState(4);
  const totals = MATRIX_COLS.map((_, j) => MATRIX.reduce((a, r) => a + SCORE[r.v[j]], 0));
  return (
    <div className={CARD}>
      <CardHead n="03" kicker="Approach · design space" title="Five architectures scored, the hybrid chosen" />
      <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-sand">
        Eight prior designs were studied, from the RP2040&apos;s PIO and TI&apos;s PRU to eFPGAs and PRISM, a programmable FSM already on a Tiny Tapeout shuttle. Five
        families were realistic for 1 mm² in six weeks. The hybrid keeps PIO&apos;s determinism, adds exactly the primitives the taxonomy says are missing, and
        degrades gracefully: without its control core it is still more than a PIO clone.
      </p>
      <div className="mt-8 overflow-x-auto">
        <table className="w-full min-w-[640px] border-separate border-spacing-y-1 text-[13px]">
          <thead>
            <tr>
              <th className="text-left font-normal text-dust" />
              {MATRIX_COLS.map((c, j) => (
                <th key={c} className="px-2 pb-2 text-center font-normal">
                  <button type="button" onClick={() => setCol(j)} className={`font-mono-tech text-[10.5px] uppercase tracking-[0.12em] ${j === col ? "text-gold" : "text-sand hover:text-bone"}`}>
                    {c}
                  </button>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {MATRIX.map((r) => (
              <tr key={r.k}>
                <td className="pr-4 text-sand">{r.k}</td>
                {r.v.map((s, j) => (
                  <td key={j} className={`rounded-[8px] px-2 py-1.5 text-center ${j === col ? "bg-gold/[0.08]" : "bg-white/[0.015]"}`} style={{ ...MONO, color: symCol(s) }}>
                    {s === "o" ? "○" : s.replace(/-/g, "−")}
                  </td>
                ))}
              </tr>
            ))}
            <tr>
              <td className="pr-4 pt-2 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-dust">net (++ = 2 … −− = −2)</td>
              {totals.map((t, j) => (
                <td key={j} className="pt-2 text-center text-[15px]" style={{ ...MONO, color: j === 4 ? GOLD : BONE }}>
                  {t > 0 ? `+${t}` : t}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </div>
      <p className="mt-2 text-[11.5px] text-dust">Scores from the report&apos;s Table 5; the net row is a simple sum added here.</p>

      <div className="mt-10 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {PRIOR.map((x) => (
          <div key={x.k} className="rounded-[14px] border border-white/[0.06] bg-white/[0.015] px-4 py-3">
            <p className="text-[13.5px] text-bone">{x.k}</p>
            <p className="mt-1 text-[12px] leading-snug text-dust">{x.d}</p>
          </div>
        ))}
      </div>

      <p className="mt-12 font-mono-tech text-[10.5px] uppercase tracking-[0.24em] text-gold">Plan vs built</p>
      <div className="mt-4 grid gap-2">
        {PLAN_VS_BUILT.map((x) => (
          <div key={x.k} className="grid gap-3 rounded-[14px] border border-white/[0.07] bg-white/[0.02] px-4 py-3 md:grid-cols-[130px_150px_170px_minmax(0,1fr)] md:items-center">
            <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-dust">{x.k}</span>
            <span className="text-[13px] text-dust line-through decoration-white/20">{x.plan}</span>
            <span className="text-[13.5px] text-bone">{x.built}</span>
            <span className="text-[12.5px] leading-snug text-sand">{x.why}</span>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 10 · Blind protocols                                                */
/* ------------------------------------------------------------------ */

const BLIND = [
  { k: "DShot600", f: "Drone motor controllers", dir: "send", n: 13, how: "Each bit is 8 slots of 208 ns from 4.8 MHz ticks: high for 3 slots for a 0, 6 for a 1. The WS2812 pattern with different counts.", res: "Model ✓ first run · RTL lockstep ✓" },
  { k: "SENT J2716", f: "Automotive sensors", dir: "send", n: 8, how: "A generic 'pulse of N ticks' engine: 5 ticks low, the rest high; add x, −7 makes one counted loop. The host builds nibbles and CRC-4.", res: "Model ✓ first run" },
  { k: "Wiegand 26", f: "Access-control readers", dir: "receive", n: 11, how: "No timing at all: the jump pin watches DATA1, the sticky edge flag watches DATA0, so one polling loop reads both lines.", res: "Model ✓ first run · RTL lockstep ✓" },
];

const LIMITS = [
  "The CRC unit only sees bits that pass through the line coder, so DShot's and SENT's checksums moved to the host.",
  "No timeout: a Wiegand frame ends in silence, and v1 has no 'edge or N ticks'. The global-time WAIT cut from v1 would have solved it.",
  "8-bit pulse lengths: SENT pauses up to 768 ticks are split into a pulse plus a host delay.",
];

function Blind() {
  return (
    <div className={CARD}>
      <CardHead n="10" kicker="The judging criterion, tested" title="Three protocols chosen after the freeze, all working first time" />
      <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-sand">
        On 16 December 2026, after the ISA and RTL were frozen, three protocols from three unrelated fields were picked that appear nowhere in the plan. Each
        program and its reference decoder were written from public documentation only, with no change to an instruction, register or line of RTL.
      </p>
      <div className="mt-8 grid gap-4 lg:grid-cols-3">
        {BLIND.map((b, i) => (
          <motion.div
            key={b.k}
            initial={{ opacity: 0, y: 14 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.1 }}
            className="relative overflow-hidden rounded-[20px] border border-gold/25 bg-gold/[0.03] p-6"
          >
            <div className="flex items-baseline justify-between">
              <p className="font-display text-[26px] leading-none text-bone">{b.k}</p>
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-gold">{b.dir}</p>
            </div>
            <p className="mt-1.5 text-[12.5px] text-dust">{b.f}</p>
            <p className="mt-4 font-display text-[44px] leading-none text-gold">{b.n}</p>
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">instructions</p>
            <p className="mt-4 text-[13px] leading-relaxed text-sand">{b.how}</p>
            <p className="mt-4 text-[12px] text-blue-soft" style={MONO}>
              {b.res}
            </p>
          </motion.div>
        ))}
      </div>
      <p className="mt-10 font-mono-tech text-[10.5px] uppercase tracking-[0.24em] text-gold">What the exercise found: limits of ISA v1</p>
      <ol className="mt-4 space-y-2">
        {LIMITS.map((l, i) => (
          <li key={i} className="flex gap-4 rounded-[14px] border border-white/[0.06] bg-white/[0.015] px-4 py-3 text-[13.5px] leading-snug text-sand">
            <span className="text-gold" style={MONO}>
              {i + 1}
            </span>
            {l}
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[12.5px] text-dust">None of them stopped a protocol from working; each moved a small job to the host.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 11 · Verification                                                   */
/* ------------------------------------------------------------------ */

function Verification() {
  const [t, setT] = useState(0);
  const ref = useFrameLoop((dt) => setT((x) => (x + dt) % 14));
  const caught = Math.min(BUGS.length, Math.floor(t / 1.1));
  const all = COVERAGE.reduce((a, c) => a + c.a, 0);
  const rnd = COVERAGE.reduce((a, c) => a + c.r, 0);
  const n = COVERAGE.reduce((a, c) => a + c.n, 0);
  return (
    <div className={CARD} ref={ref}>
      <CardHead n="11" kicker="Verification" title="A golden model, lockstep RTL, proofs and planted bugs" />
      <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-sand">
        The Python model is the specification. The RTL is run beside it in Icarus on every directed and random scenario and must match it on every pad on every
        clock. Then SymbiYosys proves the parts that must never fail, and nine deliberate bugs check that the proofs would notice.
      </p>

      <div className="mt-8 grid gap-2 sm:grid-cols-2 lg:grid-cols-4">
        {VLAYERS.map((v, i) => (
          <motion.div
            key={v.k}
            initial={{ opacity: 0, y: 10 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.05 }}
            className="rounded-[14px] border border-white/[0.07] bg-white/[0.02] px-4 py-3"
          >
            <p className="flex items-center gap-2 text-[14px] text-bone">
              <span className="font-mono-tech text-[10px] text-gold">{String(i + 1).padStart(2, "0")}</span>
              {v.k}
            </p>
            <p className="mt-1 text-[12px] leading-snug text-dust">{v.d}</p>
          </motion.div>
        ))}
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <div>
          <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.24em] text-gold">Planted bugs · {caught}/9 caught</p>
          <div className="mt-4 space-y-1.5">
            {BUGS.map((b, i) => {
              const hit = i < caught;
              return (
                <div key={b.k} className={`flex items-center justify-between gap-3 rounded-[12px] border px-4 py-2.5 transition-colors ${hit ? "border-[#8FB3FF]/30 bg-[#8FB3FF]/[0.06]" : "border-white/[0.06] bg-white/[0.015]"}`}>
                  <span className={`text-[13px] ${hit ? "text-bone" : "text-sand"}`}>{b.k}</span>
                  <span className={`shrink-0 font-mono-tech text-[10.5px] uppercase tracking-[0.14em] ${hit ? "text-blue-soft" : "text-dust"}`}>{hit ? `caught · ${b.by}` : "…"}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[12px] leading-relaxed text-dust">
            All five proofs pass and all nine bugs are caught in about 2.5 minutes on four cores. The stuffing proof also found a real corner case: the run counter
            keeps counting while stuffing is off, so every frame must start with <span style={MONO}>sync chain</span> (all examples do).
          </p>
        </div>
        <div>
          <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.24em] text-gold">
            Functional coverage · random {rnd}/{n} · all {all}/{n}
          </p>
          <div className="mt-4 space-y-2.5">
            {COVERAGE.map((c) => (
              <div key={c.k} className="grid grid-cols-[165px_minmax(0,1fr)_48px] items-center gap-3 text-[12px]" style={MONO}>
                <span className="text-dust">{c.k}</span>
                <span className="relative h-2 overflow-hidden rounded-full bg-white/[0.06]">
                  <motion.span className="absolute inset-y-0 left-0 rounded-full" style={{ background: GOLD, opacity: 0.6 }} initial={{ width: 0 }} whileInView={{ width: `${(c.a / c.n) * 100}%` }} viewport={{ once: true }} transition={{ duration: 1 }} />
                  <motion.span className="absolute inset-y-0 left-0 rounded-full" style={{ background: ICE }} initial={{ width: 0 }} whileInView={{ width: `${(c.r / c.n) * 100}%` }} viewport={{ once: true }} transition={{ duration: 1, delay: 0.2 }} />
                </span>
                <span className={c.a < c.n ? "text-gold" : "text-bone"}>
                  {c.a}/{c.n}
                </span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[12px] leading-relaxed text-dust">
            <span className="text-blue-soft">Blue</span>: constrained-random stimulus alone. <span className="text-gold">Gold</span>: with the 24 directed scenarios.
            The one bin no stimulus reaches is a soft-sync edge outside the DPLL window.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 13 · Area and timing                                                */
/* ------------------------------------------------------------------ */

function Physical() {
  const [b, setB] = useState(BUILDS.length - 1);
  const used = AREA.reduce((a, x) => a + x.v, 0);
  return (
    <div className={CARD}>
      <CardHead n="13" kicker="Physical design · LibreLane on GitHub Actions" title="Ten builds to fit, route and close timing" />
      <div className="mt-8 grid gap-10 lg:grid-cols-2">
        <div>
          <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.24em] text-gold">Area · {((used / CORE_AREA) * 100).toFixed(0)} % of the <span className="normal-case">1,208,173 µm²</span> core</p>
          <div className="mt-5 space-y-4">
            {AREA.map((a, i) => (
              <Bar key={a.k} label={a.k} value={Math.round(a.v / 1000)} max={250} unit=" k µm²" color={i === 0 ? GOLD : i === 1 ? ICE : i === 2 ? ICE2 : BONE} />
            ))}
          </div>
          <p className="mt-6 font-mono-tech text-[10.5px] uppercase tracking-[0.24em] text-gold">Timing · 16.667 ns clock</p>
          <div className="mt-4 grid grid-cols-3 gap-2">
            {CORNERS.map((c) => (
              <div key={c.k} className={`rounded-[14px] border px-4 py-3 ${c.setup < 0 ? "border-gold/30 bg-gold/[0.04]" : "border-white/[0.07] bg-white/[0.02]"}`}>
                <p className="text-[13.5px] text-bone">{c.k}</p>
                <p className="text-[10.5px] text-dust" style={MONO}>
                  {c.c}
                </p>
                <p className={`mt-3 font-display text-[26px] leading-none ${c.setup < 0 ? "text-gold" : "text-bone"}`}>
                  {c.setup > 0 ? "+" : ""}
                  {c.setup} ns
                </p>
                <p className="mt-1 text-[11px] text-dust" style={MONO}>
                  ≈ {c.fmax} MHz · hold +{c.hold}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[12.5px] leading-relaxed text-dust">
            Setup is signed off at the typical corner: 60 MHz with about 18 % margin. The hot, low-voltage corner fails by 5.23 ns (972 endpoints, about 46 MHz): its
            path runs from the pad filter enable through a lane&apos;s tap multiplexers. Two fixes are on the table: optimise the slow corner, or register the
            filtered inputs.
          </p>
        </div>

        <div>
          <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.24em] text-gold">Build history</p>
          <div className="mt-4 flex gap-1.5">
            {BUILDS.map((x, i) => (
              <button
                key={x.n}
                type="button"
                onClick={() => setB(i)}
                onMouseEnter={() => setB(i)}
                className={`h-10 flex-1 rounded-[8px] border font-mono-tech text-[11px] transition-colors ${i === b ? "border-gold/70 bg-gold/20 text-gold" : x.ok ? "border-[#8FB3FF]/40 bg-[#8FB3FF]/10 text-blue-soft" : "border-white/[0.08] bg-white/[0.02] text-dust"}`}
              >
                {x.n}
              </button>
            ))}
          </div>
          <motion.div key={b} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-4 rounded-[16px] border border-white/[0.08] bg-black/30 p-5">
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.2em] text-dust">Build {BUILDS[b].n}</p>
            <p className="mt-2 text-[15px] text-bone">{BUILDS[b].ch}</p>
            <p className={`mt-2 text-[13.5px] ${BUILDS[b].ok ? "text-blue-soft" : "text-sand"}`}>→ {BUILDS[b].r}</p>
          </motion.div>
          <div className="mt-6 grid grid-cols-2 gap-2 text-[12.5px]" style={MONO}>
            {[
              ["routed wire", "2.78 m"],
              ["Metal2 / 3 / 4", "66 / 72 / 31 %"],
              ["LVS · antenna", "0 errors"],
              ["precheck · GL test", "pass"],
              ["gds job", "2 h 21 min"],
              ["4 lanes", "Metal3 97 %: no route"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-[12px] border border-white/[0.06] bg-white/[0.015] px-3 py-2.5">
                <span className="block text-dust">{k}</span>
                <span className="block text-bone">{v}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[12.5px] leading-relaxed text-dust">
            The latch IMEM was the turning point: half the area of flip-flops, but the resizer looped for hours on 2,112 latch inputs until each row got a clock gate
            and the latch D pins were declared false paths, which is safe because a word is written at least 190 cycles before its row opens.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 14 · FPGA prototype                                                 */
/* ------------------------------------------------------------------ */

function Fpga() {
  const [t, setT] = useState(0);
  const ref = useFrameLoop((dt) => setT((x) => x + dt));
  const step = Math.floor(t * 7) % 12;
  const pos = step < 7 ? step : 12 - step;
  const beat = Math.floor(t) % 2 === 0;
  return (
    <div className={CARD} ref={ref}>
      <CardHead n="14" kicker="FPGA prototype" title="The chip's RTL, unchanged, on a ZedBoard or ZCU104" />
      <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)] lg:items-center">
        <div>
          <p className="text-[14.5px] leading-relaxed text-sand">
            So programs can be tried on real wires before silicon exists, the same <span style={MONO}>src/</span> runs on an FPGA with a 60 MHz MMCM and a
            flip-flop IMEM. After reset a small ROM replays a program into the chip&apos;s own SPI host port, exactly as the RP2350 would: a light running back and
            forth over <span style={MONO}>uo_out[6:0]</span> means the host port, register map, IMEM, NCO, a lane and the pad fabric all work.
          </p>
          <div className="mt-6 grid grid-cols-2 gap-2 text-[12.5px]" style={MONO}>
            {[
              ["ZedBoard", "all 24 chip pins on Pmods"],
              ["ZCU104", "16 pins (ui, uo)"],
              ["size (Yosys)", "~10k LUTs, ~5k FFs"],
              ["checked", "Icarus sim of the top level"],
            ].map(([k, v]) => (
              <div key={k} className="rounded-[12px] border border-white/[0.06] bg-white/[0.015] px-3 py-2.5">
                <span className="block text-dust">{k}</span>
                <span className="block text-bone">{v}</span>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[12px] text-dust">Built and simulated; trying it with real devices is the next step.</p>
        </div>
        <div className="rounded-[22px] border border-white/[0.08] bg-[#05060a] p-8">
          <div className="flex items-end justify-center gap-4">
            {Array.from({ length: 8 }, (_, i) => {
              const on = i < 7 ? i === pos : beat;
              const c = i < 7 ? GOLD : ICE;
              return (
                <div key={i} className="flex flex-col items-center gap-3">
                  <span
                    className="h-6 w-4 rounded-[3px] transition-all duration-100"
                    style={{ background: on ? c : "#1a1d24", boxShadow: on ? `0 0 18px ${c}, 0 0 4px ${c}` : "none" }}
                  />
                  <span className="text-[10px] text-dust" style={MONO}>
                    LD{i}
                  </span>
                </div>
              );
            })}
          </div>
          <p className="mt-6 text-center text-[11px] text-dust" style={MONO}>
            LD0–LD6 = uo_out[0..6] · LD7 = 1 Hz heartbeat (illustration)
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 15 · Plan and what is next                                          */
/* ------------------------------------------------------------------ */

const day = (s: string) => new Date(`${s}T00:00:00Z`).getTime();

function Plan() {
  const p0 = day(PLAN_START);
  const p1 = day(PLAN_END);
  const now = (day(TODAY) - p0) / (p1 - p0);
  const SC: Record<string, { c: string; t: string }> = {
    done: { c: ICE, t: "done" },
    partly: { c: GOLD, t: "in progress" },
    open: { c: "#7d8494", t: "to do" },
    dropped: { c: "#5a6070", t: "dropped" },
  };
  return (
    <div className={CARD}>
      <CardHead n="15" kicker="Where it stands" title={`Six weeks, due ${DEADLINE}`} />
      <div className="relative mt-10 h-14">
        <div className="absolute inset-x-0 top-6 h-2 rounded-full bg-white/[0.06]" />
        <motion.div className="absolute left-0 top-6 h-2 rounded-full" style={{ background: ICE }} initial={{ width: 0 }} whileInView={{ width: `${now * 100}%` }} viewport={{ once: true }} transition={{ duration: 1.2 }} />
        {["5 Dec", "12 Dec", "19 Dec", "26 Dec", "2 Jan", "9 Jan", "18 Jan"].map((d, i, a) => (
          <span key={d} className={`absolute top-10 whitespace-nowrap text-[10.5px] text-dust ${i === 0 ? "" : i === a.length - 1 ? "-translate-x-full" : "-translate-x-1/2"}`} style={{ ...MONO, left: `${(i / (a.length - 1)) * 100}%` }}>
            {d}
          </span>
        ))}
        <span className="absolute top-0 -translate-x-1/2 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-gold" style={{ left: `${now * 100}%` }}>
          today
        </span>
      </div>
      <div className="mt-8 grid gap-2">
        {PLAN.map((x) => (
          <div key={x.k} className="grid items-center gap-3 rounded-[14px] border border-white/[0.06] bg-white/[0.015] px-4 py-3 md:grid-cols-[minmax(0,0.9fr)_110px_minmax(0,1.1fr)]">
            <span className={`text-[14px] ${x.s === "dropped" ? "text-dust line-through decoration-white/20" : "text-bone"}`}>{x.k}</span>
            <span className="inline-flex items-center gap-2 font-mono-tech text-[10.5px] uppercase tracking-[0.14em]" style={{ color: SC[x.s].c }}>
              <span className={`h-1.5 w-1.5 rounded-full ${x.s === "partly" ? "animate-pulse" : ""}`} style={{ background: SC[x.s].c }} />
              {SC[x.s].t}
            </span>
            <span className="text-[12.5px] leading-snug text-dust">{x.note}</span>
          </div>
        ))}
      </div>
      <p className="mt-6 max-w-3xl text-[13.5px] leading-relaxed text-sand">
        After the deadline, about four of the most novel entries are fabricated on the March 2027 IHP shuttle. Nothing on this page is silicon yet: the numbers
        are from simulation, formal proofs, the FPGA and the post-route reports of the hardening flow.
      </p>
    </div>
  );
}

export function TleVisuals() {
  return (
    <div className="space-y-8">
      <WipBanner>
        Ongoing: my entry for the Jane Street × Tiny Tapeout protocol-emulator challenge, due {DEADLINE}. The design hardens, passes the Tiny Tapeout precheck and
        runs sixteen protocols in simulation; it has not been selected or fabricated.
      </WipBanner>
      <Glance />
      <Taxonomy />
      <DesignSpace />
      <Arch />
      <LaneStep />
      <NcoDpll />
      <Chain />
      <Isa />
      <Protocols />
      <Blind />
      <Verification />
      <Die />
      <Physical />
      <Fpga />
      <Plan />
    </div>
  );
}
