"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { BONE, CARD, CardHead, GOLD, ICE, MONO, Tag } from "../sajag/kit";
import { DESIGNS, FAMILY, TOTAL_T, famCells, type Fam } from "./data";
import { Build } from "./Build";
import { MuxLab } from "./MuxLab";
import { LayoutView } from "./LayoutView";
import { Waves } from "./Waves";

/*
 * Mk IV · RTL-Libraries, a transistor-level cell library for Cadence
 * Virtuoso (gpdk045) written entirely as scripts. Facts are from
 * github.com/PiyushSingh0014/RTL-Libraries: README.md, cells.tsv, rtl.sh,
 * docs/DESIGN_NOTES.md and docs/VIRTUOSO_GUIDE.md.
 */

const FAMS: Fam[] = ["cmos", "tgate", "ptl"];

/* ------------------------------------------------------------------ */
/* 01 · Glance                                                         */
/* ------------------------------------------------------------------ */

const FLOW = [
  { k: "cells.tsv", v: "manifest" },
  { k: "_build.il", v: "schematic · symbol · testbench" },
  { k: "_layout.il", v: "layout (cmos)" },
  { k: "_sim.ocn", v: "Spectre transient" },
  { k: "PVS", v: "DRC · LVS" },
];

const CELLS = ["inv", "nand2", "nor2", "and2", "or2", "xor2", "xnor2", "half_adder", "full_adder", "half_subtractor", "full_subtractor", "dlatch"];

