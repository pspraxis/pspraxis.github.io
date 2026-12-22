"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { BONE, CARD, CardHead, GOLD, ICE, ICE2, Pills, Tag } from "../sajag/kit";
import { useFrameLoop } from "../air/useFrameLoop";
import { Coming, WipBanner } from "../wip/Wip";

/*
 * Mk XII · SpecAx, a work-in-progress approximate FIR filter for ECG. Built
 * from the user's research-gap and plan document (Dec 2026). Only the idea is
 * shown. The filter below is an 81-tap Parks–McClellan low-pass with the
 * document's mask (0–40 Hz pass, 50–180 Hz stop, fs 360 Hz), quantised to
 * Q.15. The error models are concept illustrations, not the project's model.
 */

const FS = 360;
const N = 81;
/** First 41 Q.15 codes of the symmetric filter (centre tap last). */
const HALF = [
  -87, -89, -82, -40, 30, 86, 102, 51, -40, -127, -148, -83, 51, 176, 217, 126, -58, -243, -307, -192, 68, 330, 437, 285, -73, -459, -628, -436, 81, 661, 958,
  705, -84, -1072, -1685, -1384, 88, 2501, 5198, 7306, 8105,
];
const CODES = [...HALF, ...HALF.slice(0, 40).reverse()];
const SGN = CODES.map((c) => Math.sign(c));
const Q = 2 ** 15;

const NF = 361; // 0..180 Hz in 0.5 Hz steps
const FREQS = Array.from({ length: NF }, (_, i) => i * 0.5);
const COS = FREQS.map((f) => CODES.map((_, k) => Math.cos((2 * Math.PI * f * k) / FS)));
const SIN = FREQS.map((f) => CODES.map((_, k) => Math.sin((2 * Math.PI * f * k) / FS)));

/** |H| in dB on the 0.5 Hz grid, for real taps in Q.15 codes. */
function respDb(taps: number[]) {
  return FREQS.map((_, i) => {
    let re = 0;
    let im = 0;
    for (let k = 0; k < N; k++) {
      re += taps[k] * COS[i][k];
      im -= taps[k] * SIN[i][k];
    }
    return 10 * Math.log10((re * re + im * im) / (Q * Q) + 1e-14);
  });
}
const EXACT_DB = respDb(CODES);

/** Concept error model: gain part = constant shrink of each code, noise part = a flat floor. */
const gainTaps = (d: number) => CODES.map((c, k) => c - SGN[k] * d);
const floorDb = (d: number) => 10 * Math.log10((CODES.filter((c) => c).length * d * d) / (Q * Q) + 1e-14);

function specOf(db: number[], floor: number) {
  let pMax = -1e9;
  let pMin = 1e9;
  let sMax = -1e9;
  let sAt = 50;
  FREQS.forEach((f, i) => {
    if (f <= 40) {
      pMax = Math.max(pMax, db[i]);
      pMin = Math.min(pMin, db[i]);
    } else if (f >= 50) {
      const v = 10 * Math.log10(10 ** (db[i] / 10) + 10 ** (floor / 10));
      if (v > sMax) {
        sMax = v;
        sAt = f;
      }
    }
  });
  return { ripple: pMax - pMin, att: -sMax, at: sAt };
}

const f1 = (v: number) => Math.round(v * 10) / 10;

/* ------------------------------------------------- shared response plot */

