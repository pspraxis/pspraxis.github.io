"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { CARD, CardHead, Eq, GOLD, ICE, ICE2, Tag } from "../sajag/kit";
import { DEFAULT_HL, TEST_F, fmtHz, hughsonWestlake, makeListener, rng } from "./model";
import { useFit } from "./state";

/*
 * 03 · Self-test. A simulated listener (imperfect on purpose, like the one in
 * the proposal) takes the modified Hughson–Westlake test at seven
 * frequencies. Each tone, each answer and the resulting audiogram are drawn
 * live. With sound on, the browser plays each tone quietly; speakers are not
 * calibrated, so it is a demonstration, not a hearing test.
 */

const STEP_MS = 420;

function buildRun(seed: number) {
  const r = rng(seed);
  return TEST_F.map((f, i) => {
    const truth = Math.round((DEFAULT_HL[i] + (r() - 0.5) * 12) * 10) / 10;
    const res = hughsonWestlake(makeListener(r, truth));
    return { f, truth, ...res };
  });
}

function batch(n: number, seed: number) {
  const r = rng(seed);
  const bins = new Array<number>(25).fill(0); // −12 … +12 dB, 1 dB wide
  let within = 0;
  let abs = 0;
  let sum = 0;
  let tones = 0;
  for (let i = 0; i < n; i++) {
    const truth = DEFAULT_HL[i % DEFAULT_HL.length] + (r() - 0.5) * 12;
    const res = hughsonWestlake(makeListener(r, truth));
    const e = res.estimate - truth;
    if (Math.abs(e) <= 5) within++;
    abs += Math.abs(e);
    sum += e;
    tones += res.trials.length;
    const b = Math.round(e) + 12;
    if (b >= 0 && b < bins.length) bins[b]++;
  }
  return { bins, within: within / n, meanAbs: abs / n, bias: sum / n, tones: tones / n, n };
}

let audio: AudioContext | null = null;
function beep(f: number, level: number) {
  if (typeof window === "undefined") return;
  const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  if (!AC) return;
  audio = audio ?? new AC();
  const ctx = audio;
  const o = ctx.createOscillator();
  const g = ctx.createGain();
  o.frequency.value = f;
  const amp = Math.min(0.12, 0.12 * Math.pow(10, (level - 80) / 20));
  const t = ctx.currentTime;
  g.gain.setValueAtTime(0, t);
  g.gain.linearRampToValueAtTime(amp, t + 0.03);
  g.gain.setValueAtTime(amp, t + 0.25);
  g.gain.linearRampToValueAtTime(0, t + 0.3);
  o.connect(g).connect(ctx.destination);
  o.start(t);
  o.stop(t + 0.32);
}

const YMIN = -10;
const YMAX = 90;

