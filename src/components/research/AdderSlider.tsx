"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { asset } from "@/lib/asset";
import { PLATE_IMAGES } from "@/lib/plateImages";
import { makeAdder } from "@/components/research/rca/model";
import { GOLD, MONO, goldButton, metalCard, softPill } from "@/components/research/optimus/theme";

/**
 * Exact vs approximate image blending, computed live in the browser.
 * One random picture from the stock folder is smoothed pixel by pixel (each
 * pixel averaged with its right-hand neighbour) with (a) an exact adder and
 * (b) the paper's proposed adder, whose k low bits use the carry-free cell
 * (Sum = A⊕B⊕Cin, Cout = A·B). Drag the divider to compare; "New image" draws
 * another random picture.
 */
const W = 960;
const H = 540;

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((res, rej) => {
    const im = new Image();
    im.onload = () => res(im);
    im.onerror = rej;
    im.src = src;
  });
}

function pickOne(prev?: number): number {
  const n = PLATE_IMAGES.length;
  let a = Math.floor(Math.random() * n);
  let tries = 0;
  while (a === prev && tries++ < 20) a = Math.floor(Math.random() * n);
  return a;
}

/** Draw an image to cover W×H (like object-fit: cover). */
function cover(g: CanvasRenderingContext2D, im: HTMLImageElement) {
  const s = Math.max(W / im.naturalWidth, H / im.naturalHeight);
  const w = im.naturalWidth * s;
  const h = im.naturalHeight * s;
  g.drawImage(im, (W - w) / 2, (H - h) / 2, w, h);
}