function RespPlot({ db, floor, label, worst }: { db: number[]; floor: number | null; label: string; worst?: { att: number; at: number } }) {
  const W = 860;
  const H = 300;
  const x0 = 60;
  const x1 = W - 20;
  const y0 = 24;
  const y1 = H - 40;
  const X = (f: number) => x0 + (f / 180) * (x1 - x0);
  // +5 dB at the top, −80 dB at the bottom
  const Yd = (v: number) => y0 + ((5 - Math.max(-80, Math.min(5, v))) / 85) * (y1 - y0);
  const path = db.map((v, i) => `${i ? "L" : "M"}${f1(X(FREQS[i]))} ${f1(Yd(v))}`).join(" ");
  const ex = EXACT_DB.map((v, i) => `${i ? "L" : "M"}${f1(X(FREQS[i]))} ${f1(Yd(v))}`).join(" ");
  return (
    <svg viewBox={`0 0 ${W} ${H}`} className="min-w-[640px] w-full" role="img" aria-label={label}>
      {[0, -20, -40, -60, -80].map((v) => (
        <g key={v}>
          <line x1={x0} x2={x1} y1={Yd(v)} y2={Yd(v)} stroke="#fff" strokeOpacity={v === -40 ? 0 : 0.06} />
          <text x={x0 - 8} y={Yd(v) + 4} textAnchor="end" fontSize="10.5" fill="#8d8a83">
            {v} dB
          </text>
        </g>
      ))}
      {[0, 40, 50, 100, 150, 180].map((f) => (
        <text key={f} x={X(f)} y={H - 18} textAnchor="middle" fontSize="10.5" fill={f === 50 ? GOLD : "#8d8a83"}>
          {f} Hz
        </text>
      ))}
      {/* mask */}
      <rect x={X(50)} y={y0} width={X(180) - X(50)} height={Yd(-40) - y0} fill={GOLD} fillOpacity="0.05" />
      <path d={`M${X(0)} ${Yd(-0.25)} L${X(40)} ${Yd(-0.25)} L${X(40)} ${y1}`} fill="none" stroke={GOLD} strokeOpacity="0.35" strokeDasharray="4 4" />
      <path d={`M${X(50)} ${y0} L${X(50)} ${Yd(-40)} L${X(180)} ${Yd(-40)}`} fill="none" stroke={GOLD} strokeWidth="1.4" strokeDasharray="5 4" />
      <text x={X(178)} y={Yd(-40) - 8} textAnchor="end" fontSize="11" fill={GOLD}>
        mask: −40 dB from 50 Hz (mains)
      </text>
      <path d={ex} fill="none" stroke={BONE} strokeOpacity="0.22" strokeWidth="1.2" />
      {floor !== null && floor > -80 && (
        <>
          <line x1={X(0)} x2={X(180)} y1={Yd(floor)} y2={Yd(floor)} stroke={ICE2} strokeOpacity="0.7" strokeDasharray="2 4" />
          <text x={X(2)} y={Yd(floor) - 7} fontSize="10.5" fill={ICE2}>
            noise floor {floor.toFixed(1)} dB
          </text>
        </>
      )}
      <path d={path} fill="none" stroke={ICE} strokeWidth="1.8" />
      {worst && worst.att < 40 && (
        <g>
          <circle cx={f1(X(worst.at))} cy={f1(Yd(-worst.att))} r="9" fill="none" stroke={GOLD} strokeWidth="1.6" />
          <text x={f1(X(worst.at) + 14)} y={f1(Yd(-worst.att) - 10)} fontSize="11" fill={GOLD}>
            breaks the mask
          </text>
        </g>
      )}
    </svg>
  );
}

function Verdict({ att, at, ripple }: { att: number; at: number; ripple: number }) {
  const ok = att >= 40 && ripple <= 0.5;
  return (
    <div className="grid gap-px overflow-hidden rounded-[18px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-3">
      <div className="bg-[#07080c] px-5 py-4">
        <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">Worst stopband</p>
        <p className="font-display mt-1 text-[22px] text-bone">
          {att.toFixed(1)} dB <span className="text-[13px] text-dust">at {at} Hz</span>
        </p>
      </div>
      <div className="bg-[#07080c] px-5 py-4">
        <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">Passband ripple</p>
        <p className="font-display mt-1 text-[22px] text-bone">{ripple.toFixed(2)} dB</p>
      </div>
      <div className="bg-[#07080c] px-5 py-4">
        <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">Mask</p>
        <p className="font-display mt-1 text-[22px]" style={{ color: ok ? ICE : GOLD }}>
          {ok ? "Met" : "Broken"}
        </p>
      </div>
    </div>
  );
}

/* ------------------------------------------------------ 01 · levels */

type Level = "coef" | "arith" | "arch";
const LEVELS: Record<Level, { t: string; d: string }> = {
  coef: {
    t: "Coefficient level",
    d: "Fewer bits or CSD digits in the stored coefficients. The error is a fixed change in each tap: linear and predictable, and prior work already designs against it.",
  },
  arith: {
    t: "Arithmetic level",
    d: "Approximate multipliers, compressors, adders and truncated columns. The error depends on the data: part acts like a gain change, part like a DC offset, the rest like noise and spurs. Papers judge it with time-domain scores only. This is where SpecAx works.",
  },
  arch: {
    t: "Architecture level",
    d: "Approximate lookup tables, approximate accumulation and runtime gating. The error interacts with the structure, for example bias piling up in sum-of-products trees.",
  },
};

