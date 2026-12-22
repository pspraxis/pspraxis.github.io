"use client";

import React, { useState } from "react";
import { CARD, CardHead, GOLD, ICE, MONO, Pills, Tag } from "../sajag/kit";
import { DESIGNS, evalGate, pulse, stimFor, type Bit } from "./data";

/*
 * 05 · Clean plots by design. The testbench every cell gets: Gray-code
 * inputs (one input changes at a time), 5 ns per state, tr 20 ps, CL 2 fF.
 * The first XOR testbench switched a and b together and showed a short dip
 * on y; the binary-order view below shows why (a drawing of that hazard,
 * not a simulation).
 */

const PICK = ["tgate/inv", "tgate/and2", "tgate/or2", "tgate/nand2", "tgate/nor2", "tgate/xor2", "tgate/xnor2", "tgate/half_adder", "tgate/full_adder", "tgate/half_subtractor", "tgate/full_subtractor", "cmos/dlatch"];
const DES = PICK.map((id) => DESIGNS.find((d) => d.id === id)!);

export function Waves() {
  const [id, setId] = useState("tgate/xor2");
  const [order, setOrder] = useState<"gray" | "binary">("gray");
  const d = DES.find((x) => x.id === id)!;
  const two = d.inputs.length === 2 && d.cell !== "dlatch";
  const ord = two ? order : "gray";
  const st = stimFor(d);
  const stop = st.stop;

  const srcs: Record<string, [number, number, number]> = ord === "binary" ? { a: [10, 10, 20], b: [5, 5, 10] } : st.src;
  const inAt = (t: number) => Object.fromEntries(d.inputs.map((i) => [i, pulse(t, ...srcs[i])])) as Record<string, Bit>;

  // time grid, 0.05 ns
  const N = Math.round(stop / 0.05);
  const ts = Array.from({ length: N + 1 }, (_, i) => i * 0.05);
  let q: Bit = 0;
  let qKnown = false;
  const rows: Record<string, (Bit | -1)[]> = {};
  for (const s of [...d.inputs, ...d.outputs]) rows[s] = [];
  for (const t of ts) {
    const v = inAt(t);
    for (const i of d.inputs) rows[i].push(v[i]);
    if (d.cell === "dlatch") {
      if (v.clk) {
        q = v.d;
        qKnown = true;
      }
      rows.q.push(qKnown ? q : -1);
      rows.qb.push(qKnown ? ((1 - q) as Bit) : -1);
    } else {
      const o = evalGate(d.logic, inAt(Math.max(0, t - 0.12)));
      for (const k of d.outputs) rows[k].push(o[k]);
    }
  }

  // hazards in binary order: both inputs switch at once
  const glitches: { t: number; out: string; dir: Bit }[] = [];
  if (ord === "binary") {
    for (let t = 5; t < stop; t += 5) {
      const before = inAt(t - 0.01);
      const after = inAt(t + 0.01);
      const changed = d.inputs.filter((i) => before[i] !== after[i]);
      if (changed.length < 2) continue;
      const mids = changed.map((c) => ({ ...before, [c]: after[c] }));
      const ob = evalGate(d.logic, before);
      const oa = evalGate(d.logic, after);
      for (const k of d.outputs) {
        if (ob[k] !== oa[k]) continue;
        const m = mids.map((x) => evalGate(d.logic, x)[k]).find((x) => x !== ob[k]);
        if (m !== undefined) glitches.push({ t, out: k, dir: m });
      }
    }
  }

  const W = 820;
  const LX = 80;
  const RH = 46;
  const sigs = [...d.inputs, ...d.outputs];
  const H = 30 + sigs.length * RH + 26;
  const X = (t: number) => LX + (t / stop) * (W - LX - 16);

  const wavePath = (vals: (Bit | -1)[], y0: number) => {
    let p = "";
    let prev: number | null = null;
    vals.forEach((v, i) => {
      const x = X(ts[i]);
      if (v === -1) {
        prev = null;
        return;
      }
      const y = y0 + (v ? 6 : RH - 16);
      if (prev === null) p += `M${x},${y}`;
      else if (prev !== y) p += `L${x - 1.2},${prev} L${x + 1.2},${y}`;
      else p += `L${x},${y}`;
      prev = y;
    });
    return p;
  };

  return (
    <div className={CARD}>
      <CardHead n="06" kicker="Testbench" title="Clean plots by design">
        {two && (
          <Pills
            id="wave-order"
            items={[
              { k: "gray", label: "Gray code" },
              { k: "binary", label: "Binary order" },
            ]}
            value={order}
            onChange={setOrder}
          />
        )}
      </CardHead>
      <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-sand">
        Every cell gets the same testbench: a 1.0 V supply, pulse sources in Gray code so only one input changes at a time, 5 ns per state, 20 ps edges and 2 fF on
        every output, two full cycles. Delay and power are read off the waveforms, not computed in the scripts. Switch an XOR to binary order to see why the
        first testbench was changed.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {DES.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => setId(x.id)}
            className={`rounded-full border px-3.5 py-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.14em] transition-colors ${
              x.id === id ? "border-gold/60 bg-gold/10 text-gold" : "border-white/10 text-sand hover:border-white/25 hover:text-bone"
            }`}
          >
            {x.cell}
          </button>
        ))}
      </div>
      <div className="mt-5 overflow-x-auto rounded-[20px] border border-white/[0.08] bg-black/50 p-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full min-w-[640px]" role="img" aria-label={`${d.cell} testbench waveforms`}>
          {Array.from({ length: stop / 5 + 1 }, (_, i) => (
            <g key={i}>
              <line x1={X(i * 5)} y1={18} x2={X(i * 5)} y2={H - 24} stroke="#ffffff" strokeOpacity={i % 4 === 0 ? 0.1 : 0.04} />
              {i % 2 === 0 && (
                <text x={X(i * 5)} y={H - 8} textAnchor="middle" fill="#6b7180" fontSize={10} style={MONO}>
                  {i * 5} ns
                </text>
              )}
            </g>
          ))}
          {sigs.map((s, si) => {
            const y0 = 22 + si * RH;
            const isOut = d.outputs.includes(s);
            return (
              <g key={s}>
                <text x={LX - 14} y={y0 + RH / 2} textAnchor="end" fill={isOut ? GOLD : "#C9DAFE"} fontSize={13} style={MONO}>
                  {s}
                </text>
                <path d={wavePath(rows[s], y0)} fill="none" stroke={isOut ? GOLD : ICE} strokeWidth={1.8} />
                {s === "q" && (
                  <text x={X(0.5)} y={y0 + RH / 2} fill="#6b7180" fontSize={10} style={MONO}>
                    not defined until clk first goes high
                  </text>
                )}
                {glitches
                  .filter((g) => g.out === s)
                  .map((g) => {
                    const x = X(g.t + 0.12);
                    const yb = y0 + (g.dir ? RH - 16 : 6);
                    const yt = y0 + (g.dir ? 14 : RH - 24);
                    return (
                      <g key={g.t}>
                        <path d={`M${x - 4},${yb} L${x},${yt} L${x + 4},${yb}`} fill="none" stroke="#F5C64A" strokeWidth={2} />
                        <circle cx={x} cy={(yb + yt) / 2} r={11} fill="none" stroke="#F5C64A" strokeOpacity={0.6} strokeDasharray="2 3" />
                      </g>
                    );
                  })}
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {ord === "binary" ? (
          <Tag color="#F5C64A">{glitches.length ? `${glitches.length} hazard${glitches.length > 1 ? "s" : ""}: two inputs switch together` : "no hazard on this cell"}</Tag>
        ) : (
          <Tag color={GOLD}>one input changes at a time</Tag>
        )}
        <p className="max-w-3xl text-[12px] text-dust">
          Expected levels from the design notes&apos; truth tables, drawn on the testbench timing. The hazard dip is a drawing of what the first XOR testbench showed,
          not a simulation; the ngspice pre-check of the final testbenches found the largest dip to be 88 mV (tgate full subtractor bout), the rest under 15 mV.
        </p>
      </div>
    </div>
  );
}
