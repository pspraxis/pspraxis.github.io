"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CARD, CardHead, GOLD, ICE, ICE2, Pills, Tag } from "../sajag/kit";
import { useFrameLoop } from "../air/useFrameLoop";
import { Coming, WipBanner } from "../wip/Wip";

/*
 * Mk X · ORBIT, a work-in-progress QEC decoder. Only the idea is shown here,
 * from the user's research-gap and plan document (2 Nov 2026): concept
 * animations and the published baselines. Results, theory, algorithm and
 * architecture are placeholders until the user provides them.
 */

/* ----------------------------------------------------------- 01 · loop */

function Backlog() {
  const [dec, setDec] = useState(0.6); // µs per round
  const [t, setT] = useState(0);
  const ref = useFrameLoop((dt) => setT((v) => v + dt));
  const US = 0.45; // real seconds per simulated µs
  const now = t / US;
  const produced = Math.floor(now);
  const decoded = Math.min(produced, Math.floor(now / dec));
  const backlog = produced - decoded;
  const late = dec > 1;
  const phase = now % 1;

  return (
    <div className={CARD} ref={ref}>
      <CardHead n="01" kicker="The problem" title="Decode every round, faster than the rounds arrive" />
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        Qubits fail about once every 100 to 1,000 operations; useful algorithms need about one failure in a billion. Error correction closes that gap, but
        only if a classical chip, the decoder, reads every round of error data (the syndrome) and answers in time. On superconducting chips a round arrives
        about every microsecond. If the decoder is slower, the rounds pile up and the computer stalls.
      </p>

      <div className="mt-8 overflow-x-auto rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
        <svg viewBox="0 0 900 230" className="min-w-[680px] w-full" role="img" aria-label="Syndrome rounds flowing from the quantum chip to the decoder">
          {/* QPU */}
          <rect x="20" y="60" width="150" height="110" rx="18" fill="#8FB3FF" fillOpacity="0.06" stroke="#8FB3FF" strokeOpacity="0.5" />
          {Array.from({ length: 12 }, (_, i) => (
            <circle key={i} cx={48 + (i % 4) * 32} cy={88 + Math.floor(i / 4) * 27} r="6" fill={ICE} fillOpacity={0.35 + 0.5 * Math.abs(Math.sin(t * 3 + i))} />
          ))}
          <text x="95" y="196" textAnchor="middle" fontSize="12" fill="#F4F3EF">
            quantum chip
          </text>
          <text x="95" y="214" textAnchor="middle" fontSize="10.5" fill="#8d8a83">
            one syndrome round / µs
          </text>

          {/* queue */}
          <rect x="230" y="95" width="400" height="40" rx="10" fill="#fff" fillOpacity="0.02" stroke="#fff" strokeOpacity="0.1" />
          {Array.from({ length: Math.min(backlog, 18) }, (_, i) => (
            <rect key={i} x={606 - i * 21} y="101" width="17" height="28" rx="4" fill={late ? GOLD : ICE} fillOpacity={0.8 - i * 0.03} />
          ))}
          <circle cx={Math.round(180 + phase * 50)} cy="115" r="6" fill={ICE} />
          <text x="430" y="82" textAnchor="middle" fontSize="11" fill="#8d8a83">
            waiting rounds
          </text>

          {/* decoder */}
          <rect x="680" y="60" width="190" height="110" rx="18" fill={late ? "#E3B062" : "#8FB3FF"} fillOpacity="0.07" stroke={late ? GOLD : ICE} strokeOpacity="0.6" />
          <text x="775" y="108" textAnchor="middle" fontSize="13" fill="#F4F3EF">
            decoder
          </text>
          <text x="775" y="128" textAnchor="middle" fontSize="11" fill={late ? GOLD : ICE2}>
            {dec.toFixed(1)} µs per round
          </text>
          <rect x="700" y="142" width="150" height="6" rx="3" fill="#fff" fillOpacity="0.08" />
          <rect x="700" y="142" width={Math.round(150 * ((now % dec) / dec))} height="6" rx="3" fill={late ? GOLD : ICE} />
          <path d="M870 115 C 900 115, 900 30, 450 30 C 20 30, 60 60, 95 60" fill="none" stroke="#C9DAFE" strokeOpacity="0.25" strokeDasharray="4 5" />
          <text x="450" y="22" textAnchor="middle" fontSize="10.5" fill="#8d8a83">
            correction back to the computer
          </text>
        </svg>
      </div>

      <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <label className="block rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
          <span className="flex justify-between font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">
            <span>Decoder time per round</span>
            <span className="normal-case text-bone">{dec.toFixed(1)} µs</span>
          </span>
          <input
            type="range"
            min={0.2}
            max={2}
            step={0.1}
            value={dec}
            onChange={(e) => {
              setDec(+e.target.value);
              setT(0);
            }}
            className="lux-input mt-3 w-full accent-[#8FB3FF]"
          />
          <span className="mt-1 flex justify-between text-[11px] text-dust">
            <span>fast</span>
            <span>budget 1 µs</span>
            <span>slow</span>
          </span>
        </label>
        <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Backlog</p>
          <p className="font-display mt-2 text-[44px] leading-none" style={{ color: late ? GOLD : ICE }}>
            {backlog} <span className="text-[18px] text-dust">rounds</span>
          </p>
          <p className="mt-3 text-[13px] leading-relaxed text-sand">
            {late ? "Slower than the chip: the queue only grows, and the computer has to wait." : "Faster than the chip: every round is decoded before the next one lands."}
          </p>
        </div>
      </div>
    </div>
  );
}

