"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { motion } from "framer-motion";
import { asset } from "@/lib/asset";
import { BONE, CARD, CardHead, GOLD, ICE, Pills, Tag } from "../sajag/kit";
import { useFrameLoop } from "../air/useFrameLoop";
import { rng } from "../stage/kit";
import { genCv, genManual, genMlp, genSnn, sigmoid, SYM_GLYPH, SYMS, type Sym } from "./symbols";

/*
 * Mk V · neural networks from scratch, from the user's repo
 * github.com/PiyushSingh0014/ANN-Symbol-Detection-LMS (five models that read
 * + − × ÷). The data generators and forward passes are the repo's, in JS.
 * The perceptron's weights are its hand-set formulas; the LMS perceptron
 * trains live here; the MLP, CNN and SNN use weights from one run of the
 * repo's own training code (public/projects/ann/weights.json).
 */

type Weights = {
  mlp: { W1: number[][]; b1: number[]; W2: number[][]; b2: number[]; err: number[] };
  cnn: { W1: number[][]; W2: number[][] };
  snn: { W1: number[][]; W2: number[][] };
  /** The repo's own 100 OpenCV images (1 = white page, 0 = ink), as hex bit strings. */
  lms: { y: number[]; bits: string[] };
};

type LmsData = { X: number[][]; Y: number[] };
const decodeLms = (l: Weights["lms"]): LmsData => ({
  X: l.bits.map((h) => {
    const out: number[] = [];
    for (const ch of h) {
      const v = parseInt(ch, 16);
      for (let b = 3; b >= 0; b--) out.push((v >> b) & 1);
    }
    return out;
  }),
  Y: l.y,
});

let weightsP: Promise<Weights> | null = null;
function useWeights() {
  const [w, setW] = useState<Weights | null>(null);
  useEffect(() => {
    let alive = true;
    weightsP ??= fetch(asset("/projects/ann/weights.json")).then((r) => r.json());
    weightsP.then((j) => alive && setW(j)).catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return w;
}

const NAMES: Record<Sym, string> = { "+": "Plus", "-": "Minus", "*": "Times", "/": "Divide" };
const SYM_ITEMS = SYMS.map((s) => ({ k: s, label: NAMES[s] }));

/* ------------------------------------------------------------ pixels */

type Mode = "gray" | "page" | "div" | "spike";

/** Draws a square image into a canvas, scaled up with crisp pixels. */
function Pixels({ data, size, mode = "gray", max, label, className = "" }: { data: number[]; size: number; mode?: Mode; max?: number; label: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const cv = ref.current;
    const ctx = cv?.getContext("2d");
    if (!cv || !ctx) return;
    const im = ctx.createImageData(size, size);
    const m = max ?? (mode === "div" ? Math.max(1e-9, ...data.map(Math.abs)) : Math.max(1e-9, ...data));
    for (let i = 0; i < size * size; i++) {
      const v = data[i] ?? 0;
      let r = 7;
      let g = 8;
      let b = 12;
      if (mode === "div") {
        const a = Math.min(1, Math.abs(v) / m);
        const [R, G, B] = v >= 0 ? [143, 179, 255] : [227, 176, 98];
        r += (R - r) * a;
        g += (G - g) * a;
        b += (B - b) * a;
      } else {
        const a = mode === "page" ? 1 - v : mode === "spike" ? v : Math.min(1, Math.max(0, v / m));
        const [R, G, B] = mode === "spike" ? [244, 243, 239] : [201, 218, 254];
        r += (R - r) * a;
        g += (G - g) * a;
        b += (B - b) * a;
      }
      im.data[i * 4] = r;
      im.data[i * 4 + 1] = g;
      im.data[i * 4 + 2] = b;
      im.data[i * 4 + 3] = 255;
    }
    ctx.putImageData(im, 0, 0);
  }, [data, size, mode, max]);
  return <canvas ref={ref} width={size} height={size} role="img" aria-label={label} className={`block aspect-square w-full rounded-[10px] [image-rendering:pixelated] ${className}`} />;
}

function OutBars({ scores, win, signed }: { scores: number[]; win: number; signed?: boolean }) {
  const m = Math.max(1e-9, ...scores.map(Math.abs));
  return (
    <div className="space-y-3">
      {SYMS.map((s, i) => (
        <div key={s} className="flex items-center gap-3">
          <span className="font-display w-6 text-center text-[22px] leading-none" style={{ color: i === win ? GOLD : "#8d8a83" }}>
            {SYM_GLYPH[s]}
          </span>
          <div className="lux-track relative h-2 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
            <motion.div
              className="absolute inset-y-0 left-0 rounded-full"
              animate={{ width: `${Math.max(2, ((signed ? Math.max(0, scores[i]) : scores[i]) / m) * 100)}%` }}
              transition={{ duration: 0.35 }}
              style={{ background: i === win ? GOLD : `${ICE}88` }}
            />
          </div>
          <span className="w-16 text-right font-mono-tech text-[11px] text-sand">{signed ? Math.round(scores[i]).toLocaleString("en-US") : scores[i].toFixed(3)}</span>
        </div>
      ))}
    </div>
  );
}

function SymPicker({ sym, setSym, onNew, id }: { sym: Sym; setSym: (s: Sym) => void; onNew: () => void; id: string }) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      <Pills id={id} value={sym} onChange={setSym} items={SYM_ITEMS} />
      <button type="button" onClick={onNew} className="h-9 rounded-full border border-white/15 px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.14em] text-sand transition-colors hover:text-bone">
        New noisy sample
      </button>
    </div>
  );
}

