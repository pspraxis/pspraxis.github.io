"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { asset } from "@/lib/asset";

/*
 * Mk III · Neural-guided beamformer (IEEE SP Cup 2026, "AV Zoom").
 * Every number here comes from the project repository
 * (github.com/casperlabs-iiitdmk/neural-guided-beamformer): the SP Cup
 * submission .mat files, the 10,000-scene batch CSVs, the ablation CSVs and
 * the Python / MATLAB / C++ sources. Audio and spectrograms are the team's
 * own Task 1 / Task 2 submission signals.
 */

const CARD = "lux-card relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#090a0e] p-7 sm:p-12";
const MONO = { fontFamily: "var(--font-plex-mono), monospace" } as const;
const r1 = (n: number) => Math.round(n * 10) / 10;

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
/* 1. Results                                                           */
/* ------------------------------------------------------------------ */

const RESULTS = [
  { tag: "Rank", v: "7th", k: "worldwide, IEEE Signal Processing Cup 2026 (AV Zoom)" },
  { tag: "Task 1 · anechoic", v: "+10.9 dB", k: "output SINR (from −2.1 dB in the mixture), SIR 21.6 dB" },
  { tag: "Task 2 · reverberant", v: "+7.9 dB", k: "output SINR at RT60 0.5 s, SIR 18.2 dB" },
  { tag: "Benchmark", v: "20,018", k: "simulated rooms tested, SINR improved in 99.99 % of them" },
  { tag: "SINR gain", v: "+11.3 / +9.1 dB", k: "mean over 10,008 anechoic / 10,010 reverberant scenes" },
  { tag: "Quality", v: "2.64 / 2.74", k: "ViSQOL (narrow-band) on the Task 1 / Task 2 submission audio" },
];

