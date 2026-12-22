"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { ACCURACY, ADDERS, AREA, CPD, EXACT_RCA, KS, LEAKAGE, MED, PSNR_BOX, PSNR_SOBEL, SWITCHING, kIndex, type AdderId } from "./model";
import { Panel, Pills } from "./kit";
import { GOLD, MONO } from "../optimus/theme";

type MetricKey = "Accuracy" | "MED" | "Delay" | "Area" | "Switching" | "Leakage" | "PSNR box" | "PSNR Sobel";
const METRICS: MetricKey[] = ["Accuracy", "MED", "Delay", "Area", "Switching", "Leakage", "PSNR box", "PSNR Sobel"];

const DEF: Record<MetricKey, { data: Record<AdderId, (number | null)[]>; unit: string; higher: boolean; base?: number; what: string }> = {
  Accuracy: { data: ACCURACY, unit: "%", higher: true, what: "Share of all 2²⁴ input pairs whose sum is exactly right." },
  MED: { data: MED, unit: "", higher: false, what: "Mean error distance |exact − approximate| over all 2²⁴ pairs." },
  Delay: { data: CPD, unit: "ps", higher: false, base: EXACT_RCA.cpd, what: "Critical path delay after synthesis (45 nm, Cadence Genus)." },
  Area: { data: AREA, unit: "µm²", higher: false, base: EXACT_RCA.area, what: "Cell area of the 12-bit adder after synthesis." },
  Switching: { data: SWITCHING, unit: "nW", higher: false, base: EXACT_RCA.switching, what: "Switching power (internal + net) after synthesis." },
  Leakage: { data: LEAKAGE, unit: "nW", higher: false, base: EXACT_RCA.leakage, what: "Leakage power after synthesis." },
  "PSNR box": { data: PSNR_BOX, unit: "dB", higher: true, what: "PSNR of the 512 × 512 input image vs its 3 × 3 box-filtered output, with the approximate adder doing the sums." },
  "PSNR Sobel": { data: PSNR_SOBEL, unit: "dB", higher: true, what: "PSNR of the input image vs its approximate Sobel edge map (edges are a different image, so values are low for every adder)." },
};

const name = (id: AdderId) => (id === "PAL" ? "Proposed" : id);

export function Results() {
  const [m, setM] = useState<MetricKey>("Accuracy");
  const [k, setK] = useState<(typeof KS)[number]>(4);
  const d = DEF[m];
  const ki = kIndex(k);
  const rows = ADDERS.map((id) => ({ id, v: d.data[id][ki] }))
    .filter((r): r is { id: AdderId; v: number } => r.v !== null)
    .sort((a, b) => (d.higher ? b.v - a.v : a.v - b.v));
  const max = Math.max(...rows.map((r) => r.v), d.base ?? 0) * 1.06;

  return (
    <div className="grid gap-6">
      <Panel>
        <div className="flex flex-col gap-4">
          <Pills label="Metric" items={METRICS} value={m} onChange={setM} />
          <Pills label="Approximate bits k" items={KS} value={k} onChange={setK} />
        </div>
        <p className="mt-4 text-[13px] text-[#9EA4AD]">
          {d.what} {d.higher ? "Higher is better." : "Lower is better."}
        </p>
        <div className="relative mt-6 flex flex-col gap-2.5">
          {rows.map((r, i) => {
            const pal = r.id === "PAL";
            return (
              <motion.div layout key={r.id} transition={{ type: "spring", stiffness: 260, damping: 32 }} className="grid grid-cols-[86px_1fr_92px] items-center gap-3">
                <span className="text-[12px]" style={{ ...MONO, color: pal ? GOLD : "#C9CED6" }}>
                  {i + 1}. {name(r.id)}
                </span>
                <div className="relative h-6 overflow-hidden rounded-full bg-white/[0.04]">
                  <motion.div
                    initial={false}
                    animate={{ width: `${(r.v / max) * 100}%` }}
                    transition={{ duration: 0.7, ease: [0.16, 1, 0.3, 1] }}
                    className="h-full rounded-full"
                    style={{
                      background: pal ? "linear-gradient(90deg,#8C6A2F,#E3B062 55%,#FFF1CF)" : "linear-gradient(90deg,rgba(108,114,123,0.5),rgba(216,221,228,0.75))",
                      boxShadow: pal ? "0 0 18px rgba(227,176,98,0.45)" : "none",
                    }}
                  />
                  {d.base !== undefined && (
                    <div className="absolute inset-y-0 w-px" style={{ left: `${(d.base / max) * 100}%`, background: "rgba(244,243,239,0.6)" }} />
                  )}
                </div>
                <span className="text-right text-[12px] text-[#E4E7EC]" style={MONO}>
                  {r.v.toFixed(m === "Accuracy" || m.startsWith("PSNR") || m === "MED" ? 2 : r.v > 1000 ? 0 : 1)} <span className={d.unit === "µm²" ? "normal-case" : ""}>{d.unit}</span>
                </span>
              </motion.div>
            );
          })}
        </div>
        {d.base !== undefined && (
          <p className="mt-4 text-[11.5px] text-[#80868F]" style={MONO}>
            │ white line = exact 12-bit RCA: {d.base} <span className="normal-case">{d.unit}</span>
          </p>
        )}
      </Panel>
      <Panel>
        <Pareto k={k} />
      </Panel>
    </div>
  );
}