const argmax = (a: number[]) => a.reduce((b, v, i) => (v > a[b] ? i : b), 0);
const Note = ({ children }: { children: React.ReactNode }) => <p className="mt-4 text-[12.5px] leading-relaxed text-dust">{children}</p>;
const Box = ({ children, className = "" }: { children: React.ReactNode; className?: string }) => (
  <div className={`rounded-[20px] border border-white/[0.07] bg-black/30 p-5 ${className}`}>{children}</div>
);
const Mono = ({ children }: { children: React.ReactNode }) => <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">{children}</p>;

/* ------------------------------------------------------------ 01 · glance */

const MODELS = [
  { d: "6 Jan 2026", k: "Hand-set perceptron", a: "1600 → 4", t: "No training: template and inhibition weights", n: "1,000 images", r: "100 %" },
  { d: "26 Jan 2026", k: "LMS perceptron", a: "1024 + bias → 4", t: "Delta rule, η 0.05, 500 epochs", n: "100 images (its training set)", r: "100 %" },
  { d: "Feb 2026", k: "Two-layer MLP", a: "1600 → 10 → 4", t: "Backpropagation, η 2.0, 10,000 epochs", n: "100 unseen images", r: "100 %" },
  { d: "2 Mar 2026", k: "CNN", a: "conv 3×3 → pool 2×2 → ReLU → 225 → 10 → 4", t: "LMS on the dense layers, η 0.05, 100 epochs", n: "100 unseen images", r: "100 %" },
  { d: "2026", k: "Spiking network", a: "1024 spikes → 10 → 4", t: "LMS, η 0.05, 50 epochs; additions only", n: "400 images, 80 held out", r: "100 %" },
];

