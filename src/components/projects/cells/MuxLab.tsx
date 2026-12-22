"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { CARD, CardHead, GOLD, ICE, MONO, Pills, Tag } from "../sajag/kit";
import { MUX, runMux, type Bit } from "./data";

/*
 * 03 · Every output is a 2:1 mux. The tgate cells are wired exactly as the
 * design notes' tables say: inverters make the complements, then two
 * transmission gates per output, one on for each value of the select
 * signal. Switching to ptl swaps every TG for one nMOS pass device and a
 * level-restoring buffer (rbuf) on the joined node.
 */

const CELLS: { k: string; label: string; inputs: string[] }[] = [
  { k: "inv", label: "inv", inputs: ["a"] },
  { k: "and", label: "and2", inputs: ["a", "b"] },
  { k: "or", label: "or2", inputs: ["a", "b"] },
  { k: "nand", label: "nand2", inputs: ["a", "b"] },
  { k: "nor", label: "nor2", inputs: ["a", "b"] },
  { k: "xor", label: "xor2", inputs: ["a", "b"] },
  { k: "xnor", label: "xnor2", inputs: ["a", "b"] },
  { k: "ha", label: "half adder", inputs: ["a", "b"] },
  { k: "fa", label: "full adder", inputs: ["a", "b", "cin"] },
  { k: "hs", label: "half sub", inputs: ["a", "b"] },
  { k: "fs", label: "full sub", inputs: ["a", "b", "bin"] },
];

const T_COUNT: Record<string, [number, number]> = {
  inv: [6, 9],
  and: [6, 9],
  or: [6, 9],
  nand: [8, 11],
  nor: [8, 11],
  xor: [8, 11],
  xnor: [8, 11],
  ha: [12, 18],
  hs: [12, 18],
  fa: [20, 29],
  fs: [20, 29],
};

const lbl = (s: string) => (s.endsWith("b") && s.length > 1 && s !== "sub" ? `${s.slice(0, -1)}′` : s);