/* --------------------------------------------------------- 02 · torus */

const L = 12;
const M = 6;
// gross code [[144,12,12]]: A = x³ + y + y², B = y³ + x + x² on a 12 × 6 torus
// (Bravyi et al., Nature 2024). An X error on an L qubit at s flips the Z checks
// at s + b for each term b of B; on an R qubit, at s + a for each term a of A.
const B_SH: [number, number][] = [
  [0, 3],
  [1, 0],
  [2, 0],
];
const A_SH: [number, number][] = [
  [3, 0],
  [0, 1],
  [0, 2],
];
type Q = { k: "L" | "R"; i: number; j: number };
const keyOf = (q: Q) => `${q.k}${q.i},${q.j}`;
const wrap = (i: number, j: number): [number, number] => [((i % L) + L) % L, ((j % M) + M) % M];

function Torus() {
  const [errs, setErrs] = useState<Q[]>([{ k: "L", i: 2, j: 1 }]);
  const CW = 66;
  const CH = 62;
  const X0 = 50;
  const Y0 = 46;
  const pos = (i: number, j: number) => [X0 + i * CW, Y0 + j * CH] as const;

  const flipped = useMemo(() => {
    const m = new Map<string, number>();
    for (const q of errs)
      for (const [di, dj] of q.k === "L" ? B_SH : A_SH) {
        const [a, b] = wrap(q.i + di, q.j + dj);
        const k = `${a},${b}`;
        m.set(k, (m.get(k) ?? 0) ^ 1);
      }
    return m;
  }, [errs]);
  const nFlip = [...flipped.values()].filter(Boolean).length;

  const toggle = (q: Q) => setErrs((e) => (e.some((x) => keyOf(x) === keyOf(q)) ? e.filter((x) => keyOf(x) !== keyOf(q)) : [...e, q]));
  const shift = (di: number, dj: number) =>
    setErrs((e) =>
      e.map((q) => {
        const [i, j] = wrap(q.i + di, q.j + dj);
        return { ...q, i, j };
      })
    );

  return (
    <div className={CARD}>
      <CardHead n="02" kicker="The code" title="IBM's gross code, and the pattern that repeats">
        <div className="flex flex-wrap gap-2">
          {[
            ["Shift →", () => shift(1, 0)],
            ["Shift ↓", () => shift(0, 1)],
            ["Clear", () => setErrs([])],
          ].map(([l, f]) => (
            <button
              key={l as string}
              type="button"
              onClick={f as () => void}
              className="glass-pill h-9 rounded-full px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-sand hover:text-bone"
            >
              {l as string}
            </button>
          ))}
        </div>
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        The gross code [[144,12,12]] stores 12 logical qubits in 144 data qubits, about 10× fewer than a surface code of the same strength. Its qubits sit on a
        12 × 6 torus (the grid&apos;s edges wrap around). Click any qubit to put an error on it: three checks light up, some of them far away. Then shift the
        error. The lit checks move by exactly the same step. Every error, anywhere on the torus, makes one of a few patterns, just moved.
      </p>

      <div className="mt-8 overflow-x-auto rounded-[20px] border border-white/[0.07] bg-black/30 p-3">
        <svg viewBox="0 0 860 420" className="min-w-[700px] w-full" role="img" aria-label="Gross code on a 12 by 6 torus">
          {/* wrap-around hints */}
          <rect x={X0 - 30} y={Y0 - 28} width={L * CW} height={M * CH} rx="12" fill="none" stroke="#C9DAFE" strokeOpacity="0.12" strokeDasharray="4 6" />
          {/* lines from each error to its checks */}
          {errs.map((q) =>
            (q.k === "L" ? B_SH : A_SH).map(([di, dj], n) => {
              const [a, b] = wrap(q.i + di, q.j + dj);
              const [x1, y1] = pos(q.i, q.j);
              const [x2, y2] = pos(a, b);
              return (
                <line
                  key={`${keyOf(q)}-${n}`}
                  x1={x1 + (q.k === "L" ? -13 : 13)}
                  y1={y1 + (q.k === "L" ? -11 : 11)}
                  x2={x2 + 13}
                  y2={y2 - 13}
                  stroke={GOLD}
                  strokeOpacity="0.45"
                  strokeWidth="1.4"
                />
              );
            })
          )}
          {Array.from({ length: L * M }, (_, n) => {
            const i = n % L;
            const j = Math.floor(n / L);
            const [x, y] = pos(i, j);
            const lit = flipped.get(`${i},${j}`) === 1;
            const eL = errs.some((q) => q.k === "L" && q.i === i && q.j === j);
            const eR = errs.some((q) => q.k === "R" && q.i === i && q.j === j);
            return (
              <g key={n}>
                {/* Z check */}
                <rect
                  x={x + 6}
                  y={y - 20}
                  width="14"
                  height="14"
                  rx="3"
                  transform={`rotate(45 ${x + 13} ${y - 13})`}
                  fill={lit ? ICE : "#1a1d24"}
                  stroke={ICE}
                  strokeOpacity={lit ? 1 : 0.3}
                  style={lit ? { filter: "drop-shadow(0 0 6px #8FB3FF)" } : undefined}
                />
                {/* L and R data qubits */}
                <circle
                  cx={x - 13}
                  cy={y - 11}
                  r="8"
                  fill={eL ? GOLD : "#0f1116"}
                  stroke={eL ? GOLD : "#C9DAFE"}
                  strokeOpacity={eL ? 1 : 0.45}
                  className="cursor-pointer"
                  onClick={() => toggle({ k: "L", i, j })}
                />
                <circle
                  cx={x + 13}
                  cy={y + 11}
                  r="8"
                  fill={eR ? GOLD : "#0f1116"}
                  stroke={eR ? GOLD : "#C9DAFE"}
                  strokeOpacity={eR ? 1 : 0.3}
                  strokeDasharray="2 2"
                  className="cursor-pointer"
                  onClick={() => toggle({ k: "R", i, j })}
                />
              </g>
            );
          })}
        </svg>
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-x-6 gap-y-2 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-dust">
        <span>
          <span className="text-blue-soft">○</span> data qubit (L) · <span className="text-blue-soft">◌</span> data qubit (R)
        </span>
        <span>
          <span className="text-blue">◆</span> check
        </span>
        <span>
          <span className="text-gold">●</span> error
        </span>
        <span className="text-bone">{nFlip} checks flipped = the syndrome</span>
      </div>
      <p className="mt-4 text-[12.5px] leading-relaxed text-dust">
        Simplified: only X errors and Z checks of one round are drawn. In the real problem, noise in every gate and measurement over many rounds turns this
        into a graph of about 930 × 8,784; the early check behind ORBIT found that this whole graph is still one set of patterns repeated under the same
        shifts.
      </p>
    </div>
  );
}