function Glance({ w }: { w: Weights | null }) {
  const [sym, setSym] = useState<Sym>("*");
  const [seed, setSeed] = useState(1);
  const lms = useMemo(() => (w ? decodeLms(w.lms) : null), [w]);
  const imgs = useMemo(
    () => [
      { k: "Perceptron · 40 × 40", d: genManual(sym, seed), s: 40, m: "gray" as Mode, max: 255 },
      { k: "LMS · 32 × 32 (OpenCV)", d: lms ? lms.X[SYMS.indexOf(sym) * 25 + (seed % 25)] : genCv(sym, seed), s: 32, m: "page" as Mode },
      { k: "MLP & CNN · 40 × 40", d: genMlp(sym, seed), s: 40, m: "gray" as Mode, max: 1 },
      { k: "SNN spikes · 32 × 32", d: genSnn(sym, seed).spikes, s: 32, m: "spike" as Mode },
    ],
    [sym, seed, lms],
  );
  return (
    <div className={CARD}>
      <CardHead n="01" kicker="At a glance" title="Five networks, one small task" />
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        The task stays fixed: look at a small noisy picture and say whether it shows plus, minus, times or divide. The network changes, one idea at a time, from a single layer
        whose weights I set by hand to a spiking network that only adds. Everything is plain Python and NumPy, so every multiply, sum and update is visible.
      </p>
      <div className="mt-8 grid gap-3 md:grid-cols-5">
        {MODELS.map((m, i) => (
          <motion.div
            key={m.k}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.07 }}
            className="flex flex-col rounded-[20px] border border-white/[0.07] bg-black/30 p-5"
          >
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.16em] text-blue">
              {String(i + 1).padStart(2, "0")} · {m.d}
            </p>
            <p className="font-display mt-2 text-[19px] leading-tight text-bone">{m.k}</p>
            <p className="mt-2 font-mono-tech text-[11px] leading-snug text-blue-soft">{m.a}</p>
            <p className="mt-2 text-[12.5px] leading-snug text-sand">{m.t}</p>
            <div className="mt-auto pt-4">
              <p className="font-display text-[26px] leading-none text-gold">{m.r}</p>
              <p className="mt-1 text-[11.5px] text-dust">{m.n}</p>
            </div>
          </motion.div>
        ))}
      </div>
      <div className="mt-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <Mono>The data · drawn live by the repo&apos;s generators</Mono>
          <p className="mt-2 max-w-xl text-[13px] leading-relaxed text-sand">Each model has its own synthetic dataset. Pick a symbol and draw a fresh noisy copy; the LMS images are the repo&apos;s own 100 PNG files.</p>
        </div>
        <SymPicker id="ann-glance" sym={sym} setSym={setSym} onNew={() => setSeed((s) => s + 1)} />
      </div>
      <div className="mt-5 grid grid-cols-2 gap-4 md:grid-cols-4">
        {imgs.map((im) => (
          <Box key={im.k} className="!p-3">
            <Pixels data={im.d} size={im.s} mode={im.m} max={im.max} label={`${NAMES[sym]} sample for ${im.k}`} />
            <p className="mt-2 text-center text-[11.5px] text-dust">{im.k}</p>
          </Box>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------- 02 · hand-set */

const MANUAL_W = (() => {
  const S = 40;
  const C = 20;
  const w = [0, 1, 2, 3].map(() => new Array<number>(S * S).fill(0));
  for (let r = 0; r < S; r++)
    for (let c = 0; c < S; c++) {
      const i = r * S + c;
      const hz = r === C || r === C - 1;
      const vt = c === C || c === C - 1;
      const d1 = r === c || r === c - 1 || r === c + 1;
      const d2 = r === S - 1 - c;
      w[0][i] = hz || vt ? 1 : -0.1;
      w[1][i] = hz ? 3 : vt ? -10 : -0.1;
      w[2][i] = d1 || d2 ? 1 : -0.1;
      w[3][i] = d2 ? 3 : d1 ? -10 : -0.1;
    }
  return w;
})();

function HandSet() {
  const [sym, setSym] = useState<Sym>("-");
  const [seed, setSeed] = useState(3);
  const img = useMemo(() => genManual(sym, seed), [sym, seed]);
  const scores = MANUAL_W.map((w) => img.reduce((s, p, i) => (p > 0 ? s + p * w[i] : s), 0));
  const win = argmax(scores);
  return (
    <div className={CARD}>
      <CardHead n="02" kicker="Model 1 · hand-set perceptron" title="Four neurons, weights drawn by hand">
        <SymPicker id="ann-hand" sym={sym} setSym={setSym} onNew={() => setSeed((s) => s + 1)} />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        One layer, four neurons, no training. Each neuron&apos;s 1,600 weights are a picture of its symbol: +1 on the strokes it expects, −0.1 everywhere else.
        Plus and minus share a horizontal bar, so the minus neuron gets a heavy −10 on the vertical bar; divide and multiply share a diagonal, so divide gets −10 on
        the other one. That inhibition is what separates them. The neuron with the biggest weighted sum wins.
      </p>
      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,2fr)_minmax(0,1.3fr)]">
        <Box>
          <Mono>Input · 40 × 40</Mono>
          <div className="mt-3">
            <Pixels data={img} size={40} max={255} label={`Noisy ${NAMES[sym]} input`} />
          </div>
        </Box>
        <Box>
          <Mono>The four weight pictures · blue +, gold −</Mono>
          <div className="mt-3 grid grid-cols-4 gap-3">
            {MANUAL_W.map((w, i) => (
              <div key={i}>
                <Pixels data={w} size={40} mode="div" max={3} label={`Weights of the ${NAMES[SYMS[i]]} neuron`} className={i === win ? "ring-2 ring-[#E3B062]" : ""} />
                <p className="mt-1.5 text-center font-display text-[18px]" style={{ color: i === win ? GOLD : "#8d8a83" }}>
                  {SYM_GLYPH[SYMS[i]]}
                </p>
              </div>
            ))}
          </div>
        </Box>
        <Box>
          <Mono>Weighted sums</Mono>
          <div className="mt-4">
            <OutBars scores={scores} win={win} signed />
          </div>
          <p className="mt-4 text-[13px] text-sand">
            Detected: <span className="font-display text-[20px] text-gold">{SYM_GLYPH[SYMS[win]]}</span>
          </p>
        </Box>
      </div>
      <Note>In this dataset ÷ is drawn as a single slash and × as two crossing diagonals, exactly as the repo generates them.</Note>
    </div>
  );
}

/* --------------------------------------------------------- 03 · LMS live */

const LMS_EPOCHS = 500;
const LMS_ETA = 0.05;

type Lms = { D: LmsData; W: Float64Array; epoch: number; err: number[]; r: () => number };
const newLms = (D: LmsData): Lms => {
  const r = rng("lms");
  return { D, W: Float64Array.from({ length: 1025 * 4 }, () => r() * 0.2 - 0.1), epoch: 0, err: [], r };
};
const xb = (D: LmsData, i: number, k: number) => (k === 1024 ? 1 : D.X[i][k]);
function lmsEpoch(s: Lms) {
  const n = s.D.X.length;
  const idx = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(s.r() * (i + 1));
    [idx[i], idx[j]] = [idx[j], idx[i]];
  }
  let tot = 0;
  for (const i of idx) {
    for (let o = 0; o < 4; o++) {
      let z = 0;
      for (let k = 0; k < 1025; k++) z += xb(s.D, i, k) * s.W[k * 4 + o];
      const out = sigmoid(z);
      const e = (s.D.Y[i] === o ? 1 : 0) - out;
      tot += e * e;
      const g = LMS_ETA * e * out * (1 - out);
      if (g) for (let k = 0; k < 1025; k++) s.W[k * 4 + o] += g * xb(s.D, i, k);
    }
  }
  s.err.push(tot);
  s.epoch++;
}
type LmsSnap = { epoch: number; err: number[]; maps: number[][]; acc: number };
function lmsSnap(s: Lms): LmsSnap {
  const maps = [0, 1, 2, 3].map((o) => Array.from({ length: 1024 }, (_, k) => s.W[k * 4 + o]));
  let ok = 0;
  s.D.X.forEach((_, i) => {
    const z = [0, 1, 2, 3].map((o) => {
      let v = 0;
      for (let k = 0; k < 1025; k++) v += xb(s.D, i, k) * s.W[k * 4 + o];
      return v;
    });
    if (argmax(z) === s.D.Y[i]) ok++;
  });
  return { epoch: s.epoch, err: s.err.slice(), maps, acc: ok };
}

