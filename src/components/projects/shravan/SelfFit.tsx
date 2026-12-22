"use client";

import React, { useMemo, useRef, useState } from "react";
import { CARD, CardHead, Eq, GOLD, ICE, ICE2, Pills, Tag } from "../sajag/kit";
import {
  CENTRES,
  DEFAULT_HL,
  KNEE,
  MPO,
  NAL_F,
  NB,
  TEST_F,
  bandWeights,
  combinedDb,
  fitErrors,
  fmtHz,
  hlAt,
  naiveGains,
  wdrcOut,
} from "./model";
import { useFit } from "./state";

/*
 * 04 · Self-fit (NAL-R + the joint least-squares band solve) and
 * 05 · Compression (WDRC input/output per band). Both use the page's shared
 * audiogram, so a self-test result above flows straight in.
 */

const PRESETS: { k: string; label: string; hl: number[] }[] = [
  { k: "slope", label: "Sloping", hl: DEFAULT_HL },
  { k: "flat", label: "Flat 40", hl: [40, 40, 40, 40, 40, 40, 40] },
  { k: "notch", label: "Noise notch", hl: [10, 10, 15, 30, 50, 60, 35] },
  { k: "ski", label: "Ski slope", hl: [10, 10, 15, 45, 65, 75, 80] },
];

const FMIN = 160;
const FMAX = 8000;
const GMIN = -25;
const GMAX = 40;