export function MuxLab() {
  const [k, setK] = useState("fa");
  const [mode, setMode] = useState<"tg" | "pt">("tg");
  const [inp, setInp] = useState<Record<string, Bit>>({ a: 1, b: 0, cin: 1, bin: 1 });
  const cell = CELLS.find((c) => c.k === k)!;
  const d = MUX[k];
  const ins: Record<string, Bit> = Object.fromEntries(cell.inputs.map((i) => [i, inp[i] ?? 0]));
  const { v, on } = runMux(k, ins);
  const outs = d.muxes.map((m) => m.out);

  const W = 760;
  const MH = 150;
  const H = 24 + d.muxes.length * MH;
  const X_VIN = 250;
  const X_SW = 380;
  const X_JOIN = 500;
  const X_OUT = 660;

  return (
    <div className={CARD}>
      <CardHead n="03" kicker="Transmission gate · pass transistor" title="Every output is a 2:1 mux">
        <Pills
          id="mux-mode"
          items={[
            { k: "tg", label: "tgate" },
            { k: "pt", label: "ptl" },
          ]}
          value={mode}
          onChange={setMode}
        />
      </CardHead>
      <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-sand">
        In the tgate family no output is built from pull-up and pull-down networks. Each one is two switches and a select signal: exactly one switch is on for any
        input, and it passes either an input, its complement or a rail. The ptl family keeps the same wiring but uses a single nMOS per switch, then restores the
        weak high level with a buffer. Flip the inputs and follow the lit path.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {CELLS.map((c) => (
          <button
            key={c.k}
            type="button"
            onClick={() => setK(c.k)}
            className={`rounded-full border px-3.5 py-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.14em] transition-colors ${
              c.k === k ? "border-gold/60 bg-gold/10 text-gold" : "border-white/10 text-sand hover:border-white/25 hover:text-bone"
            }`}
          >
            {c.label}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[200px_1fr]">
        <div className="rounded-[20px] border border-white/[0.08] bg-white/[0.02] p-5">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">Inputs</p>
          <div className="mt-3 space-y-2">
            {cell.inputs.map((i) => (
              <button
                key={i}
                type="button"
                onClick={() => setInp((s) => ({ ...s, [i]: s[i] ? 0 : 1 }))}
                className="flex w-full items-center justify-between rounded-xl border border-white/10 px-3 py-2 transition-colors hover:border-white/25"
                style={MONO}
              >
                <span className="text-[13px] text-sand">{i}</span>
                <span className="rounded-md px-2 py-0.5 text-[13px]" style={{ background: ins[i] ? `${GOLD}22` : "#ffffff0a", color: ins[i] ? GOLD : "#8a8f9a" }}>
                  {ins[i]}
                </span>
              </button>
            ))}
          </div>
          <p className="mt-5 font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">Inverters</p>
          <div className="mt-2 space-y-1 text-[12px]" style={MONO}>
            {d.invs.map(([a, b]) => (
              <div key={b} className="flex justify-between text-sand">
                <span>
                  {a} → {lbl(b)}
                </span>
                <span style={{ color: v[b] ? GOLD : "#8a8f9a" }}>{v[b]}</span>
              </div>
            ))}
          </div>
          <p className="mt-5 font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">Outputs</p>
          <div className="mt-2 space-y-1 text-[13px]" style={MONO}>
            {outs
              .filter((o) => o !== "p")
              .map((o) => (
                <div key={o} className="flex justify-between">
                  <span className="text-bone">{o}</span>
                  <span style={{ color: v[o] ? GOLD : ICE }}>{v[o]}</span>
                </div>
              ))}
          </div>
          <div className="mt-5 border-t border-white/[0.06] pt-4">
            <p className="font-display text-[30px] leading-none text-bone">{T_COUNT[k][mode === "tg" ? 0 : 1]}</p>
            <p className="mt-1 font-mono-tech text-[9.5px] uppercase tracking-[0.2em] text-dust">transistors · {mode === "tg" ? "tgate" : "ptl"}</p>
          </div>
        </div>

        <div className="overflow-x-auto rounded-[20px] border border-white/[0.08] bg-black/40 p-3">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[620px]" role="img" aria-label={`${cell.label} as transmission-gate muxes`}>
            {d.muxes.map((m, mi) => {
              const y0 = 30 + mi * MH;
              const ys = [y0 + 26, y0 + 90];
              const out = v[m.out];
              const rbuf = mode === "pt";
              const internal = m.out === "p";
              return (
                <g key={m.out}>
                  <text x={20} y={y0 + 56} fill="#8a8f9a" fontSize={11} style={MONO}>
                    {internal ? "internal node" : "output"}
                  </text>
                  <text x={20} y={y0 + 80} fill="#F4F3EF" fontSize={15} style={MONO}>
                    {m.out}
                  </text>
                  {m.t.map((t, ti) => {
                    const lit = on[mi][ti];
                    const y = ys[ti];
                    const val = v[t.vin];
                    const c = lit ? GOLD : "#3a3f4a";
                    return (
                      <g key={ti}>
                        {/* vin */}
                        <text x={X_VIN - 14} y={y + 4} textAnchor="end" fill={lit ? "#F4F3EF" : "#8a8f9a"} fontSize={13} style={MONO}>
                          {lbl(t.vin)}
                          <tspan fill={val ? GOLD : ICE} dx={6}>
                            {val}
                          </tspan>
                        </text>
                        <line x1={X_VIN} y1={y} x2={X_SW - 26} y2={y} stroke={c} strokeWidth={lit ? 2.4 : 1.4} />
                        {/* switch */}
                        {mode === "tg" ? (
                          <g>
                            <path d={`M${X_SW - 26},${y - 12} L${X_SW},${y} L${X_SW - 26},${y + 12} Z`} fill="none" stroke={c} strokeWidth={1.6} />
                            <path d={`M${X_SW + 26},${y - 12} L${X_SW},${y} L${X_SW + 26},${y + 12} Z`} fill="none" stroke={c} strokeWidth={1.6} />
                            <circle cx={X_SW} cy={y - 18} r={3.5} fill="none" stroke={c} strokeWidth={1.4} />
                          </g>
                        ) : (
                          <g>
                            <line x1={X_SW - 26} y1={y} x2={X_SW - 14} y2={y} stroke={c} strokeWidth={1.6} />
                            <line x1={X_SW - 14} y1={y} x2={X_SW - 14} y2={y - 10} stroke={c} strokeWidth={1.6} />
                            <line x1={X_SW - 14} y1={y - 10} x2={X_SW + 14} y2={y - 10} stroke={c} strokeWidth={2.2} />
                            <line x1={X_SW + 14} y1={y - 10} x2={X_SW + 14} y2={y} stroke={c} strokeWidth={1.6} />
                            <line x1={X_SW + 14} y1={y} x2={X_SW + 26} y2={y} stroke={c} strokeWidth={1.6} />
                            <line x1={X_SW - 14} y1={y - 15} x2={X_SW + 14} y2={y - 15} stroke={c} strokeWidth={1.6} />
                          </g>
                        )}
                        <text x={X_SW} y={y + (ti ? 30 : -28)} textAnchor="middle" fill={lit ? GOLD : "#6b7180"} fontSize={11} style={MONO}>
                          on when {lbl(t.sel)} = {t.when}
                        </text>
                        <line x1={X_SW + 26} y1={y} x2={X_JOIN} y2={y} stroke={c} strokeWidth={lit ? 2.4 : 1.4} />
                        <line x1={X_JOIN} y1={y} x2={X_JOIN} y2={y0 + 58} stroke={c} strokeWidth={lit ? 2.4 : 1.4} />
                        {lit && (
                          <motion.circle
                            key={`${k}-${mi}-${ti}-${val}-${mode}`}
                            r={4}
                            fill={GOLD}
                            initial={{ cx: X_VIN, cy: y, opacity: 0 }}
                            animate={{ cx: [X_VIN, X_JOIN, X_JOIN], cy: [y, y, y0 + 58], opacity: [0, 1, 0] }}
                            transition={{ duration: 1.4, repeat: Infinity, ease: "linear" }}
                          />
                        )}
                      </g>
                    );
                  })}
                  {/* joined node → (rbuf) → out */}
                  {rbuf ? (
                    <g>
                      <line x1={X_JOIN} y1={y0 + 58} x2={X_JOIN + 34} y2={y0 + 58} stroke={GOLD} strokeWidth={2} strokeDasharray={out ? "4 3" : undefined} />
                      <text x={X_JOIN + 6} y={y0 + 50} fill="#8a8f9a" fontSize={10.5} style={MONO}>
                        {out ? "x ≈ VDD − Vt" : "x = 0"}
                      </text>
                      <rect x={X_JOIN + 34} y={y0 + 42} width={70} height={32} rx={8} fill="#11141b" stroke={ICE} strokeWidth={1.2} />
                      <text x={X_JOIN + 69} y={y0 + 62} textAnchor="middle" fill={ICE} fontSize={11.5} style={MONO}>
                        rbuf
                      </text>
                      <line x1={X_JOIN + 104} y1={y0 + 58} x2={X_OUT - 16} y2={y0 + 58} stroke={GOLD} strokeWidth={2.4} />
                    </g>
                  ) : (
                    <line x1={X_JOIN} y1={y0 + 58} x2={X_OUT - 16} y2={y0 + 58} stroke={GOLD} strokeWidth={2.4} />
                  )}
                  <circle cx={X_OUT} cy={y0 + 58} r={14} fill={out ? `${GOLD}22` : "#8FB3FF14"} stroke={out ? GOLD : ICE} strokeWidth={1.4} />
                  <text x={X_OUT} y={y0 + 63} textAnchor="middle" fill={out ? GOLD : ICE} fontSize={14} style={MONO}>
                    {out}
                  </text>
                  <text x={X_OUT + 24} y={y0 + 63} fill="#F4F3EF" fontSize={13} style={MONO}>
                    {m.out}
                  </text>
                  {mi < d.muxes.length - 1 && <line x1={20} y1={y0 + MH - 8} x2={W - 20} y2={y0 + MH - 8} stroke="#ffffff10" />}
                </g>
              );
            })}
          </svg>
        </div>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Tag color={GOLD}>exactly one switch on, for every input</Tag>
        <p className="text-[12px] text-dust">Wiring from the design notes&apos; per-cell tables; the prime (′) marks a complement made by an inverter.</p>
      </div>
    </div>
  );
}