/* ----------------------------------------------------------- 03 · gap */

const PTS = [
  { k: "IBM · fully parallel, 1 FPGA", luts: 2.1e6, ns: 40, c: ICE2, d: "Relay-BP on one AMD XCVU19P: fast, but 2.1M LUTs and 58 W. IBM lists resource reduction as future work.", src: "IBM, Oct 2025" },
  { k: "GARI · 24 cores on 8 FPGAs", luts: 3.1e6, ns: 596, c: ICE2, d: "A serial, memory-based design with a general crossbar. Real time needs 24 cores spread over 8 FPGAs.", src: "Báscones et al., May 2026" },
  { k: "GARI · one core", luts: 1.22e5, ns: 1200, c: "#8d8a83", d: "Small, but about 1.2 µs per round: too slow alone.", src: "Báscones et al., May 2026" },
];

function Gap() {
  const [sel, setSel] = useState(0);
  const W = 760;
  const H = 360;
  const p = { l: 70, r: 20, t: 20, b: 46 };
  const lx = (v: number) => p.l + ((Math.log10(v) - Math.log10(5e4)) / (Math.log10(5e6) - Math.log10(5e4))) * (W - p.l - p.r);
  const ly = (ns: number) => p.t + ((Math.log10(3000) - Math.log10(ns)) / (Math.log10(3000) - Math.log10(20))) * (H - p.t - p.b);
  const R = (v: number) => Math.round(v * 10) / 10;
  const s = PTS[sel];

  return (
    <div className={CARD}>
      <CardHead n="03" kicker="The gap" title="Fast and huge, or small and slow. Nothing in between." />
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        Both published decoders for the gross code that meet 1 µs per round use over 2 million LUTs. The lower-left box, small enough for one mid-range FPGA
        and fast enough for real time, is empty. That box is ORBIT&apos;s target. Click a point.
      </p>
      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
          <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="img" aria-label="Decoding time per round against FPGA LUTs">
            <motion.rect
              x={R(lx(5e4))}
              y={R(ly(1000))}
              width={R(lx(2.3e5) - lx(5e4))}
              height={R(ly(20) - ly(1000))}
              fill={GOLD}
              fillOpacity="0.08"
              stroke={GOLD}
              strokeDasharray="5 5"
              initial={{ opacity: 0.4 }}
              animate={{ opacity: [0.5, 1, 0.5] }}
              transition={{ duration: 3, repeat: Infinity }}
            />
            <text x={R(lx(5e4)) + 10} y={R(ly(20)) - 28} fontSize="12" fill={GOLD}>
              ORBIT target zone
            </text>
            <text x={R(lx(5e4)) + 10} y={R(ly(20)) - 12} fontSize="10.5" fill="#b9b6ae">
              fits a ZCU104 · ≤ 1 µs per round
            </text>
            {[5e4, 1e5, 1e6, 5e6].map((v) => (
              <g key={v}>
                <line x1={R(lx(v))} x2={R(lx(v))} y1={p.t} y2={H - p.b} stroke="#fff" strokeOpacity="0.05" />
                <text x={R(lx(v))} y={H - p.b + 18} textAnchor="middle" fontSize="10.5" fill="#8d8a83">
                  {v >= 1e6 ? `${v / 1e6}M` : `${v / 1e3}K`}
                </text>
              </g>
            ))}
            {[20, 100, 1000].map((v) => (
              <g key={v}>
                <line x1={p.l} x2={W - p.r} y1={R(ly(v))} y2={R(ly(v))} stroke="#fff" strokeOpacity={v === 1000 ? 0.25 : 0.05} strokeDasharray={v === 1000 ? "4 4" : undefined} />
                <text x={p.l - 8} y={R(ly(v)) + 4} textAnchor="end" fontSize="10.5" fill="#8d8a83">
                  {v >= 1000 ? "1 µs" : `${v} ns`}
                </text>
              </g>
            ))}
            <text x={W - p.r} y={R(ly(1000)) - 6} textAnchor="end" fontSize="10.5" fill="#b9b6ae">
              real-time budget · 1 µs per round
            </text>
            <line x1={R(lx(2.3e5))} x2={R(lx(2.3e5))} y1={p.t} y2={H - p.b} stroke={GOLD} strokeOpacity="0.4" />
            <text x={R(lx(2.3e5)) + 5} y={H - p.b - 6} fontSize="10" fill={GOLD}>
              ZCU104 · 230K LUTs
            </text>
            <text x={(W + p.l) / 2} y={H - 6} textAnchor="middle" fontSize="10.5" fill="#8d8a83">
              FPGA LUTs used (all FPGAs together) · log scale
            </text>
            <text x={16} y={H / 2} fontSize="10.5" fill="#8d8a83" transform={`rotate(-90 16 ${H / 2})`} textAnchor="middle">
              decoding time per round · log
            </text>
            {PTS.map((pt, i) => (
              <g key={pt.k} onClick={() => setSel(i)} className="cursor-pointer">
                <circle cx={R(lx(pt.luts))} cy={R(ly(pt.ns))} r={sel === i ? 11 : 8} fill={pt.c} fillOpacity={sel === i ? 0.95 : 0.6} />
                <text x={R(lx(pt.luts)) - 14} y={R(ly(pt.ns)) - 14} textAnchor="end" fontSize="11" fill="#F4F3EF">
                  {pt.k}
                </text>
              </g>
            ))}
          </svg>
        </div>
        <div className="flex flex-col gap-4">
          <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">{s.src}</p>
            <p className="font-display mt-2 text-[22px] leading-tight text-bone">{s.k}</p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-sand">{s.d}</p>
            <div className="mt-4 grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-white/[0.07] bg-white/[0.06]">
              <div className="bg-[#07080c]/95 px-4 py-3">
                <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">LUTs</p>
                <p className="mt-1 font-display text-[20px] text-bone">{s.luts >= 1e6 ? `${s.luts / 1e6}M` : `${s.luts / 1e3}K`}</p>
              </div>
              <div className="bg-[#07080c]/95 px-4 py-3">
                <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">Per round</p>
                <p className="mt-1 font-display text-[20px] text-bone">{s.ns >= 1000 ? `${s.ns / 1000} µs` : `${s.ns} ns`}</p>
              </div>
            </div>
          </div>
          <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-6 text-[13px] leading-relaxed text-sand">
            Also off this chart: fully parallel BP+OSD stops at distance 12 because of area, and GPU decoders take 23–44 µs per decode. No ASIC exists for
            any Relay-BP decoder.
          </div>
          <div className="flex flex-wrap gap-2">
            <Tag>gross code · p = 10⁻³</Tag>
            <Tag color={GOLD}>published designs only</Tag>
          </div>
        </div>
      </div>
    </div>
  );
}