export function SelfFit() {
  const { hl, setHl, source, setSource, targets, gains } = useFit();
  const [how, setHow] = useState<"joint" | "naive">("joint");
  const naive = useMemo(() => naiveGains(targets), [targets]);
  const g = how === "joint" ? gains : naive;
  const errJ = useMemo(() => fitErrors(gains, targets), [gains, targets]);
  const errN = useMemo(() => fitErrors(naive, targets), [naive, targets]);
  const err = how === "joint" ? errJ : errN;

  // gain chart geometry
  const W = 620;
  const Hh = 330;
  const p = { l: 46, r: 16, t: 18, b: 36 };
  const fx = (f: number) => p.l + (Math.log(f / FMIN) / Math.log(FMAX / FMIN)) * (W - p.l - p.r);
  const gy = (d: number) => p.t + ((GMAX - d) / (GMAX - GMIN)) * (Hh - p.t - p.b);
  const R = (v: number) => Math.round(v * 10) / 10;
  const freqs = useMemo(() => Array.from({ length: 140 }, (_, i) => FMIN * Math.pow(FMAX / FMIN, i / 139)), []);

  const bandPaths = useMemo(
    () =>
      Array.from({ length: NB }, (_, k) =>
        freqs
          .map((f, i) => {
            const d = Math.max(GMIN - 5, 20 * Math.log10(Math.max(1e-4, g[k] * bandWeights(f)[k])));
            return `${i ? "L" : "M"}${R(fx(f))} ${R(gy(d))}`;
          })
          .join(" ")
      ),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [g, freqs]
  );
  const sumPath = freqs.map((f, i) => `${i ? "L" : "M"}${R(fx(f))} ${R(gy(Math.max(GMIN, Math.min(GMAX, combinedDb(g, f)))))}`).join(" ");

  return (
    <div className={CARD}>
      <CardHead n="04" kicker="Mode 02 · self-fit" title="From audiogram to eight band gains">
        <Pills
          id="shr-fit"
          value={how}
          onChange={setHow}
          items={[
            { k: "joint", label: "Solve together" },
            { k: "naive", label: "Each band alone" },
          ]}
        />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        The NAL-R rule turns hearing thresholds into target gains (the gold circles). The catch is that the eight IIR bands overlap, so setting each band to
        the target at its own centre leaves errors where neighbours add up. Shravan solves all eight gains together, by least squares on the summed response.
        Drag the audiogram, then switch between the two ways of fitting.
      </p>

      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.45fr)]">
        <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2 px-2 pb-2">
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-dust">
              Audiogram ·{" "}
              <span className="text-bone">{source === "self-test" ? "from the self-test" : source === "edited" ? "edited by you" : "typical sloping loss"}</span>
            </p>
          </div>
          <AudiogramEditor
            hl={hl}
            onChange={(v) => {
              setHl(v);
              setSource("edited");
            }}
          />
          <div className="mt-2 flex flex-wrap gap-1.5 px-2">
            {PRESETS.map((pr) => (
              <button
                key={pr.k}
                type="button"
                onClick={() => {
                  setHl(pr.hl);
                  setSource(pr.k === "slope" ? "typical" : "edited");
                }}
                className="rounded-full border border-white/10 px-3 py-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-sand transition-colors hover:border-white/30 hover:text-bone"
              >
                {pr.label}
              </button>
            ))}
          </div>
        </div>

        <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
          <div className="flex flex-wrap items-center justify-between gap-3 px-2 pb-2">
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-dust">Insertion gain</p>
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.14em]">
              <span className="text-dust">worst error · </span>
              <span style={{ color: how === "joint" ? ICE : GOLD }}>
                {err.atTest.toFixed(1)} dB at targets · {err.between.toFixed(1)} dB between
              </span>
            </p>
          </div>
          <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full" role="img" aria-label="Band gains against NAL-R targets">
            {[-20, -10, 0, 10, 20, 30, 40].map((d) => (
              <g key={d}>
                <line x1={p.l} x2={W - p.r} y1={R(gy(d))} y2={R(gy(d))} stroke="#fff" strokeOpacity={d === 0 ? 0.14 : 0.05} />
                <text x={p.l - 8} y={R(gy(d)) + 4} textAnchor="end" fontSize="10.5" fill="#8d8a83">
                  {d}
                </text>
              </g>
            ))}
            {[250, 500, 1000, 2000, 4000].map((f) => (
              <text key={f} x={R(fx(f))} y={Hh - 12} textAnchor="middle" fontSize="10.5" fill="#8d8a83">
                {fmtHz(f)}
              </text>
            ))}
            <text x={14} y={Hh / 2} fontSize="10" fill="#8d8a83" transform={`rotate(-90 14 ${Hh / 2})`} textAnchor="middle">
              gain (dB)
            </text>
            <defs>
              <clipPath id="shr-fit-clip">
                <rect x={p.l} y={p.t} width={W - p.l - p.r} height={Hh - p.t - p.b} />
              </clipPath>
            </defs>
            <g clipPath="url(#shr-fit-clip)">
              {bandPaths.map((d, k) => (
                <path key={k} d={d} fill="none" stroke="#C9DAFE" strokeOpacity="0.28" strokeWidth="1" />
              ))}
              <path d={sumPath} fill="none" stroke={how === "joint" ? ICE : GOLD} strokeWidth="2.4" style={{ transition: "d .5s" }} />
            </g>
            {NAL_F.map((f, i) => (
              <circle key={f} cx={R(fx(f))} cy={R(gy(targets[i]))} r="5.5" fill="none" stroke={GOLD} strokeWidth="1.8" />
            ))}
            {CENTRES.map((c, k) => (
              <text key={k} x={R(fx(c))} y={p.t + 10} textAnchor="middle" fontSize="9" fill="#8d8a83">
                B{k + 1}
              </text>
            ))}
          </svg>
          <div className="flex flex-wrap gap-x-5 gap-y-1 px-2 pt-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">
            <span>
              <span className="text-gold">○</span> NAL-R target
            </span>
            <span>
              <span className="text-blue-soft">—</span> eight bands
            </span>
            <span>
              <span style={{ color: how === "joint" ? ICE : GOLD }}>━</span> what the wearer gets
            </span>
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-px overflow-hidden rounded-[18px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-3">
        <div className="bg-[#07080c]/95 px-6 py-5">
          <p className="font-display text-[30px] leading-none text-gold">{errN.atTest.toFixed(1)} dB</p>
          <p className="mt-2 text-[13px] text-bone">each band alone, worst miss</p>
          <p className="mt-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">this page&apos;s model</p>
        </div>
        <div className="bg-[#07080c]/95 px-6 py-5">
          <p className="font-display text-[30px] leading-none text-blue">{errJ.atTest.toFixed(1)} dB</p>
          <p className="mt-2 text-[13px] text-bone">solved together, worst miss</p>
          <p className="mt-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">this page&apos;s model</p>
        </div>
        <div className="bg-[#07080c]/95 px-6 py-5">
          <p className="font-display text-[30px] leading-none text-bone">≤0.1 / ≤1.9 dB</p>
          <p className="mt-2 text-[13px] text-bone">at targets / in between, needed ±3 dB</p>
          <p className="mt-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">proposal · MATLAB, simulated</p>
        </div>
      </div>
      <Eq>
        NAL-R: X = 0.05·(H₅₀₀ + H₁ₖ + H₂ₖ) · IG(f) = X + 0.31·H(f) + k(f) · k = −17, −8, −3, +1, +1, −1, −2, −2, −2 dB at 250 Hz … 6 kHz
        <br />
        joint fit: choose g₁…g₈ to minimise Σᵢ ( 20·log₁₀ Σₖ gₖ·|Bₖ(fᵢ)| − IG(fᵢ) )²
      </Eq>
      <p className="mt-4 text-[12.5px] leading-relaxed text-dust">
        This page models the bands by their magnitudes only and solves the gains as logs with a few Levenberg–Marquardt steps, so its numbers differ a little
        from the proposal&apos;s MATLAB model, which works on the real IIR responses.
      </p>
    </div>
  );
}

