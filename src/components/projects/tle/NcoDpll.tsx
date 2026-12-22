"use client";

import React, { useMemo, useState } from "react";
import { CARD, CardHead, GOLD, ICE, ICE2, MONO } from "../sajag/kit";
import { dpllRun, ncoActual, ncoInc } from "./sim";

/*
 * 06 · NCO and soft sync. Rate maths from docs/isa.md section 2; the DPLL rule
 * (phase error from the top 8 phase bits, corrected by clamp(e, ±SJW) when
 * |e| <= window) from section 6. The bit pattern and the sender's clock error are
 * illustrative.
 */

const BITS = (() => {
  // 48 NRZ bits: "TLE" in ASCII with CAN-style stuffing so edges keep coming
  const raw: number[] = [];
  for (const c of "TLE1") for (let i = 7; i >= 0; i--) raw.push((c.charCodeAt(0) >> i) & 1);
  const out: number[] = [0];
  let run = 1;
  for (const b of raw) {
    if (b === out[out.length - 1]) run++;
    else run = 1;
    out.push(b);
    if (run === 5) {
      out.push(1 - b);
      run = 1;
    }
  }
  return out.slice(0, 44);
})();

const PRESETS = [
  { k: "115200 baud", f: 115200 },
  { k: "1 Mbit/s CAN", f: 1_000_000 },
  { k: "1.5 Mbit/s USB LS", f: 1_500_000 },
  { k: "38 kHz IR ×2", f: 76_000 },
  { k: "WS2812 slots", f: 2_400_000 },
];

function Slider({ label, value, min, max, step, onChange, fmt }: { label: string; value: number; min: number; max: number; step: number; onChange: (v: number) => void; fmt: (v: number) => string }) {
  return (
    <label className="block">
      <span className="flex items-baseline justify-between text-[12.5px]" style={MONO}>
        <span className="text-dust">{label}</span>
        <span className="text-bone">{fmt(value)}</span>
      </span>
      <input type="range" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} className="lux-input mt-2 w-full accent-[#E3B062]" />
    </label>
  );
}

