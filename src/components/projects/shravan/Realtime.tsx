"use client";

import React, { useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Bar, CARD, CardHead, Eq, GOLD, ICE, ICE2, Pills, Stat, Tag, WARN } from "../sajag/kit";

/*
 * 08 · Why Shravan works one sample at a time, and how that fits in the
 * 100 MHz core's budget. 09 · The fixed-point formats. Numbers are the
 * proposal's simulated or estimated values.
 */

const DMAX = 12;

export function Realtime() {
  const [how, setHow] = useState<"sample" | "frame">("sample");
  const reduce = useReducedMotion();
  const W = 900;
  const x = (ms: number) => Math.round(30 + (ms / DMAX) * (W - 60));

  // ISR timeline: three sample periods
  const TW = 900;
  const period = (TW - 40) / 3;
  const isr = period * 0.42;

  return (
    <div className={CARD}>
      <CardHead n="08" kicker="Real time · 16 kHz" title="One sample, the whole chain, 62.5 µs">
        <Pills
          id="shr-rt"
          value={how}
          onChange={setHow}
          items={[
            { k: "sample", label: "Per sample" },
            { k: "frame", label: "FFT frames" },
          ]}
        />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        People start to notice a hearing aid&apos;s delay at about 3–5 ms and dislike anything past 10 ms. Most digital aids work on FFT frames, but just
        collecting one 128-point frame at 16 kHz takes 8 ms. So Shravan never waits for a frame: a timer interrupt fires 16,000 times a second, reads one
        sample, runs the whole chain in integer maths and writes the result.
      </p>

      <div className="mt-8 rounded-[20px] border border-white/[0.07] bg-black/30 p-5">
        <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-dust">Delay from microphone to ear</p>
        <svg viewBox={`0 0 ${W} 150`} className="mt-3 w-full" role="img" aria-label="Delay compared with what listeners notice">
          <rect x={x(3)} y={20} width={x(5) - x(3)} height={70} fill={GOLD} fillOpacity="0.1" />
          <rect x={x(10)} y={20} width={x(DMAX) - x(10)} height={70} fill={WARN} fillOpacity="0.1" />
          <text x={x(4)} y={14} textAnchor="middle" fontSize="10.5" fill={GOLD}>
            noticeable 3–5 ms
          </text>
          <text x={x(11)} y={14} textAnchor="middle" fontSize="10.5" fill={WARN}>
            objectionable &gt;10 ms
          </text>
          <line x1={x(0)} x2={x(DMAX)} y1={90} y2={90} stroke="#fff" strokeOpacity="0.15" />
          {Array.from({ length: DMAX + 1 }, (_, i) => (
            <g key={i}>
              <line x1={x(i)} x2={x(i)} y1={90} y2={95} stroke="#fff" strokeOpacity="0.3" />
              <text x={x(i)} y={110} textAnchor="middle" fontSize="10.5" fill="#8d8a83">
                {i}
              </text>
            </g>
          ))}
          <text x={x(DMAX)} y={130} textAnchor="end" fontSize="10" fill="#8d8a83">
            ms
          </text>
          <motion.rect
            x={x(0)}
            y={36}
            height={18}
            rx={9}
            fill={how === "sample" ? ICE : "#8d8a83"}
            initial={false}
            animate={{ width: x(how === "sample" ? 2.3 : 8) - x(0) }}
            transition={{ duration: reduce ? 0 : 0.8, ease: [0.2, 0.7, 0.2, 1] }}
          />
          {how === "frame" && (
            <motion.rect
              x={x(8)}
              y={36}
              height={18}
              rx={9}
              fill="#8d8a83"
              fillOpacity="0.35"
              initial={{ width: 0 }}
              animate={{ width: x(10.5) - x(8) }}
              transition={{ duration: reduce ? 0 : 0.6, delay: 0.5 }}
            />
          )}
          <text x={how === "sample" ? x(2.3) + 10 : x(10.5) + 8} y={50} fontSize="11.5" fill={how === "sample" ? ICE2 : "#b9b6ae"}>
            {how === "sample" ? "Shravan · 2.3 ms worst case, 1.0 ms at 1 kHz (simulated)" : ""}
          </text>
          {how === "frame" && (
            <text x={x(0) + 10} y={74} fontSize="11" fill="#b9b6ae">
              one 128-point frame alone = 8 ms, before any processing or overlap
            </text>
          )}
          {how === "sample" && (
            <text x={x(0) + 10} y={74} fontSize="11" fill="#8d8a83">
              delay changes a little with frequency; nothing waits for a frame
            </text>
          )}
        </svg>
      </div>

      <div className="mt-5 rounded-[20px] border border-white/[0.07] bg-black/30 p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-dust">Inside the THEJAS32, three samples in a row</p>
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.14em] text-dust">GPIO toggled in the interrupt = how CPU load will be measured</p>
        </div>
        <svg viewBox={`0 0 ${TW} 190`} className="mt-3 w-full" role="img" aria-label="Interrupt timeline">
          {/* GPIO trace */}
          <path
            d={[0, 1, 2]
              .map((i) => {
                const a = Math.round(20 + i * period);
                const b = Math.round(a + isr);
                const c = Math.round(a + period);
                return `${i ? "L" : "M"}${a} 46 V18 H${b} V46 H${c}`;
              })
              .join(" ")}
            fill="none"
            stroke={GOLD}
            strokeWidth="1.6"
          />
          <text x={20} y={12} fontSize="9.5" fill={GOLD}>
            GPIO
          </text>
          {[0, 1, 2].map((i) => {
            const a = Math.round(20 + i * period);
            const tasks = ["buttons", "OLED", "battery", "UART levels", "flash profile", "volume pot"];
            return (
              <g key={i}>
                <rect x={a} y={64} width={Math.round(isr)} height={56} rx="10" fill={ICE} fillOpacity="0.16" stroke={ICE} strokeOpacity="0.6" />
                <text x={a + 12} y={86} fontSize="11.5" fill="#F4F3EF">
                  ISR · sample {i + 1}
                </text>
                <text x={a + 12} y={104} fontSize="10" fill={ICE2}>
                  ADC → chain → DAC
                </text>
                <rect x={Math.round(a + isr + 4)} y={64} width={Math.round(period - isr - 8)} height={56} rx="10" fill="#fff" fillOpacity="0.03" stroke="#fff" strokeOpacity="0.1" />
                <text x={Math.round(a + isr + 16)} y={86} fontSize="11" fill="#b9b6ae">
                  main loop
                </text>
                <text x={Math.round(a + isr + 16)} y={104} fontSize="10" fill="#8d8a83">
                  {tasks[i * 2]} · {tasks[i * 2 + 1]}
                </text>
                <line x1={a} x2={a} y1={130} y2={140} stroke="#fff" strokeOpacity="0.35" />
                <text x={a} y={156} fontSize="10" fill="#8d8a83" textAnchor="middle">
                  {Math.round(i * 62.5 * 10) / 10} µs
                </text>
              </g>
            );
          })}
          <line x1={Math.round(20 + 3 * period)} x2={Math.round(20 + 3 * period)} y1={130} y2={140} stroke="#fff" strokeOpacity="0.35" />
          <text x={Math.round(20 + 3 * period)} y={156} fontSize="10" fill="#8d8a83" textAnchor="end">
            187.5 µs
          </text>
          <text x={20} y={182} fontSize="10" fill="#8d8a83">
            ≈2,600 of 6,250 cycles per sample (≈42 %) · estimated
          </text>
          {!reduce && (
            <motion.line
              y1={10}
              y2={126}
              stroke="#F4F3EF"
              strokeOpacity="0.6"
              initial={{ x1: 20, x2: 20 }}
              animate={{ x1: [20, Math.round(20 + 3 * period)], x2: [20, Math.round(20 + 3 * period)] }}
              transition={{ duration: 6, repeat: Infinity, ease: "linear" }}
            />
          )}
        </svg>
      </div>

      <div className="mt-5 grid gap-px overflow-hidden rounded-[18px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-4">
        <Stat v="6,250" k="cycles available per sample" s="100 MHz ÷ 16 kHz" />
        <Stat v="≈2,600" k="cycles the chain needs" color={ICE} s="estimate · ≈42 % load" />
        <Stat v="317" k="multiply-accumulates per sample" s="estimate" />
        <Stat v="< 8 KB" k="of SRAM for everything" color={GOLD} s="estimate" />
      </div>
      <div className="mt-5 space-y-4">
        <Bar label="CPU load in the interrupt" value={42} sub="estimated" color={ICE} />
        <Bar label="Delay used of the 3 ms noticeable limit" value={77} sub="2.3 of 3 ms, simulated" color={GOLD} />
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Tag>1 timer interrupt @ 16 kHz</Tag>
        <Tag>SPI ADC in · SPI DAC out (second port)</Tag>
        <Tag color={ICE2}>no FPU · no DSP instructions</Tag>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ fixed point */

const FORMATS = [
  { k: "Q1.15", bits: 16, int: 0, use: "audio samples", note: "matches the 12-bit converters with headroom" },
  { k: "Q1.31", bits: 32, int: 0, use: "filter states", note: "biquad memories keep 31 fraction bits" },
  { k: "Q2.30", bits: 32, int: 1, use: "coefficients", note: "biquad coefficients can reach ±2" },
  { k: "64-bit", bits: 64, int: 0, use: "sums", note: "products accumulate without overflow" },
];

function Strip({ bits, int, active }: { bits: number; int: number; active: boolean }) {
  return (
    <div className="flex h-5 w-full gap-[2px]">
      {Array.from({ length: bits }, (_, i) => (
        <span
          key={i}
          className="flex-1 rounded-[2px] transition-opacity"
          style={{
            background: i === 0 ? GOLD : i <= int ? ICE2 : ICE,
            opacity: active ? (i === 0 ? 0.95 : i <= int ? 0.8 : 0.5 - (i / bits) * 0.3) : 0.2,
          }}
        />
      ))}
    </div>
  );
}

export function FixedPoint() {
  const [fmt, setFmt] = useState(2);
  const [val, setVal] = useState(-1.8478);
  const f = FORMATS[fmt];
  const frac = f.bits - 1 - f.int;
  const range = f.int ? 2 : 1;
  const v = Math.max(-range, Math.min(range - Math.pow(2, -frac), val));
  const q = f.bits === 64 ? null : Math.round(v * Math.pow(2, frac));
  const back = q === null ? v : q / Math.pow(2, frac);
  const err = Math.abs(back - v);
  const hex =
    q === null
      ? "—"
      : "0x" +
        ((q < 0 ? Math.pow(2, f.bits) + q : q) >>> 0)
          .toString(16)
          .toUpperCase()
          .padStart(f.bits / 4, "0");

  return (
    <div className={CARD}>
      <CardHead n="09" kicker="Integer maths" title="A floating-point design, rebuilt in integers" />
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        The VEGA ET1031 is RV32IM: it has a hardware multiplier but no floating-point unit and no DSP instructions. So every number in the chain has a fixed
        format. The plan is for the firmware to match the MATLAB model bit for bit.
      </p>
      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="space-y-3 rounded-[20px] border border-white/[0.07] bg-black/30 p-5">
          {FORMATS.map((F, i) => (
            <button
              key={F.k}
              type="button"
              onClick={() => setFmt(i)}
              aria-pressed={fmt === i}
              className={`block w-full rounded-[14px] border px-4 py-3 text-left transition-colors ${fmt === i ? "border-blue/50 bg-blue/[0.06]" : "border-transparent hover:border-white/10"}`}
            >
              <div className="mb-2 flex items-baseline justify-between gap-3">
                <span className="font-mono-tech text-[12px] text-bone">
                  {F.k} <span className="text-dust">· {F.bits} bits</span>
                </span>
                <span className="text-[12.5px] text-sand">{F.use}</span>
              </div>
              <Strip bits={F.bits} int={F.int} active={fmt === i} />
            </button>
          ))}
          <p className="flex flex-wrap gap-x-5 px-1 pt-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">
            <span>
              <span className="text-gold">■</span> sign
            </span>
            <span>
              <span className="text-blue-soft">■</span> integer
            </span>
            <span>
              <span className="text-blue">■</span> fraction
            </span>
          </p>
        </div>
        <div className="space-y-5 rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
          <p className="font-display text-[22px] leading-tight text-bone">
            {f.k} · <span className="text-sand">{f.note}</span>
          </p>
          {f.bits !== 64 ? (
            <>
              <label className="block">
                <span className="flex justify-between font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">
                  <span>Value to store</span>
                  <span className="text-bone">{v.toFixed(6)}</span>
                </span>
                <input
                  type="range"
                  min={-1.999}
                  max={1.999}
                  step={0.0001}
                  value={val}
                  onChange={(e) => setVal(+e.target.value)}
                  className="lux-input mt-3 w-full accent-[#8FB3FF]"
                />
              </label>
              <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-white/[0.07] bg-white/[0.06]">
                {[
                  ["Stored as", hex],
                  ["Integer", q === null ? "—" : String(q)],
                  ["Reads back", back.toFixed(9)],
                  ["Rounding error", err === 0 ? "0" : err.toExponential(1)],
                ].map(([k, s]) => (
                  <div key={k} className="bg-[#07080c]/95 px-4 py-3">
                    <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">{k}</p>
                    <p className="mt-1 break-all font-mono-tech text-[13px] text-bone">{s}</p>
                  </div>
                ))}
              </div>
              {Math.abs(val) >= range && <p className="text-[12.5px] text-gold">This value is outside {f.k}&apos;s range, so it saturates.</p>}
            </>
          ) : (
            <p className="text-[13.5px] leading-relaxed text-sand">
              A Q1.15 sample times a Q2.30 coefficient is a 47-bit product. RV32IM gets the full product from a MUL and MULH pair, and the sums are kept in 64 bits
              so a whole biquad accumulates without overflow before it is rounded back down.
            </p>
          )}
        </div>
      </div>
      <div className="mt-5 space-y-4">
        <Bar label="Rounding noise below the signal, maths only" value={112} max={120} unit=" dB" sub="simulated" color={ICE} />
        <Bar label="With the 16-bit output" value={72} max={120} unit=" dB" sub="simulated" color={ICE2} />
        <Bar label="What the 12-bit converters allow anyway" value={74} max={120} unit=" dB" sub="for comparison" color={GOLD} />
      </div>
      <Eq>y = (b₀·x + b₁·x₁ + b₂·x₂ − a₁·y₁ − a₂·y₂) ≫ 30 · samples Q1.15 · states Q1.31 · coefficients Q2.30 · 64-bit sums</Eq>
    </div>
  );
}
