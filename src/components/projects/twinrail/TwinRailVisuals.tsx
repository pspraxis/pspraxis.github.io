"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { asset } from "@/lib/asset";

/*
 * Mk VI · TwinRail, a selectable 5 V / 3.3 V breadboard supply (EC305).
 * Every number here comes from github.com/PiyushSingh0014/EC305-PCB-Project:
 * psu.kicad_pcb (geometry, read into /projects/twinrail/board.json), the
 * schematic, psu.csv (BOM), the DRC / ERC reports, the gerber job file and the
 * drill maps. Thermal numbers are estimates from datasheet-typical values.
 */

const CARD = "lux-card relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#090a0e] p-7 sm:p-12";
const MONO = { fontFamily: "var(--font-plex-mono), monospace" } as const;
const GOLD = "#E3B062";
const ICE = "#8FB3FF";

function CardHead({ n, kicker, title, children }: { n: string; kicker: string; title?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-5">
      <div>
        <p className="flex items-center gap-3 font-mono-tech text-[10.5px] uppercase tracking-[0.3em] text-dust">
          <span className="text-gold">{n}</span>
          <span className="h-px w-8 bg-line-strong" />
          {kicker}
        </p>
        {title && <h3 className="font-display mt-4 text-[26px] leading-[1.05] text-bone sm:text-[34px]">{title}</h3>}
      </div>
      {children}
    </div>
  );
}

