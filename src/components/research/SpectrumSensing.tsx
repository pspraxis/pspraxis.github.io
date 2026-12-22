"use client";

import React, { useEffect, useRef, useState } from "react";
import { GOLD, MONO, metalCard, softPill } from "@/components/research/optimus/theme";

/**
 * "What is spectrum sensing?" — a live illustration (not the paper's data).
 * Licensed users switch on and off in 8 channels of a wide band. The sensor
 * listens, averages the energy in each channel and compares it with a
 * threshold set from the noise it measures (CFAR). Channels it finds empty
 * are handed to a secondary user, which hops away the moment the owner
 * returns. More cooperating sensors = less noise = weaker signals detected.
 */
const CH = 8;
const BINS = 192;
/** The band is 6.46 GHz WIDE (CoMPASS's span), drawn from its low edge f_L. */
const SPAN = 6.46;

const SNRS = [-10, -5, 0, 5] as const;
const SENSORS = [1, 4] as const;

function gauss() {
  let u = 0;
  let v = 0;
  while (u === 0) u = Math.random();
  while (v === 0) v = Math.random();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

export function SpectrumSensing() {
  const ref = useRef<HTMLCanvasElement | null>(null);
  const [snr, setSnr] = useState<(typeof SNRS)[number]>(-5);
  const [sensors, setSensors] = useState<(typeof SENSORS)[number]>(4);
  const [stats, setStats] = useState({ pd: 0, pfa: 0, hops: 0 });
  const cfg = useRef({ snr: -5 as number, sensors: 4 as number });
  useEffect(() => {
    cfg.current = { snr, sensors };
  }, [snr, sensors]);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const g = cv.getContext("2d");
    if (!g) return;
    let W = 0;
    let H = 0;
    let dpr = 1;
    let raf = 0;
    let visible = true;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(cv);
    const resize = () => {
      dpr = Math.min(2, window.devicePixelRatio || 1);
      const r = cv.getBoundingClientRect();
      W = r.width;
      H = r.height;
      cv.width = Math.round(W * dpr);
      cv.height = Math.round(H * dpr);
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(cv);

    // world state
    const on = Array.from({ length: CH }, (_, i) => i % 3 === 0);
    const amp = Array.from({ length: CH }, () => 0.6 + Math.random() * 0.8);
    const spec = new Float32Array(BINS);
    const energy = new Float32Array(CH);
    const decided = new Array(CH).fill(false);
    let su = 1; // secondary user's channel
    let suX = 1;
    let hops = 0;
    let tp = 0;
    let fn = 0;
    let fp = 0;
    let tn = 0;
    let last = performance.now();
    let flipT = 0;
    const hopFlash: { ch: number; t: number }[] = [];

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      if (!visible) return;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const { snr: s, sensors: n } = cfg.current;
      const sig = Math.pow(10, s / 20); // amplitude relative to noise
      const noiseSd = 1 / Math.sqrt(n * 4); // cooperative averaging

      // licensed users come and go
      flipT += dt;
      if (flipT > 1.1) {
        flipT = 0;
        const c = Math.floor(Math.random() * CH);
        on[c] = !on[c];
        if (on[c]) amp[c] = 0.6 + Math.random() * 0.8;
        const count = on.filter(Boolean).length;
        if (count > 5) on[on.findIndex(Boolean)] = false;
      }

      // measured spectrum: noise floor 1 + signal humps
      for (let b = 0; b < BINS; b++) {
        const c = Math.floor((b / BINS) * CH);
        const pos = ((b / BINS) * CH) % 1;
        const shape = Math.pow(Math.sin(Math.PI * pos), 2);
        const truth = 1 + (on[c] ? sig * amp[c] * 2.2 * shape : 0);
        const meas = truth + gauss() * noiseSd * 1.6;
        spec[b] = spec[b] * 0.72 + meas * 0.28;
      }
      // CFAR: noise estimated from the quietest channels, threshold above it
      for (let c = 0; c < CH; c++) {
        let e = 0;
        const b0 = Math.floor((c * BINS) / CH);
        const b1 = Math.floor(((c + 1) * BINS) / CH);
        for (let b = b0; b < b1; b++) e += spec[b];
        energy[c] = energy[c] * 0.8 + (e / (b1 - b0)) * 0.2;
      }
      const sorted = Array.from(energy).sort((a, b) => a - b);
      const noiseEst = (sorted[0] + sorted[1] + sorted[2]) / 3;
      const thr = noiseEst + 0.16 + noiseSd * 0.9;
      for (let c = 0; c < CH; c++) {
        decided[c] = energy[c] > thr;
        if (on[c] && decided[c]) tp++;
        else if (on[c]) fn++;
        else if (decided[c]) fp++;
        else tn++;
      }
      // the secondary user leaves a channel the sensor now sees as busy
      if (decided[su]) {
        const free = Array.from({ length: CH }, (_, i) => i).filter((i) => !decided[i]);
        if (free.length) {
          hopFlash.push({ ch: su, t: now });
          su = free[Math.floor(Math.random() * free.length)];
          hops++;
        }
      }
      suX += (su - suX) * Math.min(1, dt * 6);

      // ---- draw ----
      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);
      const L = W < 560 ? 14 : 48;
      const R = W - (W < 560 ? 14 : 24);
      const top = 26;
      const base = H * 0.62;
      const yOf = (v: number) => base - Math.min(1, Math.max(0, (v - 0.6) / 3.2)) * (base - top);
      const xOfBin = (b: number) => L + (b / (BINS - 1)) * (R - L);
      const cw = (R - L) / CH;

      // channel columns
      for (let c = 0; c < CH; c++) {
        const x = L + c * cw;
        g.fillStyle = decided[c] ? "rgba(227,176,98,0.07)" : "rgba(201,206,214,0.025)";
        g.fillRect(x + 1, top, cw - 2, base - top);
      }
      // grid
      g.strokeStyle = "rgba(255,255,255,0.05)";
      g.lineWidth = 1;
      for (let c = 0; c <= CH; c++) {
        const x = L + c * cw;
        g.beginPath();
        g.moveTo(x, top);
        g.lineTo(x, base);
        g.stroke();
      }
      // spectrum fill + line
      const grad = g.createLinearGradient(0, top, 0, base);
      grad.addColorStop(0, "rgba(255,241,207,0.55)");
      grad.addColorStop(0.5, "rgba(227,176,98,0.18)");
      grad.addColorStop(1, "rgba(227,176,98,0.02)");
      g.beginPath();
      g.moveTo(xOfBin(0), base);
      for (let b = 0; b < BINS; b++) g.lineTo(xOfBin(b), yOf(spec[b]));
      g.lineTo(xOfBin(BINS - 1), base);
      g.closePath();
      g.fillStyle = grad;
      g.fill();
      g.beginPath();
      for (let b = 0; b < BINS; b++) (b ? g.lineTo : g.moveTo).call(g, xOfBin(b), yOf(spec[b]));
      g.strokeStyle = "rgba(255,226,170,0.9)";
      g.lineWidth = 1.3;
      g.stroke();
      // threshold
      g.setLineDash([5, 5]);
      g.strokeStyle = "rgba(232,236,240,0.7)";
      g.beginPath();
      g.moveTo(L, yOf(thr));
      g.lineTo(R, yOf(thr));
      g.stroke();
      g.setLineDash([]);
      g.font = `500 10px "IBM Plex Mono", ui-monospace, monospace`;
      g.fillStyle = "#C9CED6";
      g.textAlign = "right";
      g.fillText("CFAR THRESHOLD", R - 4, yOf(thr) - 6);

      // decision strip
      const sy = base + 14;
      for (let c = 0; c < CH; c++) {
        const x = L + c * cw;
        const busy = decided[c];
        g.fillStyle = busy ? "rgba(227,176,98,0.85)" : "rgba(201,206,214,0.14)";
        g.beginPath();
        g.roundRect(x + 3, sy, cw - 6, 20, 10);
        g.fill();
        g.fillStyle = busy ? "#140F06" : "#B9BEC6";
        g.textAlign = "center";
        g.fillText(busy ? "OCCUPIED" : "FREE", x + cw / 2, sy + 13.5);
      }
      // truth strip (who is really transmitting)
      const ty = sy + 30;
      for (let c = 0; c < CH; c++) {
        const x = L + c * cw;
        g.fillStyle = on[c] ? "rgba(255,241,207,0.9)" : "rgba(255,255,255,0.08)";
        g.fillRect(x + cw / 2 - 12, ty, 24, 3);
      }
      g.textAlign = "left";
      g.fillStyle = "#6C727B";
      if (W > 560) {
        g.fillText("SENSED", 4, sy + 13.5);
        g.fillText("TRUTH", 4, ty + 4);
      }

      // secondary user packet
      const py = ty + 20;
      const px = L + suX * cw + cw / 2;
      const pg = g.createLinearGradient(px - 30, 0, px + 30, 0);
      pg.addColorStop(0, "#8A9099");
      pg.addColorStop(0.5, "#FFFFFF");
      pg.addColorStop(1, "#A9B0BA");
      g.fillStyle = pg;
      g.beginPath();
      g.roundRect(px - Math.min(34, cw / 2 - 4), py, Math.min(68, cw - 8), 22, 11);
      g.fill();
      g.fillStyle = "#0c0c0e";
      g.textAlign = "center";
      g.fillText(W < 560 ? "SU" : "YOUR DATA", px, py + 14.5);
      for (const h of hopFlash) {
        const a = 1 - (now - h.t) / 700;
        if (a <= 0) continue;
        const hx = L + h.ch * cw + cw / 2;
        g.strokeStyle = `rgba(227,176,98,${a})`;
        g.beginPath();
        g.arc(hx, py + 11, 14 + (1 - a) * 26, 0, Math.PI * 2);
        g.stroke();
      }
      while (hopFlash.length && now - hopFlash[0].t > 800) hopFlash.shift();

      // axis labels
      g.fillStyle = "#6C727B";
      g.textAlign = "left";
      g.fillText("f_L", L, top - 10);
      g.textAlign = "right";
      g.fillText(`f_L + ${SPAN.toFixed(2)} GHz`, R, top - 10);

      if (Math.random() < 0.08) {
        const pd = tp / Math.max(1, tp + fn);
        const pfa = fp / Math.max(1, fp + tn);
        setStats({ pd, pfa, hops });
      }
    };
    raf = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return (
    <figure className="relative overflow-hidden rounded-[26px] p-4 sm:p-6" style={metalCard()}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-[11px] tracking-[0.26em] uppercase" style={{ ...MONO, color: GOLD }}>
          What is spectrum sensing?
        </p>
        <div className="flex flex-wrap gap-3">
          <Seg label="Signal strength" items={SNRS} value={snr} onChange={setSnr} render={(v) => `${v > 0 ? "+" : ""}${v} dB`} />
          <Seg label="Sensors" items={SENSORS} value={sensors} onChange={setSensors} render={(v) => (v === 1 ? "1 alone" : "4 together")} />
        </div>
      </div>
      <canvas ref={ref} className="mt-4 block h-[340px] w-full sm:h-[380px]" aria-label="Animation: a sensor finding free channels in a wide radio band" />
      <div className="mt-3 flex flex-wrap gap-x-8 gap-y-2 text-[12.5px] text-[#C9CED6]" style={MONO}>
        <span>
          Busy channels caught <span style={{ color: GOLD }}>{(stats.pd * 100).toFixed(0)} %</span>
        </span>
        <span>
          False alarms <span style={{ color: GOLD }}>{(stats.pfa * 100).toFixed(0)} %</span>
        </span>
        <span>
          Hops to stay clear <span style={{ color: GOLD }}>{stats.hops}</span>
        </span>
      </div>
      <figcaption className="mt-4 grid gap-3 text-[13px] leading-relaxed text-[#9EA4AD] sm:grid-cols-3">
        <p>
          <span style={{ color: GOLD }}>1 · Listen.</span> Licensed owners switch on and off across a wide band; most of it sits idle most of the time.
        </p>
        <p>
          <span style={{ color: GOLD }}>2 · Decide.</span> The sensor compares the energy in each channel with a threshold set from the noise it measures
          (CFAR). Weak signals hide in the noise; several sensors listening together average it away.
        </p>
        <p>
          <span style={{ color: GOLD }}>3 · Use the gap.</span> Your data rides in a channel found free and hops the moment the owner returns, so nobody
          is disturbed.
        </p>
      </figcaption>
      <p className="mt-3 text-[11px] text-[#6C727B]">Live illustration of the idea, not data from the paper.</p>
    </figure>
  );
}

function Seg<T extends number>({ label, items, value, onChange, render }: { label: string; items: readonly T[]; value: T; onChange: (v: T) => void; render: (v: T) => string }) {
  return (
    <div className="flex items-center gap-2">
      <span className="text-[10px] tracking-[0.22em] text-[#8E949D] uppercase" style={MONO}>
        {label}
      </span>
      <div className="flex gap-1 rounded-full p-1" style={softPill}>
        {items.map((it) => (
          <button
            key={it}
            type="button"
            onClick={() => onChange(it)}
            className="rounded-full px-3 py-1 text-[11px]"
            style={{
              ...MONO,
              color: it === value ? "#140F06" : "#C9CED6",
              backgroundImage: it === value ? "linear-gradient(110deg,#B88C46,#E3B062 40%,#FFF1CF 55%,#E3B062 75%)" : undefined,
            }}
          >
            {render(it)}
          </button>
        ))}
      </div>
    </div>
  );
}
