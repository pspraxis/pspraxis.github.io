"use client";

import React, { useEffect, useRef, useState } from "react";
import { asset } from "@/lib/asset";
import { ADDERS, KS, PAL_PSNR_EXACT_VS_APPROX, kIndex, makeAdder, supports, type AdderId } from "./model";
import { Panel, Pills, Stat } from "./kit";
import { GOLD, MONO } from "../optimus/theme";

type Kernel = "box" | "sobel" | "laplacian";
const KERNELS: Kernel[] = ["box", "sobel", "laplacian"];
const S = 512;
const BASE = "/research/isvlsi-rca";

async function gray(src: string) {
  const im = new Image();
  im.src = asset(src);
  await im.decode();
  const c = document.createElement("canvas");
  c.width = S;
  c.height = S;
  const g = c.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(im, 0, 0, S, S);
  const d = g.getImageData(0, 0, S, S).data;
  const out = new Uint8Array(S * S);
  for (let i = 0; i < S * S; i++) out[i] = d[i * 4];
  return out;
}

/** The repo's model/src/*_PSNR.py kernels, ported line for line. */
function approxKernel(img: Uint8Array, kernel: Kernel, add: (a: number, b: number) => number) {
  const out = new Uint8Array(S * S);
  const px = (r: number, c: number) => img[Math.min(S - 1, Math.max(0, r)) * S + Math.min(S - 1, Math.max(0, c))]; // BORDER_REPLICATE
  const chain = (vals: number[]) => {
    let acc = 0;
    for (const v of vals) acc = add(acc, v);
    return acc;
  };
  for (let r = 0; r < S; r++) {
    for (let c = 0; c < S; c++) {
      let v: number;
      if (kernel === "box") {
        let acc = 0;
        for (let i = -1; i <= 1; i++) for (let j = -1; j <= 1; j++) acc = add(acc, px(r + i, c + j));
        v = Math.floor(acc / 9);
      } else if (kernel === "laplacian") {
        const pos = chain([px(r - 1, c), px(r + 1, c), px(r, c - 1), px(r, c + 1)]);
        const ctr = px(r, c);
        const neg = chain([ctr, ctr, ctr, ctr]);
        v = Math.abs(pos - neg);
      } else {
        const p00 = px(r - 1, c - 1), p01 = px(r - 1, c), p02 = px(r - 1, c + 1);
        const p10 = px(r, c - 1), p12 = px(r, c + 1);
        const p20 = px(r + 1, c - 1), p21 = px(r + 1, c), p22 = px(r + 1, c + 1);
        const gx = chain([p02, p12, p12, p22]) - chain([p00, p10, p10, p20]);
        const gy = chain([p20, p21, p21, p22]) - chain([p00, p01, p01, p02]);
        v = Math.floor((Math.abs(gx) + Math.abs(gy)) / 2);
      }
      out[r * S + c] = Math.min(255, Math.max(0, v));
    }
  }
  return out;
}

function psnr(a: Uint8Array, b: Uint8Array) {
  let se = 0;
  for (let i = 0; i < a.length; i++) {
    const d = a[i] - b[i];
    se += d * d;
  }
  const mse = se / a.length;
  return mse === 0 ? Infinity : 10 * Math.log10((255 * 255) / mse);
}

function paint(cv: HTMLCanvasElement | null, data: Uint8Array, heat = false, gain = 1) {
  const g = cv?.getContext("2d");
  if (!g) return;
  const im = g.createImageData(S, S);
  for (let i = 0; i < S * S; i++) {
    const v = data[i];
    if (heat) {
      const t = Math.min(1, (v * gain) / 255);
      im.data[i * 4] = 10 + 245 * Math.min(1, t * 1.4);
      im.data[i * 4 + 1] = 10 + 230 * Math.pow(t, 1.3);
      im.data[i * 4 + 2] = 12 + 200 * Math.pow(t, 3);
    } else {
      im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = v;
    }
    im.data[i * 4 + 3] = 255;
  }
  g.putImageData(im, 0, 0);
}