/** Accuracy vs critical-path delay at one k: up-left is better. */
function Pareto({ k }: { k: number }) {
  const ki = kIndex(k);
  const pts = ADDERS.map((id) => ({ id, x: CPD[id][ki], y: ACCURACY[id][ki] })).filter((p): p is { id: AdderId; x: number; y: number } => p.x !== null && p.y !== null);
  const W = 760;
  const H = 360;
  const L = 56;
  const B = 40;
  const xs = [200, 820];
  const ys = [0, 70];
  const X = (v: number) => L + ((v - xs[0]) / (xs[1] - xs[0])) * (W - L - 20);
  const Y = (v: number) => H - B - ((v - ys[0]) / (ys[1] - ys[0])) * (H - B - 20);
  // merge points that land on top of each other into one labelled dot
  const clusters: { x: number; y: number; ids: AdderId[] }[] = [];
  for (const p of pts) {
    const x = X(p.x);
    const y = Y(p.y);
    const hit = clusters.find((c) => Math.abs(c.x - x) < 6 && Math.abs(c.y - y) < 6);
    if (hit && !(p.id === "PAL" || hit.ids.includes("PAL"))) hit.ids.push(p.id);
    else clusters.push({ x, y, ids: [p.id] });
  }
  return (
    <div>
      <p className="text-[10.5px] tracking-[0.24em] text-[#8E949D] uppercase" style={MONO}>
        Accuracy vs critical path · k = {k}
      </p>
      <p className="mt-2 text-[13px] text-[#9EA4AD]">Up and to the left is better. The proposed adder sits highest at a delay close to the fastest cells.</p>
      <div className="mx-auto mt-4 max-w-[920px] overflow-x-auto">
        <svg viewBox={`0 0 ${W} ${H}`} className="h-auto w-full min-w-[560px]">
          {[0, 10, 20, 30, 40, 50, 60, 70].map((v) => (
            <g key={v}>
              <line x1={L} x2={W - 20} y1={Y(v)} y2={Y(v)} stroke="rgba(255,255,255,0.05)" />
              <text x={L - 10} y={Y(v) + 4} fontSize={10} textAnchor="end" fill="#6C727B" style={MONO}>
                {v}%
              </text>
            </g>
          ))}
          {[200, 300, 400, 500, 600, 700, 800].map((v) => (
            <g key={v}>
              <line y1={20} y2={H - B} x1={X(v)} x2={X(v)} stroke="rgba(255,255,255,0.04)" />
              <text x={X(v)} y={H - B + 18} fontSize={10} textAnchor="middle" fill="#6C727B" style={MONO}>
                {v} ps
              </text>
            </g>
          ))}
          <line x1={X(EXACT_RCA.cpd)} x2={X(EXACT_RCA.cpd)} y1={20} y2={H - B} stroke="rgba(244,243,239,0.35)" strokeDasharray="4 4" />
          <text x={X(EXACT_RCA.cpd) - 6} y={32} fontSize={10} textAnchor="end" fill="#9EA4AD" style={MONO}>
            exact RCA · 800 ps · 100 %
          </text>
          {clusters.map((c) => {
            const pal = c.ids.includes("PAL");
            const crowded = clusters.some((o) => o !== c && o.x > c.x && o.x - c.x < 90 && Math.abs(o.y - c.y) < 12);
            return (
              <motion.g key={c.ids.join("-")} initial={false} animate={{ x: c.x, y: c.y }} transition={{ type: "spring", stiffness: 120, damping: 20 }}>
                {pal && <circle r={18} fill="rgba(227,176,98,0.15)" />}
                <circle r={pal ? 7 : 5} fill={pal ? GOLD : "#C9CED6"} stroke={pal ? "#FFF1CF" : "none"} />
                <text x={crowded ? -9 : pal ? 14 : 9} y={4} textAnchor={crowded ? "end" : "start"} fontSize={pal ? 13 : 11} fill={pal ? GOLD : "#8E949D"} style={MONO}>
                  {c.ids.map(name).join(" · ")}
                </text>
              </motion.g>
            );
          })}
        </svg>
      </div>
      <p className="mt-3 text-[11.5px] text-[#80868F]" style={MONO}>
        EAL2 has no 5- or 7-bit form. Several cells share a point (EAL8/EAL9 accuracy, EAL3/EAL4/proposed delay).
      </p>
    </div>
  );
}