export function NcoDpll() {
  const [err, setErr] = useState(2.2);
  const [soft, setSoft] = useState(true);
  const [sjw, setSjw] = useState(32);
  const [win, setWin] = useState(127);
  const [preset, setPreset] = useState(1);

  const run = useMemo(() => dpllRun(BITS, err, soft, sjw, win), [err, soft, sjw, win]);
  const bad = run.samples.filter((s) => !s.ok).length;

  const f = PRESETS[preset].f;
  const inc = ncoInc(f);
  const act = ncoActual(inc);

  const W = 960;
  const n = BITS.length;
  const bx = (t: number) => 20 + (t / n) * (W - 40);

  return (
    <div className={CARD}>
      <CardHead n="06" kicker="Algorithm · NCO and DPLL" title="Any bit rate from one clock, and a receiver that follows the sender" />

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <div className="rounded-[18px] border border-white/[0.08] bg-black/30 p-6">
          <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.22em] text-gold">The rate</p>
          <p className="mt-3 text-[14px] leading-relaxed text-sand">
            Each lane adds a 24-bit increment to its phase every clock. A wrap is a bit boundary (<span style={MONO}>@b</span>); crossing the sample point is{" "}
            <span style={MONO}>@s</span>; half way is <span style={MONO}>@m</span>. Pick a rate:
          </p>
          <div className="mt-4 flex flex-wrap gap-2">
            {PRESETS.map((p, i) => (
              <button
                key={p.k}
                type="button"
                onClick={() => setPreset(i)}
                className={`rounded-full border px-3 py-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.12em] ${i === preset ? "border-gold/60 bg-gold/10 text-gold" : "border-white/10 text-sand"}`}
              >
                {p.k}
              </button>
            ))}
          </div>
          <div className="mt-5 rounded-[14px] border border-white/[0.07] bg-black/40 px-4 py-3 text-[12.5px] leading-relaxed text-blue-soft" style={MONO}>
            inc = round({f.toLocaleString()} / 60,000,000 · 2²⁴) = {inc.toLocaleString()}
            <br />
            actual = {act.toFixed(2)} Hz · error {(((act - f) / f) * 1e6).toFixed(1)} ppm
            <br />
            step size = 60 MHz / 2²⁴ ≈ 3.58 Hz
          </div>
          <p className="mt-4 text-[12.5px] leading-relaxed text-dust">Edges still land on whole clocks (16.7 ns), but the average rate is exact to a few ppm, so long frames do not drift.</p>
        </div>

        <div className="rounded-[18px] border border-white/[0.08] bg-black/30 p-6">
          <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.22em] text-gold">Soft sync</p>
          <p className="mt-3 text-[14px] leading-relaxed text-sand">
            A receiver lane samples a 1 Mbit/s stream whose sender runs fast or slow. On every edge of the sync tap it measures where its own phase is (the error{" "}
            <span style={MONO}>e</span>, in 1/256 of a bit) and pulls itself back by at most SJW, if the edge is inside the window: CAN&apos;s resynchronisation.
          </p>
          <div className="mt-5 grid gap-4 sm:grid-cols-2">
            <Slider label="sender clock error" value={err} min={-4} max={4} step={0.1} onChange={setErr} fmt={(v) => `${v > 0 ? "+" : ""}${v.toFixed(1)} %`} />
            <Slider label="SJW (1/256 bit)" value={sjw} min={2} max={64} step={1} onChange={setSjw} fmt={(v) => String(v)} />
            <Slider label="window (1/256 bit)" value={win} min={8} max={127} step={1} onChange={setWin} fmt={(v) => String(v)} />
            <div className="flex items-end">
              <button
                type="button"
                onClick={() => setSoft((s) => !s)}
                aria-pressed={soft}
                className={`flex w-full items-center gap-3 rounded-[14px] border px-4 py-2.5 text-left ${soft ? "border-white/15 bg-white/[0.04]" : "border-white/[0.06]"}`}
              >
                <span className={`grid h-5 w-9 shrink-0 rounded-full p-0.5 transition-colors ${soft ? "bg-gold/80" : "bg-white/10"}`}>
                  <span className={`h-4 w-4 rounded-full bg-bone transition-transform ${soft ? "translate-x-4" : ""}`} />
                </span>
                <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-bone">sync soft</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      <div className="mt-6 overflow-x-auto rounded-[18px] border border-white/[0.08] bg-[#05060a] p-4">
        <svg viewBox={`0 0 ${W} 250`} className="min-w-[640px] w-full" aria-label="Received bits and where the receiver samples them">
          {BITS.map((b, i) => (
            <rect key={i} x={bx(i)} y={20} width={bx(1) - bx(0)} height={70} fill={i % 2 ? "rgba(255,255,255,0.025)" : "transparent"} />
          ))}
          <polyline
            fill="none"
            stroke={ICE2}
            strokeWidth={2}
            points={BITS.map((b, i) => `${bx(i)},${b ? 30 : 80} ${bx(i + 1)},${b ? 30 : 80}`).join(" ")}
          />
          {run.samples.map((s, i) => (
            <g key={i}>
              <line x1={bx(s.t)} x2={bx(s.t)} y1={22} y2={88} stroke={s.ok ? ICE : GOLD} strokeOpacity={0.55} />
              {s.ok ? <circle cx={bx(s.t)} cy={BITS[Math.min(i, n - 1)] ? 30 : 80} r={3.5} fill={ICE} /> : <text x={bx(s.t)} y={18} textAnchor="middle" fill={GOLD} fontSize={12} style={MONO}>✕</text>}
            </g>
          ))}
          {/* sample position inside its bit */}
          <text x={20} y={118} fill="#7d8494" fontSize={10} style={MONO}>
            where each sample lands inside its own bit (target 75 %)
          </text>
          <rect x={20} y={128} width={W - 40} height={100} fill="rgba(255,255,255,0.02)" rx={8} />
          <line x1={20} x2={W - 20} y1={128 + 100 * 0.25} y2={128 + 100 * 0.25} stroke={GOLD} strokeDasharray="4 5" strokeOpacity={0.6} />
          {run.samples.map((s, i) => {
            const p = Math.max(-0.2, Math.min(1.2, s.pos));
            return <circle key={i} cx={bx(i + 0.5)} cy={128 + 100 * (1 - Math.max(0, Math.min(1, p)))} r={3.6} fill={s.ok ? ICE : GOLD} />;
          })}
          <text x={W - 24} y={128 + 100 * 0.25 - 6} textAnchor="end" fill={GOLD} fontSize={10} style={MONO}>
            sample point
          </text>
          <text x={W - 24} y={244} textAnchor="end" fill="#7d8494" fontSize={10} style={MONO}>
            bit 0 → {n - 1}
          </text>
        </svg>
        <p className="mt-3 text-[13px]" style={MONO}>
          <span className={bad ? "text-gold" : "text-blue-soft"}>
            {bad ? `${bad} of ${run.samples.length} samples landed in the wrong bit` : `all ${run.samples.length} samples inside their own bit`}
          </span>
          <span className="ml-3 text-dust">· illustrative stream and clock error</span>
        </p>
      </div>
    </div>
  );
}