function Pills<T extends string>({ items, value, onChange, id }: { items: { k: T; label: string }[]; value: T; onChange: (k: T) => void; id: string }) {
  return (
    <div className="glass-pill flex flex-wrap gap-1 rounded-full p-1">
      {items.map((it) => (
        <button
          key={it.k}
          type="button"
          onClick={() => onChange(it.k)}
          aria-pressed={value === it.k}
          className={`relative h-8 rounded-full px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] transition-colors ${
            value === it.k ? "text-void" : "text-sand hover:text-bone"
          }`}
        >
          {value === it.k && <motion.span layoutId={id} className="absolute inset-0 rounded-full bg-bone" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
          <span className="relative">{it.label}</span>
        </button>
      ))}
    </div>
  );
}

function Eq({ children }: { children: React.ReactNode }) {
  return <div className="mt-4 overflow-x-auto rounded-[14px] border border-white/[0.07] bg-black/40 px-4 py-3 font-mono-tech text-[12.5px] leading-relaxed text-blue-soft">{children}</div>;
}

/* ------------------------------------------------------------------ */
/* 1. Spec sheet                                                        */
/* ------------------------------------------------------------------ */

const SPECS = [
  { tag: "Input", v: "9 V DC", k: "barrel jack, centre positive, LED power indicator" },
  { tag: "Rails", v: "5 V · 3.3 V", k: "L7805 fixed + LM317 set to 3.33 V, both always on" },
  { tag: "Outputs", v: "2 × select", k: "OUT A and OUT B each jumpered to 5 V or 3.3 V on their own" },
  { tag: "Board", v: "80 × 80 mm", k: "2 layers, 1.6 mm, 2 mm corner radius, 4 × M3 mounting holes" },
  { tag: "Copper", v: "0.4 mm", k: "every track; 0.25 mm clearance; GND pour on both layers, 15 vias" },
  { tag: "Sign-off", v: "0 / 0", k: "ERC errors / DRC violations, 0 unconnected pads, 0 footprint errors" },
];

function SpecSheet() {
  return (
    <div className={`${CARD} lux-card--gold`}>
      <CardHead n="01" kicker="Spec sheet · from the KiCad project" title="One plug in, two clean rails out." />
      <div className="mt-10 grid gap-px overflow-hidden rounded-[20px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-3">
        {SPECS.map((s) => (
          <div key={s.tag} className="bg-[#07080c]/95 px-6 py-6">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.26em] text-gold">{s.tag}</p>
            <p className="font-display mt-3 text-[34px] leading-none text-bone sm:text-[40px]">{s.v}</p>
            <p className="mt-3 text-[13.5px] leading-snug text-sand">{s.k}</p>
          </div>
        ))}
      </div>
      <p className="mt-6 text-[13px] leading-relaxed text-dust">
        22 footprints, all through-hole so it can be hand-soldered. It sits at the end of a breadboard and feeds its two power rails, each one
        switchable between 5 V and 3.3 V logic.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Live power flow                                                   */
/* ------------------------------------------------------------------ */

const VIN = 9;
const V5 = 5;
const V33 = 1.25 * (1 + 200 / 120) + 50e-6 * 200; // LM317 with R1 = 120 Ω, R2 = 200 Ω
const THETA_JA = 50; // °C/W, typical TO-220 in free air, no heatsink
const T_AMB = 25;

function Wire({ d, color, on, dur = 2.4, reduce }: { d: string; color: string; on: boolean; dur?: number; reduce: boolean | null }) {
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeOpacity={on ? 0.75 : 0.15} strokeWidth="2.2" style={{ transition: "stroke-opacity .4s" }} />
      {on && !reduce && (
        <circle r="3.2" fill={color}>
          <animateMotion dur={`${dur}s`} repeatCount="indefinite" path={d} />
        </circle>
      )}
    </g>
  );
}

function Chip({ x, y, w, h, t, s, color }: { x: number; y: number; w: number; h: number; t: string; s: string; color: string }) {
  return (
    <g>
      <rect x={x} y={y} width={w} height={h} rx="12" fill="rgba(12,14,22,0.95)" stroke={color} strokeOpacity="0.7" strokeWidth="1.4" />
      <text x={x + w / 2} y={y + h / 2 - 3} textAnchor="middle" fill="#F4F3EF" fontSize="15" fontFamily="var(--font-display), sans-serif" fontWeight="600">
        {t}
      </text>
      <text x={x + w / 2} y={y + h / 2 + 15} textAnchor="middle" fill={color} fontSize="10" letterSpacing="1.2" style={MONO}>
        {s}
      </text>
    </g>
  );
}

function Jumper({ x, y, sel, onToggle, label }: { x: number; y: number; sel: "5" | "33"; onToggle: () => void; label: string }) {
  // pins top→bottom: 1 = +5V, 2 = OUT, 3 = +3V3
  const pin = (i: number) => ({ cx: x + 14, cy: y + 16 + i * 26 });
  return (
    <g onClick={onToggle} className="cursor-pointer" role="button" tabIndex={0} aria-label={`${label}: ${sel === "5" ? "5 V" : "3.3 V"}, click to switch`} onKeyDown={(e) => (e.key === "Enter" || e.key === " ") && onToggle()}>
      <rect x={x} y={y} width="28" height="84" rx="6" fill="#0c0e16" stroke="rgba(244,243,239,0.35)" />
      {[0, 1, 2].map((i) => (
        <circle key={i} {...pin(i)} r="4.5" fill="#F4F3EF" opacity="0.85" />
      ))}
      <motion.rect
        x={x + 3}
        width="22"
        height="40"
        rx="5"
        fill={sel === "5" ? GOLD : ICE}
        fillOpacity="0.32"
        stroke={sel === "5" ? GOLD : ICE}
        strokeWidth="1.6"
        initial={false}
        animate={{ y: sel === "5" ? y + 3 : y + 29 }}
        transition={{ type: "spring", stiffness: 380, damping: 30 }}
      />
      <text x={x + 14} y={y - 10} textAnchor="middle" fill="rgba(244,243,239,0.7)" fontSize="10.5" letterSpacing="1.5" style={MONO}>
        {label}
      </text>
      <text x={x - 8} y={y + 20} textAnchor="end" fill={GOLD} fontSize="9.5" style={MONO}>
        5V
      </text>
      <text x={x - 8} y={y + 72} textAnchor="end" fill={ICE} fontSize="9.5" style={MONO}>
        3V3
      </text>
    </g>
  );
}

function PowerFlow() {
  const reduce = useReducedMotion();
  const [selA, setSelA] = useState<"5" | "33">("5");
  const [selB, setSelB] = useState<"5" | "33">("33");
  const [iA, setIA] = useState(200);
  const [iB, setIB] = useState(150);

  const iLed = (VIN - 2) / 560; // red LED ≈ 2 V
  const iDiv = V33 / (120 + 200); // LM317 divider current
  const i5 = ((selA === "5" ? iA : 0) + (selB === "5" ? iB : 0)) / 1000;
  const i33 = ((selA === "33" ? iA : 0) + (selB === "33" ? iB : 0)) / 1000 + iDiv;
  const p5 = (VIN - V5) * (i5 + 0.005); // + ~5 mA quiescent
  const p33 = (VIN - V33) * i33;
  const tj5 = T_AMB + p5 * THETA_JA;
  const tj33 = T_AMB + p33 * THETA_JA;
  const pOut = V5 * i5 + V33 * (i33 - iDiv);
  const pIn = VIN * (i5 + 0.005 + i33 + iLed);
  const eff = pIn > 0 ? (pOut / pIn) * 100 : 0;
  const vA = selA === "5" ? V5 : V33;
  const vB = selB === "5" ? V5 : V33;
  const heat = (t: number) => (t > 125 ? "text-gold" : t > 90 ? "text-gold" : "text-bone");

  return (
    <div className={CARD}>
      <CardHead n="02" kicker="How it works · interactive" title="Click the jumpers, load the outputs">
        <p className="max-w-[360px] text-[13.5px] leading-relaxed text-sand">Gold = 5 V rail, blue = 3.3 V rail, white = 9 V input. Every number on the right is worked out live.</p>
      </CardHead>
      <div className="mt-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="overflow-x-auto rounded-[20px] border border-white/[0.07] bg-[#06070b] p-4">
          <svg viewBox="0 0 1000 470" className="min-w-[720px]" role="img" aria-label="Power flow through the TwinRail board">
            <defs>
              <pattern id="tr-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M20 0H0V20" fill="none" stroke="rgba(143,179,255,0.05)" />
              </pattern>
            </defs>
            <rect width="1000" height="470" fill="url(#tr-grid)" />

            {/* VIN distribution */}
            <Wire d="M120 230 H210 V120 H300" color="#F4F3EF" on reduce={reduce} />
            <Wire d="M210 230 V340 H300" color="#F4F3EF" on reduce={reduce} dur={2.8} />
            <Wire d="M210 230 V420 H330" color="#F4F3EF" on reduce={reduce} dur={3.2} />
            {/* rails */}
            <Wire d="M440 120 H640" color={GOLD} on reduce={reduce} />
            <Wire d="M440 340 H640" color={ICE} on reduce={reduce} />
            {/* rails to jumpers (pin 1 = 5 V, pin 3 = 3V3) */}
            <path d="M640 120 V136 H700" fill="none" stroke={GOLD} strokeOpacity="0.6" strokeWidth="2" />
            <path d="M640 120 V96 H820 V136 H850" fill="none" stroke={GOLD} strokeOpacity="0.6" strokeWidth="2" />
            <path d="M640 340 V188 H700" fill="none" stroke={ICE} strokeOpacity="0.6" strokeWidth="2" />
            <path d="M640 340 V360 H830 V188 H850" fill="none" stroke={ICE} strokeOpacity="0.6" strokeWidth="2" />
            {/* outputs */}
            <Wire d="M742 162 H770 V250" color={selA === "5" ? GOLD : ICE} on={iA > 0} reduce={reduce} dur={1.6} />
            <Wire d="M892 162 H920 V250" color={selB === "5" ? GOLD : ICE} on={iB > 0} reduce={reduce} dur={1.6} />

            {/* jack */}
            <g>
              <rect x="30" y="200" width="90" height="60" rx="12" fill="#0c0e16" stroke="rgba(244,243,239,0.6)" />
              <circle cx="75" cy="230" r="12" fill="none" stroke="#F4F3EF" strokeWidth="2" />
              <circle cx="75" cy="230" r="3" fill="#F4F3EF" />
              <text x="75" y="282" textAnchor="middle" fill="rgba(244,243,239,0.75)" fontSize="11" letterSpacing="1.5" style={MONO}>
                J1 · 9 V IN
              </text>
            </g>
            <Chip x={300} y={80} w={140} h={80} t="U1 · L7805" s="FIXED 5 V" color={GOLD} />
            <Chip x={300} y={300} w={140} h={80} t="U2 · LM317" s="ADJ → 3.33 V" color={ICE} />
            {/* LM317 divider */}
            <g>
              <path d="M440 352 H470 V392" fill="none" stroke={ICE} strokeOpacity="0.5" />
              <rect x="462" y="392" width="16" height="28" rx="3" fill="none" stroke={ICE} />
              <text x="486" y="410" fill={ICE} fontSize="10" style={MONO}>
                R1 120 Ω
              </text>
              <path d="M370 380 V432 H470 V420" fill="none" stroke={ICE} strokeOpacity="0.5" />
              <rect x="388" y="424" width="28" height="16" rx="3" fill="none" stroke={ICE} />
              <text x="380" y="458" fill={ICE} fontSize="10" style={MONO}>
                ADJ · R2 200 Ω → GND
              </text>
            </g>
            {/* LED */}
            <g>
              <path d="M330 420 H350" stroke="#F4F3EF" strokeOpacity="0.4" />
              <circle cx="232" cy="420" r="0" />
              <text x="230" y="448" fill="rgba(244,243,239,0.6)" fontSize="10" style={MONO}>
                R3 560 Ω + LED · {(iLed * 1000).toFixed(1)} mA
              </text>
              <circle cx="340" cy="420" r="7" fill={GOLD} opacity="0.9">
                {!reduce && <animate attributeName="opacity" values="0.5;1;0.5" dur="2s" repeatCount="indefinite" />}
              </circle>
            </g>
            <text x="470" y="112" fill={GOLD} fontSize="11" letterSpacing="1.5" style={MONO}>
              +5V RAIL · TP2
            </text>
            <text x="470" y="332" fill={ICE} fontSize="11" letterSpacing="1.5" style={MONO}>
              +3V3 RAIL · TP3
            </text>

            <Jumper x={700} y={120} sel={selA} onToggle={() => setSelA((s) => (s === "5" ? "33" : "5"))} label="SEL A · P1" />
            <Jumper x={850} y={120} sel={selB} onToggle={() => setSelB((s) => (s === "5" ? "33" : "5"))} label="SEL B · P3" />

            {/* output terminals */}
            {[
              { x: 735, v: vA, l: "OUT A · P2", sel: selA },
              { x: 885, v: vB, l: "OUT B · P4", sel: selB },
            ].map((o) => (
              <g key={o.l}>
                <rect x={o.x} y={250} width="70" height="60" rx="12" fill="#0c0e16" stroke={o.sel === "5" ? GOLD : ICE} strokeWidth="1.6" />
                <text x={o.x + 35} y={286} textAnchor="middle" fill={o.sel === "5" ? GOLD : ICE} fontSize="18" fontFamily="var(--font-display), sans-serif" fontWeight="700">
                  {o.v.toFixed(o.sel === "5" ? 1 : 2)} V
                </text>
                <text x={o.x + 35} y={328} textAnchor="middle" fill="rgba(244,243,239,0.7)" fontSize="10" letterSpacing="1.2" style={MONO}>
                  {o.l}
                </text>
              </g>
            ))}
            <text x="30" y="40" fill="rgba(201,218,254,0.45)" fontSize="11" letterSpacing="3" style={MONO}>
              TWINRAIL · 9 V → 5 V + 3.3 V · LINEAR
            </text>
          </svg>
        </div>

        <div className="space-y-4">
          <div className="rounded-[20px] border border-white/[0.07] bg-white/[0.025] p-6">
            {(
              [
                ["OUT A load", iA, setIA, selA],
                ["OUT B load", iB, setIB, selB],
              ] as const
            ).map(([l, v, set, sel]) => (
              <div key={l} className="mb-5 last:mb-0">
                <label className="flex items-baseline justify-between font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">
                  {l} <span className={`text-[15px] tracking-normal ${sel === "5" ? "text-gold" : "text-blue"}`}>{v} mA</span>
                </label>
                <input type="range" min={0} max={600} step={10} value={v} onChange={(e) => set(+e.target.value)} className={`mt-3 w-full ${sel === "5" ? "accent-[#E3B062]" : "accent-[#8FB3FF]"}`} />
              </div>
            ))}
          </div>
          <div className="grid grid-cols-2 gap-3">
            {[
              ["7805 heat", `${p5.toFixed(2)} W`, `Tj ≈ ${tj5.toFixed(0)} °C`, heat(tj5)],
              ["LM317 heat", `${p33.toFixed(2)} W`, `Tj ≈ ${tj33.toFixed(0)} °C`, heat(tj33)],
              ["Efficiency", `${eff.toFixed(0)} %`, "power out / power in", "text-bone"],
              ["Input draw", `${(pIn / VIN * 1000).toFixed(0)} mA`, `${pIn.toFixed(2)} W from the jack`, "text-bone"],
            ].map(([k, v, s, c]) => (
              <div key={k} className="rounded-[14px] border border-white/[0.07] bg-black/40 p-4">
                <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.2em] text-dust">{k}</p>
                <p className={`font-display mt-2 text-[22px] leading-none ${c}`}>{v}</p>
                <p className="mt-2 font-mono-tech text-[10px] text-dust">{s}</p>
              </div>
            ))}
          </div>
          <p className={`text-[13px] leading-relaxed ${tj5 > 125 || tj33 > 125 ? "text-gold" : "text-dust"}`}>
            {tj5 > 125 || tj33 > 125
              ? "Past 125 °C the regulator's thermal shutdown kicks in. At this load it needs a heatsink on the TO-220 tab."
              : "A linear regulator burns (Vin − Vout) × I as heat. Estimate uses θJA ≈ 50 °C/W for a bare TO-220 at 25 °C ambient."}
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. LM317 theory                                                      */
/* ------------------------------------------------------------------ */

const E12 = [100, 120, 150, 180, 200, 220, 270, 330, 390, 470, 560, 680, 820, 1000];

function Lm317() {
  const [r1, setR1] = useState(120);
  const [r2, setR2] = useState(200);
  const v = 1.25 * (1 + r2 / r1) + 50e-6 * r2;
  const iMin = (1.25 / r1) * 1000;
  return (
    <div className={CARD}>
      <CardHead n="03" kicker="Theory · setting the 3.3 V rail" title="Two resistors decide the voltage" />
      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <div className="rounded-[20px] border border-white/[0.07] bg-white/[0.025] p-6 sm:p-8">
          <p className="text-[14.5px] leading-relaxed text-sand">
            The LM317 always holds 1.25 V between its OUT and ADJ pins. R1 turns that into a fixed current, the same current flows through R2,
            and the drop across R2 stacks on top. Change the resistors to see where the output lands.
          </p>
          <Eq>
            V_out = 1.25 V × (1 + R2 / R1) + I_ADJ × R2
            <br />= 1.25 × (1 + {r2} / {r1}) + 50 µA × {r2} Ω
          </Eq>
          {(
            [
              ["R1 (OUT → ADJ)", r1, setR1],
              ["R2 (ADJ → GND)", r2, setR2],
            ] as const
          ).map(([l, val, set]) => (
            <div key={l} className="mt-6">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">{l}</p>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {E12.map((e) => (
                  <button
                    key={e}
                    type="button"
                    onClick={() => set(e)}
                    className={`h-8 rounded-full px-3 font-mono-tech text-[11px] transition-colors ${val === e ? "bg-bone text-void" : "border border-white/10 text-sand hover:text-bone"}`}
                  >
                    {e >= 1000 ? `${e / 1000}k` : e}
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>
        <div className="flex flex-col justify-between rounded-[20px] border border-white/[0.07] bg-[#06070b] p-6 sm:p-8">
          <div>
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.26em] text-dust">Output</p>
            <p className={`font-display mt-3 text-[72px] leading-none ${Math.abs(v - 3.3) < 0.1 ? "text-blue" : "text-bone"}`}>{v.toFixed(2)} V</p>
            <div className="relative mt-6 h-[6px] overflow-hidden rounded-full bg-white/[0.06]">
              <motion.div className="absolute inset-y-0 left-0 rounded-full bg-[#8FB3FF]" initial={false} animate={{ width: `${Math.min(100, (v / 12) * 100)}%` }} />
              <div className="absolute inset-y-0 w-[2px] bg-gold" style={{ left: `${(3.3 / 12) * 100}%` }} />
            </div>
            <div className="mt-2 flex justify-between font-mono-tech text-[10px] text-dust">
              <span>1.25 V</span>
              <span className="text-gold">3.3 V target</span>
              <span>12 V</span>
            </div>
            {v > VIN - 3 && <p className="mt-4 text-[13px] text-gold">Above about 6 V the 9 V input no longer leaves the ≈3 V of headroom the LM317 needs, so the rail would sag.</p>}
          </div>
          <div className="mt-8 grid grid-cols-2 gap-3">
            <div className="rounded-[14px] bg-black/40 p-4">
              <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.2em] text-dust">Built-in load</p>
              <p className="font-display mt-2 text-[22px] leading-none text-bone">{iMin.toFixed(1)} mA</p>
              <p className="mt-2 text-[12px] leading-snug text-dust">through R1, keeps the LM317 above its minimum load with nothing plugged in</p>
            </div>
            <div className="rounded-[14px] bg-black/40 p-4">
              <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.2em] text-dust">On the board</p>
              <p className="font-display mt-2 text-[22px] leading-none text-blue">120 / 200 Ω</p>
              <p className="mt-2 text-[12px] leading-snug text-dust">→ 3.34 V. C3 (1 µF) on the output steadies it against load steps.</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Board explorer (geometry from psu.kicad_pcb)                      */
/* ------------------------------------------------------------------ */

type P2 = [number, number];
type Board = {
  w: number;
  h: number;
  tracks: { a: P2; b: P2; w: number; l: string; n: string }[];
  vias: { p: P2; s: number; d: number; n: string }[];
  pads: { ref: string; num: string; t: string; sh: string; p: P2; r: number; sz: P2; dr: P2 | null; n: string }[];
  zones: { l: string; n: string; pts: P2[] }[];
  silk: ({ k: "l"; a: P2; b: P2 } | { k: "p"; pts: P2[] } | { k: "c"; c: P2; r: number } | { k: "a"; a: P2; m: P2; b: P2 })[];
  parts: { ref: string; val: string; p: P2; fp: string; bb: [number, number, number, number] }[];
};

const ROLE: Record<string, string> = {
  J1: "9 V DC barrel jack, centre positive. Pin 3 is the switch contact, tied to ground.",
  U1: "L7805 fixed 5 V regulator, TO-220 standing upright at the board edge so a heatsink can clip on.",
  U2: "LM317 adjustable regulator, set to 3.33 V by R1 and R2.",
  C1: "1 µF input capacitor on VIN, right at the 7805.",
  C2: "100 nF output capacitor on the 5 V rail for stability.",
  C3: "1 µF on the 3.3 V output, improves the LM317's transient response.",
  R1: "120 Ω between OUT and ADJ: sets the 10.4 mA reference current.",
  R2: "200 Ω from ADJ to ground: lifts the output to 3.33 V.",
  R3: "560 Ω current limit for the power LED, ≈12.5 mA from 9 V.",
  D1: "Red 5 mm power LED, on whenever 9 V is present.",
  P1: "SEL A: jumper pins 1–2 for 5 V or 2–3 for 3.3 V on OUT A.",
  P3: "SEL B: the same selector for OUT B.",
  P2: "OUT A: + and − to the breadboard rail.",
  P4: "OUT B: + and − to the second breadboard rail.",
  TP1: "Test loop on VIN for a scope or multimeter probe.",
  TP2: "Test loop on the 5 V rail.",
  TP3: "Test loop on the 3.3 V rail.",
  TP4: "Ground test loop.",
  H1: "M3 mounting hole, 3.2 mm, non-plated.",
  H2: "M3 mounting hole, 3.2 mm, non-plated.",
  H3: "M3 mounting hole, 3.2 mm, non-plated.",
  H4: "M3 mounting hole, 3.2 mm, non-plated.",
};

const NETS = [
  { n: "VIN", c: "#F4F3EF" },
  { n: "+5V", c: GOLD },
  { n: "+3V3", c: ICE },
  { n: "/ADJ", c: "#C9DAFE" },
  { n: "/OUT_A", c: "#FFD9A0" },
  { n: "/OUT_B", c: "#B9CCFF" },
  { n: "GND", c: "#7d8597" },
];

function padShape(p: Board["pads"][number], fill: string, stroke?: string) {
  const [w, h] = p.sz;
  const rx = p.sh === "circle" || p.sh === "oval" ? Math.min(w, h) / 2 : p.sh === "roundrect" ? Math.min(w, h) * 0.25 : 0.05;
  return (
    <rect
      x={-w / 2}
      y={-h / 2}
      width={w}
      height={h}
      rx={rx}
      fill={fill}
      stroke={stroke}
      strokeWidth={stroke ? 0.25 : 0}
      transform={`translate(${p.p[0]} ${p.p[1]}) rotate(${-p.r})`}
    />
  );
}

function BoardExplorer() {
  const [b, setB] = useState<Board | null>(null);
  const [view, setView] = useState<"layout" | "top" | "bottom">("layout");
  const [layers, setLayers] = useState({ front: true, back: true, pour: true, silk: true });
  const [part, setPart] = useState<string>("U2");
  const [net, setNet] = useState<string | null>(null);

  useEffect(() => {
    let alive = true;
    fetch(asset("/projects/twinrail/board.json"))
      .then((r) => r.json())
      .then((j: Board) => alive && setB(j))
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const pinfo = b?.parts.find((p) => p.ref === part);
  const padsOf = useMemo(() => (b ? b.pads.filter((p) => p.ref === part) : []), [b, part]);
  const netColor = (n: string) => NETS.find((x) => x.n === n)?.c ?? "#C9DAFE";
  const dim = (n: string) => (net && n !== net ? 0.12 : 1);

  return (
    <div className={CARD}>
      <CardHead n="04" kicker="The board · drawn from psu.kicad_pcb" title="Every track, pad and via, live">
        <Pills
          id="tr-view"
          value={view}
          onChange={setView}
          items={[
            { k: "layout", label: "Layout" },
            { k: "top", label: "3D top" },
            { k: "bottom", label: "3D bottom" },
          ]}
        />
      </CardHead>

      <div className="mt-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="relative overflow-hidden rounded-[20px] border border-white/[0.07] bg-[#06070b]">
          <AnimatePresence mode="wait">
            {view === "layout" ? (
              <motion.div key="layout" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }} className="p-4 sm:p-6">
                {b ? (
                  <svg viewBox="-3 -3 86 86" className="mx-auto block w-full max-w-[640px]" role="img" aria-label="TwinRail PCB layout">
                    <defs>
                      <filter id="tr-bglow" x="-20%" y="-20%" width="140%" height="140%">
                        <feGaussianBlur stdDeviation="0.6" />
                      </filter>
                    </defs>
                    {/* substrate */}
                    <rect x="0" y="0" width="80" height="80" rx="2" fill="#0d1a14" stroke="rgba(244,243,239,0.55)" strokeWidth="0.25" />
                    {/* pours */}
                    {layers.pour &&
                      b.zones
                        .filter((z) => (z.l === "F.Cu" ? layers.front : layers.back))
                        .map((z, i) => (
                          <polygon
                            key={i}
                            points={z.pts.map((p) => p.join(",")).join(" ")}
                            fill={z.l === "F.Cu" ? "rgba(227,176,98,0.10)" : "rgba(143,179,255,0.10)"}
                            stroke={z.l === "F.Cu" ? "rgba(227,176,98,0.25)" : "rgba(143,179,255,0.25)"}
                            strokeWidth="0.1"
                            opacity={dim("GND")}
                          />
                        ))}
                    {/* tracks, back first */}
                    {["B.Cu", "F.Cu"].map((L) =>
                      (L === "F.Cu" ? layers.front : layers.back)
                        ? b.tracks
                            .filter((t) => t.l === L)
                            .map((t, i) => (
                              <line
                                key={`${L}${i}`}
                                x1={t.a[0]}
                                y1={t.a[1]}
                                x2={t.b[0]}
                                y2={t.b[1]}
                                stroke={net ? netColor(t.n) : L === "F.Cu" ? "#D9A45A" : "#6F93E0"}
                                strokeWidth={t.w}
                                strokeLinecap="round"
                                opacity={dim(t.n) * (L === "B.Cu" && layers.front ? 0.8 : 1)}
                              />
                            ))
                        : null,
                    )}
                    {/* vias */}
                    {b.vias.map((v, i) => (
                      <g key={i} opacity={dim(v.n)}>
                        <circle cx={v.p[0]} cy={v.p[1]} r={v.s / 2} fill="#C9C2B0" />
                        <circle cx={v.p[0]} cy={v.p[1]} r={v.d / 2} fill="#06070b" />
                      </g>
                    ))}
                    {/* pads */}
                    {b.pads.map((p, i) => (
                      <g key={i} opacity={p.n ? dim(p.n) : net ? 0.25 : 1}>
                        {p.t === "np_thru_hole" ? (
                          <circle cx={p.p[0]} cy={p.p[1]} r={p.sz[0] / 2} fill="#020203" stroke="rgba(244,243,239,0.3)" strokeWidth="0.15" />
                        ) : (
                          <>
                            {padShape(p, "#D8CFB8")}
                            {p.dr && <ellipse cx={p.p[0]} cy={p.p[1]} rx={p.dr[0] / 2} ry={p.dr[1] / 2} fill="#06070b" transform={`rotate(${-p.r} ${p.p[0]} ${p.p[1]})`} />}
                          </>
                        )}
                      </g>
                    ))}
                    {/* silkscreen */}
                    {layers.silk &&
                      b.silk.map((s, i) =>
                        s.k === "l" ? (
                          <line key={i} x1={s.a[0]} y1={s.a[1]} x2={s.b[0]} y2={s.b[1]} stroke="rgba(244,243,239,0.7)" strokeWidth="0.12" />
                        ) : s.k === "p" ? (
                          <polygon key={i} points={s.pts.map((p) => p.join(",")).join(" ")} fill="none" stroke="rgba(244,243,239,0.7)" strokeWidth="0.12" />
                        ) : s.k === "c" ? (
                          <circle key={i} cx={s.c[0]} cy={s.c[1]} r={s.r} fill="none" stroke="rgba(244,243,239,0.7)" strokeWidth="0.12" />
                        ) : (
                          <polyline key={i} points={[s.a, s.m, s.b].map((p) => p.join(",")).join(" ")} fill="none" stroke="rgba(244,243,239,0.7)" strokeWidth="0.12" />
                        ),
                      )}
                    {layers.silk &&
                      b.parts.map((p) => (
                        <text key={p.ref} x={p.bb[0]} y={p.bb[1] - 0.6} fill="rgba(244,243,239,0.75)" fontSize="1.7" style={MONO}>
                          {p.ref}
                        </text>
                      ))}
                    {/* hit areas */}
                    {b.parts.map((p) => {
                      const on = p.ref === part;
                      return (
                        <rect
                          key={p.ref}
                          x={p.bb[0]}
                          y={p.bb[1]}
                          width={p.bb[2] - p.bb[0]}
                          height={p.bb[3] - p.bb[1]}
                          rx="1"
                          fill={on ? "rgba(227,176,98,0.12)" : "transparent"}
                          stroke={on ? GOLD : "transparent"}
                          strokeWidth="0.3"
                          className="cursor-pointer"
                          onMouseEnter={() => setPart(p.ref)}
                          onClick={() => setPart(p.ref)}
                        />
                      );
                    })}
                    {padsOf.map((p, i) => (
                      <circle key={`hl${i}`} cx={p.p[0]} cy={p.p[1]} r="1.6" fill="none" stroke={GOLD} strokeWidth="0.3" filter="url(#tr-bglow)" pointerEvents="none" />
                    ))}
                    <text x="0" y="83.2" fill="rgba(201,218,254,0.5)" fontSize="1.8" style={MONO}>
                      80.0 × 80.0 MM · 2 LAYERS · 1.6 MM
                    </text>
                  </svg>
                ) : (
                  <div className="aspect-square w-full animate-pulse rounded-[14px] bg-white/[0.03]" />
                )}
              </motion.div>
            ) : (
              <motion.div key={view} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.3 }}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={asset(`/projects/twinrail/board-3d-${view}.webp`)} alt={`KiCad 3D render, ${view} side`} className="block w-full" />
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        <div className="space-y-4">
          {view === "layout" && (
            <div className="rounded-[20px] border border-white/[0.07] bg-white/[0.025] p-5">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-dust">Layers</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {(
                  [
                    ["front", "F.Cu", "bg-[#D9A45A]"],
                    ["back", "B.Cu", "bg-[#6F93E0]"],
                    ["pour", "GND pour", "bg-white/40"],
                    ["silk", "Silkscreen", "bg-bone"],
                  ] as const
                ).map(([k, l, c]) => (
                  <button
                    key={k}
                    type="button"
                    onClick={() => setLayers((s) => ({ ...s, [k]: !s[k] }))}
                    aria-pressed={layers[k]}
                    className={`flex h-8 items-center gap-2 rounded-full border px-3 font-mono-tech text-[10.5px] uppercase tracking-[0.14em] transition-colors ${layers[k] ? "border-white/20 text-bone" : "border-white/[0.06] text-dust"}`}
                  >
                    <span className={`h-2 w-2 rounded-full ${c} ${layers[k] ? "" : "opacity-30"}`} />
                    {l}
                  </button>
                ))}
              </div>
              <p className="mt-5 font-mono-tech text-[10px] uppercase tracking-[0.24em] text-dust">Trace a net</p>
              <div className="mt-3 flex flex-wrap gap-2">
                {NETS.map((n) => (
                  <button
                    key={n.n}
                    type="button"
                    onClick={() => setNet((s) => (s === n.n ? null : n.n))}
                    aria-pressed={net === n.n}
                    className={`h-8 rounded-full border px-3 font-mono-tech text-[10.5px] transition-colors ${net === n.n ? "border-transparent text-void" : "border-white/10 text-sand hover:text-bone"}`}
                    style={net === n.n ? { background: n.c } : undefined}
                  >
                    {n.n.replace("/", "")}
                  </button>
                ))}
              </div>
            </div>
          )}
          <AnimatePresence mode="wait">
            <motion.div key={part} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }} className="rounded-[20px] border border-white/[0.07] bg-white/[0.025] p-6">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.26em] text-gold">{pinfo ? `${pinfo.ref} · ${pinfo.val}` : part}</p>
              <p className="mt-3 text-[14px] leading-relaxed text-sand">{ROLE[part] ?? ""}</p>
              {pinfo && <p className="mt-3 break-all font-mono-tech text-[10.5px] leading-relaxed text-dust">{pinfo.fp}</p>}
              {padsOf.length > 0 && padsOf[0].t !== "np_thru_hole" && (
                <div className="mt-4 space-y-1.5">
                  {padsOf.map((p) => (
                    <div key={p.num} className="flex items-center justify-between font-mono-tech text-[11px]">
                      <span className="text-dust">pin {p.num}</span>
                      <span style={{ color: netColor(p.n) }}>{p.n.replace("/", "") || "n/c"}</span>
                    </div>
                  ))}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
          <p className="text-[12.5px] leading-relaxed text-dust">Hover a part on the board, or pick a net to light up its copper.</p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Routing & fab data                                                */
/* ------------------------------------------------------------------ */

const COPPER = [
  { n: "+5V", f: 93.6, b: 0 },
  { n: "OUT_A", f: 0, b: 75.6 },
  { n: "+3V3", f: 24.2, b: 53.3 },
  { n: "VIN", f: 13.1, b: 48.5 },
  { n: "OUT_B", f: 0, b: 41.6 },
  { n: "ADJ", f: 13.7, b: 0 },
  { n: "LED", f: 3.3, b: 0 },
];
const DRILLS = [
  { d: "0.4", n: 15, k: "vias (0.8 mm pad)" },
  { d: "0.8", n: 12, k: "resistors and capacitors" },
  { d: "0.9", n: 2, k: "power LED" },
  { d: "1.0", n: 14, k: "headers, test loops + 3 jack slots" },
  { d: "1.1", n: 6, k: "TO-220 regulator legs" },
  { d: "3.2", n: 4, k: "M3 mounting, non-plated" },
];

function Routing() {
  const max = 100;
  return (
    <div className={CARD}>
      <CardHead n="05" kicker="Routing & fabrication data" title="Where the copper goes" />
      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <div>
          <div className="flex gap-5 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-sand">
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#D9A45A]" /> front copper
            </span>
            <span className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-[#6F93E0]" /> back copper
            </span>
          </div>
          <div className="mt-6 space-y-4">
            {COPPER.map((c) => (
              <div key={c.n} className="grid grid-cols-[64px_minmax(0,1fr)_64px] items-center gap-3">
                <span className="font-mono-tech text-[11px] text-bone">{c.n}</span>
                <div className="relative flex h-[8px] overflow-hidden rounded-full bg-white/[0.05]">
                  <motion.div className="h-full bg-[#D9A45A]" initial={{ width: 0 }} whileInView={{ width: `${(c.f / max) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.8 }} />
                  <motion.div className="h-full bg-[#6F93E0]" initial={{ width: 0 }} whileInView={{ width: `${(c.b / max) * 100}%` }} viewport={{ once: true }} transition={{ duration: 0.8, delay: 0.2 }} />
                </div>
                <span className="text-right font-mono-tech text-[11px] text-dust">{(c.f + c.b).toFixed(0)} mm</span>
              </div>
            ))}
          </div>
          <p className="mt-6 text-[13px] leading-relaxed text-dust">
            45 track segments, all 0.4 mm. Ground has no tracks at all: it is the copper pour on both layers, stitched together with vias, so every
            return path is short. Front and back carry signals at right angles where they cross.
          </p>
        </div>
        <div>
          <div className="overflow-hidden rounded-[18px] border border-white/[0.07]">
            <div className="grid grid-cols-[80px_60px_minmax(0,1fr)] bg-white/[0.03] px-5 py-3 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-dust">
              <span>Drill</span>
              <span>Holes</span>
              <span>Used for</span>
            </div>
            {DRILLS.map((d) => (
              <div key={d.d} className="grid grid-cols-[80px_60px_minmax(0,1fr)] border-t border-white/[0.05] px-5 py-3 text-[13px]">
                <span className="font-mono-tech text-gold">{d.d} mm</span>
                <span className="font-mono-tech text-bone">{d.n}</span>
                <span className="text-sand">{d.k}</span>
              </div>
            ))}
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            {["F.Cu / B.Cu gerbers", "F / B solder mask", "F silkscreen", "Edge cuts", "PTH + NPTH drill", "Drill maps", "Gerber job file", "BOM (CSV)", "18-page design report"].map((t) => (
              <span key={t} className="rounded-full border border-white/10 px-3 py-1.5 font-mono-tech text-[10.5px] text-sand">
                {t}
              </span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Build flow                                                        */
/* ------------------------------------------------------------------ */

const FLOW = [
  { t: "Reference", d: "Started from CircuitDigest's breadboard power-supply circuit (7805 + LM317, two selectable outputs) and reworked it for the course spec." },
  { t: "Schematic", d: "Drawn in KiCad: input and 5 V block, 3.3 V block, output selection, test points, PWR_FLAGs." },
  { t: "ERC", d: "Electrical rules check: 0 errors, 0 warnings." },
  { t: "Footprints", d: "All through-hole: TO-220 upright, axial resistors, disc caps, 2.54 mm headers, barrel jack." },
  { t: "Placement", d: "Power enters top-left, regulators on the left edge for heatsinks, outputs on the right, selectors along the bottom." },
  { t: "Routing", d: "0.4 mm tracks on both layers, GND as a pour on both, 15 vias." },
  { t: "DRC", d: "0 violations, 0 unconnected pads, 0 footprint errors." },
  { t: "Fab outputs", d: "Gerbers, drill files, maps, job file and BOM, then fabrication." },
];
const CHANGES = [
  ["Input", "12 V jack in the reference → 9 V centre-positive jack, labelled on silk"],
  ["3.3 V divider", "330 / 560 Ω → 120 / 200 Ω: 3.33 V and a proper minimum load"],
  ["Debug", "Four test loops: VIN, +5V, +3V3, GND"],
  ["Mechanics", "80 × 80 mm with rounded corners and four M3 holes"],
  ["Copper", "Ground pours on both layers instead of ground tracks"],
];

function BuildFlow() {
  const [sel, setSel] = useState(0);
  return (
    <div className={CARD}>
      <CardHead n="06" kicker="How it was built" title="From a reference circuit to Gerbers" />
      <div className="mt-10 grid gap-3 sm:grid-cols-4 xl:grid-cols-8">
        {FLOW.map((f, i) => (
          <button
            key={f.t}
            type="button"
            onMouseEnter={() => setSel(i)}
            onClick={() => setSel(i)}
            className={`rounded-[16px] border p-4 text-left transition-colors ${sel === i ? "border-gold/50 bg-gold/[0.06]" : "border-white/[0.07] bg-white/[0.02] hover:border-white/20"}`}
          >
            <p className={`font-mono-tech text-[10px] ${sel === i ? "text-gold" : "text-dust"}`}>{String(i + 1).padStart(2, "0")}</p>
            <p className="font-display mt-2 text-[16px] leading-tight text-bone">{f.t}</p>
          </button>
        ))}
      </div>
      <AnimatePresence mode="wait">
        <motion.p key={sel} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }} className="mt-5 text-[15px] leading-relaxed text-sand">
          {FLOW[sel].d}
        </motion.p>
      </AnimatePresence>

      <div className="mt-10 overflow-hidden rounded-[20px] border border-white/[0.07]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/projects/twinrail/schematic.webp")} alt="TwinRail schematic from KiCad" className="block w-full" loading="lazy" />
      </div>

      <p className="mt-10 font-mono-tech text-[10.5px] uppercase tracking-[0.24em] text-dust">What changed from the reference</p>
      <div className="mt-4 grid gap-3 md:grid-cols-2 xl:grid-cols-3">
        {CHANGES.map(([k, v]) => (
          <div key={k} className="rounded-[16px] border border-white/[0.07] bg-white/[0.02] p-5">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-gold">{k}</p>
            <p className="mt-2 text-[14px] leading-relaxed text-sand">{v}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 7. BOM                                                               */
/* ------------------------------------------------------------------ */

const BOM = [
  ["U1", "L7805", "TO-220-3 vertical", "5 V fixed regulator"],
  ["U2", "LM317", "TO-220-3 vertical", "Adjustable regulator → 3.33 V"],
  ["C1, C3", "1 µF", "Disc, 5 mm pitch", "Input / 3.3 V output decoupling"],
  ["C2", "100 nF", "Disc, 5 mm pitch", "5 V output decoupling"],
  ["R1", "120 Ω", "Axial DIN0207", "LM317 OUT → ADJ"],
  ["R2", "200 Ω", "Axial DIN0207", "LM317 ADJ → GND"],
  ["R3", "560 Ω", "Axial DIN0207", "LED current limit"],
  ["D1", "Red LED", "5 mm THT", "Power indicator"],
  ["J1", "9 V DC IN", "Barrel jack, horizontal", "Power input"],
  ["P1, P3", "SEL A / B", "1×3 header, 2.54 mm", "5 V / 3.3 V selector"],
  ["P2, P4", "OUT A / B", "1×2 header, 2.54 mm", "Outputs"],
  ["TP1–4", "VIN, +5V, +3V3, GND", "Test loop, 1 mm drill", "Probe points"],
  ["H1–4", "M3", "3.2 mm hole", "Mounting"],
];

function Bom() {
  return (
    <div className={CARD}>
      <CardHead n="07" kicker="Bill of materials · psu.csv" title="Eighteen parts and four holes" />
      <div className="mt-8 overflow-x-auto rounded-[18px] border border-white/[0.07]">
        <table className="w-full min-w-[640px] text-left text-[13.5px]">
          <thead>
            <tr className="bg-white/[0.03] font-mono-tech text-[10px] uppercase tracking-[0.2em] text-dust">
              <th className="px-5 py-3 font-normal">Ref</th>
              <th className="px-5 py-3 font-normal">Value</th>
              <th className="px-5 py-3 font-normal">Footprint</th>
              <th className="px-5 py-3 font-normal">Role</th>
            </tr>
          </thead>
          <tbody>
            {BOM.map((r) => (
              <tr key={r[0]} className="border-t border-white/[0.05]">
                <td className="px-5 py-3 font-mono-tech text-gold">{r[0]}</td>
                <td className="px-5 py-3 text-bone">{r[1]}</td>
                <td className="px-5 py-3 text-sand">{r[2]}</td>
                <td className="px-5 py-3 text-sand">{r[3]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}

/** Visual section for the TwinRail (EC305 PCB) mission page. */
export function TwinRailVisuals() {
  return (
    <section className="py-10">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="label">03 · Engineering</p>
          <h2 className="font-display mt-4 text-[34px] leading-none text-bone sm:text-[52px]">Inside the board</h2>
        </div>
        <p className="max-w-[380px] text-[13.5px] leading-relaxed text-dust md:text-right">
          KiCad schematic, layout, reports and fab files from the project repository. Click, hover and drag.
        </p>
      </div>
      <div className="space-y-4">
        <SpecSheet />
        <PowerFlow />
        <Lm317 />
        <BoardExplorer />
        <Routing />
        <BuildFlow />
        <Bom />
      </div>
    </section>
  );
}