function LmsLive({ w }: { w: Weights | null }) {
  const data = useMemo(() => (w ? decodeLms(w.lms) : null), [w]);
  const first = useMemo(() => (data ? lmsSnap(newLms(data)) : null), [data]);
  const sim = useRef<Lms | null>(null);
  const [run, setRun] = useState(false);
  const [live, setSnap] = useState<LmsSnap | null>(null);
  const snap = live ?? first ?? { epoch: 0, err: [], maps: [0, 1, 2, 3].map(() => []), acc: 0 };
  const ref = useFrameLoop(() => {
    if (!data) return;
    const s = (sim.current ??= newLms(data));
    if (s.epoch >= LMS_EPOCHS) {
      setRun(false);
      return;
    }
    const k = s.epoch < 20 ? 1 : 4;
    for (let i = 0; i < k && s.epoch < LMS_EPOCHS; i++) lmsEpoch(s);
    setSnap(lmsSnap(s));
  }, run && !!data);
  const reset = () => {
    if (!data) return;
    sim.current = newLms(data);
    setRun(false);
    setSnap(lmsSnap(sim.current));
  };
  const E = snap.err;
  const eMax = Math.max(1e-9, ...E.slice(0, 1), ...E);
  const path = E.map((v, i) => `${i ? "L" : "M"}${(10 + (i / (LMS_EPOCHS - 1)) * 380).toFixed(1)} ${(110 - (v / eMax) * 95).toFixed(1)}`).join(" ");
  return (
    <div className={CARD} ref={ref}>
      <CardHead n="03" kicker="Model 2 · LMS perceptron · trains in your browser" title="Let the weights learn the pictures">
        <div className="flex gap-2">
          <button
            type="button"
            onClick={() => (snap.epoch >= LMS_EPOCHS ? reset() : setRun(!run))}
            disabled={!data}
            className="h-9 rounded-full border border-bone bg-bone px-5 font-mono-tech text-[10.5px] uppercase tracking-[0.14em] text-void"
          >
            {snap.epoch >= LMS_EPOCHS ? "Train again" : run ? "Pause" : snap.epoch ? "Resume" : "Train"}
          </button>
          <button type="button" onClick={reset} className="h-9 rounded-full border border-white/15 px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.14em] text-sand hover:text-bone">
            Reset
          </button>
        </div>
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        Same single layer, but now the weights start random and learn. For every image each output is squashed by a sigmoid, compared with its target (1 for
        the right symbol, 0 for the rest), and every weight moves by η · error · slope · pixel: the LMS delta rule. Press Train to run the repo&apos;s 500 epochs on
        its own 100 OpenCV images and watch random noise turn into four symbol detectors. How fast it gets there depends on the random start; this one reaches 100 of 100.
      </p>
      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,2fr)_minmax(0,1.2fr)]">
        <Box>
          <Mono>Weights of the four outputs · blue +, gold −</Mono>
          <div className="mt-3 grid grid-cols-4 gap-3">
            {snap.maps.map((m, i) => (
              <div key={i}>
                {m.length ? <Pixels data={m} size={32} mode="div" label={`Learned weights of the ${NAMES[SYMS[i]]} output`} /> : <div className="aspect-square rounded-[10px] bg-white/[0.04]" />}
                <p className="mt-1.5 text-center font-display text-[18px] text-sand">{SYM_GLYPH[SYMS[i]]}</p>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[12px] text-dust">The ink is black on a white page, so a symbol&apos;s strokes show up as the places its neuron does not want brightness.</p>
        </Box>
        <div className="flex flex-col gap-4">
          <Box>
            <div className="flex justify-between">
              <Mono>Epoch</Mono>
              <Mono>Correct</Mono>
            </div>
            <div className="mt-1 flex items-end justify-between">
              <p className="font-display text-[34px] leading-none text-bone">
                {snap.epoch}
                <span className="text-[15px] text-dust"> / {LMS_EPOCHS}</span>
              </p>
              <p className="font-display text-[34px] leading-none" style={{ color: snap.acc === 100 ? GOLD : ICE }}>
                {snap.acc}
                <span className="text-[15px] text-dust"> / 100</span>
              </p>
            </div>
          </Box>
          <Box>
            <Mono>Squared error per epoch</Mono>
            <svg viewBox="0 0 400 120" className="mt-3 w-full" role="img" aria-label="Training error falling over the epochs">
              <line x1="10" y1="110" x2="390" y2="110" stroke="#fff" strokeOpacity="0.1" />
              {E.length > 1 && <path d={path} fill="none" stroke={GOLD} strokeWidth="1.6" />}
            </svg>
          </Box>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ 04 · MLP */

function Mlp({ w }: { w: Weights | null }) {
  const [sym, setSym] = useState<Sym>("+");
  const [seed, setSeed] = useState(5);
  const img = useMemo(() => genMlp(sym, seed), [sym, seed]);
  const fw = useMemo(() => {
    if (!w) return null;
    const h = w.mlp.W1.map((row, j) => sigmoid(row.reduce((s, v, i) => s + v * img[i], w.mlp.b1[j])));
    const o = w.mlp.W2.map((row, k) => sigmoid(row.reduce((s, v, j) => s + v * h[j], w.mlp.b2[k])));
    return { h, o };
  }, [w, img]);
  const err = w?.mlp.err ?? [];
  const eMax = Math.max(1e-9, ...err);
  const path = err.map((v, i) => `${i ? "L" : "M"}${(10 + (i / Math.max(1, err.length - 1)) * 380).toFixed(1)} ${(110 - (v / eMax) * 95).toFixed(1)}`).join(" ");
  const win = fw ? argmax(fw.o) : -1;
  return (
    <div className={CARD}>
      <CardHead n="04" kicker="Model 3 · two-layer MLP" title="Ten hidden neurons find their own features">
        <SymPicker id="ann-mlp" sym={sym} setSym={setSym} onNew={() => setSeed((s) => s + 1)} />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        A hidden layer of ten sigmoid neurons sits between the 1,600 pixels and the four outputs. Backpropagation carries the output error back through the
        output weights, so the hidden neurons learn whatever pieces of the strokes help. Each tile below is one hidden neuron&apos;s 1,600 weights; its border
        lights up as much as that neuron fires for the current image.
      </p>
      <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,0.75fr)_minmax(0,2fr)_minmax(0,1.15fr)]">
        <Box>
          <Mono>Input · 1,600 pixels</Mono>
          <div className="mt-3">
            <Pixels data={img} size={40} max={1} label={`Noisy ${NAMES[sym]} input`} />
          </div>
        </Box>
        <Box>
          <Mono>Hidden layer · 10 neurons</Mono>
          <div className="mt-3 grid grid-cols-5 gap-2.5">
            {(w?.mlp.W1 ?? Array.from({ length: 10 }, () => [] as number[])).map((row, j) => {
              const a = fw?.h[j] ?? 0;
              return (
                <div key={j} className="rounded-[12px] p-1 transition-colors" style={{ boxShadow: `0 0 0 2px rgba(143,179,255,${(a * 0.9).toFixed(2)})` }}>
                  {row.length ? <Pixels data={row} size={40} mode="div" label={`Weights of hidden neuron ${j + 1}`} /> : <div className="aspect-square rounded-[10px] bg-white/[0.04]" />}
                  <p className="mt-1 text-center font-mono-tech text-[10px] text-sand">{a.toFixed(2)}</p>
                </div>
              );
            })}
          </div>
        </Box>
        <Box>
          <Mono>Outputs</Mono>
          <div className="mt-4">{fw ? <OutBars scores={fw.o} win={win} /> : <p className="text-[13px] text-dust">Loading weights…</p>}</div>
          <div className="mt-5">
            <Mono>Training error · 10,000 epochs</Mono>
            <svg viewBox="0 0 400 120" className="mt-2 w-full" role="img" aria-label="MLP training error over 10,000 epochs">
              <line x1="10" y1="110" x2="390" y2="110" stroke="#fff" strokeOpacity="0.1" />
              {err.length > 1 && <path d={path} fill="none" stroke={GOLD} strokeWidth="1.6" />}
            </svg>
          </div>
        </Box>
      </div>
      <Note>Weights from one run of the repo&apos;s own training code (learning rate 2.0, full batch of 800 images, 10,000 epochs). That run also scored 100 of 100 on unseen images.</Note>
    </div>
  );
}

/* ------------------------------------------------------------ 05 · CNN */

function spatial(img40: number[]) {
  const conv = new Array<number>(900);
  for (let i = 0; i < 30; i++)
    for (let j = 0; j < 30; j++) {
      let s = 0;
      for (let a = 0; a < 3; a++) for (let b = 0; b < 3; b++) s += img40[(i + a) * 40 + (j + b)];
      conv[i * 30 + j] = s / 9;
    }
  const pool = new Array<number>(225);
  for (let i = 0; i < 15; i++)
    for (let j = 0; j < 15; j++) {
      const p = (r: number, c: number) => conv[(2 * i + r) * 30 + 2 * j + c];
      pool[i * 15 + j] = Math.max(0, (p(0, 0) + p(0, 1) + p(1, 0) + p(1, 1)) / 4);
    }
  return { conv, pool };
}

function Cnn({ w }: { w: Weights | null }) {
  const [sym, setSym] = useState<Sym>("/");
  const [seed, setSeed] = useState(8);
  const [t, setT] = useState(0);
  const ref = useFrameLoop((dt) => setT((v) => v + dt));
  const img = useMemo(() => genMlp(sym, seed), [sym, seed]);
  const crop = useMemo(() => Array.from({ length: 1024 }, (_, k) => img[Math.floor(k / 32) * 40 + (k % 32)]), [img]);
  const { conv, pool } = useMemo(() => spatial(img), [img]);
  const out = useMemo(() => {
    if (!w) return null;
    const h = w.cnn.W1.map((row) => sigmoid(row.reduce((s, v, i) => s + v * pool[i], 0)));
    return w.cnn.W2.map((row) => sigmoid(row.reduce((s, v, j) => s + v * h[j], 0)));
  }, [w, pool]);
  const CYC = 7;
  const ph = (t % CYC) / CYC;
  const scan = Math.min(900, Math.floor((ph / 0.55) * 900));
  const pooled = Math.min(225, Math.max(0, Math.floor(((ph - 0.55) / 0.2) * 225)));
  const showOut = ph > 0.78;
  const convShown = conv.map((v, i) => (i < scan ? v : 0));
  const poolShown = pool.map((v, i) => (i < pooled ? v : 0));
  const wi = Math.min(899, scan);
  const wy = Math.floor(wi / 30);
  const wx = wi % 30;
  const restart = (f: () => void) => {
    f();
    setT(0);
  };
  const win = out ? argmax(out) : -1;
  const stages = [
    { k: "Input crop · 32 × 32", body: (
      <div className="relative">
        <Pixels data={crop} size={32} max={1} label="32 by 32 input crop" />
        {scan < 900 && (
          <span className="pointer-events-none absolute border-2 border-[#E3B062]" style={{ left: `${(wx / 32) * 100}%`, top: `${(wy / 32) * 100}%`, width: `${(3 / 32) * 100}%`, height: `${(3 / 32) * 100}%` }} />
        )}
      </div>
    ) },
    { k: "3 × 3 box convolution · 30 × 30", body: <Pixels data={convShown} size={30} max={1} label="Convolution output" /> },
    { k: "2 × 2 average pool + ReLU · 15 × 15", body: <Pixels data={poolShown} size={15} max={1} label="Pooled feature map" /> },
  ];
  return (
    <div className={CARD} ref={ref}>
      <CardHead n="05" kicker="Model 4 · CNN" title="Clean the picture before the neurons see it">
        <SymPicker id="ann-cnn" sym={sym} setSym={(s) => restart(() => setSym(s))} onNew={() => restart(() => setSeed((v) => v + 1))} />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        The CNN adds spatial layers in front of the MLP. A 3 × 3 box kernel slides over the image and averages each patch, which smooths the noise; 2 × 2
        average pooling halves each side; ReLU clips negatives. The resulting 15 × 15 map, 225 numbers instead of 1,600, feeds a 225-10-4 network trained with
        LMS. Training error fell from 0.184 to 0.00013 in the report&apos;s 100 epochs.
      </p>
      <div className="mt-8 grid items-start gap-4 md:grid-cols-4">
        {stages.map((s, i) => (
          <Box key={s.k}>
            <Mono>
              {String(i + 1).padStart(2, "0")} · {s.k}
            </Mono>
            <div className="mt-3">{s.body}</div>
          </Box>
        ))}
        <Box>
          <Mono>04 · Dense 225 → 10 → 4</Mono>
          <div className="mt-4" style={{ opacity: showOut ? 1 : 0.25, transition: "opacity 400ms" }}>
            {out ? <OutBars scores={out} win={win} /> : <p className="text-[13px] text-dust">Loading weights…</p>}
          </div>
        </Box>
      </div>
      <Note>
        As in the repo, the spatial layers read the top-left 32 × 32 of each 40 × 40 image. Dense weights are from one run of the repo&apos;s training code, which
        also scored 100 of 100 on unseen images.
      </Note>
    </div>
  );
}

/* ------------------------------------------------------------ 06 · SNN */

function Snn({ w }: { w: Weights | null }) {
  const [sym, setSym] = useState<Sym>("*");
  const [seed, setSeed] = useState(4);
  const [t, setT] = useState(0);
  const ref = useFrameLoop((dt) => setT((v) => v + dt));
  const smp = useMemo(() => genSnn(sym, seed), [sym, seed]);
  const restart = (f: () => void) => {
    f();
    setT(0);
  };
  const CYC = 8;
  const ph = (t % CYC) / CYC;
  const upto = Math.min(1024, Math.floor((ph / 0.5) * 1024));
  const h = useMemo(() => {
    if (!w) return null;
    // running sums: repeated addition of the weights of every input that spiked
    return w.snn.W1.map((row) => {
      const cum = new Array<number>(1025);
      cum[0] = 0;
      for (let i = 0; i < 1024; i++) cum[i + 1] = cum[i] + (smp.spikes[i] ? row[i] : 0);
      return cum;
    });
  }, [w, smp]);
  const hz = h ? h.map((c) => c[upto]) : Array<number>(10).fill(0);
  const hFinal = h ? h.map((c) => (c[1024] >= 0.5 ? 1 : 0)) : Array<number>(10).fill(0);
  const hDone = upto >= 1024;
  const oProg = Math.min(1, Math.max(0, (ph - 0.55) / 0.25));
  const oz = w
    ? w.snn.W2.map((row) => {
        const n = Math.floor(oProg * 10);
        let s = 0;
        for (let j = 0; j < n; j++) s += hFinal[j] ? row[j] : 0;
        return s;
      })
    : [0, 0, 0, 0];
  const oFire = oz.map((v) => (oProg >= 1 && v >= 0.5 ? 1 : 0));
  const win = oFire.indexOf(1);
  const zMax = 3;
  const bar = (v: number) => `${Math.max(0, Math.min(1, (v + zMax) / (2 * zMax))) * 100}%`;
  return (
    <div className={CARD} ref={ref}>
      <CardHead n="06" kicker="Model 5 · spiking network" title="Spikes in, spikes out, only additions">
        <SymPicker id="ann-snn" sym={sym} setSym={(s) => restart(() => setSym(s))} onNew={() => restart(() => setSeed((v) => v + 1))} />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        Every pixel at 128 or brighter becomes a spike (1), the rest stay 0. Because inputs are only 0 or 1, a neuron never multiplies: it just adds the weight
        of each input that spiked. When the running sum reaches 0.5 the neuron fires a spike of its own. Ten such neurons feed four output neurons that work the
        same way. That is the kind of arithmetic that makes spiking hardware cheap.
      </p>
      <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,0.8fr)_minmax(0,1.6fr)_minmax(0,1fr)]">
        <Box>
          <Mono>Input spikes · pixel ≥ 128</Mono>
          <div className="relative mt-3">
            <Pixels data={smp.spikes} size={32} mode="spike" label={`Spike image of ${NAMES[sym]}`} />
            {!hDone && (
              <span
                className="pointer-events-none absolute left-0 right-0 bg-[#E3B062]/30"
                style={{ top: `${(Math.floor(upto / 32) / 32) * 100}%`, height: `${(1 / 32) * 100}%` }}
              />
            )}
          </div>
          <p className="mt-2 text-[12px] text-dust">{smp.spikes.reduce((s, v) => s + v, 0)} of 1,024 pixels spike</p>
        </Box>
        <Box>
          <Mono>10 hidden neurons · running sum, fire at 0.5</Mono>
          <div className="mt-4 space-y-2">
            {hz.map((v, j) => {
              const fired = hDone && hFinal[j] === 1;
              return (
                <div key={j} className="flex items-center gap-3">
                  <span className="w-5 font-mono-tech text-[10px] text-dust">{j + 1}</span>
                  <div className="lux-track relative h-2 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                    <span className="absolute inset-y-0 w-px bg-white/30" style={{ left: bar(0.5) }} />
                    <span className="absolute inset-y-0 left-1/2 w-px bg-white/10" />
                    <div
                      className="absolute inset-y-0 rounded-full"
                      style={{
                        left: v >= 0 ? "50%" : bar(v),
                        width: `${(Math.min(zMax, Math.abs(v)) / (2 * zMax)) * 100}%`,
                        background: fired ? GOLD : v >= 0 ? ICE : "#55524c",
                      }}
                    />
                  </div>
                  <span className={`h-3 w-3 rounded-full ${fired ? "bg-gold shadow-[0_0_12px_#E3B062]" : "bg-white/[0.08]"}`} />
                </div>
              );
            })}
          </div>
          <p className="mt-3 text-[12px] text-dust">The faint tick is the 0.5 threshold; centre line is zero.</p>
        </Box>
        <Box>
          <Mono>4 output neurons</Mono>
          <div className="mt-4 space-y-3">
            {SYMS.map((s, k) => (
              <div key={s} className="flex items-center gap-3">
                <span className="font-display w-6 text-center text-[22px]" style={{ color: oFire[k] ? GOLD : "#8d8a83" }}>
                  {SYM_GLYPH[s]}
                </span>
                <div className="lux-track relative h-2 flex-1 overflow-hidden rounded-full bg-white/[0.05]">
                  <div className="absolute inset-y-0 left-0 rounded-full" style={{ width: `${Math.max(0, Math.min(1, oz[k] / 1.5)) * 100}%`, background: oFire[k] ? GOLD : ICE }} />
                </div>
                <span className={`h-3 w-3 rounded-full ${oFire[k] ? "bg-gold shadow-[0_0_12px_#E3B062]" : "bg-white/[0.08]"}`} />
              </div>
            ))}
          </div>
          <p className="mt-5 text-[13px] text-sand">
            Detected:{" "}
            <span className="font-display text-[20px] text-gold">{win >= 0 ? SYM_GLYPH[SYMS[win]] : oProg >= 1 ? "none" : "…"}</span>
          </p>
        </Box>
      </div>
      <Note>Weights from one run of the repo&apos;s own training code on its saved dataset (50 epochs, learning rate 0.05).</Note>
    </div>
  );
}

