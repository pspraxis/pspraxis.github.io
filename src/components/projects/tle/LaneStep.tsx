"use client";

import React, { useRef, useState } from "react";
import { BONE, CARD, CardHead, GOLD, ICE, ICE2, MONO, Pills } from "../sajag/kit";
import { useFrameLoop } from "../air/useFrameLoop";
import { PROGS } from "./progs";
import { TWO24, UART_PROG, ncoActual, ncoInc, uartInit, uartStep, type LaneState } from "./sim";

/*
 * 05 · One lane, one clock at a time. The uart_tx example executed with the
 * timing rules of docs/isa.md section 2 (a TypeScript re-implementation for this
 * page; the repo's Python model is the reference).
 */

const BYTES = [
  { k: "A", v: 0x41 },
  { k: "J", v: 0x4a },
  { k: "0x55", v: 0x55 },
] as const;
const RATES = [
  { k: "3M", label: "3 Mbaud", f: 3_000_000 },
  { k: "1M5", label: "1.5 Mbaud", f: 1_500_000 },
] as const;
const SPEEDS = [
  { k: "slow", label: "12 clk/s", v: 12 },
  { k: "mid", label: "60 clk/s", v: 60 },
  { k: "fast", label: "400 clk/s", v: 400 },
] as const;

const HIST = 320;