export function ImageLab() {
  const [kernel, setKernel] = useState<Kernel>("box");
  const [id, setId] = useState<AdderId>("PAL");
  const [k, setK] = useState<(typeof KS)[number]>(4);
  const [gain, setGain] = useState(8);
  const [busy, setBusy] = useState(true);
  const [res, setRes] = useState<{ oe: number; oa: number; ea: number; ms: number } | null>(null);
  const src = useRef<{ img: Uint8Array; exact: Record<Kernel, Uint8Array> } | null>(null);
  const cO = useRef<HTMLCanvasElement | null>(null);
  const cE = useRef<HTMLCanvasElement | null>(null);
  const cA = useRef<HTMLCanvasElement | null>(null);
  const cD = useRef<HTMLCanvasElement | null>(null);
  const [loaded, setLoaded] = useState(false);
  const diffRef = useRef<Uint8Array | null>(null);

  useEffect(() => {
    let alive = true;
    Promise.all([gray(`${BASE}/lake.png`), gray(`${BASE}/exact-box.png`), gray(`${BASE}/exact-sobel.png`), gray(`${BASE}/exact-laplacian.png`)])
      .then(([img, box, sobel, laplacian]) => {
        if (!alive) return;
        src.current = { img, exact: { box, sobel, laplacian } };
        setLoaded(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);

  const valid = supports(id, k);

  useEffect(() => {
    if (!loaded || !src.current || !valid) return;
    const s = src.current;
    const t = window.setTimeout(() => {
      const t0 = performance.now();
      const ex = s.exact[kernel];
      const ap = approxKernel(s.img, kernel, makeAdder(id, k));
      const diff = new Uint8Array(S * S);
      for (let i = 0; i < diff.length; i++) diff[i] = Math.abs(ex[i] - ap[i]);
      diffRef.current = diff;
      paint(cO.current, s.img);
      paint(cE.current, ex);
      paint(cA.current, ap);
      paint(cD.current, diff, true, gain);
      setRes({ oe: psnr(s.img, ex), oa: psnr(s.img, ap), ea: psnr(ex, ap), ms: performance.now() - t0 });
      setBusy(false);
    }, 30);
    return () => window.clearTimeout(t);
    // gain is applied separately below
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loaded, kernel, id, k, valid]);

  useEffect(() => {
    if (diffRef.current) paint(cD.current, diffRef.current, true, gain);
  }, [gain]);

  const paper = id === "PAL" ? PAL_PSNR_EXACT_VS_APPROX[kernel][kIndex(k)] : null;
  const fmt = (v: number) => (v === Infinity ? "∞" : `${v.toFixed(2)} dB`);

  return (
    <Panel>
      <div className="flex flex-col gap-3">
        <Pills label="Kernel" items={KERNELS} value={kernel} onChange={(v) => { setBusy(true); setKernel(v); }} render={(v) => v[0].toUpperCase() + v.slice(1)} />
        <Pills label="Adder" items={ADDERS} value={id} onChange={(v) => { setBusy(true); setId(v); }} render={(v) => (v === "PAL" ? "Proposed" : v)} />
        <Pills label="Approximate bits k" items={KS} value={k} onChange={(v) => { setBusy(true); setK(v); }} disabled={(v) => !supports(id, v)} />
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ["Input · 512 × 512", cO],
          [`Exact ${kernel}`, cE],
          [`${id === "PAL" ? "Proposed" : id} · k = ${k}`, cA],
          [`|exact − approx| × ${gain}`, cD],
        ].map(([label, ref], i) => (
          <figure key={i} className="relative overflow-hidden rounded-2xl" style={{ boxShadow: i === 2 ? `0 0 0 1px ${GOLD}55` : "0 0 0 1px rgba(201,206,214,0.12)" }}>
            <canvas ref={ref as React.RefObject<HTMLCanvasElement>} width={S} height={S} className="block aspect-square h-auto w-full bg-[#0b0b0d]" />
            <figcaption className="absolute top-2 left-2 rounded-full bg-black/60 px-2.5 py-1 text-[10px] tracking-[0.14em] text-[#E4E7EC] uppercase backdrop-blur" style={MONO}>
              {label as string}
            </figcaption>
            {(busy || !loaded) && i > 1 && (
              <div className="absolute inset-0 flex items-center justify-center bg-black/40 text-[11px] tracking-[0.2em] text-[#C9CED6] uppercase" style={MONO}>
                computing…
              </div>
            )}
          </figure>
        ))}
      </div>

      <label className="mt-4 flex items-center gap-3 text-[11px] text-[#8E949D]" style={MONO}>
        ERROR GAIN
        <input type="range" min={1} max={32} value={gain} onChange={(e) => setGain(Number(e.target.value))} className="w-40 accent-[#E3B062]" />
        ×{gain}
      </label>

      <div className="mt-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat k="PSNR input vs exact" v={res ? fmt(res.oe) : "…"} sub="what the kernel itself changes" />
        <Stat k="PSNR input vs approx" v={res ? fmt(res.oa) : "…"} sub="the paper's comparison metric" />
        <Stat k="PSNR exact vs approx" v={res ? fmt(res.ea) : "…"} sub={paper !== null ? `paper report: ${paper.toFixed(2)} dB` : "damage done by the adder alone"} gold />
        <Stat k="Computed in" v={res ? `${Math.round(res.ms)} ms` : "…"} sub="every sum through the bit-level adder, in your browser" />
      </div>
      <p className="mt-5 text-[12.5px] leading-relaxed text-[#80868F]">
        Same pipeline as the repo&apos;s model/src/*_PSNR.py: the 512 × 512 &quot;lake&quot; test image, every kernel sum done by the chosen 12-bit adder,
        exact reference from OpenCV&apos;s blur / Sobel / Laplacian (precomputed). With the proposed adder at k = 4 the box filter stays at 35.41 dB from
        the exact result, the same number as in the report.
      </p>
    </Panel>
  );
}