function Levels() {
  const [lv, setLv] = useState<Level>("arith");
  const [t, setT] = useState(0);
  const ref = useFrameLoop((dt) => setT((v) => v + dt));
  const taps = 6;
  const hot = (k: Level) => (lv === k ? 1 : 0.25);
  return (
    <div className={CARD} ref={ref}>
      <CardHead n="01" kicker="The filter" title="Where the error gets in">
        <Pills
          id="specax-level"
          value={lv}
          onChange={setLv}
          items={[
            { k: "coef", label: "Coefficients" },
            { k: "arith", label: "Arithmetic" },
            { k: "arch", label: "Architecture" },
          ]}
        />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        An FIR filter multiplies the last N samples by N fixed coefficients and adds them up. Here it cleans a wearable ECG: it keeps 0–40 Hz, where the
        heartbeat lives, and must remove 50 Hz mains hum and muscle noise by at least 40 dB. Approximate hardware can bend that sum at three places.
      </p>
      <div className="mt-8 overflow-x-auto rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
        <svg viewBox="0 0 900 250" className="min-w-[680px] w-full" role="img" aria-label="FIR tap chain with the three places approximation can enter">
          {/* delay line */}
          {/* moving samples */}
          {Array.from({ length: 4 }, (_, k) => {
            const p = (t * 0.25 + k / 4) % 1;
            return <circle key={k} cx={f1(80 + p * 720)} cy="49" r="4" fill={BONE} fillOpacity={0.8 * (1 - Math.abs(p - 0.5))} />;
          })}
          <text x="30" y="52" fontSize="11" fill="#8d8a83">
            ECG in
          </text>
          {Array.from({ length: taps }, (_, i) => {
            const x = 110 + i * 125;
            return (
              <g key={i}>
                <rect x={x} y="34" width="60" height="30" rx="8" fill="#0d0e13" stroke="#fff" strokeOpacity="0.15" />
                <text x={x + 30} y="54" textAnchor="middle" fontSize="11" fill="#8d8a83">
                  z⁻¹
                </text>
                <line x1={x + 30} y1="64" x2={x + 30} y2="98" stroke="#fff" strokeOpacity="0.15" />
                {/* coefficient */}
                <rect x={x + 2} y="98" width="56" height="22" rx="6" fill={GOLD} fillOpacity={0.08 * hot("coef") + 0.02} stroke={GOLD} strokeOpacity={0.7 * hot("coef")} />
                <text x={x + 30} y="113" textAnchor="middle" fontSize="10" fill={GOLD} fillOpacity={0.3 + 0.7 * hot("coef")}>
                  h{i}
                </text>
                {/* multiplier */}
                <circle cx={x + 30} cy="148" r="16" fill={ICE} fillOpacity={0.12 * hot("arith") + 0.02} stroke={ICE} strokeOpacity={0.8 * hot("arith") + 0.1} />
                <text x={x + 30} y="153" textAnchor="middle" fontSize="14" fill={ICE2}>
                  ×
                </text>
                <line x1={x + 30} y1="164" x2={x + 30} y2="196" stroke="#fff" strokeOpacity="0.15" />
                {i < taps - 1 && <line x1={x + 60} y1="49" x2={x + 125} y2="49" stroke="#fff" strokeOpacity="0.15" />}
              </g>
            );
          })}
          <line x1="80" y1="49" x2="110" y2="49" stroke="#fff" strokeOpacity="0.15" />
          {/* adder tree */}
          <rect x="110" y="196" width="685" height="26" rx="10" fill={ICE} fillOpacity={0.08 * hot("arch") + 0.02} stroke={ICE2} strokeOpacity={0.6 * hot("arch") + 0.1} />
          <text x="452" y="213" textAnchor="middle" fontSize="11" fill={ICE2}>
            Σ adder tree / accumulator
          </text>
          <line x1="795" y1="209" x2="840" y2="209" stroke="#fff" strokeOpacity="0.2" />
          <text x="846" y="213" fontSize="11" fill="#8d8a83">
            y[n]
          </text>
        </svg>
      </div>
      <motion.div key={lv} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="mt-5 rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
        <p className="font-display text-[20px] text-bone">{LEVELS[lv].t}</p>
        <p className="mt-2 max-w-3xl text-[13.5px] leading-relaxed text-sand">{LEVELS[lv].d}</p>
      </motion.div>
    </div>
  );
}