/** Drag each threshold up or down in 5 dB steps. */
function AudiogramEditor({ hl, onChange }: { hl: number[]; onChange: (v: number[]) => void }) {
  const W = 400;
  const Hh = 300;
  const p = { l: 40, r: 18, t: 16, b: 34 };
  const ax = (i: number) => Math.round(p.l + (i / (TEST_F.length - 1)) * (W - p.l - p.r));
  const ay = (l: number) => Math.round(p.t + ((l + 10) / 100) * (Hh - p.t - p.b));
  const svg = useRef<SVGSVGElement | null>(null);
  const drag = useRef<number | null>(null);

  const levelAt = (clientY: number) => {
    const el = svg.current;
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    const y = ((clientY - r.top) / r.height) * Hh;
    const l = ((y - p.t) / (Hh - p.t - p.b)) * 100 - 10;
    return Math.max(0, Math.min(90, Math.round(l / 5) * 5));
  };

  return (
    <svg
      ref={svg}
      viewBox={`0 0 ${W} ${Hh}`}
      className="w-full touch-none select-none"
      role="img"
      aria-label="Editable audiogram"
      onPointerMove={(e) => {
        if (drag.current === null) return;
        const v = levelAt(e.clientY);
        if (v !== hl[drag.current]) onChange(hl.map((x, i) => (i === drag.current ? v : x)));
      }}
      onPointerUp={() => (drag.current = null)}
      onPointerLeave={() => (drag.current = null)}
    >
      {[0, 20, 40, 60, 80].map((l) => (
        <g key={l}>
          <line x1={p.l} x2={W - p.r} y1={ay(l)} y2={ay(l)} stroke="#fff" strokeOpacity="0.06" />
          <text x={p.l - 8} y={ay(l) + 4} textAnchor="end" fontSize="10.5" fill="#8d8a83">
            {l}
          </text>
        </g>
      ))}
      {TEST_F.map((f, i) => (
        <text key={f} x={ax(i)} y={Hh - 12} textAnchor="middle" fontSize="10.5" fill="#8d8a83">
          {fmtHz(f)}
        </text>
      ))}
      <text x={12} y={Hh / 2} fontSize="10" fill="#8d8a83" transform={`rotate(-90 12 ${Hh / 2})`} textAnchor="middle">
        threshold (dB HL)
      </text>
      <polyline points={hl.map((v, i) => `${ax(i)},${ay(v)}`).join(" ")} fill="none" stroke={ICE2} strokeWidth="1.6" />
      {hl.map((v, i) => (
        <g
          key={i}
          className="cursor-ns-resize"
          onPointerDown={(e) => {
            drag.current = i;
            (e.currentTarget.ownerSVGElement as SVGSVGElement | null)?.setPointerCapture?.(e.pointerId);
          }}
        >
          <circle cx={ax(i)} cy={ay(v)} r="16" fill="transparent" />
          <circle cx={ax(i)} cy={ay(v)} r="7" fill="#090a0e" stroke={ICE} strokeWidth="2" />
          <text x={ax(i)} y={ay(v) - 13} textAnchor="middle" fontSize="9.5" fill={ICE2}>
            {v}
          </text>
        </g>
      ))}
    </svg>
  );
}

