"use client";

import React, { useEffect, useRef } from "react";
import { GOLD, MONO, goldText, metalCard } from "@/components/research/optimus/theme";

export const ICE = "#8FB3FF";
export const SIL = "#C9CED6";
export const DIM = "#6C727B";
export const INK = "#B7BCC4";
export { GOLD, MONO };

/**
 * Runs draw(t) every frame while the element is on screen. Draws one still
 * frame (at `still` seconds) for people who prefer reduced motion.
 */
export function useAnim<T extends Element>(draw: (t: number) => void, still = 2) {
  const ref = useRef<T | null>(null);
  const drawRef = useRef(draw);
  useEffect(() => {
    drawRef.current = draw;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    drawRef.current(still);
    if (reduce) return;
    let raf = 0;
    let visible = false;
    let last = performance.now();
    let t = still;
    const loop = (now: number) => {
      t += Math.min(0.05, (now - last) / 1000);
      last = now;
      drawRef.current(t);
      raf = requestAnimationFrame(loop);
    };
    const io = new IntersectionObserver(([e]) => {
      if (e.isIntersecting && !visible) {
        visible = true;
        last = performance.now();
        raf = requestAnimationFrame(loop);
      } else if (!e.isIntersecting && visible) {
        visible = false;
        cancelAnimationFrame(raf);
      }
    });
    io.observe(el);
    return () => {
      io.disconnect();
      cancelAnimationFrame(raf);
    };
  }, [still]);
  return ref;
}

/** Frame for an in-article figure: "FIG. 0n" kicker, title, drawing, caption. */
export function Fig({
  n,
  title,
  caption,
  note = "Illustration",
  children,
}: {
  n: number;
  title: string;
  caption: React.ReactNode;
  note?: string;
  children: React.ReactNode;
}) {
  return (
    <figure className="not-prose relative my-12 overflow-hidden rounded-[26px] p-5 sm:-mx-10 sm:p-7" style={metalCard("rgba(9,9,11,0.92)")}>
      <div
        className="pointer-events-none absolute -top-24 -right-24 h-56 w-56 rounded-full"
        style={{ background: "radial-gradient(circle, rgba(227,176,98,0.10), transparent 70%)" }}
      />
      <div className="relative flex flex-wrap items-baseline justify-between gap-3">
        <p className="text-[11px] tracking-[0.28em] uppercase" style={{ ...MONO, ...goldText }}>
          Fig. {String(n).padStart(2, "0")} <span className="text-[#6C727B]" style={{ WebkitTextFillColor: "#6C727B" }}>──</span> {title}
        </p>
        <p className="rounded-full border border-white/10 px-2.5 py-0.5 text-[10px] tracking-[0.16em] text-[#8A9099] uppercase" style={MONO}>
          {note}
        </p>
      </div>
      <div className="relative mt-5">{children}</div>
      <figcaption className="relative mt-4 text-[14px] leading-relaxed text-[#9EA4AD]">{caption}</figcaption>
    </figure>
  );
}

/** Small rounded range slider in the house style. */
export function Range({
  label,
  value,
  min,
  max,
  step,
  onChange,
  readout,
}: {
  label: string;
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (v: number) => void;
  readout: React.ReactNode;
}) {
  return (
    <label className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2">
      <span className="text-[10.5px] tracking-[0.2em] text-[#8A9099] uppercase" style={MONO}>
        {label}
      </span>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => onChange(Number(e.target.value))}
        className="h-1 min-w-[160px] flex-1 cursor-pointer appearance-none rounded-full bg-white/10 accent-[#E3B062]"
      />
      <span className="shrink-0 text-[12px] whitespace-nowrap text-[#E9E4D8]" style={MONO}>
        {readout}
      </span>
    </label>
  );
}

export const r1 = (v: number) => Math.round(v * 10) / 10;

/** Points → SVG path "M x y L x y …" with one decimal. */
export function pathOf(pts: [number, number][], close = false) {
  let d = "";
  for (let i = 0; i < pts.length; i++) d += `${i ? "L" : "M"}${r1(pts[i][0])} ${r1(pts[i][1])}`;
  return close ? d + "Z" : d;
}