/* --------------------------------------------------------- 02 · gap */

const GAP_D = 18;

function Gap() {
  const [m, setM] = useState<"gain" | "noise">("gain");
  const gainDb = useMemo(() => respDb(gainTaps(GAP_D)), []);
  const floor = floorDb(GAP_D);
  const db = m === "gain" ? gainDb : EXACT_DB;
  const fl = m === "gain" ? null : floor;
  const s = specOf(db, fl ?? -200);
  return (
    <div className={CARD}>
      <CardHead n="02" kicker="The gap" title="Same error score, different filter">
        <Pills
          id="specax-gap"
          value={m}
          onChange={setM}
          items={[
            { k: "gain", label: "Multiplier A" },
            { k: "noise", label: "Multiplier B" },
          ]}
        />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        Approximate filter papers pick their multipliers by time-domain error scores such as NMED or MSE, and rarely check the frequency mask. Both
        multipliers here have exactly the same error power. A&apos;s error acts like a small gain change on every coefficient; B&apos;s is pure noise. A
        breaks the mask, right at the 50 Hz mains edge. B passes easily. A time-domain score cannot tell them apart.
      </p>
      <div className="mt-8 overflow-x-auto rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
        <RespPlot db={db} floor={fl} worst={s} label="Effective frequency response against the ECG mask" />
      </div>
      <div className="mt-5">
        <Verdict att={s.att} at={s.at} ripple={s.ripple} />
      </div>
      <p className="mt-4 text-[12.5px] text-dust">
        The faint line is the exact filter: an 81-tap Parks–McClellan low-pass in Q.15. The two error models are illustrations of the idea, not the project&apos;s
        multipliers.
      </p>
    </div>
  );
}

/* -------------------------------------------------------- 03 · idea */

