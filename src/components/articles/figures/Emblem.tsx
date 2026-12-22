"use client";

import React, { useRef } from "react";
import { GOLD, SIL, pathOf, r1, useAnim } from "./kit";

/** Animated mark for an article: "shunya" (∞ through 0) or "kaal" (the wheel). */
export function Emblem({ kind, className }: { kind?: string; className?: string }) {
  return kind === "kaal" ? <KaalWheel className={className} /> : <ShunyaMark className={className} />;
}

function lem(s: number, a = 150): [number, number] {
  const d = 1 + Math.sin(s) ** 2;
  return [200 + (a * Math.cos(s)) / d, 200 + (a * Math.sin(s) * Math.cos(s)) / d];
}
const LEM = pathOf(Array.from({ length: 241 }, (_, i) => lem((i / 240) * Math.PI * 2)), true);

function ShunyaMark({ className }: { className?: string }) {
  const dot = useRef<SVGCircleElement | null>(null);
  const tail = useRef<SVGPathElement | null>(null);
  const zero = useRef<SVGCircleElement | null>(null);
  const draw = (t: number) => {
    const s = t * 0.6;
    const [x, y] = lem(s);
    dot.current?.setAttribute("cx", String(r1(x)));
    dot.current?.setAttribute("cy", String(r1(y)));
    const pts: [number, number][] = [];
    for (let i = 0; i <= 40; i++) pts.push(lem(s - i * 0.035));
    tail.current?.setAttribute("d", pathOf(pts));
    const near = Math.abs(Math.cos(s));
    zero.current?.setAttribute("r", String(r1(18 + 16 * Math.max(0, 1 - near * 3))));
    zero.current?.setAttribute("stroke-opacity", String(r1(0.35 + 0.6 * Math.max(0, 1 - near * 3))));
  };
  const ref = useAnim<SVGSVGElement>(draw, 0.5);
  return (
    <svg ref={ref} viewBox="0 0 400 400" className={className} aria-hidden>
      <defs>
        <linearGradient id="em-s" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor="#8C6A2F" />
          <stop offset="0.35" stopColor={GOLD} />
          <stop offset="0.55" stopColor="#FFF1CF" />
          <stop offset="0.75" stopColor={SIL} />
          <stop offset="1" stopColor="#6C727B" />
        </linearGradient>
        <radialGradient id="em-sg">
          <stop offset="0" stopColor={GOLD} stopOpacity="0.35" />
          <stop offset="1" stopColor={GOLD} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="200" r="170" fill="url(#em-sg)" />
      <circle cx="200" cy="200" r="182" fill="none" stroke={SIL} strokeOpacity="0.12" strokeDasharray="1 6" />
      <path d={LEM} fill="none" stroke="url(#em-s)" strokeWidth="3" />
      <circle ref={zero} cx="200" cy="200" r="18" fill="none" stroke={GOLD} strokeWidth="1.5" strokeOpacity="0.4" />
      <path ref={tail} d="" fill="none" stroke="#FFF1CF" strokeWidth="4" strokeLinecap="round" strokeOpacity="0.6" />
      <circle ref={dot} cx="200" cy="200" r="6" fill="#FFF1CF" />
    </svg>
  );
}

const TICKS = Array.from({ length: 48 }, (_, i) => {
  const a = (i / 48) * Math.PI * 2;
  const r0 = i % 4 === 0 ? 150 : 158;
  return `M${r1(200 + r0 * Math.sin(a))} ${r1(200 - r0 * Math.cos(a))}L${r1(200 + 164 * Math.sin(a))} ${r1(200 - 164 * Math.cos(a))}`;
}).join("");

function KaalWheel({ className }: { className?: string }) {
  const wheel = useRef<SVGGElement | null>(null);
  const dot = useRef<SVGCircleElement | null>(null);
  const arc = useRef<SVGPathElement | null>(null);
  const draw = (t: number) => {
    wheel.current?.setAttribute("transform", `rotate(${r1(t * 4)} 200 200)`);
    const a = t * 0.5;
    dot.current?.setAttribute("cx", String(r1(200 + 120 * Math.sin(a))));
    dot.current?.setAttribute("cy", String(r1(200 - 120 * Math.cos(a))));
    const pts: [number, number][] = [];
    for (let i = 0; i <= 40; i++) {
      const b = a - i * 0.03;
      pts.push([200 + 120 * Math.sin(b), 200 - 120 * Math.cos(b)]);
    }
    arc.current?.setAttribute("d", pathOf(pts));
  };
  const ref = useAnim<SVGSVGElement>(draw, 3.2);
  return (
    <svg ref={ref} viewBox="0 0 400 400" className={className} aria-hidden>
      <defs>
        <linearGradient id="em-k" x1="0" x2="1" y1="0" y2="1">
          <stop offset="0" stopColor={SIL} />
          <stop offset="0.45" stopColor="#FFF1CF" />
          <stop offset="0.7" stopColor={GOLD} />
          <stop offset="1" stopColor="#8C6A2F" />
        </linearGradient>
        <radialGradient id="em-kg">
          <stop offset="0" stopColor={SIL} stopOpacity="0.2" />
          <stop offset="1" stopColor={SIL} stopOpacity="0" />
        </radialGradient>
      </defs>
      <circle cx="200" cy="200" r="175" fill="url(#em-kg)" />
      <g ref={wheel}>
        <path d={TICKS} stroke={SIL} strokeOpacity="0.45" strokeWidth="1.2" />
      </g>
      <circle cx="200" cy="200" r="120" fill="none" stroke="url(#em-k)" strokeWidth="2.6" />
      {/* the part we can see: a tangent that looks like a road */}
      <line x1="40" x2="360" y1="320" y2="320" stroke={GOLD} strokeOpacity="0.5" strokeWidth="1.2" strokeDasharray="2 6" />
      <circle cx="200" cy="200" r="3" fill={GOLD} />
      <path ref={arc} d="" fill="none" stroke="#FFF1CF" strokeWidth="4" strokeLinecap="round" strokeOpacity="0.6" />
      <circle ref={dot} cx="200" cy="80" r="6" fill="#FFF1CF" />
    </svg>
  );
}