function Results() {
  return (
    <div className={`${CARD} lux-card--gold`}>
      <CardHead n="01" kicker="Results · SP Cup submission + batch tests" title="Two microphones, 8 cm apart, one voice pulled out." />
      <div className="mt-10 grid gap-px overflow-hidden rounded-[20px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-3">
        {RESULTS.map((s) => (
          <div key={s.tag} className="bg-[#07080c]/95 px-6 py-6">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.26em] text-gold">{s.tag}</p>
            <p className="font-display mt-3 text-[34px] leading-none text-bone sm:text-[40px]">{s.v}</p>
            <p className="mt-3 text-[13.5px] leading-snug text-sand">{s.k}</p>
          </div>
        ))}
      </div>
      <p className="mt-6 text-[13px] leading-relaxed text-dust">
        Mixtures are made at 0 dB SIR (talker and interferer equally loud) and 5 dB SNR (white noise on top), so the input SINR is about −2.1 dB.
        SIR / SINR use the projection method in the repo&apos;s metrics.py and evaluate_func.m.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. The scene                                                         */
/* ------------------------------------------------------------------ */

// Room 4.9 m → 490 px (1 px = 1 cm). Mics at (2.41, 2.45) and (2.49, 2.45).
const ROOM = 490;
const MIC = { x: 245, y: 245 };
const TGT = { x: 245, y: 145 }; // 90°, 1 m
const INT = { x: r1(245 + 200 * Math.cos((40 * Math.PI) / 180)), y: r1(245 - 200 * Math.sin((40 * Math.PI) / 180)) }; // 40°, 2 m

function Scene() {
  const reduce = useReducedMotion();
  const [reverb, setReverb] = useState<"anechoic" | "reverb">("anechoic");
  const images = useMemo(() => {
    // first-order image sources of target and interferer across the four walls
    const m = (p: { x: number; y: number }) => [
      { x: -p.x, y: p.y },
      { x: 2 * ROOM - p.x, y: p.y },
      { x: p.x, y: -p.y },
      { x: p.x, y: 2 * ROOM - p.y },
    ];
    return { t: m(TGT), i: m(INT) };
  }, []);
  const tau = ((0.08 * Math.cos((40 * Math.PI) / 180)) / 343) * 1e6;
  const pad = 120;
  return (
    <div className={CARD}>
      <CardHead n="02" kicker="The problem · SP Cup 2026 scene" title="Who is speaking, and from where?">
        <Pills
          id="bf-scene"
          value={reverb}
          onChange={setReverb}
          items={[
            { k: "anechoic", label: "Task 1 · anechoic" },
            { k: "reverb", label: "Task 2 · RT60 0.5 s" },
          ]}
        />
      </CardHead>

      <div className="mt-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="overflow-hidden rounded-[20px] border border-white/[0.07] bg-[#06070b] p-3">
          <svg viewBox={`${-pad} ${-pad} ${ROOM + 2 * pad} ${ROOM + 2 * pad}`} className="mx-auto w-full max-w-[720px]" role="img" aria-label="Top view of the simulated room with the microphone pair, the target talker and the interferer">
            <defs>
              <pattern id="bf-grid" width="49" height="49" patternUnits="userSpaceOnUse">
                <path d="M49 0H0V49" fill="none" stroke="rgba(143,179,255,0.07)" strokeWidth="1" />
              </pattern>
              <filter id="bf-glow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="5" />
              </filter>
              <clipPath id="bf-room">
                <rect x="0" y="0" width={ROOM} height={ROOM} />
              </clipPath>
            </defs>
            <rect x="0" y="0" width={ROOM} height={ROOM} fill="url(#bf-grid)" stroke={reverb === "reverb" ? "rgba(201,218,254,0.65)" : "rgba(201,218,254,0.22)"} strokeWidth={reverb === "reverb" ? 3 : 1.5} strokeDasharray={reverb === "reverb" ? "0" : "6 6"} style={{ transition: "all .4s" }} />
            <text x="0" y="-14" fill="rgba(201,218,254,0.5)" fontSize="12" letterSpacing="2" style={MONO}>
              4.9 × 4.9 × 4.9 m · {reverb === "reverb" ? "WALLS REFLECT · RT60 0.5 S" : "ANECHOIC · NO REFLECTIONS"}
            </text>

            {/* image sources */}
            <AnimatePresence>
              {reverb === "reverb" &&
                [...images.t.map((p) => ({ ...p, g: true })), ...images.i.map((p) => ({ ...p, g: false }))].map((p, k) => (
                  <motion.g key={k} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.4, delay: k * 0.04 }}>
                    <circle cx={r1(p.x)} cy={r1(p.y)} r="6" fill="none" stroke={p.g ? "rgba(227,176,98,0.5)" : "rgba(143,179,255,0.5)"} strokeDasharray="2 3" />
                    <line x1={r1(p.x)} y1={r1(p.y)} x2={MIC.x} y2={MIC.y} stroke={p.g ? "rgba(227,176,98,0.12)" : "rgba(143,179,255,0.12)"} />
                  </motion.g>
                ))}
            </AnimatePresence>

            {/* wavefronts */}
            {!reduce && (
              <g clipPath="url(#bf-room)">
                {[TGT, INT].map((s, si) =>
                  [0, 1, 2].map((k) => (
                    <circle key={`${si}-${k}`} cx={s.x} cy={s.y} r="0" fill="none" stroke={si === 0 ? "#E3B062" : "#8FB3FF"} strokeWidth="1.5">
                      <animate attributeName="r" from="0" to="330" dur="3s" begin={`${k + si * 0.5}s`} repeatCount="indefinite" />
                      <animate attributeName="opacity" from="0.7" to="0" dur="3s" begin={`${k + si * 0.5}s`} repeatCount="indefinite" />
                    </circle>
                  )),
                )}
              </g>
            )}

            {/* angles */}
            <line x1={MIC.x} y1={MIC.y} x2={TGT.x} y2={TGT.y} stroke="rgba(227,176,98,0.6)" strokeDasharray="4 4" />
            <line x1={MIC.x} y1={MIC.y} x2={INT.x} y2={INT.y} stroke="rgba(143,179,255,0.6)" strokeDasharray="4 4" />
            <line x1={MIC.x - 70} y1={MIC.y} x2={MIC.x + 120} y2={MIC.y} stroke="rgba(244,243,239,0.18)" />
            <path d={`M${MIC.x + 52} ${MIC.y} A52 52 0 0 0 ${r1(MIC.x + 52 * Math.cos((40 * Math.PI) / 180))} ${r1(MIC.y - 52 * Math.sin((40 * Math.PI) / 180))}`} fill="none" stroke="#8FB3FF" strokeWidth="1.5" />
            <text x={MIC.x + 60} y={MIC.y - 14} fill="#C9DAFE" fontSize="12" style={MONO}>
              40°
            </text>
            <text x={MIC.x + 8} y={MIC.y - 56} fill="#E3B062" fontSize="12" style={MONO}>
              90°
            </text>

            {/* sources */}
            <g>
              <circle cx={TGT.x} cy={TGT.y} r="16" fill="#E3B062" opacity="0.35" filter="url(#bf-glow)" />
              <circle cx={TGT.x} cy={TGT.y} r="8" fill="#E3B062" />
              <text x={TGT.x + 16} y={TGT.y - 12} fill="#F4F3EF" fontSize="14" fontFamily="var(--font-display), sans-serif" fontWeight="600">
                Target talker
              </text>
              <text x={TGT.x + 16} y={TGT.y + 4} fill="rgba(227,176,98,0.85)" fontSize="10.5" letterSpacing="1" style={MONO}>
                MALE SPEECH · 1 M · 90°
              </text>
            </g>
            <g>
              <circle cx={INT.x} cy={INT.y} r="16" fill="#8FB3FF" opacity="0.35" filter="url(#bf-glow)" />
              <circle cx={INT.x} cy={INT.y} r="8" fill="#8FB3FF" />
              <text x={INT.x + 16} y={INT.y - 8} fill="#F4F3EF" fontSize="14" fontFamily="var(--font-display), sans-serif" fontWeight="600">
                Interferer
              </text>
              <text x={INT.x + 16} y={INT.y + 8} fill="rgba(143,179,255,0.9)" fontSize="10.5" letterSpacing="1" style={MONO}>
                2 M · 40°
              </text>
            </g>
            {/* mic pair */}
            <rect x={MIC.x - 22} y={MIC.y - 9} width="44" height="18" rx="9" fill="#0c0e16" stroke="rgba(244,243,239,0.6)" />
            <circle cx={MIC.x - 4} cy={MIC.y} r="3.5" fill="#F4F3EF" />
            <circle cx={MIC.x + 4} cy={MIC.y} r="3.5" fill="#F4F3EF" />
            <text x={MIC.x - 50} y={MIC.y + 32} fill="rgba(244,243,239,0.75)" fontSize="11" letterSpacing="1.5" style={MONO}>
              2 MICS · d = 8 CM
            </text>
          </svg>
        </div>

        <div className="space-y-3">
          {[
            ["Geometry", "Two microphones 8 cm apart at the room centre, like the bottom edge of a phone. The talker sits straight ahead (broadside, 90°), the interferer 40° off the array axis."],
            ["The cue", `Sound from 90° reaches both mics at once. Sound from 40° arrives ${tau.toFixed(0)} µs later at one mic (d·cos θ / c). That tiny phase difference is all the spatial information two mics give.`],
            ["The catch", "With 8 cm spacing the phase cue stays unambiguous only up to about 2.14 kHz (c / 2d). Above that, spatial aliasing makes directions look alike."],
            [reverb === "reverb" ? "Reverb" : "Mixture", reverb === "reverb" ? "Every wall adds a mirror-image source (dashed). The voice now arrives from many directions at once, which is what breaks most neural separators." : "16 kHz audio, talker and interferer at equal level (0 dB SIR), plus white noise at 5 dB SNR."],
          ].map(([k, v]) => (
            <div key={k} className="rounded-[18px] border border-white/[0.07] bg-white/[0.025] p-5">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.26em] text-gold">{k}</p>
              <p className="mt-2 text-[14px] leading-relaxed text-sand">{v}</p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. Listen                                                            */
/* ------------------------------------------------------------------ */

type Track = "mix" | "out" | "clean";
const TRACKS: { k: Track; label: string; note: string }[] = [
  { k: "mix", label: "Mixture", note: "What mic 1 hears: talker + interferer + noise." },
  { k: "out", label: "Enhanced", note: "Output of the neural-guided beamformer." },
  { k: "clean", label: "Clean target", note: "The talker alone at mic 1, for reference." },
];

function Listen() {
  const [task, setTask] = useState<"anechoic" | "reverb">("reverb");
  const [track, setTrack] = useState<Track>("mix");
  const [playing, setPlaying] = useState(false);
  const [t, setT] = useState(0);
  const audio = useRef<HTMLAudioElement | null>(null);
  const dur = 6.26;

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    const keep = a.currentTime;
    const wasPlaying = !a.paused;
    a.src = asset(`/projects/beamformer/${task}-${track}.mp3`);
    const onMeta = () => {
      a.currentTime = Math.min(keep, a.duration || keep);
      if (wasPlaying) void a.play();
    };
    a.addEventListener("loadedmetadata", onMeta, { once: true });
    a.load();
    return () => a.removeEventListener("loadedmetadata", onMeta);
  }, [task, track]);

  useEffect(() => {
    const a = audio.current;
    if (!a) return;
    let raf = 0;
    const tick = () => {
      setT(a.currentTime);
      raf = requestAnimationFrame(tick);
    };
    const on = () => {
      setPlaying(true);
      raf = requestAnimationFrame(tick);
    };
    const off = () => {
      setPlaying(false);
      cancelAnimationFrame(raf);
      setT(a.currentTime);
    };
    a.addEventListener("play", on);
    a.addEventListener("pause", off);
    a.addEventListener("ended", off);
    return () => {
      cancelAnimationFrame(raf);
      a.removeEventListener("play", on);
      a.removeEventListener("pause", off);
      a.removeEventListener("ended", off);
    };
  }, []);

  const toggle = () => {
    const a = audio.current;
    if (!a) return;
    if (a.paused) void a.play();
    else a.pause();
  };
  const seek = (e: React.MouseEvent<HTMLDivElement>) => {
    const a = audio.current;
    if (!a) return;
    const b = e.currentTarget.getBoundingClientRect();
    a.currentTime = Math.max(0, Math.min(1, (e.clientX - b.left) / b.width)) * (a.duration || dur);
    setT(a.currentTime);
  };

  return (
    <div className={CARD}>
      <CardHead n="03" kicker="Listen · real submission audio" title="Hear it: switch tracks while it plays">
        <Pills
          id="bf-task"
          value={task}
          onChange={setTask}
          items={[
            { k: "anechoic", label: "Anechoic" },
            { k: "reverb", label: "Reverberant" },
          ]}
        />
      </CardHead>

      <div className="mt-8 flex flex-wrap items-center gap-3">
        <button type="button" onClick={toggle} className="flex h-12 items-center gap-3 rounded-full bg-bone px-6 font-mono-tech text-[11px] uppercase tracking-[0.2em] text-void">
          <span className="text-[14px]">{playing ? "❚❚" : "▶"}</span>
          {playing ? "Pause" : "Play"}
        </button>
        <Pills id="bf-track" value={track} onChange={setTrack} items={TRACKS.map(({ k, label }) => ({ k, label }))} />
        <span className="font-mono-tech text-[11px] tracking-[0.12em] text-dust">
          {t.toFixed(1)} / {dur.toFixed(1)} s
        </span>
      </div>

      <div className="relative mt-6 cursor-pointer overflow-hidden rounded-[20px] border border-white/[0.08] bg-black" onClick={seek} role="slider" aria-label="Seek" aria-valuemin={0} aria-valuemax={dur} aria-valuenow={r1(t)} tabIndex={0}>
        <AnimatePresence mode="popLayout">
          { }
          <motion.img
            key={`${task}-${track}`}
            src={asset(`/projects/beamformer/spec-${task}-${track}.webp`)}
            alt={`Spectrogram, ${task}, ${track}`}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.35 }}
            className="block aspect-[1400/380] w-full"
          />
        </AnimatePresence>
        <div className="pointer-events-none absolute inset-y-0 w-[2px] bg-gold shadow-[0_0_18px_rgba(227,176,98,0.9)]" style={{ left: `${(t / dur) * 100}%` }} />
        <div className="pointer-events-none absolute left-4 top-3 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-bone/70">8 kHz</div>
        <div className="pointer-events-none absolute bottom-3 left-4 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-bone/70">0 Hz · mel scale</div>
      </div>
      <audio ref={audio} preload="metadata" className="hidden" />

      <div className="mt-5 grid gap-3 sm:grid-cols-3">
        {TRACKS.map((tr) => (
          <button
            key={tr.k}
            type="button"
            onClick={() => setTrack(tr.k)}
            className={`rounded-[16px] border p-4 text-left transition-colors ${track === tr.k ? "border-gold/50 bg-gold/[0.06]" : "border-white/[0.07] bg-white/[0.02] hover:border-white/20"}`}
          >
            <p className={`font-mono-tech text-[10px] uppercase tracking-[0.24em] ${track === tr.k ? "text-gold" : "text-dust"}`}>{tr.label}</p>
            <p className="mt-2 text-[13.5px] leading-snug text-sand">{tr.note}</p>
          </button>
        ))}
      </div>
      <p className="mt-5 text-[13px] leading-relaxed text-dust">
        Bright = loud. In the mixture, white noise fills the whole picture and the interferer&apos;s harmonics sit on top of the talker&apos;s. In the
        enhanced track the noise floor drops and only the talker&apos;s harmonic stacks stay.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. Pipeline                                                          */
/* ------------------------------------------------------------------ */

const STAGES = [
  {
    t: "STFT",
    s: "2 × 513 × T",
    body: "Both channels go through a 1024-point STFT with a 512-sample hop (64 ms frames, 32 ms step at 16 kHz). From here on everything happens per time-frequency bin.",
    eq: "Y_m(f, t) = Σ_n x_m[n + tH] · w[n] · e^(−j2πfn/N)",
  },
  {
    t: "Features",
    s: "5 × 513 × T",
    body: "Five maps describe each bin: how loud it is, what the phase difference between the mics says about direction, where in frequency it sits, and how coherent the two channels are.",
    eq: "Ψ(f, t) = [ log|Y₁|, sin Δφ, cos Δφ, f / F, MSC ]",
  },
  {
    t: "SAEGE-UNet",
    s: "≈ 4.3 M params",
    body: "A speech-adapted Efficient Group Enhanced UNet reads the features and predicts, for every bin, how much of it belongs to the target talker.",
    eq: "M(f, t) = σ( UNet(Ψ) ) ∈ [0, 1]",
  },
  {
    t: "Noise statistics",
    s: "2 × 2 per bin",
    body: "The mask is not applied to the audio directly. It decides which bins count as noise, and those bins build the noise spatial covariance used by the beamformer.",
    eq: "Φ_N(f) = Σ_t (1 − M(f, t)) · x(f, t) x(f, t)ᴴ",
  },
  {
    t: "RTFLC beamformer",
    s: "K = 2 · 20 iterations",
    body: "Two MVDR beamformers, each forced to pass the talker untouched, are combined bin by bin. The mix that gives the lowest output power wins, then each filter is re-estimated from the bins it won.",
    eq: "y(f, t) = Σ_k c_k(f, t) · w_kᴴ(f) x(f, t),   Σ_k c_k = 1",
  },
  {
    t: "Post-mask + iSTFT",
    s: "16 kHz mono",
    body: "A light post-filter (the mask, floored at 0.05; Gaussian-blurred where it is unsure to avoid musical noise) cleans the residual, then the inverse STFT returns a waveform.",
    eq: "ŝ = iSTFT( y · max(M̃, 0.05) )",
  },
];

function Pipeline() {
  const reduce = useReducedMotion();
  const [sel, setSel] = useState(0);
  const st = STAGES[sel];
  return (
    <div className={CARD}>
      <CardHead n="04" kicker="Architecture · end to end" title="A network that listens, a beamformer that cleans">
        <p className="max-w-[360px] text-[13.5px] leading-relaxed text-sand">The network only guides. The beamformer does the separation, so the target speech is never distorted by the network.</p>
      </CardHead>

      <div className="relative mt-10">
        <div className="absolute left-0 right-0 top-[34px] hidden h-px bg-gradient-to-r from-gold/0 via-gold/40 to-gold/0 lg:block" />
        {!reduce && (
          <motion.div
            className="absolute top-[31px] hidden h-[7px] w-[7px] rounded-full bg-gold shadow-[0_0_14px_rgba(227,176,98,1)] lg:block"
            animate={{ left: ["0%", "100%"] }}
            transition={{ duration: 4.5, repeat: Infinity, ease: "linear" }}
          />
        )}
        <div className="grid gap-3 sm:grid-cols-3 lg:grid-cols-6">
          {STAGES.map((s, i) => (
            <button
              key={s.t}
              type="button"
              onMouseEnter={() => setSel(i)}
              onFocus={() => setSel(i)}
              onClick={() => setSel(i)}
              className="group relative flex flex-col items-start text-left"
            >
              <span
                className={`relative z-10 flex h-[68px] w-[68px] items-center justify-center rounded-full border font-mono-tech text-[12px] transition-all ${
                  sel === i ? "border-gold bg-gold/15 text-gold shadow-[0_0_30px_rgba(227,176,98,0.35)]" : "border-white/15 bg-[#0b0c12] text-dust group-hover:text-bone"
                }`}
              >
                {String(i + 1).padStart(2, "0")}
              </span>
              <span className={`font-display mt-4 text-[17px] leading-tight ${sel === i ? "text-bone" : "text-sand"}`}>{s.t}</span>
              <span className="mt-1 font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">{s.s}</span>
            </button>
          ))}
        </div>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={sel}
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.25 }}
          className="mt-8 rounded-[20px] border border-white/[0.07] bg-white/[0.025] p-6 sm:p-8"
        >
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.26em] text-gold">
            Stage {String(sel + 1).padStart(2, "0")} · {st.s}
          </p>
          <p className="font-display mt-3 text-[26px] leading-tight text-bone">{st.t}</p>
          <p className="mt-3 max-w-3xl text-[14.5px] leading-relaxed text-sand">{st.body}</p>
          <Eq>{st.eq}</Eq>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Features                                                          */
/* ------------------------------------------------------------------ */

const FEATS = [
  { k: "logmag", t: "Log magnitude", s: "channel 1", d: "Loudness of each bin at mic 1, normalised to zero mean and unit variance. Speech shows up as harmonic stripes." },
  { k: "sinipd", t: "sin(IPD)", s: "channel 2", d: "Phase difference between the mics. A talker straight ahead gives Δφ ≈ 0; the interferer at 40° gives a phase that grows with frequency." },
  { k: "cosipd", t: "cos(IPD)", s: "channel 3", d: "The same phase difference, as a cosine, so the network never sees the 2π wrap-around jump." },
  { k: "fmap", t: "Frequency map", s: "channel 4", d: "A plain ramp from 0 to 1 over frequency. The CNN is translation-invariant, so this tells it which band it is looking at (the IPD of a direction depends on f)." },
  { k: "irm", t: "Target: ideal ratio mask", s: "what it learns", d: "|S|² / (|S|² + |I|²) built from the clean signals. White = talker owns the bin. The network is trained to predict this from the four maps above plus MSC." },
] as const;

function Features() {
  const [sel, setSel] = useState<(typeof FEATS)[number]["k"]>("sinipd");
  const f = FEATS.find((x) => x.k === sel)!;
  return (
    <div className={CARD}>
      <CardHead n="05" kicker="Feature extraction · Ψ(f, t) ∈ ℝ⁵" title="What the network actually sees" />
      <div className="mt-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div>
          <div className="relative overflow-hidden rounded-[20px] border border-white/[0.08] bg-black">
            <AnimatePresence mode="popLayout">
              { }
              <motion.img key={sel} src={asset(`/projects/beamformer/feat-${sel}.webp`)} alt={f.t} initial={{ opacity: 0, scale: 1.01 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.35 }} className="block aspect-[3/1] w-full" />
            </AnimatePresence>
            <span className="pointer-events-none absolute left-4 top-3 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-bone/75">Task 2 mixture · reverberant</span>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-5">
            {FEATS.map((x) => (
              <button
                key={x.k}
                type="button"
                onClick={() => setSel(x.k)}
                className={`overflow-hidden rounded-[12px] border text-left transition-colors ${sel === x.k ? "border-gold/60" : "border-white/[0.08] hover:border-white/25"}`}
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={asset(`/projects/beamformer/feat-${x.k}.webp`)} alt="" className="block aspect-[3/1] w-full opacity-80" loading="lazy" />
                <span className={`block px-3 py-2 font-mono-tech text-[9.5px] uppercase tracking-[0.16em] ${sel === x.k ? "text-gold" : "text-dust"}`}>{x.t}</span>
              </button>
            ))}
          </div>
        </div>
        <div className="rounded-[20px] border border-white/[0.07] bg-white/[0.025] p-6">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.26em] text-gold">{f.s}</p>
          <p className="font-display mt-3 text-[26px] leading-tight text-bone">{f.t}</p>
          <p className="mt-3 text-[14px] leading-relaxed text-sand">{f.d}</p>
          <div className="mt-6 border-t border-white/[0.07] pt-5">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.26em] text-dust">Channel 5 · MSC</p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-sand">Magnitude-squared coherence between the two mics, computed per bin alongside the phase features.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Network                                                           */
/* ------------------------------------------------------------------ */

type NetId = "in" | "e1" | "e2" | "e3" | "e4" | "b" | "d4" | "d3" | "d2" | "d1" | "out";
const NET: Record<NetId, { x: number; h: number; c: number; t: string; s: string; gold?: boolean; body: string }> = {
  in: { x: 20, h: 200, c: 5, t: "Input", s: "5 × 513 × T", body: "The five feature maps, padded so T is a multiple of 16." },
  e1: { x: 120, h: 190, c: 32, t: "Encoder 1", s: "32 ch", body: "3×3 conv + BatchNorm + ReLU, then 1×2 max-pool: only time is halved, all 513 frequency bins are kept." },
  e2: { x: 215, h: 160, c: 64, t: "Encoder 2", s: "64 ch · T/2", body: "Conv + BN + ReLU followed by a residual block. Pooling again halves time only." },
  e3: { x: 310, h: 130, c: 128, t: "Encoder 3", s: "128 ch · T/4", body: "Same pattern, 128 channels." },
  e4: { x: 405, h: 100, c: 256, t: "Encoder 4", s: "256 ch · T/8", body: "Same pattern, 256 channels." },
  b: { x: 510, h: 80, c: 256, t: "GHPA bottleneck", s: "T/16", gold: true, body: "Group multi-axis Hadamard Product Attention: channels split into 4 groups; three are multiplied by learned (freq×time), (channel×freq) and (channel×time) maps, the fourth passes through. Global context at almost no parameter cost." },
  d4: { x: 615, h: 100, c: 256, t: "Decoder 4", s: "256 ch · T/8", body: "1×2 transposed conv upsamples time; a GAB block fuses the skip from Encoder 4 with the deeper features, then a residual block." },
  d3: { x: 710, h: 130, c: 128, t: "Decoder 3", s: "128 ch · T/4", gold: true, body: "Group Aggregation Bridge: deep features are resized, added to the skip, then four depth-wise 3×3 convs with dilation 1, 2, 5 and 7 look at short and long context at once." },
  d2: { x: 805, h: 160, c: 64, t: "Decoder 2", s: "64 ch · T/2", body: "Upsample + GAB skip fusion + residual block." },
  d1: { x: 900, h: 190, c: 32, t: "Decoder 1", s: "32 ch", body: "Back to full time resolution." },
  out: { x: 1000, h: 200, c: 1, t: "Mask", s: "1 × 513 × T", gold: true, body: "1×1 conv + sigmoid: a probability per bin that it belongs to the target talker." },
};
const NET_ORDER: NetId[] = ["in", "e1", "e2", "e3", "e4", "b", "d4", "d3", "d2", "d1", "out"];

function Network() {
  const [sel, setSel] = useState<NetId>("b");
  const n = NET[sel];
  const mid = 170;
  return (
    <div className={CARD}>
      <CardHead n="06" kicker="The network · SAEGE-UNet" title="A UNet that pools time, never frequency">
        <p className="max-w-[360px] text-[13.5px] leading-relaxed text-sand">Adapted from EGE-UNet (a lightweight medical-image segmenter) for spectrograms. Hover a block.</p>
      </CardHead>
      <div className="mt-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="overflow-x-auto rounded-[20px] border border-white/[0.07] bg-[#06070b] p-4">
          <svg viewBox="0 0 1080 360" className="min-w-[760px]" role="img" aria-label="SAEGE-UNet encoder-decoder diagram">
            <defs>
              <filter id="bf-nglow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>
            {/* skip connections */}
            {(
              [
                ["e1", "d1"],
                ["e2", "d2"],
                ["e3", "d3"],
                ["e4", "d4"],
              ] as [NetId, NetId][]
            ).map(([a, b], i) => {
              const A = NET[a];
              const B = NET[b];
              const y = 34 + i * 12;
              return (
                <g key={a}>
                  <path d={`M${A.x + 30} ${mid - A.h / 2} V${y} H${B.x + 30} V${mid - B.h / 2}`} fill="none" stroke={`rgba(227,176,98,${0.3 + i * 0.1})`} strokeDasharray="4 4" />
                  {i === 0 && (
                    <text x={(A.x + B.x) / 2 + 30} y={y - 8} textAnchor="middle" fill="rgba(227,176,98,0.75)" fontSize="9.5" letterSpacing="2" style={MONO}>
                      SKIP CONNECTIONS THROUGH GAB
                    </text>
                  )}
                </g>
              );
            })}
            {NET_ORDER.slice(0, -1).map((id, i) => {
              const a = NET[id];
              const b = NET[NET_ORDER[i + 1]];
              return <line key={id} x1={a.x + 60} y1={mid} x2={b.x} y2={mid} stroke="rgba(143,179,255,0.45)" strokeWidth="1.5" />;
            })}
            {NET_ORDER.map((id) => {
              const k = NET[id];
              const on = sel === id;
              const c = k.gold ? "227,176,98" : "143,179,255";
              const w = id === "in" || id === "out" ? 40 : 60;
              const x = id === "in" || id === "out" ? k.x + 10 : k.x;
              return (
                <g key={id} onMouseEnter={() => setSel(id)} onFocus={() => setSel(id)} onClick={() => setSel(id)} tabIndex={0} role="button" aria-label={`${k.t}, ${k.s}`} className="cursor-pointer outline-none">
                  {on && <rect x={x} y={mid - k.h / 2} width={w} height={k.h} rx="10" fill="none" stroke={`rgb(${c})`} strokeWidth="6" opacity="0.3" filter="url(#bf-nglow)" />}
                  <rect x={x} y={mid - k.h / 2} width={w} height={k.h} rx="10" fill={on ? `rgba(${c},0.16)` : "rgba(12,14,22,0.95)"} stroke={`rgba(${c},${on ? 0.95 : 0.45})`} strokeWidth={on ? 2 : 1.2} style={{ transition: "all .3s" }} />
                  {Array.from({ length: Math.min(6, Math.max(1, Math.round(Math.log2(k.c)))) }, (_, j) => (
                    <line key={j} x1={x + 8 + j * ((w - 16) / 6)} y1={mid - k.h / 2 + 10} x2={x + 8 + j * ((w - 16) / 6)} y2={mid + k.h / 2 - 10} stroke={`rgba(${c},0.18)`} />
                  ))}
                  <text x={x + w / 2} y={mid + k.h / 2 + 22} textAnchor="middle" fill="#F4F3EF" fontSize="12" fontFamily="var(--font-display), sans-serif" fontWeight="600">
                    {k.t.replace("Encoder ", "Enc ").replace("Decoder ", "Dec ").replace(" bottleneck", "")}
                  </text>
                  <text x={x + w / 2} y={mid + k.h / 2 + 38} textAnchor="middle" fill={`rgba(${c},0.85)`} fontSize="9.5" style={MONO}>
                    {k.c} ch
                  </text>
                </g>
              );
            })}
            <text x="20" y="345" fill="rgba(201,218,254,0.45)" fontSize="10.5" letterSpacing="2.5" style={MONO}>
              POOL 1×2 (TIME ONLY) ↓ · TRANSPOSED CONV 1×2 ↑ · SIGMOID OUT
            </text>
          </svg>
        </div>
        <AnimatePresence mode="wait">
          <motion.div key={sel} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.25 }} className="rounded-[20px] border border-white/[0.07] bg-white/[0.025] p-6">
            <p className={`font-mono-tech text-[10px] uppercase tracking-[0.26em] ${n.gold ? "text-gold" : "text-blue"}`}>{n.s}</p>
            <p className="font-display mt-3 text-[26px] leading-tight text-bone">{n.t}</p>
            <p className="mt-3 text-[14px] leading-relaxed text-sand">{n.body}</p>
          </motion.div>
        </AnimatePresence>
      </div>
      <p className="mt-6 text-[13px] leading-relaxed text-dust">
        Why pool only in time: frequency resolution is what separates two voices whose harmonics interleave, so all 513 bins survive to the output.
        Trained on rooms simulated with pyroomacoustics: LibriSpeech talkers against LJSpeech or MUSAN interferers, with and without reverb.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 7. Beam pattern (live MVDR maths)                                    */
/* ------------------------------------------------------------------ */

type C = [number, number];
const cmul = (a: C, b: C): C => [a[0] * b[0] - a[1] * b[1], a[0] * b[1] + a[1] * b[0]];
const conj = (a: C): C => [a[0], -a[1]];
const cadd = (a: C, b: C): C => [a[0] + b[0], a[1] + b[1]];
const cabs = (a: C) => Math.hypot(a[0], a[1]);

/** Steering vector of the 2-mic pair (8 cm, mic 1 at −4 cm) for direction θ (deg) at f (Hz). */
function steer(theta: number, f: number): [C, C] {
  const d = 0.08;
  const tauHalf = ((d / 2) * Math.cos((theta * Math.PI) / 180)) / 343;
  const w = 2 * Math.PI * f;
  return [
    [Math.cos(w * tauHalf), Math.sin(w * tauHalf)],
    [Math.cos(-w * tauHalf), Math.sin(-w * tauHalf)],
  ];
}

/** MVDR weights for target at 90° (a = [1, 1], as in the code) with one interferer + diagonal loading. */
function mvdr(thetaI: number, f: number, load: number) {
  const v = steer(thetaI, f);
  // Φ = v vᴴ + load·I  (2×2 Hermitian)
  const p11 = cabs(v[0]) ** 2 + load;
  const p22 = cabs(v[1]) ** 2 + load;
  const p12 = cmul(v[0], conj(v[1]));
  const det = p11 * p22 - cabs(p12) ** 2;
  // Φ⁻¹ a with a = [1, 1]
  const inv11 = p22 / det;
  const inv22 = p11 / det;
  const inv12: C = [-p12[0] / det, -p12[1] / det];
  const inv21 = conj(inv12);
  const n0 = cadd([inv11, 0], inv12);
  const n1 = cadd(inv21, [inv22, 0]);
  const den = n0[0] + n1[0]; // aᴴ Φ⁻¹ a is real
  return [
    [n0[0] / den, n0[1] / den],
    [n1[0] / den, n1[1] / den],
  ] as [C, C];
}

function BeamPattern() {
  const [thetaI, setThetaI] = useState(40);
  const [freq, setFreq] = useState(1000);
  const w = useMemo(() => mvdr(thetaI, freq, 0.01), [thetaI, freq]);
  const gain = (th: number) => {
    const v = steer(th, freq);
    const y = cadd(cmul(conj(w[0]), v[0]), cmul(conj(w[1]), v[1]));
    return 20 * Math.log10(Math.max(cabs(y), 1e-4));
  };
  const floor = -40;
  const R = 200;
  const cx = 250;
  const cy = 250;
  const pts: string[] = [];
  for (let th = 0; th <= 360; th += 1) {
    const g = Math.max(floor, Math.min(6, gain(th <= 180 ? th : 360 - th)));
    const rr = ((g - floor) / (0 - floor)) * R;
    const rad = (th * Math.PI) / 180;
    pts.push(`${r1(cx + rr * Math.cos(rad))},${r1(cy - rr * Math.sin(rad))}`);
  }
  const gI = gain(thetaI);
  const gT = gain(90);
  const alias = freq > 2144;
  const iRad = (thetaI * Math.PI) / 180;
  return (
    <div className={CARD}>
      <CardHead n="07" kicker="Theory · MVDR beam pattern, computed live" title="Keep the talker, put a null on the interferer" />
      <div className="mt-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="rounded-[20px] border border-white/[0.07] bg-[#06070b] p-4">
          <svg viewBox="0 0 500 500" className="mx-auto w-full max-w-[520px]" role="img" aria-label="Polar beam pattern of the two-microphone MVDR beamformer">
            {[0, -10, -20, -30].map((db) => {
              const rr = ((db - floor) / (0 - floor)) * R;
              return (
                <g key={db}>
                  <circle cx={cx} cy={cy} r={rr} fill="none" stroke="rgba(143,179,255,0.12)" />
                  <text x={cx + 4} y={r1(cy - rr - 4)} fill="rgba(201,218,254,0.4)" fontSize="9.5" style={MONO}>
                    {db} dB
                  </text>
                </g>
              );
            })}
            {[0, 30, 60, 90, 120, 150, 180, 210, 240, 270, 300, 330].map((a) => (
              <line key={a} x1={cx} y1={cy} x2={r1(cx + R * Math.cos((a * Math.PI) / 180))} y2={r1(cy - R * Math.sin((a * Math.PI) / 180))} stroke="rgba(143,179,255,0.08)" />
            ))}
            <line x1={cx - R - 20} y1={cy} x2={cx + R + 20} y2={cy} stroke="rgba(244,243,239,0.2)" />
            <text x={cx + R + 4} y={cy + 16} fill="rgba(244,243,239,0.45)" fontSize="9.5" style={MONO}>
              0° · ARRAY AXIS
            </text>
            <polygon points={pts.join(" ")} fill="rgba(143,179,255,0.12)" stroke="#C9DAFE" strokeWidth="1.8" strokeLinejoin="round" />
            {/* target */}
            <line x1={cx} y1={cy} x2={cx} y2={cy - R - 18} stroke="#E3B062" strokeDasharray="4 4" />
            <circle cx={cx} cy={cy - R - 22} r="7" fill="#E3B062" />
            <text x={cx + 12} y={cy - R - 18} fill="#E3B062" fontSize="11" style={MONO}>
              TARGET 90°
            </text>
            {/* interferer */}
            <line x1={cx} y1={cy} x2={r1(cx + (R + 18) * Math.cos(iRad))} y2={r1(cy - (R + 18) * Math.sin(iRad))} stroke="#8FB3FF" strokeDasharray="4 4" />
            <circle cx={r1(cx + (R + 24) * Math.cos(iRad))} cy={r1(cy - (R + 24) * Math.sin(iRad))} r="7" fill="#8FB3FF" />
            <circle cx={cx - 4} cy={cy} r="3" fill="#F4F3EF" />
            <circle cx={cx + 4} cy={cy} r="3" fill="#F4F3EF" />
          </svg>
        </div>
        <div className="space-y-5">
          <div className="rounded-[20px] border border-white/[0.07] bg-white/[0.025] p-6">
            <label className="flex items-baseline justify-between font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">
              Interferer angle <span className="text-[15px] tracking-normal text-blue">{thetaI}°</span>
            </label>
            <input type="range" min={0} max={180} value={thetaI} onChange={(e) => setThetaI(+e.target.value)} className="mt-3 w-full accent-[#8FB3FF]" />
            <label className="mt-6 flex items-baseline justify-between font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">
              Frequency <span className="text-[15px] tracking-normal text-bone">{freq} Hz</span>
            </label>
            <input type="range" min={100} max={6000} step={50} value={freq} onChange={(e) => setFreq(+e.target.value)} className="mt-3 w-full accent-[#E3B062]" />
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-[14px] bg-black/40 p-4">
                <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.2em] text-dust">Gain to target</p>
                <p className="font-display mt-2 text-[26px] leading-none text-gold">{(Math.abs(gT) < 0.05 ? 0 : gT).toFixed(1)} dB</p>
              </div>
              <div className="rounded-[14px] bg-black/40 p-4">
                <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.2em] text-dust">Gain to interferer</p>
                <p className="font-display mt-2 text-[26px] leading-none text-blue">{gI.toFixed(1)} dB</p>
              </div>
            </div>
            <p className={`mt-4 text-[13px] leading-relaxed ${alias ? "text-gold" : "text-dust"}`}>
              {alias
                ? "Above 2.14 kHz the 8 cm spacing aliases: extra nulls and lobes appear and directions start to look alike. This is where the neural mask has to carry more of the work."
                : thetaI > 80 && thetaI < 100
                  ? "Interferer almost in line with the talker: the two directions look the same to two mics, so the beamformer cannot null one without hurting the other."
                  : "The target always gets exactly 0 dB (the distortionless constraint) while the deepest null swings to the interferer."}
            </p>
          </div>
          <div className="rounded-[20px] border border-white/[0.07] bg-white/[0.025] p-6">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.26em] text-gold">MVDR (Capon, 1969)</p>
            <p className="mt-2 text-[14px] leading-relaxed text-sand">Minimise output power, but never change what comes from the talker&apos;s direction.</p>
            <Eq>
              min_w wᴴΦ_N w &nbsp;s.t.&nbsp; wᴴa = 1
              <br />→ w = Φ_N⁻¹a / (aᴴΦ_N⁻¹a)
            </Eq>
            <p className="mt-3 text-[12.5px] leading-relaxed text-dust">a = [1, 1]: the talker is broadside, so it arrives in phase at both mics. Φ_N here = one interferer + 0.01·I loading, the same loading as the code.</p>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 8. TFLC: geometric demo                                              */
/* ------------------------------------------------------------------ */

function Tflc() {
  const svg = useRef<SVGSVGElement | null>(null);
  const [p, setP] = useState<{ y1: { x: number; y: number }; y2: { x: number; y: number } }>({ y1: { x: -120, y: 90 }, y2: { x: 150, y: 40 } });
  const [drag, setDrag] = useState<null | "y1" | "y2">(null);
  const reduce = useReducedMotion();
  const [auto, setAuto] = useState(true);

  useEffect(() => {
    if (!auto || reduce) return;
    let raf = 0;
    const t0 = performance.now();
    const loop = (now: number) => {
      const t = (now - t0) / 1000;
      setP({
        y1: { x: r1(-110 + 60 * Math.cos(t * 0.7)), y: r1(80 + 50 * Math.sin(t * 0.9)) },
        y2: { x: r1(130 + 50 * Math.sin(t * 0.6)), y: r1(-10 + 90 * Math.cos(t * 0.5)) },
      });
      raf = requestAnimationFrame(loop);
    };
    raf = requestAnimationFrame(loop);
    return () => cancelAnimationFrame(raf);
  }, [auto, reduce]);

  const toLocal = (e: React.PointerEvent) => {
    const s = svg.current!;
    const b = s.getBoundingClientRect();
    return { x: r1(((e.clientX - b.left) / b.width) * 520 - 260), y: r1(-(((e.clientY - b.top) / b.height) * 400 - 200)) };
  };
  const { y1, y2 } = p;
  // c1 = clip( −Re{ y2 (y1 − y2)* } / |y1 − y2|², 0, 1 )
  const dx = y1.x - y2.x;
  const dy = y1.y - y2.y;
  const c1 = Math.max(0, Math.min(1, -(y2.x * dx + y2.y * dy) / (dx * dx + dy * dy + 1e-9)));
  const o = { x: c1 * y1.x + (1 - c1) * y2.x, y: c1 * y1.y + (1 - c1) * y2.y };
  const mag = (q: { x: number; y: number }) => Math.hypot(q.x, q.y);
  const sv = (q: { x: number; y: number }) => ({ x: 260 + q.x, y: 200 - q.y });
  const P1 = sv(y1);
  const P2 = sv(y2);
  const PO = sv(o);
  const gainDb = 20 * Math.log10(Math.min(mag(y1), mag(y2)) / Math.max(mag(o), 1e-6));

  return (
    <div className={CARD}>
      <CardHead n="08" kicker="Algorithm · Restricted TFLC" title="Two beamformers, one choice per bin">
        <button type="button" onClick={() => setAuto((a) => !a)} className="glass-pill h-9 rounded-full px-5 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-sand hover:text-bone">
          {auto ? "Pause · drag the points" : "Resume animation"}
        </button>
      </CardHead>
      <div className="mt-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_380px]">
        <div className="rounded-[20px] border border-white/[0.07] bg-[#06070b] p-3">
          <svg
            ref={svg}
            viewBox="0 0 520 400"
            className="w-full touch-none select-none"
            onPointerMove={(e) => {
              if (!drag) return;
              const q = toLocal(e);
              setP((s) => ({ ...s, [drag]: q }));
            }}
            onPointerUp={() => setDrag(null)}
            onPointerLeave={() => setDrag(null)}
            role="img"
            aria-label="Complex plane showing two beamformer outputs and their minimum-power convex combination"
          >
            <defs>
              <pattern id="bf-cgrid" width="26" height="26" patternUnits="userSpaceOnUse" x="0" y="18">
                <path d="M26 0H0V26" fill="none" stroke="rgba(143,179,255,0.06)" />
              </pattern>
            </defs>
            <rect width="520" height="400" fill="url(#bf-cgrid)" />
            <line x1="0" y1="200" x2="520" y2="200" stroke="rgba(244,243,239,0.18)" />
            <line x1="260" y1="0" x2="260" y2="400" stroke="rgba(244,243,239,0.18)" />
            <text x="500" y="192" textAnchor="end" fill="rgba(244,243,239,0.4)" fontSize="10" style={MONO}>
              Re
            </text>
            <text x="268" y="16" fill="rgba(244,243,239,0.4)" fontSize="10" style={MONO}>
              Im
            </text>
            <circle cx="260" cy="200" r={r1(mag(o))} fill="rgba(227,176,98,0.05)" stroke="rgba(227,176,98,0.35)" strokeDasharray="3 4" />
            <line x1={r1(P1.x)} y1={r1(P1.y)} x2={r1(P2.x)} y2={r1(P2.y)} stroke="rgba(201,218,254,0.75)" strokeWidth="2" />
            <line x1="260" y1="200" x2={r1(PO.x)} y2={r1(PO.y)} stroke="#E3B062" strokeWidth="1.5" strokeDasharray="4 3" />
            {(
              [
                ["y1", P1, "y₁ = w₁ᴴx"],
                ["y2", P2, "y₂ = w₂ᴴx"],
              ] as const
            ).map(([k, P, lab]) => (
              <g key={k} onPointerDown={(e) => { (e.target as Element).setPointerCapture?.(e.pointerId); setAuto(false); setDrag(k); }} className="cursor-grab">
                <circle cx={r1(P.x)} cy={r1(P.y)} r="18" fill="transparent" />
                <circle cx={r1(P.x)} cy={r1(P.y)} r="8" fill="#8FB3FF" stroke="#0b0c12" strokeWidth="2" />
                <text x={r1(P.x + 12)} y={r1(P.y - 12)} fill="#C9DAFE" fontSize="12" style={MONO}>
                  {lab}
                </text>
              </g>
            ))}
            <circle cx={r1(PO.x)} cy={r1(PO.y)} r="7" fill="#E3B062" />
            <circle cx={r1(PO.x)} cy={r1(PO.y)} r="14" fill="none" stroke="#E3B062" opacity="0.5" />
            <text x={r1(PO.x + 12)} y={r1(PO.y + 20)} fill="#E3B062" fontSize="12" style={MONO}>
              y = c₁y₁ + c₂y₂
            </text>
          </svg>
        </div>
        <div className="space-y-4">
          <div className="grid grid-cols-3 gap-3">
            {[
              ["c₁", c1.toFixed(2), "text-gold"],
              ["c₂", (1 - c1).toFixed(2), "text-gold"],
              ["extra cut", `${Math.max(0, gainDb).toFixed(1)} dB`, "text-blue"],
            ].map(([k, v, c]) => (
              <div key={k} className="rounded-[14px] border border-white/[0.07] bg-black/40 p-4">
                <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.2em] text-dust">{k}</p>
                <p className={`font-display mt-2 text-[22px] leading-none ${c}`}>{v}</p>
              </div>
            ))}
          </div>
          <div className="rounded-[20px] border border-white/[0.07] bg-white/[0.025] p-6">
            <p className="text-[14px] leading-relaxed text-sand">
              In one time-frequency bin, each beamformer gives a complex number. Both contain the talker exactly once (wᴴa = 1), so <span className="text-bone">any</span> mix with c₁ + c₂ = 1 still contains it exactly once. Everything else in the output is interference and noise, so the best mix is the point on the line closest to zero.
            </p>
            <Eq>c₁ = clip( −Re{"{"} y₂ (y₁ − y₂)* {"}"} / |y₁ − y₂|², 0, 1 )</Eq>
          </div>
          <div className="rounded-[20px] border border-white/[0.07] bg-white/[0.025] p-6">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.26em] text-gold">The loop · 20 iterations</p>
            <ol className="mt-3 space-y-2 text-[13.5px] leading-relaxed text-sand">
              <li><span className="text-gold">1.</span> Start both filters as MVDR on the mask-weighted noise covariance (plus a tiny random nudge so they differ).</li>
              <li><span className="text-gold">2.</span> Every bin picks its c₁, c₂ by the formula above.</li>
              <li><span className="text-gold">3.</span> Restricted update: filter k is re-solved only from the bins weighted by its own c_k, so the two filters specialise instead of collapsing into one.</li>
              <li><span className="text-gold">4.</span> Repeat. Each 2 × 2 inverse is closed-form, so this runs on a phone.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 9. Benchmarks                                                        */
/* ------------------------------------------------------------------ */

type Room = "reverb" | "anechoic";
// Means over the same 500 scenes (batch_test_000–499) from the repo CSVs.
const BENCH: Record<Room, { m: string; v: number[] }[]> = {
  reverb: [
    { m: "SIR (dB)", v: [0.0, 13.61, 17.46, 15.02, 28.16] },
    { m: "SINR (dB)", v: [-2.13, 4.61, 6.87, 6.67, 7.84] },
    { m: "PESQ-NB", v: [1.38, 1.85, 1.95, 1.99, 2.19] },
    { m: "STOI", v: [0.562, 0.672, 0.7, 0.698, 0.834] },
  ],
  anechoic: [
    { m: "SIR (dB)", v: [0.0, 20.04, 22.39, 18.17, 31.39] },
    { m: "SINR (dB)", v: [-2.13, 5.18, 9.16, 8.61, 8.17] },
    { m: "PESQ-NB", v: [1.3, 1.81, 1.96, 1.93, 1.92] },
    { m: "STOI", v: [0.653, 0.739, 0.772, 0.764, 0.856] },
  ],
};
const SYS = [
  { n: "Mixture", c: "bg-white/25", t: "text-dust" },
  { n: "DeepFPU-RNN + SMVB", c: "bg-[#5b6a8c]", t: "text-sand" },
  { n: "Ours · raw mask", c: "bg-gold", t: "text-gold" },
  { n: "Ours · Gauss mask", c: "bg-[#C9DAFE]", t: "text-blue-soft" },
  { n: "Oracle mask (upper bound)", c: "bg-white/60", t: "text-bone" },
];
const HIST: Record<Room, number[]> = {
  reverb: [0, 1, 2, 3, 3, 4, 6, 7, 22, 31, 61, 109, 201, 325, 647, 1016, 1326, 1486, 1367, 1050, 739, 463, 316, 254, 162, 115, 102, 54, 59, 36, 26, 7, 5, 1, 2, 1, 0, 0, 0, 0],
  anechoic: [1, 0, 0, 6, 1, 6, 5, 8, 4, 6, 9, 17, 20, 42, 41, 62, 114, 192, 363, 665, 1087, 1451, 1493, 1380, 1081, 740, 470, 265, 172, 123, 83, 43, 25, 17, 7, 3, 1, 2, 1, 1],
};

function Bench() {
  const [room, setRoom] = useState<Room>("reverb");
  const rows = BENCH[room];
  const hist = HIST[room];
  const hmax = Math.max(...hist);
  const lo = (m: string) => (m.startsWith("PESQ") ? 1 : m === "STOI" ? 0.5 : -3);
  const hi = (m: string) => (m.startsWith("PESQ") ? 2.4 : m === "STOI" ? 0.9 : m.startsWith("SIR") ? 32 : 10);
  return (
    <div className={CARD}>
      <CardHead n="09" kicker="Evaluation · ablation on 500 matched scenes" title="Against a learned baseline and a perfect mask">
        <Pills
          id="bf-room"
          value={room}
          onChange={setRoom}
          items={[
            { k: "reverb", label: "Reverberant" },
            { k: "anechoic", label: "Anechoic" },
          ]}
        />
      </CardHead>

      <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2">
        {SYS.map((s) => (
          <span key={s.n} className="flex items-center gap-2 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-sand">
            <span className={`h-2 w-2 rounded-full ${s.c}`} />
            {s.n}
          </span>
        ))}
      </div>

      <div className="mt-8 grid gap-x-12 gap-y-8 lg:grid-cols-2">
        {rows.map((r) => (
          <div key={r.m}>
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.24em] text-dust">{r.m}</p>
            <div className="mt-4 space-y-2.5">
              {r.v.map((v, i) => {
                const pct = Math.max(1.5, Math.min(100, ((v - lo(r.m)) / (hi(r.m) - lo(r.m))) * 100));
                return (
                  <div key={i} className="flex items-center gap-3">
                    <div className="relative h-[6px] flex-1 overflow-hidden rounded-full bg-white/[0.06]">
                      <motion.div className={`absolute inset-y-0 left-0 rounded-full ${SYS[i].c}`} initial={false} animate={{ width: `${pct}%` }} transition={{ duration: 0.6, ease: [0.2, 0.8, 0.2, 1] }} />
                    </div>
                    <span className={`w-[64px] text-right font-mono-tech text-[11.5px] ${SYS[i].t}`}>{r.m === "STOI" ? v.toFixed(3) : v.toFixed(2)}</span>
                  </div>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-12 rounded-[20px] border border-white/[0.07] bg-[#06070b] p-6">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.24em] text-dust">SINR improvement over {room === "reverb" ? "10,010" : "10,008"} rooms · raw mask</p>
          <p className="font-mono-tech text-[11px] text-gold">mean +{room === "reverb" ? "9.06" : "11.32"} dB · 80 % between {room === "reverb" ? "7.2 and 11.2" : "9.6 and 13.2"} dB</p>
        </div>
        <div className="mt-5 flex h-[140px] items-end gap-[3px]">
          {hist.map((h, i) => (
            <motion.div key={i} className={`flex-1 rounded-t-[3px] ${i * 0.5 >= (room === "reverb" ? 9 : 11) && i * 0.5 < (room === "reverb" ? 9.5 : 11.5) ? "bg-gold" : "bg-[#8FB3FF]/70"}`} initial={false} animate={{ height: `${Math.max(1, (h / hmax) * 100)}%` }} transition={{ duration: 0.5, delay: i * 0.008 }} title={`${(i * 0.5).toFixed(1)}–${(i * 0.5 + 0.5).toFixed(1)} dB: ${h} rooms`} />
          ))}
        </div>
        <div className="mt-2 flex justify-between font-mono-tech text-[10px] text-dust">
          <span>0 dB</span>
          <span>5</span>
          <span>10</span>
          <span>15</span>
          <span>20 dB</span>
        </div>
      </div>

      <p className="mt-6 text-[13px] leading-relaxed text-dust">
        DeepFPU-RNN + SMVB swaps in a CRNN mask estimator and a steered minimum-variance beamformer. The oracle uses the true ideal ratio mask
        built from the clean signals, so it shows the ceiling for mask-guided beamforming. In the anechoic room the learned pipeline even beats the
        oracle on SINR (9.16 vs 8.17 dB).
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 10. On device                                                        */
/* ------------------------------------------------------------------ */

const DEVICE = [
  { t: "Kotlin UI", s: "MainActivity.kt", d: "Picks a 2-channel 16 kHz WAV, parses it to floats, hands it to native code, writes the result to Downloads." },
  { t: "JNI bridge", s: "native-lib.cpp", d: "processAudioJNI(modelPath, samples) → float[]." },
  { t: "STFT + features", s: "KissFFT · Eigen", d: "The same 1024 / 512 STFT and five feature maps as Python, in C++." },
  { t: "Neural prior", s: "ONNX Runtime · XNNPACK", d: "ege_unet_1024_fp32.onnx on the phone CPU, arm64-v8a." },
  { t: "RTFLC", s: "OpenMP × 4 threads", d: "Closed-form 2 × 2 inverses per bin, parallel over frequency on the big cores." },
  { t: "iSTFT", s: "overlap-add", d: "Back to a waveform, normalised and saved." },
];

function OnDevice() {
  return (
    <div className={CARD}>
      <CardHead n="10" kicker="Deployment · Android + MATLAB" title="From a notebook to a phone" />
      <div className="mt-10 grid gap-3 md:grid-cols-3 xl:grid-cols-6">
        {DEVICE.map((s, i) => (
          <div key={s.t} className="relative rounded-[18px] border border-white/[0.07] bg-white/[0.025] p-5">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-gold">{String(i + 1).padStart(2, "0")}</p>
            <p className="font-display mt-3 text-[18px] leading-tight text-bone">{s.t}</p>
            <p className="mt-1 font-mono-tech text-[10px] uppercase tracking-[0.14em] text-blue">{s.s}</p>
            <p className="mt-3 text-[13px] leading-relaxed text-sand">{s.d}</p>
          </div>
        ))}
      </div>
      <div className="mt-6 grid gap-3 md:grid-cols-2">
        <div className="rounded-[18px] border border-white/[0.07] bg-black/30 p-6">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-dust">MATLAB port · SP Cup Phase 2</p>
          <p className="mt-3 text-[14px] leading-relaxed text-sand">
            The ONNX network was imported into MATLAB and the beamformer rewritten in single precision with manual 2 × 2 inverses. Features,
            mask and output were dumped from both Python and MATLAB and compared step by step until they matched.
          </p>
        </div>
        <div className="rounded-[18px] border border-white/[0.07] bg-black/30 p-6">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-dust">Why this split works on a phone</p>
          <p className="mt-3 text-[14px] leading-relaxed text-sand">
            The heavy part (the CNN) runs once per clip; the beamformer is a few 2 × 2 solves per bin. No generative decoder, so nothing can
            hallucinate speech: the output is always a linear filter of what the mics heard.
          </p>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 11. References                                                       */
/* ------------------------------------------------------------------ */

const REFS: { a: string; t: string; v: string; href?: string }[] = [
  { a: "IEEE Signal Processing Society", t: "2026 SP Cup: AV Zoom, Real-Time Audio-Visual Zooming on Smartphones", v: "Official competition document, 2025", href: "https://signalprocessingsociety.org/sites/default/files/2025-10/2026_SP_Cup_Competition_Official_Document__FINAL.pdf" },
  { a: "K. Yamaoka, N. Ono, S. Makino", t: "Time-Frequency-Bin-Wise Linear Combination of Beamformers for Distortionless Signal Enhancement", v: "IEEE/ACM TASLP, vol. 29, pp. 3461–3475, 2021", href: "https://doi.org/10.1109/TASLP.2021.3126950" },
  { a: "J. Ruan, M. Xie, J. Gao, T. Liu, Y. Fu", t: "EGE-UNet: an Efficient Group Enhanced UNet for Skin Lesion Segmentation", v: "MICCAI 2023", href: "https://arxiv.org/abs/2307.08473" },
  { a: "J. Capon", t: "High-Resolution Frequency-Wavenumber Spectrum Analysis", v: "Proceedings of the IEEE, vol. 57, no. 8, 1969" },
  { a: "J. Heymann, L. Drude, R. Haeb-Umbach", t: "Neural Network Based Spectral Mask Estimation for Acoustic Beamforming", v: "ICASSP 2016" },
  { a: "J. B. Allen, D. A. Berkley", t: "Image Method for Efficiently Simulating Small-Room Acoustics", v: "JASA, vol. 65, no. 4, 1979" },
  { a: "R. Scheibler, E. Bezzam, I. Dokmanić", t: "Pyroomacoustics: A Python Package for Audio Room Simulation and Array Processing Algorithms", v: "ICASSP 2018", href: "https://arxiv.org/abs/1710.04196" },
  { a: "C. H. Taal, R. C. Hendriks, R. Heusdens, J. Jensen", t: "An Algorithm for Intelligibility Prediction of Time-Frequency Weighted Noisy Speech (STOI)", v: "IEEE TASLP, vol. 19, no. 7, 2011" },
  { a: "ITU-T", t: "P.862: Perceptual Evaluation of Speech Quality (PESQ)", v: "2001" },
  { a: "V. Panayotov et al. · D. Snyder et al.", t: "LibriSpeech (ICASSP 2015) · MUSAN: a Music, Speech, and Noise Corpus", v: "training data", href: "https://arxiv.org/abs/1510.08484" },
  { a: "Y. Luo, N. Mesgarani · M. Pariente et al.", t: "Conv-TasNet · Asteroid: the PyTorch-based audio source separation toolkit", v: "end-to-end baselines", href: "https://arxiv.org/abs/2005.04132" },
];

function References() {
  return (
    <div className={CARD}>
      <CardHead n="11" kicker="References" title="Built on" />
      <ol className="mt-8 divide-y divide-white/[0.06]">
        {REFS.map((r, i) => (
          <li key={r.t} className="grid gap-2 py-4 sm:grid-cols-[48px_minmax(0,1fr)_auto] sm:items-baseline sm:gap-6">
            <span className="font-mono-tech text-[11px] text-gold">[{i + 1}]</span>
            <div>
              <p className="text-[14.5px] leading-snug text-bone">{r.t}</p>
              <p className="mt-1 text-[12.5px] text-dust">
                {r.a} · {r.v}
              </p>
            </div>
            {r.href ? (
              <a href={r.href} target="_blank" rel="noreferrer" className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-blue hover:text-bone">
                Open ↗
              </a>
            ) : (
              <span />
            )}
          </li>
        ))}
      </ol>
    </div>
  );
}

/** Visual section for the neural-guided beamformer (SP Cup 2026) mission page. */
export function BeamVisuals() {
  return (
    <section className="py-10">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="label">03 · Engineering</p>
          <h2 className="font-display mt-4 text-[34px] leading-none text-bone sm:text-[52px]">Inside the beamformer</h2>
        </div>
        <p className="max-w-[380px] text-[13.5px] leading-relaxed text-dust md:text-right">
          Results, audio and code from the team repository. Everything below is interactive: play, drag, hover.
        </p>
      </div>
      <div className="space-y-4">
        <Results />
        <Scene />
        <Listen />
        <Pipeline />
        <Features />
        <Network />
        <BeamPattern />
        <Tflc />
        <Bench />
        <OnDevice />
        <References />
      </div>
    </section>
  );
}
