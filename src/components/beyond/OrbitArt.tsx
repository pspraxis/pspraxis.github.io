"use client";

import React, { useEffect, useRef } from "react";
import { motion, useReducedMotion } from "framer-motion";

/** A live oscilloscope trace: three detuned sines beating against each other. */
export function Oscilloscope() {
  const path = useRef<SVGPathElement | null>(null);
  const glow = useRef<SVGPathElement | null>(null);
  const reduced = useReducedMotion();
  useEffect(() => {
    let raf = 0;
    const draw = (t: number) => {
      const s = t / 1000;
      let d = "";
      for (let x = 0; x <= 400; x += 4) {
        const u = x / 400;
        const env = Math.sin(Math.PI * u);
        const y =
          60 +
          env *
            (22 * Math.sin(u * 18 + s * 2.1) + 11 * Math.sin(u * 41 - s * 3.3) + 6 * Math.sin(u * 87 + s * 5.2));
        d += `${x === 0 ? "M" : "L"}${x},${y.toFixed(1)}`;
      }
      path.current?.setAttribute("d", d);
      glow.current?.setAttribute("d", d);
      if (!reduced) raf = requestAnimationFrame(draw);
    };
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [reduced]);
  return (
    <svg viewBox="0 0 400 120" className="h-32 w-full" aria-hidden>
      {Array.from({ length: 11 }, (_, i) => (
        <line key={`v${i}`} x1={i * 40} y1="0" x2={i * 40} y2="120" stroke="rgba(236,224,202,0.06)" />
      ))}
      {Array.from({ length: 5 }, (_, i) => (
        <line key={`h${i}`} x1="0" y1={i * 30} x2="400" y2={i * 30} stroke="rgba(236,224,202,0.06)" />
      ))}
      <line x1="0" y1="60" x2="400" y2="60" stroke="rgba(236,224,202,0.14)" />
      <path ref={glow} fill="none" stroke="#E3B062" strokeWidth="5" strokeOpacity="0.18" style={{ filter: "blur(3px)" }} />
      <path ref={path} fill="none" stroke="#F1D6A6" strokeWidth="1.3" />
    </svg>
  );
}

/** A strip of film running through the gate. */
export function FilmStrip() {
  const frames = [
    // tiny pictograms: a black hole, a ringed planet, a clock face, a tesseract
    <g key="bh"><circle cx="40" cy="30" r="9" fill="#070605" stroke="#F1D6A6" strokeWidth="1.2" /><ellipse cx="40" cy="30" rx="22" ry="3" fill="none" stroke="#E3B062" strokeWidth="1.4" /></g>,
    <g key="pl"><circle cx="40" cy="30" r="10" fill="#C46F45" /><ellipse cx="40" cy="30" rx="20" ry="5" fill="none" stroke="#F1D6A6" strokeWidth="1" transform="rotate(-18 40 30)" /></g>,
    <g key="cl"><circle cx="40" cy="30" r="13" fill="none" stroke="#EDE4D3" strokeWidth="1.2" /><line x1="40" y1="30" x2="40" y2="21" stroke="#E3B062" strokeWidth="1.4" /><line x1="40" y1="30" x2="47" y2="33" stroke="#EDE4D3" strokeWidth="1.2" /></g>,
    <g key="ts"><rect x="29" y="19" width="22" height="22" fill="none" stroke="#E3B062" strokeWidth="1" /><rect x="34" y="24" width="12" height="12" fill="none" stroke="#F1D6A6" strokeWidth="1" /><path d="M29 19L34 24M51 19L46 24M29 41L34 36M51 41L46 36" stroke="#B3A893" strokeWidth="0.8" /></g>,
  ];
  const strip = [...frames, ...frames];
  return (
    <div className="relative overflow-hidden">
      <motion.svg
        viewBox="0 0 640 80"
        className="h-32 w-[200%] max-w-none"
        aria-hidden
        animate={{ x: ["0%", "-50%"] }}
        transition={{ duration: 14, ease: "linear", repeat: Infinity }}
      >
        <rect x="0" y="0" width="640" height="80" fill="#0e0c0a" />
        {Array.from({ length: 40 }, (_, i) => (
          <g key={i}>
            <rect x={i * 16 + 4} y="3" width="8" height="6" rx="1" fill="#070605" />
            <rect x={i * 16 + 4} y="71" width="8" height="6" rx="1" fill="#070605" />
          </g>
        ))}
        {strip.map((f, i) => (
          <g key={i} transform={`translate(${i * 80}, 10)`}>
            <rect x="6" y="2" width="68" height="56" fill="#16130f" stroke="rgba(236,224,202,0.12)" />
            {f}
          </g>
        ))}
      </motion.svg>
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,#070605,transparent_15%,transparent_85%,#070605)]" />
    </div>
  );
}

/** A clear from baseline to baseline: drag makes the descent steeper than the climb. */
export function Rally() {
  const reduced = useReducedMotion();
  const d = "M20 100 C 120 -10, 240 -6, 380 96";
  return (
    <svg viewBox="0 0 400 120" className="h-32 w-full" aria-hidden>
      <line x1="0" y1="112" x2="400" y2="112" stroke="rgba(236,224,202,0.2)" />
      <line x1="200" y1="70" x2="200" y2="112" stroke="rgba(236,224,202,0.35)" />
      <path d="M200 70 h0" stroke="#EDE4D3" />
      {Array.from({ length: 6 }, (_, i) => (
        <line key={i} x1="200" y1={72 + i * 7} x2="200" y2={72 + i * 7} stroke="rgba(236,224,202,0.3)" />
      ))}
      <path d={d} fill="none" stroke="rgba(227,176,98,0.35)" strokeDasharray="3 5" />
      <g>
        <circle r="4" fill="#F1D6A6" />
        <path d="M-2 -1 L-12 -6 M-2 1 L-12 6 M-2 0 L-13 0" stroke="#E3B062" strokeWidth="1" />
        {!reduced && (
          <animateMotion dur="2.6s" repeatCount="indefinite" rotate="auto" keyPoints="0;1;0" keyTimes="0;0.5;1" calcMode="spline" keySplines="0.3 0 0.7 1;0.3 0 0.7 1" path={d} />
        )}
      </g>
    </svg>
  );
}

/** A knight fork: the knight hops in, king and rook light up together. */
export function KnightFork() {
  const reduced = useReducedMotion();
  const sq = 15;
  const ox = 140;
  const cell = (c: number, r: number) => ({ x: ox + c * sq, y: r * sq });
  const from = cell(1, 7);
  const to = cell(2, 5);
  return (
    <svg viewBox="0 0 400 120" className="h-32 w-full" aria-hidden>
      {Array.from({ length: 64 }, (_, i) => {
        const c = i % 8;
        const r = Math.floor(i / 8);
        return (
          <rect key={i} x={ox + c * sq} y={r * sq} width={sq} height={sq} fill={(c + r) % 2 ? "#1f1a15" : "#2d261e"} />
        );
      })}
      {/* forked pieces */}
      {[cell(1, 3), cell(4, 4)].map((p, i) => (
        <motion.rect
          key={i}
          x={p.x}
          y={p.y}
          width={sq}
          height={sq}
          fill="#E3B062"
          initial={{ opacity: 0 }}
          animate={reduced ? { opacity: 0.35 } : { opacity: [0, 0, 0.45, 0.45, 0] }}
          transition={{ duration: 3.2, repeat: Infinity, times: [0, 0.45, 0.55, 0.9, 1] }}
        />
      ))}
      <text x={cell(1, 3).x + 7.5} y={cell(1, 3).y + 12} textAnchor="middle" fontSize="12" fill="#EDE4D3">♚</text>
      <text x={cell(4, 4).x + 7.5} y={cell(4, 4).y + 12} textAnchor="middle" fontSize="12" fill="#EDE4D3">♜</text>
      <motion.text
        textAnchor="middle"
        fontSize="13"
        fill="#F1D6A6"
        initial={{ x: from.x + 7.5, y: from.y + 12 }}
        animate={reduced ? { x: to.x + 7.5, y: to.y + 12 } : { x: [from.x + 7.5, from.x + 7.5, to.x + 7.5, to.x + 7.5, from.x + 7.5], y: [from.y + 12, from.y + 12, to.y + 12, to.y + 12, from.y + 12] }}
        transition={{ duration: 3.2, repeat: Infinity, times: [0, 0.3, 0.45, 0.92, 1], ease: [0.65, 0, 0.35, 1] }}
      >
        ♞
      </motion.text>
    </svg>
  );
}