export function SelfTest() {
  const { setHl, setSource, source } = useFit();
  const [seed, setSeed] = useState(11);
  const run = useMemo(() => buildRun(seed), [seed]);
  const total = run.reduce((s, r) => s + r.trials.length, 0);
  const [shown, setShown] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [sound, setSound] = useState(false);
  const [stats, setStats] = useState<ReturnType<typeof batch> | null>(null);
  const soundRef = useRef(sound);
  const runRef = useRef(run);
  const leftRef = useRef(total - shown);
  useEffect(() => {
    soundRef.current = sound;
    runRef.current = run;
    leftRef.current = total - shown;
  });

  // which frequency and trial is the cursor on?
  const cursor = (() => {
    let left = shown;
    for (let i = 0; i < run.length; i++) {
      if (left <= run[i].trials.length) return { fi: i, ti: left };
      left -= run[i].trials.length;
    }
    return { fi: run.length - 1, ti: run[run.length - 1].trials.length };
  })();
  const done = shown >= total;
  const doneF = run.map((r, i) => i < cursor.fi || (i === cursor.fi && cursor.ti >= r.trials.length));

  const advance = () =>
    setShown((s) => {
      const n = Math.min(total, s + 1);
      if (soundRef.current && n > s) {
        let left = n - 1;
        for (const r of runRef.current) {
          if (left < r.trials.length) {
            beep(r.f, r.trials[left].level);
            break;
          }
          left -= r.trials.length;
        }
      }
      return n;
    });

  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      if (leftRef.current <= 0) setPlaying(false);
      else advance();
    }, STEP_MS);
    return () => window.clearInterval(id);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [playing]);

  const isPlaying = playing && !done;

  const cur = run[cursor.fi];
  const trials = cur.trials.slice(0, cursor.ti);

  // staircase chart
  const W = 560;
  const Hh = 300;
  const pad = { l: 44, r: 16, t: 16, b: 34 };
  const n = Math.max(14, cur.trials.length);
  const sx = (i: number) => Math.round(pad.l + (i / (n - 1)) * (W - pad.l - pad.r));
  const sy = (l: number) => Math.round(pad.t + ((l - YMIN) / (YMAX - YMIN)) * (Hh - pad.t - pad.b));
  const stairPath = trials.map((t, i) => `${i ? "L" : "M"}${sx(i)} ${sy(t.level)}`).join(" ");

  // audiogram
  const AW = 420;
  const AH = 300;
  const ap = { l: 44, r: 18, t: 16, b: 34 };
  const ax = (i: number) => Math.round(ap.l + (i / (TEST_F.length - 1)) * (AW - ap.l - ap.r));
  const ay = (l: number) => Math.round(ap.t + ((l - YMIN) / (YMAX - YMIN)) * (AH - ap.t - ap.b));
  const est = run.map((r, i) => (doneF[i] ? r.estimate : null));
  const estPts = est.map((v, i) => (v === null ? null : `${ax(i)},${ay(v)}`)).filter(Boolean) as string[];

  return (
    <div className={CARD}>
      <CardHead n="03" kicker="Mode 01 · self-test" title="The aid tests your hearing with its own tones">
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => {
              if (done) setShown(0);
              setPlaying((p) => (done ? true : !p));
            }}
            className="glass-pill h-9 rounded-full px-5 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-bone"
          >
            {isPlaying ? "Pause" : done ? "Run again" : shown ? "Resume" : "Run the test"}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              advance();
            }}
            disabled={done}
            className="glass-pill h-9 rounded-full px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-sand hover:text-bone disabled:opacity-40"
          >
            Step
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setShown(0);
              setSeed((s) => s + 1);
            }}
            className="glass-pill h-9 rounded-full px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-sand hover:text-bone"
          >
            New listener
          </button>
          <button
            type="button"
            aria-pressed={sound}
            onClick={() => setSound((s) => !s)}
            className={`glass-pill h-9 rounded-full px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] ${sound ? "text-gold" : "text-sand hover:text-bone"}`}
          >
            Sound {sound ? "on" : "off"}
          </button>
        </div>
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        The modified Hughson–Westlake method, the clinic&apos;s standard: drop 10 dB after each &ldquo;heard&rdquo;, rise 5 dB after each miss, take the lowest
        level heard on two upward runs, and subtract half a step to remove the method&apos;s known bias. The simulated listener below says &ldquo;yes&rdquo; to
        silence now and then, misses clear tones, and wears an earphone that is slightly off calibration.
      </p>

      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
          <div className="flex items-center justify-between px-2 pb-2">
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-dust">
              Tone {Math.min(cursor.ti, cur.trials.length)} · <span className="text-bone">{fmtHz(cur.f)}Hz</span>
            </p>
            <div className="flex gap-1">
              {run.map((r, i) => (
                <span
                  key={r.f}
                  className="rounded-full px-2 py-0.5 font-mono-tech text-[9.5px]"
                  style={{
                    background: i === cursor.fi ? "#C9DAFE" : doneF[i] ? "rgba(143,179,255,0.18)" : "rgba(255,255,255,0.04)",
                    color: i === cursor.fi ? "#030304" : doneF[i] ? ICE2 : "#8d8a83",
                  }}
                >
                  {fmtHz(r.f)}
                </span>
              ))}
            </div>
          </div>
          <svg viewBox={`0 0 ${W} ${Hh}`} className="w-full" role="img" aria-label="Tone levels during the threshold search">
            {[0, 20, 40, 60, 80].map((l) => (
              <g key={l}>
                <line x1={pad.l} x2={W - pad.r} y1={sy(l)} y2={sy(l)} stroke="#fff" strokeOpacity="0.06" />
                <text x={pad.l - 8} y={sy(l) + 4} textAnchor="end" fontSize="10.5" fill="#8d8a83">
                  {l}
                </text>
              </g>
            ))}
            <text x={12} y={Hh / 2} fontSize="10" fill="#8d8a83" transform={`rotate(-90 12 ${Hh / 2})`} textAnchor="middle">
              tone level (dB HL)
            </text>
            <text x={(W + pad.l) / 2} y={Hh - 6} fontSize="10" fill="#8d8a83" textAnchor="middle">
              tone number
            </text>
            {/* the listener's true threshold, hidden from the device */}
            <line x1={pad.l} x2={W - pad.r} y1={sy(cur.truth)} y2={sy(cur.truth)} stroke={GOLD} strokeDasharray="4 4" strokeOpacity="0.7" />
            {cursor.ti >= cur.trials.length && (
              <g>
                <line x1={pad.l} x2={W - pad.r} y1={sy(cur.estimate)} y2={sy(cur.estimate)} stroke={ICE} strokeOpacity="0.9" />
              </g>
            )}
            <path d={stairPath} fill="none" stroke="#C9DAFE" strokeOpacity="0.35" strokeWidth="1.2" />
            {trials.map((t, i) => (
              <g key={i}>
                <circle cx={sx(i)} cy={sy(t.level)} r="6" fill={t.heard ? "#8FB3FF" : "#090a0e"} stroke="#8FB3FF" strokeWidth="1.5" />
                {t.heard && t.ascending && <circle cx={sx(i)} cy={sy(t.level)} r="10" fill="none" stroke={GOLD} strokeWidth="1.2" />}
              </g>
            ))}
          </svg>
          <div className="flex flex-wrap gap-x-5 gap-y-1 px-2 pt-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-blue" /> heard
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border border-blue" /> missed
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full border border-gold" /> heard on an upward run
            </span>
            <span className="text-gold">- - true {cur.truth} dB (hidden from the aid)</span>
            {cursor.ti >= cur.trials.length && <span className="text-blue">━ found {cur.estimate} dB</span>}
          </div>
        </div>

        <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
          <p className="px-2 pb-2 font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-dust">Audiogram it draws</p>
          <svg viewBox={`0 0 ${AW} ${AH}`} className="w-full" role="img" aria-label="Audiogram">
            {[0, 20, 40, 60, 80].map((l) => (
              <g key={l}>
                <line x1={ap.l} x2={AW - ap.r} y1={ay(l)} y2={ay(l)} stroke="#fff" strokeOpacity="0.06" />
                <text x={ap.l - 8} y={ay(l) + 4} textAnchor="end" fontSize="10.5" fill="#8d8a83">
                  {l}
                </text>
              </g>
            ))}
            {TEST_F.map((f, i) => (
              <g key={f}>
                <line x1={ax(i)} x2={ax(i)} y1={ap.t} y2={AH - ap.b} stroke="#fff" strokeOpacity="0.05" />
                <text x={ax(i)} y={AH - 12} textAnchor="middle" fontSize="10.5" fill="#8d8a83">
                  {fmtHz(f)}
                </text>
              </g>
            ))}
            <rect x={ap.l} y={ay(-10)} width={AW - ap.l - ap.r} height={ay(25) - ay(-10)} fill="#fff" fillOpacity="0.025" />
            <text x={AW - ap.r - 4} y={ay(-10) + 12} textAnchor="end" fontSize="9.5" fill="#8d8a83">
              normal hearing
            </text>
            {run.map((r, i) => (
              <circle key={r.f} cx={ax(i)} cy={ay(r.truth)} r="5" fill="none" stroke={GOLD} strokeOpacity="0.55" strokeDasharray="2 2" />
            ))}
            {estPts.length > 1 && <polyline points={estPts.join(" ")} fill="none" stroke={ICE} strokeWidth="1.6" />}
            {est.map((v, i) =>
              v === null ? null : (
                <g key={i}>
                  <line x1={ax(i) - 5} x2={ax(i) + 5} y1={ay(v) - 5} y2={ay(v) + 5} stroke={ICE2} strokeWidth="2" />
                  <line x1={ax(i) - 5} x2={ax(i) + 5} y1={ay(v) + 5} y2={ay(v) - 5} stroke={ICE2} strokeWidth="2" />
                </g>
              )
            )}
          </svg>
          <div className="flex flex-wrap items-center justify-between gap-3 px-2 pt-1">
            <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">
              <span className="text-gold">○</span> true · <span className="text-blue-soft">×</span> found by the test
            </p>
            <button
              type="button"
              disabled={!done}
              onClick={() => {
                setHl(run.map((r) => Math.round(r.estimate)));
                setSource("self-test");
              }}
              className="rounded-full border border-blue/50 px-3.5 py-1.5 font-mono-tech text-[10px] uppercase tracking-[0.14em] text-blue transition-colors hover:bg-blue/10 disabled:opacity-35"
            >
              {source === "self-test" ? "Fitted ✓" : "Fit the aid to this →"}
            </button>
          </div>
        </div>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-dust">Run it 10,000 times in your browser</p>
            <button
              type="button"
              onClick={() => setStats(batch(10000, 1000 + seed))}
              className="glass-pill h-8 rounded-full px-4 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-bone"
            >
              {stats ? "Run again" : "Run 10,000 tests"}
            </button>
          </div>
          {stats ? (
            <Histogram bins={stats.bins} n={stats.n} />
          ) : (
            <p className="mt-6 text-[13px] leading-relaxed text-dust">
              Each run is one frequency with a fresh imperfect listener. The chart will show how far the found threshold lands from the true one.
            </p>
          )}
        </div>
        <div className="grid grid-cols-2 gap-px overflow-hidden rounded-[20px] border border-white/[0.07] bg-white/[0.06]">
          {[
            ["88 %", "within ±5 dB", "proposal · simulated"],
            ["2.6 dB", "mean error", "proposal · simulated"],
            [stats ? `${Math.round(stats.within * 1000) / 10} %` : "—", "within ±5 dB", "this page's model"],
            [stats ? `${Math.round(stats.meanAbs * 10) / 10} dB` : "—", "mean error", "this page's model"],
          ].map(([v, k, s], i) => (
            <div key={i} className="bg-[#07080c]/95 px-5 py-5">
              <p className="font-display text-[30px] leading-none" style={{ color: i < 2 ? GOLD : ICE }}>
                {v}
              </p>
              <p className="mt-2 text-[13px] text-bone">{k}</p>
              <p className="mt-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">{s}</p>
            </div>
          ))}
        </div>
      </div>
      <Eq>
        level ← level − 10 dB if heard, + 5 dB if missed · threshold = lowest level heard on 2 upward runs − 2.5 dB · about 2.8 min an ear (proposal, simulated)
      </Eq>
      <div className="mt-4 flex flex-wrap gap-2">
        <Tag color={GOLD}>Calibrated once with a sound-level meter</Tag>
        <Tag>Clinical step is 5 dB</Tag>
        <Tag color={ICE2}>Sound on = demo only, not a hearing test</Tag>
      </div>
    </div>
  );
}

