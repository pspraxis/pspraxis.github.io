"use client";

import React, { useEffect, useRef, useState } from "react";
import { CARD, CardHead, Eq, GOLD, ICE, ICE2, Pills, Tag } from "../sajag/kit";
import { CENTRES, MPO, NB, fmtHz, gauss, hlAt, rng, wdrcOut } from "./model";
import { useFit } from "./state";

/*
 * 06 · Aid mode, band by band: speech plus a fan, through noise suppression
 * and compression, against the wearer's hearing threshold.
 * 07 · The 32-tap NLMS feedback canceller, actually running in the browser.
 * Both are simplified models that show how the blocks behave; the levels
 * are illustrative, not measurements.
 */

/** Run a callback every animation frame while the element is on screen. */
function useFrameLoop(cb: (dt: number) => void, active: boolean) {
  const ref = useRef<HTMLDivElement | null>(null);
  const cbRef = useRef(cb);
  useEffect(() => {
    cbRef.current = cb;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return;
    let raf = 0;
    let last = 0;
    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    const tick = (t: number) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      if (visible) cbRef.current(dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [active]);
  return ref;
}

/* Levels on one illustrative dB HL scale, so they compare with the audiogram. */
const SPEECH = [52, 54, 52, 48, 44, 40, 38, 36]; // speech peaks per band
const FAN = [60, 56, 50, 42, 35, 28, 22, 18];
const QUIET = [15, 12, 10, 8, 6, 5, 5, 5];
const pw = (a: number, b: number) => 10 * Math.log10(Math.pow(10, a / 10) + Math.pow(10, b / 10));

export function AidLive() {
  const { hl, bandGainDb, bandCr } = useFit();
  const [room, setRoom] = useState<"quiet" | "fan">("fan");
  const [aid, setAid] = useState(true);
  const [ns, setNs] = useState(true);
  const [t, setT] = useState(0);
  const ref = useFrameLoop((dt) => setT((v) => v + dt), true);

  const noise = room === "fan" ? FAN : QUIET;
  const bands = CENTRES.map((c, k) => {
    const e = (0.5 + 0.5 * Math.sin(2 * Math.PI * 3.3 * t + k * 0.7)) * (0.55 + 0.45 * Math.sin(2 * Math.PI * 0.7 * t + 1.3));
    const s = SPEECH[k] + 20 * Math.log10(Math.max(0.1, Math.pow(e, 1.2)));
    const L = pw(s, noise[k]);
    const Lpk = pw(SPEECH[k], noise[k]);
    // noise suppression: the band's level over its tracked noise floor sets the cut
    const nsOf = (lv: number) => (aid && ns ? -Math.min(12, Math.max(0, (8 - (lv - noise[k])) * 1.4)) : 0);
    const gainOf = (lv: number) => (aid ? wdrcOut(lv + nsOf(lv), bandGainDb[k], bandCr[k]) - lv : 0);
    const gain = gainOf(L);
    const gPk = gainOf(Lpk);
    const thr = hlAt(hl, c);
    const sPk = Math.min(MPO, SPEECH[k] + gPk);
    return {
      c,
      L,
      sOut: Math.min(MPO, s + gain),
      nOut: Math.min(MPO, noise[k] + gainOf(noise[k] + 3)),
      thr,
      nsG: nsOf(L),
      heard: sPk > thr && SPEECH[k] - noise[k] > -3,
    };
  });
  const audible = bands.filter((b) => b.heard).length;
  const loudestNoise = Math.max(...bands.map((b) => b.nOut));

  const W = 620;
  const Hh = 320;
  const p = { l: 46, r: 14, t: 16, b: 40 };
  const sy = (d: number) => Math.round((p.t + ((110 - Math.max(0, d)) / 110) * (Hh - p.t - p.b)) * 10) / 10;
  const col = (W - p.l - p.r) / NB;
  const cx = (k: number) => Math.round(p.l + col * k + col / 2);
  const thrPts = bands.map((b, k) => `${cx(k)},${sy(b.thr)}`).join(" ");

  return (
    <div className={CARD} ref={ref}>
      <CardHead n="06" kicker="Mode 03 · aid, band by band" title="Speech next to a fan, through all eight bands">
        <div className="flex flex-wrap gap-2">
          <Pills
            id="shr-room"
            value={room}
            onChange={setRoom}
            items={[
              { k: "quiet", label: "Quiet room" },
              { k: "fan", label: "Next to a fan" },
            ]}
          />
        </div>
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        This is the proposal&apos;s live demo in miniature: hear speech as someone with the loss would, then through Shravan, then with noise suppression on
        next to a fan. Each column is one band. The gold line is the wearer&apos;s threshold: anything under it is lost. Turn the aid and noise suppression on
        and off.
      </p>
      <div className="mt-6 flex flex-wrap gap-2">
        {[
          { on: aid, set: () => setAid((v) => !v), label: "Aid" },
          { on: ns, set: () => setNs((v) => !v), label: "Noise suppression", dis: !aid },
        ].map((b) => (
          <button
            key={b.label}
            type="button"
            aria-pressed={b.on}
            disabled={b.dis}
            onClick={b.set}
            className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] transition-colors disabled:opacity-35 ${
              b.on ? "border-blue/60 bg-blue/10 text-bone" : "border-white/10 text-sand"
            }`}
          >
            <span className={`h-2 w-2 rounded-full ${b.on ? "bg-blue" : "bg-white/20"}`} />
            {b.label} {b.on ? "on" : "off"}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-[minmax(0,1.5fr)_minmax(0,1fr)]">
        <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
          <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full" role="img" aria-label="Band levels before and after the aid">
            {[20, 40, 60, 80, 100].map((d) => (
              <g key={d}>
                <line x1={p.l} x2={W - p.r} y1={sy(d)} y2={sy(d)} stroke="#fff" strokeOpacity="0.05" />
                <text x={p.l - 8} y={sy(d) + 4} textAnchor="end" fontSize="10.5" fill="#8d8a83">
                  {d}
                </text>
              </g>
            ))}
            <text x={12} y={Hh / 2} fontSize="10" fill="#8d8a83" transform={`rotate(-90 12 ${Hh / 2})`} textAnchor="middle">
              level (dB HL, illustrative)
            </text>
            {bands.map((b, k) => {
              const x = cx(k);
              const bw = Math.round(col * 0.26);
              return (
                <g key={k}>
                  <rect x={x - bw - 2} y={sy(b.L)} width={bw} height={Math.max(0, sy(0) - sy(b.L))} rx="3" fill="#ffffff" fillOpacity="0.14" />
                  <rect x={x + 2} y={sy(b.nOut)} width={bw} height={Math.max(0, sy(0) - sy(b.nOut))} rx="3" fill={ICE} fillOpacity="0.22" />
                  <rect x={x + 2} y={sy(b.sOut) - 2} width={bw} height={4} rx="2" fill={b.heard ? ICE : "#5a6270"} />
                  <text x={x} y={Hh - 22} textAnchor="middle" fontSize="10.5" fill="#8d8a83">
                    {fmtHz(Math.round(b.c / 10) * 10)}
                  </text>
                  {b.nsG < -0.5 && (
                    <text x={x + 2 + bw / 2} y={sy(b.nOut) - 6} textAnchor="middle" fontSize="9" fill={ICE2}>
                      {Math.round(b.nsG)}
                    </text>
                  )}
                </g>
              );
            })}
            <polyline points={thrPts} fill="none" stroke={GOLD} strokeWidth="2" />
            <line x1={p.l} x2={W - p.r} y1={sy(MPO)} y2={sy(MPO)} stroke="#F5C64A" strokeOpacity="0.35" strokeDasharray="3 4" />
            <text x={W - p.r} y={sy(MPO) - 5} textAnchor="end" fontSize="9.5" fill="#F5C64A">
              output cap
            </text>
            <text x={(W + p.l) / 2} y={Hh - 5} textAnchor="middle" fontSize="10" fill="#8d8a83">
              band centre (Hz)
            </text>
          </svg>
          <div className="flex flex-wrap gap-x-5 gap-y-1 px-2 pt-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">
            <span>
              <span className="inline-block h-2 w-3 rounded-sm bg-white/20 align-middle" /> at the microphone
            </span>
            <span>
              <span className="inline-block h-2 w-3 rounded-sm bg-blue/30 align-middle" /> noise at the ear
            </span>
            <span>
              <span className="inline-block h-1 w-3 rounded-sm bg-blue align-middle" /> speech at the ear
            </span>
            <span>
              <span className="text-gold">━</span> wearer&apos;s threshold
            </span>
          </div>
        </div>
        <div className="flex flex-col gap-4">
          <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Speech bands the wearer can hear</p>
            <p className="font-display mt-3 text-[52px] leading-none" style={{ color: audible >= 6 ? ICE : GOLD }}>
              {audible} <span className="text-[24px] text-dust">/ 8</span>
            </p>
            <div className="mt-4 flex gap-1">
              {bands.map((b, k) => (
                <span key={k} className="h-2 flex-1 rounded-full transition-colors" style={{ background: b.heard ? ICE : "rgba(255,255,255,0.08)" }} />
              ))}
            </div>
            <p className="mt-4 text-[13px] leading-relaxed text-sand">
              {!aid
                ? "Without the aid, the quiet high bands, where consonants like s, f and th live, fall under the wearer's threshold."
                : room === "fan"
                  ? ns
                    ? "Noise suppression turns down the low bands where the fan dominates, so the fan is not amplified along with the speech. Speech buried under the fan in a band cannot be rescued, only kept from getting louder."
                    : "With noise suppression off, the aid amplifies the fan as faithfully as the speech."
                  : "Compression lifts the soft high bands over the threshold without making loud sounds too loud."}
            </p>
          </div>
          {aid && room === "fan" && (
            <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Loudest fan band at the ear</p>
              <p className="font-display mt-3 text-[34px] leading-none" style={{ color: ns ? ICE : GOLD }}>
                {Math.round(loudestNoise)} <span className="text-[18px] text-dust">dB HL</span>
              </p>
            </div>
          )}
          <div className="flex flex-wrap gap-2">
            <Tag>8 bands</Tag>
            <Tag>envelope + noise-floor trackers</Tag>
            <Tag color={GOLD}>levels illustrative</Tag>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------- feedback */

const TAPS = 32;
const AID_GAIN_DB = 30; // illustrative aid gain at the whistle frequency

function makePath(seed: number, peakDb: number) {
  const r = rng(seed);
  const ph = r() * Math.PI * 2;
  const per = 5 + r() * 4;
  // a short acoustic delay, then a decaying ring, plus a little roughness
  const h = Array.from({ length: TAPS }, (_, n) => (n < 3 ? 0 : Math.exp(-(n - 3) / 7) * (Math.sin((2 * Math.PI * (n - 3)) / per + ph) + 0.25 * gauss(r))));
  const m = maxMag(h);
  const target = Math.pow(10, (peakDb - AID_GAIN_DB) / 20);
  return h.map((v) => (v / m) * target);
}

/** Largest magnitude of the path's frequency response (64-point DFT). */
function maxMag(h: number[]) {
  let best = 0;
  for (let k = 0; k <= 32; k++) {
    let re = 0;
    let im = 0;
    for (let n = 0; n < h.length; n++) {
      re += h[n] * Math.cos((2 * Math.PI * k * n) / 64);
      im -= h[n] * Math.sin((2 * Math.PI * k * n) / 64);
    }
    best = Math.max(best, Math.hypot(re, im));
  }
  return best || 1e-9;
}

type Sim = { h: number[]; w: number[]; x: number[]; r: () => number; n: number; hist: number[] };

function freshSim(h: number[]): Sim {
  return { h, w: new Array(TAPS).fill(0), x: new Array(TAPS).fill(0), r: rng(99), n: 0, hist: [] };
}

type Snap = { h: number[]; w: number[]; n: number; hist: number[] };
const snapOf = (s: Sim): Snap => ({ h: [...s.h], w: [...s.w], n: s.n, hist: [...s.hist] });
const startSim = () => freshSim(makePath(5, 6));

export function Feedback() {
  const [mu, setMu] = useState<"0.05" | "0.2" | "0.8">("0.2");
  const [running, setRunning] = useState(false);
  const [pathNo, setPathNo] = useState(0);
  const sim = useRef<Sim | null>(null);
  const [snap, setSnap] = useState<Snap>(() => snapOf(startSim()));

  const ref = useFrameLoop(() => {
    if (!sim.current) sim.current = startSim();
    const s = sim.current;
    const m = parseFloat(mu);
    for (let i = 0; i < 8; i++) {
      s.x.pop();
      s.x.unshift(gauss(s.r) * 0.3);
      let d = 0;
      let y = 0;
      let p = 1e-6;
      for (let k = 0; k < TAPS; k++) {
        d += s.h[k] * s.x[k];
        y += s.w[k] * s.x[k];
        p += s.x[k] * s.x[k];
      }
      d += gauss(s.r) * 3e-5;
      const e = d - y;
      const g = (m * e) / p;
      for (let k = 0; k < TAPS; k++) s.w[k] += g * s.x[k];
      s.n++;
      if (s.n % 4 === 0) {
        let num = 0;
        let den = 0;
        for (let k = 0; k < TAPS; k++) {
          num += (s.h[k] - s.w[k]) ** 2;
          den += s.h[k] ** 2;
        }
        s.hist.push(10 * Math.log10(Math.max(1e-6, num / den)));
        if (s.hist.length > 300) s.hist.shift();
      }
    }
    setSnap(snapOf(s));
  }, running);

  const s = snap;
  const loopRaw = 20 * Math.log10(maxMag(s.h)) + AID_GAIN_DB;
  const loopRes = 20 * Math.log10(maxMag(s.h.map((v, k) => v - s.w[k]))) + AID_GAIN_DB;
  const whistle = loopRes > 0;
  const hMax = Math.max(...s.h.map(Math.abs)) * 1.15;

  const W = 560;
  const Hh = 200;
  const bw = (W - 40) / TAPS;
  const zy = Hh / 2;
  const sc = (v: number) => Math.round((v / hMax) * (Hh / 2 - 14) * 10) / 10;

  const CW = 560;
  const CH = 200;
  const cy = (d: number) => Math.round((14 + (Math.min(0, Math.max(-45, d)) / -45) * (CH - 38)) * 10) / 10;
  const hist = s.hist;
  const line = hist.map((v, i) => `${i ? "L" : "M"}${Math.round(40 + (i / 299) * (CW - 52))} ${cy(v)}`).join(" ");

  return (
    <div className={CARD} ref={ref}>
      <CardHead n="07" kicker="Feedback canceller · 32-tap NLMS" title="Killing the whistle before it starts">
        <Pills
          id="shr-mu"
          value={mu}
          onChange={setMu}
          items={[
            { k: "0.05", label: "Slow · 0.05" },
            { k: "0.2", label: "Mid · 0.2" },
            { k: "0.8", label: "Fast · 0.8" },
          ]}
        />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        Some of the earphone&apos;s sound leaks back into the microphone. With 30 dB of gain, that loop can ring: the whistle every hearing-aid wearer knows. A
        normalised LMS filter (step size μ, picked above) learns the leak tap by tap from the output it just played, predicts what will arrive, and subtracts it at the input. This one
        runs in your browser.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        <button
          type="button"
          onClick={() => setRunning((v) => !v)}
          className="glass-pill h-9 rounded-full px-5 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-bone"
        >
          {running ? "Pause" : s.n ? "Resume" : "Start adapting"}
        </button>
        <button
          type="button"
          onClick={() => {
            const next = pathNo + 1;
            const cur: Sim = { ...(sim.current ?? startSim()), h: makePath(20 + next * 7, 10) };
            sim.current = cur;
            setSnap(snapOf(cur));
            setPathNo(next);
            setRunning(true);
          }}
          className="glass-pill h-9 rounded-full px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-sand hover:text-bone"
        >
          Phone to the ear (leak changes)
        </button>
        <button
          type="button"
          onClick={() => {
            sim.current = startSim();
            setSnap(snapOf(sim.current));
            setPathNo(0);
            setRunning(false);
          }}
          className="glass-pill h-9 rounded-full px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-sand hover:text-bone"
        >
          Reset
        </button>
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
          <p className="px-2 pb-2 font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-dust">
            The leak&apos;s 32 taps: <span className="text-gold">real</span> vs <span className="text-blue">learned</span>
          </p>
          <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full" role="img" aria-label="Feedback path taps, true and learned">
            <line x1={20} x2={W - 20} y1={zy} y2={zy} stroke="#fff" strokeOpacity="0.12" />
            {s.h.map((v, k) => {
              const x = Math.round(20 + k * bw);
              const hv = sc(v);
              const wv = sc(s.w[k]);
              return (
                <g key={k}>
                  <rect x={x + 1} y={hv > 0 ? zy - hv : zy} width={Math.round(bw - 2)} height={Math.abs(hv)} rx="1.5" fill="none" stroke={GOLD} strokeOpacity="0.8" />
                  <rect x={x + 3} y={wv > 0 ? zy - wv : zy} width={Math.max(1, Math.round(bw - 6))} height={Math.abs(wv)} rx="1.5" fill={ICE} fillOpacity="0.85" />
                </g>
              );
            })}
            <text x={20} y={Hh - 4} fontSize="10" fill="#8d8a83">
              tap 0
            </text>
            <text x={W - 20} y={Hh - 4} textAnchor="end" fontSize="10" fill="#8d8a83">
              tap 31 · 2 ms of echo at 16 kHz
            </text>
          </svg>
        </div>
        <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
          <p className="px-2 pb-2 font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-dust">How wrong the estimate is (misalignment)</p>
          <svg viewBox={`0 0 ${CW} ${CH}`} className="w-full" role="img" aria-label="Misalignment over time">
            {[0, -10, -20, -30, -40].map((d) => (
              <g key={d}>
                <line x1={40} x2={CW - 12} y1={cy(d)} y2={cy(d)} stroke="#fff" strokeOpacity="0.06" />
                <text x={32} y={cy(d) + 4} textAnchor="end" fontSize="10.5" fill="#8d8a83">
                  {d}
                </text>
              </g>
            ))}
            <text x={(CW + 40) / 2} y={CH - 6} textAnchor="middle" fontSize="10" fill="#8d8a83">
              time → (each point = 4 samples = 0.25 ms)
            </text>
            {line && <path d={line} fill="none" stroke={ICE} strokeWidth="2" />}
          </svg>
        </div>
      </div>

      <div className="mt-5 grid gap-px overflow-hidden rounded-[18px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-3">
        <div className="bg-[#07080c]/95 px-6 py-5">
          <p className="font-display text-[30px] leading-none text-gold">
            {loopRaw > 0 ? "+" : ""}
            {loopRaw.toFixed(1)} dB
          </p>
          <p className="mt-2 text-[13px] text-bone">loop gain with no canceller</p>
          <p className="mt-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">above 0 dB, it whistles</p>
        </div>
        <div className="bg-[#07080c]/95 px-6 py-5">
          <p className="font-display text-[30px] leading-none" style={{ color: whistle ? "#F5C64A" : ICE }}>
            {loopRes > 0 ? "+" : ""}
            {loopRes.toFixed(1)} dB
          </p>
          <p className="mt-2 text-[13px] text-bone">loop gain left after cancelling</p>
          <p className="mt-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">{whistle ? "still whistling" : "stable"}</p>
        </div>
        <div className="bg-[#07080c]/95 px-6 py-5">
          <p className="font-display text-[30px] leading-none text-bone">{(s.n / 16000).toFixed(2)} s</p>
          <p className="mt-2 text-[13px] text-bone">of audio adapted</p>
          <p className="mt-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">16 kHz · {s.n.toLocaleString("en-IN")} samples</p>
        </div>
      </div>
      <Eq>
        e[n] = mic[n] − ŵᵀu[n] · ŵ ← ŵ + μ · e[n] · u[n] / (ε + ‖u[n]‖²) · u = last 32 output samples
      </Eq>
      <p className="mt-4 text-[12.5px] leading-relaxed text-dust">
        Illustrative: here the output is white noise and the aid gain is fixed at {AID_GAIN_DB} dB. With real speech the output is correlated, which a real
        canceller must handle; bigger μ learns faster but settles noisier.
      </p>
    </div>
  );
}