export function LaneStep() {
  const [rate, setRate] = useState<(typeof RATES)[number]["k"]>("3M");
  const [speed, setSpeed] = useState<(typeof SPEEDS)[number]["k"]>("mid");
  const [run, setRun] = useState(true);
  const [st, setSt] = useState<LaneState>(() => uartInit([0x41]));
  const acc = useRef(0);
  const f = RATES.find((r) => r.k === rate)!.f;
  const inc = ncoInc(f);
  const cps = SPEEDS.find((s) => s.k === speed)!.v;

  const ref = useFrameLoop((dt) => {
    if (!run) return;
    acc.current += dt * cps;
    const n = Math.floor(acc.current);
    if (n <= 0) return;
    acc.current -= n;
    setSt((s) => {
      let x = s;
      for (let i = 0; i < n; i++) {
        x = uartStep(x, inc, HIST);
        if (x.fifo.length === 0 && x.pc === 1 && x.status.startsWith("stalls")) {
          // keep the line busy: queue the next byte after a short idle
          if (x.hist.length > 40 && x.hist.slice(-40).every((h) => h.pc === 1)) x = { ...x, fifo: [BYTES[(x.cyc >> 7) % BYTES.length].v] };
        }
      }
      return x;
    });
  });

  const words = PROGS.uart_tx.lines;
  const angle = (st.phase / TWO24) * 360;
  const W = 900;
  const H = 120;
  const dx = W / HIST;

  return (
    <div className={CARD} ref={ref}>
      <CardHead n="05" kicker="Algorithm · the lane timing model" title="Instructions wait for the bit clock, not for counted cycles">
        <Pills id="tle-rate" items={RATES.map((r) => ({ k: r.k, label: r.label }))} value={rate} onChange={(k) => setRate(k)} />
      </CardHead>
      <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-sand">
        Every clock a lane does four things in order: if its delay counter is running, count down and stop; else fetch the instruction, and if it carries a tick
        tag (<span style={MONO}>@b</span>, <span style={MONO}>@s</span>, <span style={MONO}>@m</span>) stall until the lane&apos;s NCO raises that tick; apply
        side-set as soon as it is armed; then execute. Below is the real <span style={MONO}>uart_tx</span> program, six instructions, sending bytes at{" "}
        {f / 1e6} Mbaud from a 60 MHz clock.
      </p>

      <div className="mt-8 grid gap-8 lg:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <div className="rounded-[18px] border border-white/[0.08] bg-black/40 p-4">
          {UART_PROG.map((ins, i) => {
            const on = st.pc === i;
            const stalled = on && st.status !== "executes";
            return (
              <div
                key={i}
                className={`grid grid-cols-[22px_44px_70px_minmax(0,1fr)] items-center gap-3 rounded-[10px] px-3 py-2 text-[12.5px] transition-colors ${on ? (stalled ? "bg-gold/[0.12]" : "bg-[#8FB3FF]/[0.14]") : ""}`}
                style={MONO}
              >
                <span className="text-dust">{i}</span>
                <span className="text-gold">{"label" in ins ? `${ins.label}:` : ""}</span>
                <span className="text-dust">{words[i]?.[2]}</span>
                <span className={on ? "text-bone" : "text-sand"}>
                  {ins.src}
                  {i === 1 && <span className="ml-2 text-dust">◂ .wrap_target</span>}
                  {i === 5 && <span className="ml-2 text-dust">◂ .wrap</span>}
                </span>
              </div>
            );
          })}
          <div className="mt-3 flex flex-wrap items-center gap-3 px-3 text-[12px]" style={MONO}>
            <span className="text-dust">cycle</span>
            <span className="text-bone">{st.cyc}</span>
            <span className="ml-3 text-dust">PC {st.pc}</span>
            <span className={`ml-3 rounded-full px-2.5 py-1 ${st.status === "executes" ? "bg-[#8FB3FF]/15 text-blue-soft" : "bg-gold/15 text-gold"}`}>{st.status || "—"}</span>
          </div>
        </div>

        <div className="grid grid-cols-[150px_minmax(0,1fr)] items-center gap-6">
          <svg viewBox="-80 -80 160 160" className="w-full" aria-label="NCO phase">
            <circle r={62} fill="none" stroke="rgba(255,255,255,0.1)" strokeWidth={10} />
            <circle r={62} fill="none" stroke={ICE} strokeOpacity={0.55} strokeWidth={10} strokeDasharray={`${(angle / 360) * 389.6} 400`} transform="rotate(-90)" />
            <line x1={0} y1={-74} x2={0} y2={-50} stroke={GOLD} strokeWidth={2} />
            <circle cx={62 * Math.sin((angle * Math.PI) / 180)} cy={-62 * Math.cos((angle * Math.PI) / 180)} r={6} fill={BONE} />
            <text y={-4} textAnchor="middle" fill={BONE} fontSize={15} style={MONO}>
              {(st.phase / TWO24).toFixed(2)}
            </text>
            <text y={14} textAnchor="middle" fill="#7d8494" fontSize={9} style={MONO}>
              of a bit
            </text>
            {st.hist.length > 0 && st.hist[st.hist.length - 1].b && <circle r={74} fill="none" stroke={GOLD} strokeWidth={2} opacity={0.9} />}
          </svg>
          <div className="space-y-2 text-[12.5px]" style={MONO}>
            <p className="text-dust">
              inc = round({f / 1e6}M / 60M · 2²⁴) = <span className="text-bone">{inc.toLocaleString()}</span>
            </p>
            <p className="text-dust">
              actual rate <span className="text-bone">{(ncoActual(inc) / 1e6).toFixed(6)} MHz</span>
            </p>
            <p className="text-dust">
              X = <span className="text-bone">{st.x}</span> · TX FIFO <span className="text-bone">{st.fifo.length}</span>/4
            </p>
            <p className="text-dust">
              OSR{" "}
              <span className="text-bone">
                {Array.from({ length: 8 }, (_, i) => (i < st.osrLeft ? (st.osr >> (st.osrLeft - 1 - i)) & 1 : "·")).join("")}
              </span>
            </p>
            <p className="text-dust">
              TX pin <span style={{ color: st.pin ? ICE2 : GOLD }}>{st.dir ? st.pin : "z"}</span>
            </p>
          </div>
        </div>
      </div>

      <div className="mt-8 overflow-hidden rounded-[18px] border border-white/[0.08] bg-[#05060a] p-4">
        <svg viewBox={`0 0 ${W} ${H}`} className="w-full" preserveAspectRatio="none" aria-label="TX pin and bit ticks">
          {st.hist.map((h, i) => (h.b ? <line key={`b${i}`} x1={i * dx} x2={i * dx} y1={6} y2={H - 6} stroke={GOLD} strokeOpacity={0.35} strokeWidth={1} /> : null))}
          <polyline
            fill="none"
            stroke={ICE2}
            strokeWidth={2}
            points={st.hist.map((h, i) => `${i * dx},${h.pin ? 26 : 76} ${(i + 1) * dx},${h.pin ? 26 : 76}`).join(" ")}
          />
          {st.hist.map((h, i) => (
            <rect key={`p${i}`} x={i * dx} y={H - 16} width={dx + 0.4} height={8} fill={h.pc === 3 ? ICE : h.pc === 1 ? "#2a2e38" : h.pc === 5 || h.pc === 2 ? GOLD : "#4a5163"} opacity={0.8} />
          ))}
        </svg>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-4">
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-[11.5px] text-dust" style={MONO}>
            <span>
              <span className="mr-2 inline-block h-2 w-4 rounded-sm align-middle" style={{ background: GOLD, opacity: 0.6 }} />
              @b tick
            </span>
            <span>
              <span className="mr-2 inline-block h-2 w-4 rounded-sm align-middle" style={{ background: ICE }} />
              PC in the bit loop
            </span>
            <span>
              <span className="mr-2 inline-block h-2 w-4 rounded-sm align-middle bg-[#2a2e38]" />
              pull block (idle)
            </span>
          </div>
          <div className="flex items-center gap-2">
            <button type="button" onClick={() => setRun((r) => !r)} className="glass-pill h-8 rounded-full px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-bone">
              {run ? "Pause" : "Run"}
            </button>
            <button
              type="button"
              onClick={() => {
                setRun(false);
                setSt((s) => uartStep(s, inc, HIST));
              }}
              className="glass-pill h-8 rounded-full px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-bone"
            >
              Step 1 clk
            </button>
            <button type="button" onClick={() => setSt(uartInit([0x41]))} className="glass-pill h-8 rounded-full px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-bone">
              Reset
            </button>
            <Pills id="tle-speed" items={SPEEDS.map((s) => ({ k: s.k, label: s.label }))} value={speed} onChange={(k) => setSpeed(k)} />
          </div>
        </div>
      </div>
      <p className="mt-5 text-[12.5px] leading-relaxed text-dust">
        Watch the gold rows: <span style={MONO}>set x, 7 side 0 @b</span> holds the line where it is until the bit boundary, then drops it for the start bit in the same
        clock. Between ticks the loop costs nothing, so the same program runs at any baud rate: only <span style={MONO}>inc</span> changes.
      </p>
    </div>
  );
}