function Idea() {
  const [lvl, setLvl] = useState(14);
  const [pre, setPre] = useState(false);
  const [bias, setBias] = useState(false);
  const gainDb = useMemo(() => respDb(gainTaps(lvl)), [lvl]);
  // the residual (noise) part is smaller than the gain part
  const floor = floorDb(lvl * 0.45);
  const db = pre ? EXACT_DB : gainDb;
  const s = specOf(db, floor);
  const B = bias ? 0 : Math.round(lvl * 20.5);
  const parts = [
    { k: "Gain", v: pre ? 0 : 1, c: GOLD, d: pre ? "cancelled by pre-distorted coefficients" : "shrinks every coefficient" },
    { k: "Bias", v: bias ? 0 : 0.6, c: ICE2, d: bias ? "cancelled by a constant" : `output offset of ${B} LSB` },
    { k: "Residual", v: 0.45, c: ICE, d: "a noise floor: the real budget" },
  ];
  return (
    <div className={CARD}>
      <CardHead n="03" kicker="The idea · concept" title="Split the error, cancel what is free" />
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        SpecAx splits each tap&apos;s arithmetic error into a gain part, a bias part and a leftover noise part, and predicts the filter&apos;s real frequency
        response from them without simulating. The gain part is cancelled by storing slightly adjusted coefficients, and the bias part by a constant in the
        accumulator: both cost no hardware. Only the noise is left, and that budget is then spent tap by tap. Push the approximation up, then switch the fixes on.
      </p>
      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.9fr)]">
        <div className="flex flex-col gap-4">
          <label className="block rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
            <span className="flex justify-between font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">
              <span>How much is approximated</span>
              <span className="text-bone">{Math.round((lvl / 24) * 100)}%</span>
            </span>
            <input type="range" min={0} max={24} step={1} value={lvl} onChange={(e) => setLvl(+e.target.value)} className="lux-input mt-3 w-full accent-[#8FB3FF]" />
            <span className="mt-1 flex justify-between text-[11px] text-dust">
              <span>exact</span>
              <span>aggressive</span>
            </span>
          </label>
          <div className="flex flex-wrap gap-2">
            {[
              { on: pre, set: setPre, l: "Gain pre-distortion" },
              { on: bias, set: setBias, l: "Bias cancellation" },
            ].map((b) => (
              <button
                key={b.l}
                type="button"
                onClick={() => b.set(!b.on)}
                aria-pressed={b.on}
                className={`h-9 rounded-full border px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.14em] transition-colors ${
                  b.on ? "border-bone bg-bone text-void" : "border-white/15 text-sand hover:text-bone"
                }`}
              >
                {b.on ? "✓ " : ""}
                {b.l}
              </button>
            ))}
          </div>
          <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Error of each tap</p>
            <div className="mt-4 space-y-3">
              {parts.map((p) => (
                <div key={p.k}>
                  <div className="flex justify-between text-[13px]">
                    <span className="text-bone">{p.k}</span>
                    <span className="text-dust">{p.d}</span>
                  </div>
                  <div className="lux-track relative mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                    <motion.div className="absolute inset-y-0 left-0 rounded-full" animate={{ width: `${p.v * (lvl / 24) * 100}%` }} style={{ background: p.c }} />
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <div className="overflow-x-auto rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
            <RespPlot db={db} floor={lvl ? floor : null} worst={s} label="Predicted response with the error split and cancelled" />
          </div>
          <Verdict att={s.att} at={s.at} ripple={s.ripple} />
        </div>
      </div>
      <p className="mt-4 text-[12.5px] text-dust">Concept model in your browser, not the project&apos;s pilot or its numbers.</p>
    </div>
  );
}

/* ------------------------------------------------- 04 · linear phase */

const ECG_LEN = 432; // 1.2 s at 360 Hz
const ecgAt = (n: number) => {
  const t = (n % 288) / FS; // a beat every 0.8 s
  const g = (c: number, w: number, a: number) => a * Math.exp(-(((t - c) / w) ** 2));
  return g(0.16, 0.025, 0.12) - g(0.31, 0.008, 0.12) + g(0.33, 0.009, 1) - g(0.35, 0.01, 0.25) + g(0.56, 0.05, 0.3);
};
const ECG = Array.from({ length: ECG_LEN + N }, (_, n) => ecgAt(n));

/** Exaggerated per-tap errors so the phase effect is visible. */
const ERR = Array.from({ length: N }, (_, k) => {
  const s = Math.sin(k * 12.9898) * 43758.5453;
  return (s - Math.floor(s) - 0.5) * 3400;
});
const FOLDED = CODES.map((c, k) => c + ERR[Math.min(k, N - 1 - k)]);
// same error sizes, but the mirrored taps err in opposite directions
const UNFOLDED = CODES.map((c, k) => c + ERR[Math.min(k, N - 1 - k)] * (k < 40 ? 1 : k > 40 ? -1 : 0));

const filt = (taps: number[]) =>
  Array.from({ length: ECG_LEN }, (_, n) => {
    let y = 0;
    for (let k = 0; k < N; k++) y += taps[k] * ECG[n + N - 1 - k];
    return y / Q;
  });
const Y_EXACT = filt(CODES);
const Y_FOLD = filt(FOLDED);
const Y_UNF = filt(UNFOLDED);

function Phase() {
  const [m, setM] = useState<"fold" | "unf">("fold");
  const [t, setT] = useState(0);
  const ref = useFrameLoop((dt) => setT((v) => v + dt));
  const pair = Math.floor(t * 4) % 41;
  const taps = m === "fold" ? FOLDED : UNFOLDED;
  const y = m === "fold" ? Y_FOLD : Y_UNF;
  const W = 860;
  const bx = (k: number) => 40 + k * 9.6;
  const maxC = 8105 + 3400;
  const yy = (v: number) => 250 - v * 70;
  const px = (n: number) => 40 + (n / (ECG_LEN - 1)) * 780;
  const line = (arr: number[]) => arr.map((v, n) => `${n ? "L" : "M"}${f1(px(n))} ${f1(yy(v))}`).join(" ");
  return (
    <div className={CARD} ref={ref}>
      <CardHead n="04" kicker="Linear phase · by construction" title="Fold the filter, and the heartbeat keeps its shape">
        <Pills
          id="specax-phase"
          value={m}
          onChange={setM}
          items={[
            { k: "fold", label: "Folded (SpecAx)" },
            { k: "unf", label: "Not folded" },
          ]}
        />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        The filter is symmetric, so each mirrored pair of samples is added first and then shares one multiplier. Whatever that multiplier gets wrong, it gets
        wrong for both taps of the pair, so the filter stays symmetric and its phase stays exactly linear: every frequency is delayed by the same 40 samples.
        Approximation can only add noise, never bend the QRS complex. Without folding, the two taps err differently and the waveform is distorted.
      </p>
      <div className="mt-8 overflow-x-auto rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
        <svg viewBox={`0 0 ${W} 340`} className="min-w-[640px] w-full" role="img" aria-label="Symmetric taps and the filtered ECG beat">
          <line x1="40" x2={bx(80)} y1="80" y2="80" stroke="#fff" strokeOpacity="0.08" />
          {taps.map((c, k) => {
            const h = (c / maxC) * 60;
            const lit = m === "fold" && (k === pair || k === N - 1 - pair);
            return <rect key={k} x={f1(bx(k) - 3)} y={f1(h > 0 ? 80 - h : 80)} width="6" height={f1(Math.max(1, Math.abs(h)))} rx="2" fill={lit ? GOLD : ICE} fillOpacity={lit ? 1 : 0.55} />;
          })}
          {m === "fold" && (
            <path
              d={`M${f1(bx(pair))} 150 Q ${f1((bx(pair) + bx(N - 1 - pair)) / 2)} ${f1(150 + 18 + (40 - pair) * 0.6)} ${f1(bx(N - 1 - pair))} 150`}
              fill="none"
              stroke={GOLD}
              strokeOpacity="0.7"
            />
          )}
          <text x="40" y="22" fontSize="11" fill="#8d8a83">
            81 approximate taps (errors exaggerated to be visible)
          </text>
          <path d={line(Y_EXACT)} fill="none" stroke={BONE} strokeOpacity="0.4" strokeDasharray="4 4" strokeWidth="1.4" />
          <path d={line(y)} fill="none" stroke={m === "fold" ? ICE : GOLD} strokeWidth="1.8" />
          <text x="40" y="330" fontSize="11" fill="#8d8a83">
            filtered ECG · dashed = exact filter
          </text>
        </svg>
      </div>
    </div>
  );
}

/* ---------------------------------------------------- 05 · architecture */

const SCHED = HALF.map((c) => Math.max(1, Math.min(7, Math.round(9 - Math.log2(Math.abs(c) + 2))))); // example per-tap levels

function Arch() {
  const [t, setT] = useState(0);
  const ref = useFrameLoop((dt) => setT((v) => v + dt));
  const cyc = Math.floor(t * 6);
  const k = cyc % 41;
  const lead = Math.floor(cyc / 41) % 12;
  const lv = SCHED[k];
  return (
    <div className={CARD} ref={ref}>
      <CardHead n="05" kicker="Candidate architecture · concept" title="One time-shared MAC for every lead">
        <Tag color={GOLD}>architecture A</Tag>
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        ECG arrives only 360 times a second, so a fully parallel filter would sit idle almost all the time. The plan is one folded multiply-accumulate unit
        shared by all 12 leads. A small table tells the multiplier how many low columns to switch off on each tap, so the per-tap budget becomes a real
        hardware feature. The adjusted coefficients and the bias constant live in the ROM and the accumulator&apos;s start value, so they cost nothing.
      </p>
      <div className="mt-8 overflow-x-auto rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
        <svg viewBox="0 0 900 300" className="min-w-[680px] w-full" role="img" aria-label="Folded time-shared MAC with per-tap accuracy levels">
          {[
            { x: 20, y: 110, w: 130, t: "Sample RAM", s: `lead ${lead + 1} of 12` },
            { x: 190, y: 110, w: 130, t: "Pre-adder", s: `x[n−${k}] + x[n−${80 - k}]` },
            { x: 560, y: 110, w: 140, t: "Accumulator", s: "starts at −B" },
          ].map((b) => (
            <g key={b.t}>
              <rect x={b.x} y={b.y} width={b.w} height="64" rx="14" fill="#fff" fillOpacity="0.03" stroke={ICE} strokeOpacity="0.4" />
              <text x={b.x + b.w / 2} y={b.y + 28} textAnchor="middle" fontSize="12.5" fill={BONE}>
                {b.t}
              </text>
              <text x={b.x + b.w / 2} y={b.y + 47} textAnchor="middle" fontSize="10.5" fill={ICE2}>
                {b.s}
              </text>
            </g>
          ))}
          {/* multiplier with PP grid */}
          <rect x="360" y="86" width="160" height="112" rx="16" fill={ICE} fillOpacity="0.05" stroke={ICE} strokeOpacity="0.6" />
          <text x="440" y="104" textAnchor="middle" fontSize="11.5" fill={BONE}>
            accuracy-configurable ×
          </text>
          {Array.from({ length: 6 }, (_, r) =>
            Array.from({ length: 12 }, (_, c) => {
              const col = 11 - c + r; // column weight, low on the right
              const off = col - r < lv;
              return <rect key={`${r}-${c}`} x={378 + c * 10.5} y={114 + r * 12} width="8" height="9" rx="2" fill={off ? "#3a3833" : ICE} fillOpacity={off ? 0.6 : 0.65} />;
            }),
          )}
          <text x="440" y="214" textAnchor="middle" fontSize="10.5" fill={GOLD}>
            {lv} low columns off
          </text>
          {/* ROM + level LUT */}
          <rect x="360" y="16" width="160" height="44" rx="12" fill={GOLD} fillOpacity="0.05" stroke={GOLD} strokeOpacity="0.5" />
          <text x="440" y="36" textAnchor="middle" fontSize="11.5" fill={BONE}>
            Coefficient ROM
          </text>
          <text x="440" y="51" textAnchor="middle" fontSize="10" fill={GOLD}>
            pre-distorted c′{k}
          </text>
          <rect x="360" y="236" width="160" height="44" rx="12" fill={GOLD} fillOpacity="0.05" stroke={GOLD} strokeOpacity="0.5" />
          <text x="440" y="256" textAnchor="middle" fontSize="11.5" fill={BONE}>
            Level LUT
          </text>
          <text x="440" y="271" textAnchor="middle" fontSize="10" fill={GOLD}>
            tap {k} → level {lv}
          </text>
          <rect x="190" y="236" width="130" height="44" rx="12" fill="#fff" fillOpacity="0.03" stroke="#fff" strokeOpacity="0.2" />
          <text x="255" y="256" textAnchor="middle" fontSize="11.5" fill={BONE}>
            Tap / lead counter
          </text>
          <text x="255" y="271" textAnchor="middle" fontSize="10" fill={ICE2}>
            k = {k}
          </text>
          <g stroke="#fff" strokeOpacity="0.2" fill="none">
            <path d="M150 142 H190" />
            <path d="M320 142 H360" />
            <path d="M520 142 H560" />
            <path d="M700 142 H760" />
            <path d="M440 60 V86" />
            <path d="M440 236 V198" />
            <path d="M320 258 H360" />
          </g>
          {[
            [150, 190],
            [320, 360],
            [520, 560],
          ].map(([a, b], i) => (
            <circle key={i} cx={f1(a + (((t * 1.5 + i * 0.3) % 1) * (b - a)))} cy="142" r="3.5" fill={GOLD} />
          ))}
          <text x="770" y="146" fontSize="12" fill={BONE}>
            y[n]
          </text>
          <text x="770" y="164" fontSize="10.5" fill="#8d8a83">
            per lead
          </text>
        </svg>
      </div>
      <p className="mt-4 text-[12.5px] text-dust">The level per tap shown here is an example schedule. The real one comes out of SpecAx&apos;s allocator.</p>
    </div>
  );
}

/* --------------------------------------------------------- 06 · plan */

const WEEKS = [
  { w: "1", a: 1, b: 1, k: "Read LAC and the key papers; MIT-BIH downloaded; pilot ported to real ECG" },
  { w: "2–3", a: 2, b: 3, k: "E0: exact folded-MAC and MCM baselines, Genus runs, SAIF flow" },
  { w: "3–4", a: 3, b: 4, k: "E1–E2: error score versus mask; model checked against the netlist" },
  { w: "5–6", a: 5, b: 6, k: "E3–E4: pre-distortion, greedy allocator, accuracy-configurable RTL" },
  { w: "7", a: 7, b: 7, k: "E5: Pan–Tompkins QRS detection and a tiny CNN on approximate output" },
  { w: "8", a: 8, b: 8, k: "E6: machine-learning co-design option" },
  { w: "9–10", a: 9, b: 10, k: "Writing, figures and fairness re-runs" },
];

function Plan() {
  return (
    <div className={CARD}>
      <CardHead n="06" kicker="The plan" title="Ten weeks to a paper draft">
        <Tag color={GOLD}>planned</Tag>
      </CardHead>
      <div className="mt-8 space-y-2.5">
        {WEEKS.map((r, i) => (
          <div key={r.w} className="grid items-center gap-4 md:grid-cols-[70px_minmax(0,1fr)_minmax(0,1.3fr)]">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-blue">wk {r.w}</p>
            <div className="lux-track relative h-2 overflow-hidden rounded-full bg-white/[0.05]">
              <motion.div
                className="absolute inset-y-0 rounded-full"
                style={{ left: `${((r.a - 1) / 10) * 100}%`, background: i % 2 ? `${ICE}88` : `${ICE}55` }}
                initial={{ width: 0 }}
                whileInView={{ width: `${((r.b - r.a + 1) / 10) * 100}%` }}
                viewport={{ once: true }}
                transition={{ duration: 0.6, delay: i * 0.06 }}
              />
            </div>
            <p className="text-[13.5px] leading-snug text-sand">{r.k}</p>
          </div>
        ))}
      </div>
      <p className="mt-6 text-[12.5px] text-dust">
        Fair comparison is part of the plan: same word lengths and throughput as the exact designs, spectral checks on the synthesised netlist, and power from
        real ECG switching activity.
      </p>
    </div>
  );
}

/* ------------------------------------------------------ 07 · coming */

const COMING = [
  { k: "Theory", d: "The gain, bias and noise split, and how it predicts the effective response, noise floor and SNR in closed form." },
  { k: "Algorithm", d: "Pre-distortion, bias cancellation and the tap-by-tap spectral-budget allocator, checked bit for bit." },
  { k: "Architecture", d: "The folded time-shared MAC with its accuracy-configurable multiplier and per-tap level table." },
  {
    k: "Results",
    d: "Area, energy per sample and mask compliance on the netlist, plus QRS detection and beat classification on MIT-BIH. A Python pilot already shows 46% → 59% of partial-product bits removed at the same mask.",
  },
];
const BASELINES = [
  "Gupta, Li, Gupta · LAC: Learned Approximate Computing (DATE, 2022)",
  "Voronenko, Püschel · Multiplierless multiple constant multiplication (ACM TALG, 2007)",
  "Park, Meher · Shared-LUT distributed-arithmetic FIR (IEEE TCAS-II, 2014)",
  "Aksoy et al. · THETIS, approximate MCM under an error constraint (ISCAS, 2015)",
  "Prabakaran et al. · XBioSiP, approximate ECG processing end to end (DAC, 2019)",
  "Mrazek et al. · EvoApprox8b approximate component library (DATE, 2017)",
];

/** Visual section for the Mk XII SpecAx mission page (work in progress). */
export function SpecaxVisuals() {
  return (
    <section className="py-10">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="label">03 · Engineering · work in progress</p>
          <h2 className="font-display mt-4 text-[34px] leading-none text-bone sm:text-[52px]">The idea behind SpecAx</h2>
        </div>
        <p className="max-w-[400px] text-[13.5px] leading-relaxed text-dust md:text-right">
          Where approximate hardware hurts a filter, why today&apos;s error scores miss it, and how SpecAx keeps the mask, as live animations.
        </p>
      </div>
      <div className="space-y-4">
        <WipBanner>
          This mission is being built right now. Below are animations of the idea and the problem it solves. The theory, the algorithm, the architecture and
          the results will be added here when the work is complete. The only result so far is a short Python pilot; every other number is a target or a
          concept illustration.
        </WipBanner>
        <Levels />
        <Gap />
        <Idea />
        <Phase />
        <Arch />
        <Plan />
        <Coming n="07" items={COMING} baselines={BASELINES} />
      </div>
    </section>
  );
}