export function AdderSlider() {
  const exactRef = useRef<HTMLCanvasElement | null>(null);
  const approxRef = useRef<HTMLCanvasElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);
  const srcRef = useRef<Uint8ClampedArray | null>(null);
  const kRef = useRef(4);
  const [k, setK] = useState(4);
  const [split, setSplit] = useState(50);
  const [psnr, setPsnr] = useState<number | null>(null);
  const [pic, setPic] = useState<number | null>(null);
  const [ready, setReady] = useState(false);
  const [spin, setSpin] = useState(0);

  const render = useCallback((bits: number) => {
    const src = srcRef.current;
    const ex = exactRef.current?.getContext("2d");
    const ap = approxRef.current?.getContext("2d");
    if (!src || !ex || !ap) return;
    const add = makeAdder("PAL", bits);
    const e = ex.createImageData(W, H);
    const p = ap.createImageData(W, H);
    let se = 0;
    for (let i = 0; i < src.length; i += 4) {
      // right-hand neighbour (the last column pairs with itself)
      const j = (i / 4) % W === W - 1 ? i : i + 4;
      for (let c = 0; c < 3; c++) {
        const a = src[i + c];
        const b = src[j + c];
        const ve = (a + b) >> 1;
        const va = Math.min(255, add(a, b) >> 1);
        e.data[i + c] = ve;
        p.data[i + c] = va;
        se += (ve - va) * (ve - va);
      }
      e.data[i + 3] = 255;
      p.data[i + 3] = 255;
    }
    ex.putImageData(e, 0, 0);
    ap.putImageData(p, 0, 0);
    const mse = se / ((src.length / 4) * 3);
    setPsnr(mse === 0 ? Infinity : 10 * Math.log10((255 * 255) / mse));
  }, []);

  // first random picture after mount (keeps server and client HTML identical)
  useEffect(() => {
    const t = window.setTimeout(() => setPic(pickOne()), 0);
    return () => window.clearTimeout(t);
  }, []);

  useEffect(() => {
    if (pic === null) return;
    let alive = true;
    loadImage(asset(PLATE_IMAGES[pic]))
      .then((ia) => {
        if (!alive) return;
        const c = document.createElement("canvas");
        c.width = W;
        c.height = H;
        const g = c.getContext("2d", { willReadFrequently: true });
        if (!g) return;
        cover(g, ia);
        srcRef.current = g.getImageData(0, 0, W, H).data;
        render(kRef.current);
        setReady(true);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, [pic, render]);

  useEffect(() => {
    kRef.current = k;
    if (ready) render(k);
  }, [ready, k, render]);

  const drag = (e: React.PointerEvent) => {
    const r = boxRef.current?.getBoundingClientRect();
    if (!r) return;
    setSplit(Math.min(100, Math.max(0, ((e.clientX - r.left) / r.width) * 100)));
  };

  const refresh = () => {
    setReady(false);
    setSpin((s) => s + 1);
    setPic((p) => pickOne(p ?? undefined));
  };

  return (
    <figure className="relative overflow-hidden rounded-[26px] p-3 sm:p-5" style={metalCard()}>
      <div
        ref={boxRef}
        className="relative aspect-video w-full cursor-ew-resize touch-none overflow-hidden rounded-[18px] bg-black select-none"
        onPointerDown={(e) => {
          (e.target as Element).setPointerCapture?.(e.pointerId);
          drag(e);
        }}
        onPointerMove={(e) => e.buttons === 1 && drag(e)}
      >
        <canvas ref={approxRef} width={W} height={H} className="absolute inset-0 h-full w-full" />
        <canvas ref={exactRef} width={W} height={H} className="absolute inset-0 h-full w-full" style={{ clipPath: `inset(0 ${100 - split}% 0 0)` }} />
        <div className="absolute inset-y-0 w-px" style={{ left: `${split}%`, background: "linear-gradient(#FFF1CF, #C9CED6)" }}>
          <span
            className="absolute top-1/2 left-1/2 flex h-10 w-10 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full text-[13px]"
            style={goldButton}
          >
            ⇔
          </span>
        </div>
        <span className="absolute top-3 left-3 rounded-full bg-black/60 px-3 py-1 text-[10px] tracking-[0.18em] text-[#E4E7EC] uppercase backdrop-blur" style={MONO}>
          Exact adder
        </span>
        <span className="absolute top-3 right-3 rounded-full bg-black/60 px-3 py-1 text-[10px] tracking-[0.18em] uppercase backdrop-blur" style={{ ...MONO, color: GOLD }}>
          Proposed · {k} approximate bits
        </span>
        {!ready && (
          <span className="absolute inset-0 flex items-center justify-center bg-black/40 text-[11px] tracking-[0.24em] text-[#C9CED6] uppercase" style={MONO}>
            Loading a new picture…
          </span>
        )}
        <button
          type="button"
          onClick={(e) => {
            e.stopPropagation();
            refresh();
          }}
          onPointerDown={(e) => e.stopPropagation()}
          className="absolute bottom-3 left-3 flex cursor-pointer items-center gap-2 rounded-full px-4 py-2 text-[10.5px] tracking-[0.18em] uppercase backdrop-blur"
          style={{ ...MONO, ...softPill, background: "rgba(10,10,12,0.72)", color: "#F4F3EF" }}
          aria-label="Show a new random image"
        >
          <span className="inline-block transition-transform duration-700" style={{ transform: `rotate(${spin * 360}deg)`, color: GOLD }}>
            ↻
          </span>
          New image · for fun
        </button>
      </div>
      <figcaption className="mt-5 flex flex-wrap items-center gap-x-8 gap-y-4 px-1">
        <label className="flex items-center gap-3">
          <span className="text-[10.5px] tracking-[0.22em] text-[#8E949D] uppercase" style={MONO}>
            Approximate bits
          </span>
          <input
            type="range"
            min={1}
            max={8}
            value={k}
            onChange={(e) => setK(Number(e.target.value))}
            className="w-32 accent-[#E3B062]"
            aria-label="Number of approximated low-order bits"
          />
          <span className="text-[13px] text-[#F4F3EF]" style={MONO}>
            {k}
          </span>
        </label>
        <span className="text-[13px] text-[#C9CED6]" style={MONO}>
          PSNR <span style={{ color: GOLD }}>{psnr === null ? "…" : psnr === Infinity ? "∞" : psnr.toFixed(1)} dB</span>
        </span>
        <span className="text-[13px] text-[#C9CED6]" style={MONO}>
          Carry chain <span style={{ color: GOLD }}>{12 - k} of 12 bits</span>
        </span>
        <span className="w-full text-[12.5px] leading-relaxed text-[#80868F]">
          One random picture, smoothed pixel by pixel in your browser (each pixel added to its neighbour and halved): left with an exact adder,
          right with the proposed adder whose {k} low bits never wait for a carry. Raise the bits to see the error appear. Press ↻ for a new picture.
        </span>
      </figcaption>
    </figure>
  );
}