function Glance() {
  const [hover, setHover] = useState<string | null>(null);
  const maxT = 29;
  return (
    <div className={CARD}>
      <CardHead n="01" kicker="At a glance" title="A cell library you build, not draw" />
      <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-sand">
        Thirty digital cells for Cadence Virtuoso on the gpdk045 45 nm kit, in three logic families. Every one of them is a script: a SKILL file builds the
        schematics, symbols and testbench, an OCEAN file simulates it, and for static CMOS a third SKILL file draws a layout ready for DRC and LVS. Start from an
        empty Virtuoso folder and the whole library comes up with one command.
      </p>

      <div className="mt-8 grid grid-cols-2 gap-3 md:grid-cols-4">
        {[
          { v: "30", k: "cells" },
          { v: String(TOTAL_T), k: "transistors" },
          { v: "3", k: "logic families" },
          { v: "1", k: "command for all of it" },
        ].map((s) => (
          <div key={s.k} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-5 py-4">
            <p className="font-display text-[38px] leading-none text-bone">{s.v}</p>
            <p className="mt-2 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-dust">{s.k}</p>
          </div>
        ))}
      </div>

      {/* flow */}
      <div className="mt-8 flex flex-wrap items-stretch gap-2">
        {FLOW.map((f, i) => (
          <React.Fragment key={f.k}>
            <motion.div
              initial={{ opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.12 }}
              className="min-w-[130px] flex-1 rounded-2xl border border-white/[0.08] bg-black/30 px-4 py-3"
            >
              <p className="text-[13px] text-bone" style={MONO}>
                {f.k}
              </p>
              <p className="mt-1 text-[12px] text-dust">{f.v}</p>
            </motion.div>
            {i < FLOW.length - 1 && <span className="self-center text-dust">→</span>}
          </React.Fragment>
        ))}
      </div>

      {/* catalog: cell × family, bar = transistors */}
      <div className="mt-8 overflow-x-auto rounded-[20px] border border-white/[0.08]">
        <table className="w-full min-w-[620px] text-left text-[13px]">
          <thead>
            <tr className="border-b border-white/[0.06] font-mono-tech text-[10px] uppercase tracking-[0.2em] text-dust">
              <th className="px-5 py-3 font-normal">Cell</th>
              {FAMS.map((f) => (
                <th key={f} className="px-5 py-3 font-normal">
                  {f} <span className="normal-case tracking-normal text-dust/70">· {famCells(f).length}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {CELLS.map((c) => (
              <tr key={c} className="border-b border-white/[0.04] last:border-0" onMouseEnter={() => setHover(c)} onMouseLeave={() => setHover(null)} style={{ background: hover === c ? "#ffffff06" : undefined }}>
                <td className="px-5 py-2.5 text-bone" style={MONO}>
                  {c}
                </td>
                {FAMS.map((f) => {
                  const d = DESIGNS.find((x) => x.id === `${f}/${c}`);
                  return (
                    <td key={f} className="px-5 py-2.5">
                      {d ? (
                        <div className="flex items-center gap-3">
                          <div className="lux-track relative h-1.5 w-24 overflow-hidden rounded-full bg-white/[0.06]">
                            <motion.div
                              className="absolute inset-y-0 left-0 rounded-full"
                              style={{ background: f === "cmos" ? GOLD : ICE }}
                              initial={{ width: 0 }}
                              whileInView={{ width: `${(d.transistors / maxT) * 100}%` }}
                              viewport={{ once: true }}
                              transition={{ duration: 0.9 }}
                            />
                          </div>
                          <span className="text-sand" style={MONO}>
                            {d.transistors} T
                          </span>
                          {d.layout && <span className="font-mono-tech text-[9px] uppercase tracking-[0.14em] text-gold">layout</span>}
                        </div>
                      ) : (
                        <span className="text-dust/50">—</span>
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {FAMS.map((f) => (
          <div key={f} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-5 py-4">
            <p className="text-[14px] text-bone">{FAMILY[f].name}</p>
            <p className="mt-1 text-[12.5px] leading-relaxed text-dust">{FAMILY[f].blurb}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[12px] text-dust">The same function in three styles, so transistor count, delay and power can be compared gate by gate.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 04 · Why ptl needs a restoring buffer                               */
/* ------------------------------------------------------------------ */

/** High level an nMOS passes: VDD − Vt, with a simple body-effect term. Illustration only. */
function passHigh(vt: number) {
  let x = 1 - vt;
  for (let i = 0; i < 20; i++) x = 1 - (vt + 0.3 * (Math.sqrt(0.7 + x) - Math.sqrt(0.7)));
  return x;
}

function Restore() {
  const [vt, setVt] = useState(0.45);
  const x = passHigh(vt);
  const verdict = vt >= 0.45 ? "fail" : vt <= 0.35 ? "pass" : "untested";
  const vcol = verdict === "pass" ? GOLD : verdict === "fail" ? "#F5C64A" : "#8a8f9a";
  const Hm = 220;
  const Y = (v: number) => 14 + (1 - v) * (Hm - 28);
  return (
    <div className={CARD}>
      <CardHead n="04" kicker="Pass-transistor logic" title="Why every pass node gets a buffer" />
      <div className="mt-6 grid gap-6 lg:grid-cols-[1.1fr_1fr]">
        <div>
          <p className="text-[15px] leading-relaxed text-sand">
            An nMOS passes a clean 0 but only a weak 1: the node stops about one threshold below VDD, and the body effect pushes that threshold up further. At a
            1.0 V supply that leaves roughly 0.4 to 0.6 V, and without help the outputs stay low. So each ptl cell uses the low-Vt device{" "}
            <span className="text-bone">nmos1v_lvt</span> when the kit has it, and puts an <span className="text-bone">rbuf</span> on every pass node: an inverter
            with a low switching point, a weak pMOS that pulls the node back to VDD, and a second inverter to drive the output.
          </p>
          <div className="mt-6">
            <div className="flex items-baseline justify-between">
              <span className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-dust">Pass-device threshold</span>
              <span className="text-[14px] text-bone" style={MONO}>
                {vt.toFixed(2)} V
              </span>
            </div>
            <input type="range" min={0.2} max={0.55} step={0.05} value={vt} onChange={(e) => setVt(Number(e.target.value))} className="lux-input mt-3 w-full" aria-label="Pass threshold" />
          </div>
          <div className="mt-5 rounded-2xl border px-5 py-4" style={{ borderColor: `${vcol}55` }}>
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em]" style={{ color: vcol }}>
              {verdict === "pass" ? "passed the pre-check" : verdict === "fail" ? "failed the pre-check" : "not in the pre-check"}
            </p>
            <p className="mt-2 text-[13px] leading-relaxed text-sand">
              In the ngspice pre-check the ptl cells failed with a 0.45 V pass threshold and passed with 0.35 V or less. That is why the build script looks for the
              low-Vt device first and writes which one it used to build_result.txt.
            </p>
          </div>
        </div>
        <div className="rounded-[20px] border border-white/[0.08] bg-black/40 p-4">
          <svg viewBox={`0 0 360 ${Hm + 30}`} className="w-full" role="img" aria-label="Pass node level">
            {[0, 0.5, 1].map((v) => (
              <g key={v}>
                <line x1={44} x2={350} y1={Y(v)} y2={Y(v)} stroke="#fff" strokeOpacity={0.06} />
                <text x={36} y={Y(v) + 4} textAnchor="end" fill="#6b7180" fontSize={10} style={MONO}>
                  {v.toFixed(1)} V
                </text>
              </g>
            ))}
            <rect x={44} y={Y(0.6)} width={306} height={Y(0.4) - Y(0.6)} fill="#8FB3FF" opacity={0.06} />
            <text x={346} y={Y(0.6) - 5} textAnchor="end" fill="#6b7180" fontSize={9.5} style={MONO}>
              0.4–0.6 V band from the notes
            </text>
            {/* bars */}
            {[
              { k: "vin", v: 1, c: ICE, x: 70 },
              { k: "node x", v: x, c: "#F5C64A", x: 170 },
              { k: "rbuf out", v: verdict === "pass" ? 1 : verdict === "fail" ? 0 : x, c: verdict === "pass" ? GOLD : verdict === "fail" ? "#5b6f9e" : "#555", x: 270 },
            ].map((b) => (
              <g key={b.k}>
                <motion.rect x={b.x} width={56} rx={6} fill={b.c} opacity={0.85} animate={{ y: Y(b.v), height: Math.max(2, Y(0) - Y(b.v)) }} transition={{ type: "spring", stiffness: 160, damping: 22 }} />
                <text x={b.x + 28} y={Hm + 22} textAnchor="middle" fill="#cfd3dc" fontSize={11} style={MONO}>
                  {b.k}
                </text>
                <motion.text x={b.x + 28} textAnchor="middle" fill={BONE} fontSize={11} style={MONO} animate={{ y: Y(b.v) - 6 }}>
                  {b.k === "rbuf out" && verdict === "untested" ? "?" : `${b.v.toFixed(2)}`}
                </motion.text>
              </g>
            ))}
          </svg>
          <p className="mt-2 text-[11.5px] text-dust">Node level drawn with a simple threshold-plus-body-effect formula; an illustration, not a simulation.</p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 07 · Commands and rules                                             */
/* ------------------------------------------------------------------ */

const CMDS = [
  { c: "bash RTL-Libraries/rtl.sh list", d: "every cell: target, library, top cell, layout, transistors" },
  { c: "bash RTL-Libraries/rtl.sh run cmos/xor2", d: "build → layout → simulate one cell" },
  { c: "bash RTL-Libraries/rtl.sh run tgate", d: "all 11 transmission-gate cells" },
  { c: "bash RTL-Libraries/rtl.sh run all", d: "the whole library, 30 cells" },
  { c: "bash RTL-Libraries/rtl.sh info cmos/dlatch", d: "pins, files, library names, how to open it" },
  { c: "bash RTL-Libraries/rtl.sh -n run full_adder", d: "dry run: print the Virtuoso commands for both full adders" },
];

const RULES = [
  { t: "Symbols drawn with db calls", d: "schViewToView silently fails with no window, so genSymbol draws every symbol box and pin itself." },
  { t: "No unary minus in arguments", d: "SKILL reads f(a -b) as a − b, so offsets are computed first: m = 0 − x." },
  { t: "Pins match exactly", d: "Symbol and schematic pin names and directions must agree, or the check fails." },
  { t: "Supplies only in the testbench", d: "Every cell has explicit vdd / vss pins; no sources inside cells." },
  { t: "No hard-coded geometry", d: "Layout scripts place the kit's pcells, read their terminal boxes and the techfile rules, and log everything they find." },
  { t: "One library per cell", d: "Re-running a script only rewrites its own library, so runs are safe to repeat." },
];

function Commands() {
  const [copied, setCopied] = useState<string | null>(null);
  const copy = (c: string) => {
    navigator.clipboard?.writeText(c).then(() => {
      setCopied(c);
      setTimeout(() => setCopied(null), 1400);
    });
  };
  return (
    <div className={CARD}>
      <CardHead n="07" kicker="Using it" title="Six commands and six rules" />
      <div className="mt-8 grid gap-6 lg:grid-cols-2">
        <div className="space-y-2">
          <div className="rounded-2xl border border-white/[0.07] bg-black/40 px-4 py-3 text-[12px] leading-[1.8] text-dust" style={MONO}>
            <span className="text-blue">$</span> cd ~/524ec0014/FA <span className="text-dust/60"># Virtuoso work folder (has cds.lib)</span>
            <br />
            <span className="text-blue">$</span> csh; source /home/install/cshrc; bash
          </div>
          {CMDS.map((c) => (
            <button
              key={c.c}
              type="button"
              onClick={() => copy(c.c)}
              className="group flex w-full items-start justify-between gap-4 rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3 text-left transition-colors hover:border-white/20"
            >
              <span>
                <span className="block break-all text-[12.5px] text-bone" style={MONO}>
                  <span className="mr-2 text-blue">$</span>
                  {c.c}
                </span>
                <span className="mt-1 block text-[12px] text-dust">{c.d}</span>
              </span>
              <span className="shrink-0 font-mono-tech text-[9.5px] uppercase tracking-[0.16em] text-dust group-hover:text-sand">{copied === c.c ? "copied" : "copy"}</span>
            </button>
          ))}
        </div>
        <div className="grid gap-2 sm:grid-cols-2">
          {RULES.map((r, i) => (
            <motion.div
              key={r.t}
              initial={{ opacity: 0, y: 10 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ delay: i * 0.06 }}
              className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-4"
            >
              <p className="text-[13.5px] text-bone">{r.t}</p>
              <p className="mt-1.5 text-[12.5px] leading-relaxed text-dust">{r.d}</p>
            </motion.div>
          ))}
          <div className="rounded-2xl border border-gold/20 bg-gold/[0.04] px-4 py-4 sm:col-span-2">
            <p className="text-[13.5px] text-bone">Adding a cell</p>
            <p className="mt-1.5 text-[12.5px] leading-relaxed text-dust">
              Copy the nearest cell&apos;s folder, rename its files, write the cell procedures, add one line to cells.tsv, then rtl.sh check and rtl.sh run.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 08 · Checks                                                         */
/* ------------------------------------------------------------------ */

function Checks() {
  const items = [
    { v: "22 / 22", k: "tgate and ptl cells correct, full swing", s: "netlists parsed back from every build script, run in ngspice with generic level-1 models" },
    { v: "88 mV", k: "largest dip on any output", s: "tgate full subtractor bout; every other cell under 15 mV" },
    { v: "≤ 0.35 V", k: "pass threshold the ptl cells need", s: "failed at 0.45 V in the same check, hence nmos1v_lvt" },
    { v: "0.145 µm", k: "closest Metal1 gap between nets", s: "Python mirror of every layout: each net one piece; M2 0.139, M3 0.100, poly 0.32 µm" },
  ];
  return (
    <div className={CARD}>
      <CardHead n="08" kicker="Checks" title="Checked before it reached the lab">
        <Tag color={GOLD}>pre-checks</Tag>
      </CardHead>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((it) => (
          <div key={it.k} className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-5 py-5">
            <p className="font-display text-[30px] leading-none text-bone">{it.v}</p>
            <p className="mt-3 text-[13px] text-sand">{it.k}</p>
            <p className="mt-2 text-[12px] leading-relaxed text-dust">{it.s}</p>
          </div>
        ))}
      </div>
      <p className="mt-5 max-w-3xl text-[13px] leading-relaxed text-dust">
        These are the checks run before the scripts went to the lab machine (Virtuoso IC6.1.8, Spectre 21.1, PVS 22.20). DRC and LVS run in PVS with each
        cell&apos;s lvs.rul; delay and power are measured from the Spectre waveforms, so none are quoted here.
      </p>
    </div>
  );
}

export function CellsVisuals() {
  return (
    <section className="py-10">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="label">03 · Engineering</p>
          <h2 className="font-display mt-4 text-[34px] leading-none text-bone sm:text-[52px]">The library, live</h2>
        </div>
        <p className="max-w-[400px] text-[13.5px] leading-relaxed text-dust md:text-right">
          Every cell, wire and waveform below is drawn from the repo&apos;s own manifest, wiring tables and testbench settings.
        </p>
      </div>
      <div className="space-y-4">
        <Glance />
        <Build />
        <MuxLab />
        <Restore />
        <LayoutView />
        <Waves />
        <Commands />
        <Checks />
      </div>
    </section>
  );
}
