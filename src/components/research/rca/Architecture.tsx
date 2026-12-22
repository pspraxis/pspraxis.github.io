"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { AREA, CPD, EXACT_RCA, KS, LEAKAGE, PAL_SYN, SWITCHING, kIndex } from "./model";
import { Panel, Pills, Stat } from "./kit";
import { MONO, goldText, silverText } from "../optimus/theme";

const CW = 62;
const GAP = 14;
const X0 = 40;
const pct = (v: number, base: number) => `${v < base ? "−" : "+"}${Math.abs((1 - v / base) * 100).toFixed(1)} %`;

/** The 12-bit hybrid adder: k proposed cells under 12 − k exact full adders. */
export function Architecture() {
  const [k, setK] = useState<(typeof KS)[number]>(4);
  const i = kIndex(k);
  const xOf = (bit: number) => X0 + (11 - bit) * (CW + GAP);
  const yC = 120;
  const W = X0 * 2 + 12 * CW + 11 * GAP + 40;

  // critical paths
  const exactPath = `M${xOf(0) + CW},${yC + 40} ` + Array.from({ length: 12 }, (_, b) => `L${xOf(b) + 6},${yC + 40}`).join(" ") + ` L${X0 - 20},${yC + 40}`;
  const palStart = xOf(k - 1) + CW / 2;
  const palPath = `M${palStart},${yC - 26} L${palStart},${yC + 10} ` + Array.from({ length: 12 - k + 1 }, (_, j) => `L${xOf(k - 1 + j) + 6},${yC + 10}`).join(" ") + ` L${X0 - 20},${yC + 10}`;

  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Pills label="Approximate bits k" items={KS} value={k} onChange={setK} />
        <p className="text-[11px] tracking-[0.18em] text-[#8E949D] uppercase" style={MONO}>
          rtl/src/PAL/{k}bit_approx · hybrid_approx_adder_12_case2.v
        </p>
      </div>

      <div className="mt-6 overflow-x-auto">
        <svg viewBox={`0 0 ${W} 272`} className="h-auto w-full min-w-[760px]">
          <defs>
            <linearGradient id="gGold" x1="0" x2="1">
              <stop offset="0" stopColor="#8C6A2F" />
              <stop offset="0.5" stopColor="#FFF1CF" />
              <stop offset="1" stopColor="#E3B062" />
            </linearGradient>
            <linearGradient id="gSilver" x1="0" x2="1">
              <stop offset="0" stopColor="#6C727B" />
              <stop offset="0.5" stopColor="#FFFFFF" />
              <stop offset="1" stopColor="#A9B0BA" />
            </linearGradient>
          </defs>
          {/* region labels */}
          <text x={xOf(11)} y={22} fontSize={11} fill="#B88C46" style={MONO}>
            EXACT PART · {12 - k} full adders, carry ripples
          </text>
          <text x={xOf(k - 1)} y={22} fontSize={11} fill="#C9CED6" style={MONO}>
            PROPOSED · {k} cells
          </text>
          {Array.from({ length: 12 }, (_, b) => {
            const ap = b < k;
            const x = xOf(b);
            return (
              <motion.g key={b} layout initial={false} animate={{ opacity: 1 }}>
                <text x={x + CW / 2} y={50} fontSize={10} textAnchor="middle" fill="#6C727B" style={MONO}>
                  A{b} B{b}
                </text>
                <line x1={x + CW / 2 - 8} y1={56} x2={x + CW / 2 - 8} y2={yC - 26} stroke="#3A3E45" />
                <line x1={x + CW / 2 + 8} y1={56} x2={x + CW / 2 + 8} y2={yC - 26} stroke="#3A3E45" />
                <rect
                  x={x}
                  y={yC - 26}
                  width={CW}
                  height={64}
                  rx={12}
                  fill={ap ? "rgba(201,206,214,0.08)" : "rgba(227,176,98,0.06)"}
                  stroke={ap ? "url(#gSilver)" : "url(#gGold)"}
                  strokeOpacity={ap ? 0.7 : 0.8}
                  style={{ transition: "fill .4s" }}
                />
                <text x={x + CW / 2} y={yC + 2} fontSize={12} textAnchor="middle" fill={ap ? "#E9ECF0" : "#F1D6A6"} style={MONO}>
                  {ap ? "≈ PAL" : "FA"}
                </text>
                <text x={x + CW / 2} y={yC + 20} fontSize={9.5} textAnchor="middle" fill="#6C727B" style={MONO}>
                  {ap ? "C = A·B" : "exact"}
                </text>
                <line x1={x + CW / 2} y1={yC + 38} x2={x + CW / 2} y2={yC + 72} stroke="#3A3E45" />
                <text x={x + CW / 2} y={yC + 86} fontSize={10} textAnchor="middle" fill="#8E949D" style={MONO}>
                  S{b}
                </text>
                {/* carry into the next cell */}
                {b < 11 && (
                  <g>
                    <line
                      x1={x}
                      y1={yC + 6}
                      x2={x - GAP}
                      y2={yC + 6}
                      stroke={ap ? "#C9CED6" : "#B88C46"}
                      strokeOpacity={ap ? 0.5 : 0.8}
                      strokeDasharray={ap ? "2 3" : undefined}
                    />
                  </g>
                )}
              </motion.g>
            );
          })}
          <text x={X0 - 22} y={yC + 6} fontSize={10} textAnchor="end" fill="#B88C46" style={MONO}>
            C12
          </text>
          {/* critical paths */}
          <path d={exactPath} fill="none" stroke="#6C727B" strokeWidth={1} strokeDasharray="3 5" />
          <motion.path
            key={k}
            d={palPath}
            fill="none"
            stroke="url(#gGold)"
            strokeWidth={2.4}
            strokeLinecap="round"
            initial={{ pathLength: 0 }}
            animate={{ pathLength: 1 }}
            transition={{ duration: 1.6, ease: "easeInOut", repeat: Infinity, repeatDelay: 0.8 }}
            style={{ filter: "drop-shadow(0 0 6px rgba(227,176,98,0.7))" }}
          />
          <line x1={X0} x2={X0 + 26} y1={yC + 112} y2={yC + 112} stroke="url(#gGold)" strokeWidth={2.4} />
          <text x={X0 + 36} y={yC + 116} fontSize={10.5} fill="#E3B062" style={MONO}>
            proposed critical path: starts at A{k - 1}·B{k - 1}, then {12 - k} exact carries → {CPD.PAL[i]} ps
          </text>
          <line x1={X0} x2={X0 + 26} y1={yC + 136} y2={yC + 136} stroke="#6C727B" strokeDasharray="3 5" />
          <text x={X0 + 36} y={yC + 140} fontSize={10.5} fill="#8E949D" style={MONO}>
            exact RCA critical path: bit 0 → C12, 12 carries → {EXACT_RCA.cpd} ps
          </text>
        </svg>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-5">
        <Stat k="Critical path" v={`${CPD.PAL[i]} ps`} sub={`${pct(CPD.PAL[i] as number, EXACT_RCA.cpd)} vs ${EXACT_RCA.cpd} ps exact`} gold />
        <Stat k="Area" v={<>{AREA.PAL[i]} <span className="text-[14px] normal-case">µm²</span></>} sub={`${pct(AREA.PAL[i] as number, EXACT_RCA.area)} vs ${EXACT_RCA.area}`} />
        <Stat k="Switching power" v={`${(SWITCHING.PAL[i] as number).toFixed(0)} nW`} sub={`${pct(SWITCHING.PAL[i] as number, EXACT_RCA.switching)} vs ${EXACT_RCA.switching.toFixed(0)}`} />
        <Stat k="Leakage" v={`${LEAKAGE.PAL[i]} nW`} sub={`${pct(LEAKAGE.PAL[i] as number, EXACT_RCA.leakage)} vs ${EXACT_RCA.leakage}`} />
        <Stat k="Cells" v={PAL_SYN.cells[i]} sub={`${pct(PAL_SYN.cells[i], EXACT_RCA.cells)} vs ${EXACT_RCA.cells}`} />
      </div>
      <p className="mt-5 text-[12.5px] leading-relaxed text-[#80868F]">
        Inside the approximate part each carry is one AND gate of the bit below it, so the {k} low cells settle together. The longest path now starts
        at the top approximate bit and ripples only through the {12 - k} exact full adders. Figures: 12-bit adder synthesised in Cadence Genus,
        45 nm CMOS (<span style={goldText}>proposed</span> vs <span style={silverText}>exact RCA</span>), from the repo&apos;s outputs/pal_report.pdf.
      </p>
    </Panel>
  );
}
