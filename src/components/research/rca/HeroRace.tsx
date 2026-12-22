"use client";

import React, { useEffect, useRef } from "react";
import { CPD, EXACT_RCA } from "./model";

/**
 * Hero animation: a carry racing through a 12-bit ripple carry adder.
 * Top lane = exact RCA (12 carry hops, 800 ps). Bottom lane = the proposed
 * adder with k approximate low bits: those cells fire together (no carry
 * chain), then the carry ripples through the exact part. Timings are the
 * synthesised critical-path delays from the paper (45 nm, Cadence Genus).
 * Each loop steps k through 4 → 8.
 */
const KS = [4, 5, 6, 7, 8];
const MS_PER_PS = 3.2;

export function HeroRace() {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const cv = ref.current;
    if (!cv) return;
    const g = cv.getContext("2d");
    if (!g) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let raf = 0;
    let W = 0;
    let H = 0;
    let dpr = 1;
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

    // dust
    const dust = Array.from({ length: 70 }, (_, i) => ({
      x: (Math.sin(i * 12.9898) * 43758.5453) % 1,
      y: (Math.sin(i * 78.233) * 12543.123) % 1,
      s: 0.4 + ((i * 37) % 10) / 10,
      v: 0.004 + ((i * 13) % 10) / 2500,
    }));

    const start = performance.now();

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      if (!visible) return;
      const cycleLen = EXACT_RCA.cpd * MS_PER_PS + 2200;
      const el = reduce ? EXACT_RCA.cpd * MS_PER_PS + 400 : now - start;
      const loop = Math.floor(el / cycleLen);
      const k = KS[loop % KS.length];
      const tps = Math.min((el % cycleLen) / MS_PER_PS, EXACT_RCA.cpd + 1);
      const palCpd = CPD.PAL[k - 4] as number;

      g.setTransform(dpr, 0, 0, dpr, 0, 0);
      g.clearRect(0, 0, W, H);

      // dust
      for (const d of dust) {
        const x = (((d.x + 1) % 1) * W + now * d.v * 6) % W;
        const y = ((d.y + 1) % 1) * H;
        g.fillStyle = `rgba(227,176,98,${0.08 + d.s * 0.12})`;
        g.beginPath();
        g.arc(x, y, d.s, 0, Math.PI * 2);
        g.fill();
      }

      const narrow = W < 640;
      const padX = narrow ? 14 : 40;
      const labelW = narrow ? 0 : 150;
      const gap = narrow ? 4 : 8;
      const cellW = (W - padX * 2 - labelW - gap * 11) / 12;
      const cellH = Math.min(58, cellW * 0.9);
      const lanes = [
        { name: "Exact RCA", y: H * 0.3, approx: 0, cpd: EXACT_RCA.cpd },
        { name: `Proposed · k = ${k}`, y: H * 0.66, approx: k, cpd: palCpd },
      ];
      const x0 = padX + labelW;

      g.font = `500 ${narrow ? 10 : 11}px "IBM Plex Mono", ui-monospace, monospace`;
      g.textBaseline = "middle";

      for (const ln of lanes) {
        // time when the carry reaches cell i (bit i): approximate cells all fire at t = 0
        const exactCells = 12 - ln.approx;
        const hop = ln.cpd / Math.max(1, exactCells + (ln.approx ? 0.6 : 0));
        const reach = (bit: number) => (bit < ln.approx ? 0 : (ln.approx ? 0.6 * hop : 0) + (bit - ln.approx) * hop);
        const done = tps >= ln.cpd;

        if (!narrow) {
          g.fillStyle = "#9EA4AD";
          g.textAlign = "left";
          g.fillText(ln.name.toUpperCase(), padX, ln.y - 10);
          g.fillStyle = done ? "#E3B062" : "#6C727B";
          g.fillText(`${Math.round(Math.min(tps, ln.cpd))} ps`, padX, ln.y + 12);
        }

        for (let bit = 0; bit < 12; bit++) {
          const col = 11 - bit; // MSB on the left
          const x = x0 + col * (cellW + gap);
          const y = ln.y - cellH / 2;
          const isApprox = bit < ln.approx;
          const lit = tps >= reach(bit);
          const age = tps - reach(bit);
          const glow = lit ? Math.max(0, 1 - age / 180) : 0;

          // cell body
          const grad = g.createLinearGradient(x, y, x + cellW, y + cellH);
          if (isApprox) {
            grad.addColorStop(0, "rgba(201,206,214,0.18)");
            grad.addColorStop(1, "rgba(108,114,123,0.08)");
          } else {
            grad.addColorStop(0, "rgba(227,176,98,0.10)");
            grad.addColorStop(1, "rgba(140,106,47,0.04)");
          }
          g.fillStyle = grad;
          roundRect(g, x, y, cellW, cellH, 10);
          g.fill();
          g.lineWidth = 1;
          g.strokeStyle = lit
            ? isApprox
              ? `rgba(240,243,247,${0.45 + glow * 0.55})`
              : `rgba(227,176,98,${0.5 + glow * 0.5})`
            : "rgba(201,206,214,0.16)";
          roundRect(g, x + 0.5, y + 0.5, cellW - 1, cellH - 1, 10);
          g.stroke();
          if (glow > 0) {
            g.save();
            g.shadowColor = isApprox ? "rgba(240,243,247,0.9)" : "rgba(255,213,140,0.95)";
            g.shadowBlur = 26 * glow;
            g.strokeStyle = isApprox ? `rgba(255,255,255,${glow})` : `rgba(255,226,170,${glow})`;
            roundRect(g, x + 0.5, y + 0.5, cellW - 1, cellH - 1, 10);
            g.stroke();
            g.restore();
          }
          if (cellW > 26) {
            g.textAlign = "center";
            g.fillStyle = lit ? (isApprox ? "#E9ECF0" : "#F1D6A6") : "#5A5F67";
            g.fillText(isApprox ? "≈" : "FA", x + cellW / 2, y + cellH / 2 - (cellW > 40 ? 6 : 0));
            if (cellW > 40) {
              g.fillStyle = "#5A5F67";
              g.fillText(String(bit), x + cellW / 2, y + cellH / 2 + 12);
            }
          }
          // carry wire to the next (left) cell
          if (bit < 11) {
            const wx = x - gap;
            const nextReach = reach(bit + 1);
            const chained = !(isApprox && bit + 1 < ln.approx);
            const p = Math.max(0, Math.min(1, (tps - reach(bit)) / Math.max(1, nextReach - reach(bit))));
            g.strokeStyle = chained ? "rgba(201,206,214,0.18)" : "rgba(201,206,214,0.06)";
            g.beginPath();
            g.moveTo(x, ln.y);
            g.lineTo(wx, ln.y);
            g.stroke();
            if (chained && lit && p > 0 && !isApprox) {
              g.strokeStyle = "rgba(255,213,140,0.95)";
              g.beginPath();
              g.moveTo(x, ln.y);
              g.lineTo(x - gap * p, ln.y);
              g.stroke();
            }
          }
        }

        // pulse head
        if (!done) {
          const nextBit = Math.min(11, Array.from({ length: 12 }, (_, b) => b).find((b) => reach(b) > tps) ?? 11);
          const prevBit = Math.max(0, nextBit - 1);
          const t0 = reach(prevBit);
          const t1 = reach(nextBit);
          const f = t1 > t0 ? (tps - t0) / (t1 - t0) : 1;
          const xa = x0 + (11 - prevBit) * (cellW + gap) + cellW / 2;
          const xb = x0 + (11 - nextBit) * (cellW + gap) + cellW / 2;
          const px = xa + (xb - xa) * Math.max(0, Math.min(1, f));
          const rg = g.createRadialGradient(px, ln.y, 0, px, ln.y, 26);
          rg.addColorStop(0, "rgba(255,241,207,0.95)");
          rg.addColorStop(0.35, "rgba(227,176,98,0.45)");
          rg.addColorStop(1, "rgba(227,176,98,0)");
          g.fillStyle = rg;
          g.beginPath();
          g.arc(px, ln.y, 26, 0, Math.PI * 2);
          g.fill();
        } else {
          // finish stamp
          const xs = x0 - 10;
          if (narrow) {
            g.textAlign = "left";
            g.fillStyle = "#E3B062";
            g.fillText(`${ln.name.toUpperCase()} · ${ln.cpd} ps`, padX, ln.y - cellH / 2 - 12);
          } else {
            g.fillStyle = "rgba(227,176,98,0.9)";
            g.beginPath();
            g.arc(xs, ln.y, 3, 0, Math.PI * 2);
            g.fill();
          }
        }
        if (narrow && !done) {
          g.textAlign = "left";
          g.fillStyle = "#9EA4AD";
          g.fillText(`${ln.name.toUpperCase()} · ${Math.round(tps)} ps`, padX, ln.y - cellH / 2 - 12);
        }
      }

      // saving readout
      if (tps >= palCpd) {
        const saved = Math.round((1 - palCpd / EXACT_RCA.cpd) * 100);
        g.textAlign = "right";
        g.font = `500 ${narrow ? 10 : 11.5}px "IBM Plex Mono", ui-monospace, monospace`;
        g.fillStyle = "#E3B062";
        g.fillText(`CRITICAL PATH −${saved}%  ·  ${palCpd} ps vs ${EXACT_RCA.cpd} ps`, W - padX, H * 0.92);
      }
    };
    raf = requestAnimationFrame(draw);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
  }, []);

  return <canvas ref={ref} className="block h-full w-full" aria-label="Animation: a carry racing through an exact and an approximate 12-bit ripple carry adder" />;
}

function roundRect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  const rr = Math.min(r, w / 2, h / 2);
  g.beginPath();
  g.moveTo(x + rr, y);
  g.arcTo(x + w, y, x + w, y + h, rr);
  g.arcTo(x + w, y + h, x, y + h, rr);
  g.arcTo(x, y + h, x, y, rr);
  g.arcTo(x, y, x + w, y, rr);
  g.closePath();
}