/* -------------------------------------------------------- 04 · idea */

type Way = "parallel" | "serial" | "folded";

const IDEA_LINES = (() => {
  let s = 3;
  const r = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: 160 }, () => [r(), r()] as const);
})();

function Idea() {
  const [way, setWay] = useState<Way>("folded");
  const [t, setT] = useState(0);
  const ref = useFrameLoop((dt) => setT((v) => v + dt));
  const rot = Math.floor(t * 1.5) % 12;
  const W = 760;
  const H = 260;

  const lines = IDEA_LINES;

  return (
    <div className={CARD} ref={ref}>
      <CardHead n="04" kicker="The idea · concept" title="Store the pattern once, then rotate it">
        <Pills
          id="orbit-way"
          value={way}
          onChange={setWay}
          items={[
            { k: "parallel", label: "Fully parallel" },
            { k: "serial", label: "Serial + crossbar" },
            { k: "folded", label: "Folded (ORBIT)" },
          ]}
        />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        {way === "parallel"
          ? "IBM's approach: one hardware unit for every node of the decoding graph, all wired together. Every wire is built in silicon, so it is fast, and enormous."
          : way === "serial"
            ? "GARI's approach: a few memory-based units and a general crossbar that can connect anything to anything. Small per core, but the crossbar is costly and one core is too slow."
            : "ORBIT's idea: because the graph is one pattern repeated under shifts, keep the pattern once and reach every copy with a small cyclic shifter, the trick 5G and Wi-Fi LDPC decoders have used for over a decade. Concept only: the real architecture will be shown when the work is done."}
      </p>

      <div className="mt-8 overflow-x-auto rounded-[20px] border border-white/[0.07] bg-black/30 p-3">
        <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[640px] w-full" role="img" aria-label="Three ways to build a decoder">
          {way === "parallel" && (
            <g>
              {Array.from({ length: 24 }, (_, i) => (
                <rect key={`a${i}`} x={40 + i * 28} y={30} width="18" height="18" rx="4" fill={ICE} fillOpacity="0.5" />
              ))}
              {Array.from({ length: 24 }, (_, i) => (
                <rect key={`b${i}`} x={40 + i * 28} y={210} width="18" height="18" rx="4" fill={ICE2} fillOpacity="0.35" />
              ))}
              {lines.map(([a, b], i) => (
                <line key={i} x1={Math.round(49 + Math.floor(a * 24) * 28)} y1={48} x2={Math.round(49 + Math.floor(b * 24) * 28)} y2={210} stroke="#C9DAFE" strokeOpacity="0.18" />
              ))}
              <text x={W / 2} y={135} textAnchor="middle" fontSize="13" fill="#F4F3EF">
                every unit and every wire, built in hardware
              </text>
            </g>
          )}
          {way === "serial" && (
            <g>
              <rect x="60" y="80" width="140" height="100" rx="16" fill={ICE} fillOpacity="0.1" stroke={ICE} strokeOpacity="0.6" />
              <text x="130" y="136" textAnchor="middle" fontSize="12" fill="#F4F3EF">
                memory
              </text>
              {Array.from({ length: 10 }, (_, i) => (
                <g key={i}>
                  <line x1="260" x2="500" y1={70 + i * 13} y2={70 + i * 13} stroke="#C9DAFE" strokeOpacity="0.2" />
                  <line x1={270 + i * 24} x2={270 + i * 24} y1="60" y2="200" stroke="#C9DAFE" strokeOpacity="0.2" />
                </g>
              ))}
              <circle cx={Math.round(270 + ((t * 60) % 216))} cy={Math.round(70 + ((t * 40) % 117))} r="5" fill={GOLD} />
              <text x="380" y="230" textAnchor="middle" fontSize="12" fill="#F4F3EF">
                general crossbar: anything to anything
              </text>
              <rect x="560" y="80" width="140" height="100" rx="16" fill={ICE2} fillOpacity="0.08" stroke={ICE2} strokeOpacity="0.5" />
              <text x="630" y="136" textAnchor="middle" fontSize="12" fill="#F4F3EF">
                one core
              </text>
              <path d="M200 130 H260 M500 130 H560" stroke="#C9DAFE" strokeOpacity="0.5" />
            </g>
          )}
          {way === "folded" && (
            <g>
              <rect x="40" y="80" width="150" height="100" rx="16" fill={GOLD} fillOpacity="0.08" stroke={GOLD} strokeOpacity="0.6" />
              <text x="115" y="125" textAnchor="middle" fontSize="12" fill="#F4F3EF">
                the pattern
              </text>
              <text x="115" y="145" textAnchor="middle" fontSize="10.5" fill="#b9b6ae">
                stored once
              </text>
              {/* rotating ring = cyclic shifter */}
              <g transform="translate(380 130)">
                <circle r="78" fill="none" stroke="#C9DAFE" strokeOpacity="0.2" />
                {Array.from({ length: 12 }, (_, i) => {
                  const a = ((i - rot) / 12) * Math.PI * 2 - Math.PI / 2;
                  return (
                    <circle
                      key={i}
                      cx={Math.round(Math.cos(a) * 78 * 10) / 10}
                      cy={Math.round(Math.sin(a) * 78 * 10) / 10}
                      r={i === 0 ? 10 : 6}
                      fill={i === 0 ? GOLD : ICE}
                      fillOpacity={i === 0 ? 1 : 0.5}
                    />
                  );
                })}
                <text y="4" textAnchor="middle" fontSize="12" fill="#F4F3EF">
                  cyclic shifter
                </text>
                <text y="22" textAnchor="middle" fontSize="10.5" fill={ICE2}>
                  shift {rot}
                </text>
              </g>
              <rect x="570" y="80" width="150" height="100" rx="16" fill={ICE} fillOpacity="0.08" stroke={ICE} strokeOpacity="0.6" />
              <text x="645" y="125" textAnchor="middle" fontSize="12" fill="#F4F3EF">
                every copy
              </text>
              <text x="645" y="145" textAnchor="middle" fontSize="10.5" fill="#b9b6ae">
                reached by rotating
              </text>
              <path d="M190 130 H300 M460 130 H570" stroke="#C9DAFE" strokeOpacity="0.5" />
            </g>
          )}
        </svg>
      </div>
      <div className="mt-5 grid gap-px overflow-hidden rounded-[18px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-3">
        {[
          ["Fully parallel", "fast · huge", way === "parallel"],
          ["Serial + crossbar", "small · too slow alone", way === "serial"],
          ["Folded (target)", "small enough · fast enough", way === "folded"],
        ].map(([k, v, on]) => (
          <div key={k as string} className="bg-[#07080c]/95 px-6 py-5" style={{ opacity: on ? 1 : 0.5 }}>
            <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.16em] text-dust">{k as string}</p>
            <p className="font-display mt-2 text-[20px] leading-tight text-bone">{v as string}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* --------------------------------------------------------- 05 · plan */

const MILESTONES = [
  { d: "2026-11-02", k: "Research gap and plan written" },
  { d: "2026-11-30", k: "Decoding graphs reproduced; Relay-BP matches a published point" },
  { d: "2026-12-31", k: "Bit-true model matches floating-point Relay-BP" },
  { d: "2027-01-31", k: "Decoding schedule checked; one design point chosen" },
  { d: "2027-02-28", k: "RTL matches the model bit for bit" },
  { d: "2027-03-15", k: "Real latency numbers on the ZCU104" },
  { d: "2027-04-15", k: "ASIC reports, scaling and comparison final" },
  { d: "2027-04-30", k: "IEEE QCE 2027 submission (expected deadline)" },
];
const TODAY = "2026-12-20";

function Plan() {
  const t0 = Date.parse(MILESTONES[0].d);
  const t1 = Date.parse(MILESTONES[MILESTONES.length - 1].d);
  const x = (d: string) => ((Date.parse(d) - t0) / (t1 - t0)) * 100;
  return (
    <div className={CARD}>
      <CardHead n="05" kicker="The plan" title="About six months, gate by gate">
        <Tag color={GOLD}>planned dates</Tag>
      </CardHead>
      <div className="relative mt-12 hidden h-24 md:block">
        <div className="absolute left-0 right-0 top-6 h-px bg-white/10" />
        <motion.div
          className="absolute left-0 top-6 h-px bg-gold"
          initial={{ width: 0 }}
          whileInView={{ width: `${x(TODAY)}%` }}
          viewport={{ once: true }}
          transition={{ duration: 1.2 }}
        />
        <div className="absolute top-0 -translate-x-1/2 text-center" style={{ left: `${x(TODAY)}%` }}>
          <span className="font-mono-tech text-[9.5px] uppercase tracking-[0.16em] text-gold">today</span>
          <span className="mx-auto mt-1 block h-3 w-3 rounded-full bg-gold" />
        </div>
        {MILESTONES.map((m) => (
          <span key={m.d} className="absolute top-[21px] h-2.5 w-2.5 -translate-x-1/2 rounded-full border border-blue bg-[#090a0e]" style={{ left: `${x(m.d)}%` }} />
        ))}
      </div>
      <ol className="mt-2 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {MILESTONES.map((m, i) => (
          <li key={m.d} className="rounded-[18px] border border-white/[0.07] bg-black/30 px-5 py-4">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-blue">
              {String(i + 1).padStart(2, "0")} · {new Date(m.d).toLocaleDateString("en-GB", { day: "numeric", month: "short", year: "numeric" })}
            </p>
            <p className="mt-2 text-[13.5px] leading-snug text-sand">{m.k}</p>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[12.5px] text-dust">Built with the same tools as CoMPASS: Vivado on a ZCU104, then Genus and Innovus with GPDK045.</p>
    </div>
  );
}

/* ------------------------------------------------------ 06 · coming */

const COMING = [
  { k: "Theory", d: "The code's symmetry, why the decoding graph folds, and what it means for belief propagation." },
  { k: "Algorithm", d: "How the decoder runs round by round, and how it is checked against the floating-point reference." },
  { k: "Architecture", d: "The hardware itself: blocks, data paths, memories and the design choices behind them." },
  { k: "Results", d: "Accuracy, latency, FPGA resources, ASIC area and power, and the comparison with IBM and GARI." },
];

const BASELINES = [
  "IBM · Real-time decoding of the gross code memory with FPGAs (2025)",
  "Müller et al. · Improved belief propagation is sufficient for real-time decoding (Relay-BP, IBM, 2025)",
  "Báscones, Maan, Savin, Garcia-Herrero · A scalable FPGA architecture for real-time decoding of qLDPC codes using GARI (2026)",
  "Báscones, Garcia-Herrero, Valls · FPGA and ASIC design space of BP and OSD decoders (EPJ QT, 2025)",
  "Valls et al. · Syndrome-based min-sum vs OSD-0 decoders on FPGA (IEEE Access, 2021)",
];

/** Visual section for the Mk X ORBIT mission page (work in progress). */
export function OrbitVisuals() {
  return (
    <section className="py-10">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="label">03 · Engineering · work in progress</p>
          <h2 className="font-display mt-4 text-[34px] leading-none text-bone sm:text-[52px]">The idea behind ORBIT</h2>
        </div>
        <p className="max-w-[400px] text-[13.5px] leading-relaxed text-dust md:text-right">
          Why quantum computers need fast decoders, the code it targets, the gap in today&apos;s hardware and the idea that fills it, as live animations.
        </p>
      </div>
      <div className="space-y-4">
        <WipBanner>
          This mission is being built right now. Below are animations of the idea and the problem it solves. The theory, the algorithm, the architecture and
          the results will be added here when the work is complete. Every number on this page is either from a published paper or a target, not an ORBIT
          result.
        </WipBanner>
        <Backlog />
        <Torus />
        <Gap />
        <Idea />
        <Plan />
        <Coming n="06" items={COMING} baselines={BASELINES} />
      </div>
    </section>
  );
}