/* --------------------------------------------------------- 07 · results */

function Results() {
  return (
    <div className={CARD}>
      <CardHead n="07" kicker="Results" title="Every model got every symbol right">
        <Tag color={GOLD}>synthetic data</Tag>
      </CardHead>
      <div className="mt-8 overflow-x-auto rounded-[20px] border border-white/[0.07]">
        <table className="w-full min-w-[720px] text-left text-[13.5px]">
          <thead>
            <tr className="border-b border-white/[0.07] font-mono-tech text-[10px] uppercase tracking-[0.16em] text-dust">
              {["Model", "Layers", "Training", "Images scored", "Correct"].map((h) => (
                <th key={h} className="px-5 py-3 font-normal">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {[
              ["Hand-set perceptron", "1600 → 4", "none", "1,000", "1,000"],
              ["LMS perceptron", "1025 → 4", "500 epochs", "100 (training set)", "100"],
              ["Two-layer MLP", "1600 → 10 → 4", "10,000 epochs", "100 unseen", "100"],
              ["CNN", "conv · pool · ReLU · 225 → 10 → 4", "100 epochs", "100 unseen", "100"],
              ["Spiking network", "1024 → 10 → 4", "50 epochs", "400 (80 held out)", "400"],
            ].map((r) => (
              <tr key={r[0]} className="border-b border-white/[0.05] last:border-0">
                {r.map((c, i) => (
                  <td key={i} className={`px-5 py-3 ${i === 0 ? "text-bone" : i === 4 ? "font-display text-[17px] text-gold" : "text-sand"}`}>
                    {c}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-5 grid gap-5 md:grid-cols-[minmax(0,1fr)_minmax(0,1.4fr)]">
        <Box>
          <Mono>Spiking network · confusion matrix · 400 images</Mono>
          <div className="mt-4 grid grid-cols-[28px_repeat(4,minmax(0,1fr))] gap-1.5 text-center">
            <span />
            {SYMS.map((s) => (
              <span key={s} className="font-display text-[16px] text-dust">
                {SYM_GLYPH[s]}
              </span>
            ))}
            {SYMS.map((r, i) => (
              <React.Fragment key={r}>
                <span className="font-display self-center text-[16px] text-dust">{SYM_GLYPH[r]}</span>
                {SYMS.map((c, j) => (
                  <span key={c} className="rounded-[8px] py-2.5 font-mono-tech text-[12px]" style={{ background: i === j ? `${ICE}55` : "rgba(255,255,255,0.03)", color: i === j ? BONE : "#55524c" }}>
                    {i === j ? 100 : 0}
                  </span>
                ))}
              </React.Fragment>
            ))}
          </div>
          <p className="mt-3 text-[12px] text-dust">Rows: actual symbol. Columns: detected. Redrawn from the repo&apos;s confusion matrix.</p>
        </Box>
        <Box className="text-[13.5px] leading-relaxed text-sand">
          <Mono>Reading these numbers honestly</Mono>
          <ul className="mt-3 space-y-2">
            <li>All images are synthetic and drawn by the repo&apos;s scripts: clean strokes plus random noise. 100 % means the models learned these symbols, not handwriting.</li>
            <li>The MLP and the CNN were scored on 100 images they never trained on.</li>
            <li>The LMS perceptron was scored on the same 100 images it trained on.</li>
            <li>The spiking network was scored on all 400 images; 80 of them were held out of training, and all 400 were right.</li>
          </ul>
        </Box>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------ section */

/** Visual section for the Mk V neural-networks-from-scratch page. */
export function AnnVisuals() {
  const w = useWeights();
  return (
    <section className="py-10">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="label">03 · Engineering</p>
          <h2 className="font-display mt-4 text-[34px] leading-none text-bone sm:text-[52px]">Five networks, live</h2>
        </div>
        <p className="max-w-[400px] text-[13.5px] leading-relaxed text-dust md:text-right">
          Every network below runs in your browser on freshly drawn symbols, with the repo&apos;s own data generators and layer maths.
        </p>
      </div>
      <div className="space-y-4">
        <Glance w={w} />
        <HandSet />
        <LmsLive w={w} />
        <Mlp w={w} />
        <Cnn w={w} />
        <Snn w={w} />
        <Results />
      </div>
    </section>
  );
}