/** 05 · Wide dynamic range compression, band by band. */
export function Compression() {
  const { hl, bandGainDb, bandCr } = useFit();
  const [band, setBand] = useState(5);
  const [level, setLevel] = useState(65);
  const g0 = bandGainDb[band];
  const cr = bandCr[band];
  const out = wdrcOut(level, g0, cr);

  const W = 520;
  const Hh = 340;
  const p = { l: 46, r: 18, t: 16, b: 38 };
  const LMIN = 20;
  const LMAX = 110;
  const sx = (l: number) => Math.round((p.l + ((l - LMIN) / (LMAX - LMIN)) * (W - p.l - p.r)) * 10) / 10;
  const sy = (l: number) => Math.round((p.t + ((LMAX - l) / (LMAX - LMIN)) * (Hh - p.t - p.b)) * 10) / 10;
  const pts = (fn: (l: number) => number) =>
    Array.from({ length: 91 }, (_, i) => LMIN + i)
      .map((l, i) => `${i ? "L" : "M"}${sx(l)} ${sy(Math.max(LMIN, Math.min(LMAX, fn(l))))}`)
      .join(" ");

  return (
    <div className={CARD}>
      <CardHead n="05" kicker="Mode 03 · compression" title="Soft sounds get the full gain, loud ones get less" />
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        A damaged ear hears soft sounds poorly but finds loud ones just as loud, so a hearing aid cannot add the same gain to everything. Above a knee, each band
        compresses: for every few dB more input, only one more dB comes out. Bands with more loss compress harder. Shravan works these gains out in the log
        domain with log2 and exp2 tables, so the core does subtractions instead of divisions, and an output limiter caps everything.
      </p>
      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
          <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full" role="img" aria-label="Input–output curve of one band">
            {[20, 40, 60, 80, 100].map((l) => (
              <g key={l}>
                <line x1={p.l} x2={W - p.r} y1={sy(l)} y2={sy(l)} stroke="#fff" strokeOpacity="0.05" />
                <line x1={sx(l)} x2={sx(l)} y1={p.t} y2={Hh - p.b} stroke="#fff" strokeOpacity="0.05" />
                <text x={p.l - 8} y={sy(l) + 4} textAnchor="end" fontSize="10.5" fill="#8d8a83">
                  {l}
                </text>
                <text x={sx(l)} y={Hh - 18} textAnchor="middle" fontSize="10.5" fill="#8d8a83">
                  {l}
                </text>
              </g>
            ))}
            <text x={(W + p.l) / 2} y={Hh - 3} textAnchor="middle" fontSize="10" fill="#8d8a83">
              input level in this band (dB SPL)
            </text>
            <text x={12} y={Hh / 2} fontSize="10" fill="#8d8a83" transform={`rotate(-90 12 ${Hh / 2})`} textAnchor="middle">
              output (dB SPL)
            </text>
            <path d={pts((l) => l)} fill="none" stroke="#fff" strokeOpacity="0.2" strokeDasharray="3 4" />
            <path d={pts((l) => l + g0)} fill="none" stroke={GOLD} strokeOpacity="0.55" strokeDasharray="6 5" />
            <line x1={p.l} x2={W - p.r} y1={sy(MPO)} y2={sy(MPO)} stroke="#F5C64A" strokeOpacity="0.5" />
            <text x={W - p.r} y={sy(MPO) - 6} textAnchor="end" fontSize="10" fill="#F5C64A">
              limiter · max output
            </text>
            <line x1={sx(KNEE)} x2={sx(KNEE)} y1={p.t} y2={Hh - p.b} stroke={ICE2} strokeOpacity="0.25" strokeDasharray="2 4" />
            <text x={sx(KNEE) + 5} y={p.t + 12} fontSize="10" fill={ICE2}>
              knee
            </text>
            <path d={pts((l) => wdrcOut(l, g0, cr))} fill="none" stroke={ICE} strokeWidth="2.6" />
            <line x1={sx(level)} x2={sx(level)} y1={sy(out)} y2={Hh - p.b} stroke={ICE} strokeOpacity="0.35" />
            <line x1={p.l} x2={sx(level)} y1={sy(out)} y2={sy(out)} stroke={ICE} strokeOpacity="0.35" />
            <circle cx={sx(level)} cy={sy(out)} r="7" fill={ICE} style={{ filter: "drop-shadow(0 0 8px #8FB3FF)" }} />
          </svg>
          <div className="flex flex-wrap gap-x-5 gap-y-1 px-2 pt-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">
            <span>
              <span className="text-gold">- -</span> same gain for everything
            </span>
            <span>
              <span className="text-blue">━</span> WDRC
            </span>
            <span>· · no aid</span>
          </div>
        </div>
        <div className="space-y-5 rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
          <div>
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Band</p>
            <div className="mt-2 grid grid-cols-4 gap-1.5">
              {CENTRES.map((c, k) => (
                <button
                  key={k}
                  type="button"
                  onClick={() => setBand(k)}
                  aria-pressed={band === k}
                  className={`rounded-[10px] border px-2 py-1.5 font-mono-tech text-[10px] transition-colors ${
                    band === k ? "border-blue bg-blue/15 text-bone" : "border-white/10 text-sand hover:text-bone"
                  }`}
                >
                  B{k + 1} · {fmtHz(Math.round(c / 10) * 10)}
                </button>
              ))}
            </div>
          </div>
          <label className="block">
            <span className="flex justify-between font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">
              <span>Input level</span>
              <span className="text-bone">{level} dB SPL</span>
            </span>
            <input type="range" min={25} max={105} value={level} onChange={(e) => setLevel(+e.target.value)} className="lux-input mt-3 w-full accent-[#8FB3FF]" />
            <span className="mt-1 flex justify-between text-[11px] text-dust">
              <span>whisper</span>
              <span>speech</span>
              <span>shout</span>
            </span>
          </label>
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[14px] border border-white/[0.07] bg-white/[0.06]">
            {[
              ["Loss here", `${Math.round(hlAt(hl, CENTRES[band]))} dB HL`],
              ["Fitted gain here", `${g0.toFixed(1)} dB`],
              ["Ratio", `${cr.toFixed(1)} : 1`],
              ["Gain right now", `${(out - level).toFixed(1)} dB`],
            ].map(([k, v]) => (
              <div key={k} className="bg-[#07080c]/95 px-4 py-3">
                <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">{k}</p>
                <p className="mt-1 font-display text-[20px] text-bone">{v}</p>
              </div>
            ))}
          </div>
          <div className="flex flex-wrap gap-2">
            <Tag>knee {KNEE} dB SPL · illustrative</Tag>
            <Tag color={GOLD}>ratios rise with loss</Tag>
          </div>
        </div>
      </div>
      <Eq>
        gain_dB = G₀ − (1 − 1/CR)·max(0, L − knee) · in fixed point: L = log2-table(envelope), g = exp2-table(gain) · output ≤ limiter
      </Eq>
    </div>
  );
}