function Histogram({ bins, n }: { bins: number[]; n: number }) {
  const W = 560;
  const Hh = 170;
  const max = Math.max(...bins);
  const bw = (W - 40) / bins.length;
  return (
    <svg viewBox={`0 0 ${W} ${Hh}`} className="mt-3 w-full" role="img" aria-label="Self-test error histogram">
      <rect x={20 + 7 * bw} y={8} width={11 * bw} height={Hh - 34} fill={GOLD} fillOpacity="0.05" />
      {bins.map((c, i) => {
        const h = Math.round((c / max) * (Hh - 40));
        const e = i - 12;
        return (
          <rect
            key={i}
            x={Math.round(20 + i * bw + 1)}
            y={Hh - 26 - h}
            width={Math.round(bw - 2)}
            height={h}
            rx="2"
            fill={Math.abs(e) <= 5 ? ICE : "#5a6270"}
          >
            <title>{`${e} dB: ${((c / n) * 100).toFixed(1)} %`}</title>
          </rect>
        );
      })}
      {[-10, -5, 0, 5, 10].map((e) => (
        <text key={e} x={Math.round(20 + (e + 12) * bw + bw / 2)} y={Hh - 8} textAnchor="middle" fontSize="10.5" fill="#8d8a83">
          {e > 0 ? `+${e}` : e}
        </text>
      ))}
      <text x={W - 10} y={20} textAnchor="end" fontSize="10" fill={GOLD}>
        ±5 dB window
      </text>
    </svg>
  );
}
