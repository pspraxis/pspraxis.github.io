"use client";

import React, { useRef, useState } from "react";
import { DIM, Fig, GOLD, ICE, INK, MONO, Range, SIL, pathOf, r1, useAnim } from "./kit";

const ease = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));

/* ── Fig. 1 · the number line that bends home ───────────────────────────── */

const O = { x: 120, y: 236 };
const LEN = 410;
const TICKS = ["0", "1", "2", "3", "4", "5", "∞"];

function lineAt(u: number) {
  const k = (u * 2 * Math.PI) / LEN;
  const at = (s: number): [number, number] =>
    k < 1e-5 ? [O.x + s, O.y] : [O.x + Math.sin(k * s) / k, O.y - (1 - Math.cos(k * s)) / k];
  const pts: [number, number][] = [];
  for (let i = 0; i <= 140; i++) pts.push(at((LEN * i) / 140));
  return { at, k, pts };
}

export function LineToLoop() {
  const [manual, setManual] = useState<number | null>(null);
  const path = useRef<SVGPathElement | null>(null);
  const arrow = useRef<SVGPathElement | null>(null);
  const glow = useRef<SVGGElement | null>(null);
  const ticks = useRef<(SVGGElement | null)[]>([]);
  const read = useRef<HTMLSpanElement | null>(null);

  const draw = (t: number) => {
    let u = manual;
    if (u === null) {
      const ph = (t % 11) / 11;
      u = ph < 0.14 ? 0 : ph < 0.5 ? ease((ph - 0.14) / 0.36) : ph < 0.68 ? 1 : 1 - ease((ph - 0.68) / 0.32);
    }
    const { at, k, pts } = lineAt(u);
    path.current?.setAttribute("d", pathOf(pts));
    const [ex, ey] = at(LEN);
    const ang = (-k * LEN * 180) / Math.PI;
    arrow.current?.setAttribute("transform", `translate(${r1(ex)} ${r1(ey)}) rotate(${r1(ang)})`);
    arrow.current?.setAttribute("opacity", String(r1(1 - ease((u - 0.82) / 0.12))));
    TICKS.forEach((_, i) => {
      const s = (LEN * i) / 6;
      const [x, y] = at(s);
      const nx = Math.sin(k * s);
      const ny = Math.cos(k * s);
      const g = ticks.current[i];
      if (!g) return;
      g.setAttribute("transform", `translate(${r1(x)} ${r1(y)})`);
      const tk = g.firstElementChild as SVGLineElement | null;
      tk?.setAttribute("x2", String(r1(nx * 7)));
      tk?.setAttribute("y2", String(r1(ny * 7)));
      const tx = g.lastElementChild as SVGTextElement | null;
      const push = i === 6 ? 1 - ease((u - 0.75) / 0.2) : 1;
      tx?.setAttribute("x", String(r1(nx * 22)));
      tx?.setAttribute("y", String(r1(ny * 22 + 4)));
      tx?.setAttribute("opacity", String(r1(push)));
    });
    glow.current?.setAttribute("opacity", String(r1(ease((u - 0.88) / 0.12))));
    if (read.current) read.current.textContent = u < 0.02 ? "a straight line" : u > 0.98 ? "closed: ∞ lands on 0" : `bent ${Math.round(u * 360)}°`;
  };
  const ref = useAnim<SVGSVGElement>(draw, 0);

  return (
    <Fig
      n={1}
      title="Bend the number line"
      caption={
        <>
          The same line, same length, same ticks. Give it a little curvature and keep going: the far end, the one we labelled ∞,
          comes back to land on 0. Drag the slider to bend it yourself.
        </>
      }
    >
      <svg ref={ref} viewBox="0 0 640 280" className="block h-auto w-full">
        <defs>
          <linearGradient id="ltl-g" x1="0" x2="1">
            <stop offset="0" stopColor={GOLD} />
            <stop offset="0.6" stopColor="#F4E6C4" />
            <stop offset="1" stopColor={SIL} />
          </linearGradient>
          <radialGradient id="ltl-glow">
            <stop offset="0" stopColor={GOLD} stopOpacity="0.7" />
            <stop offset="1" stopColor={GOLD} stopOpacity="0" />
          </radialGradient>
        </defs>
        <line x1="40" x2="600" y1={O.y} y2={O.y} stroke="white" strokeOpacity="0.06" />
        <path ref={path} d={pathOf(lineAt(0).pts)} fill="none" stroke="url(#ltl-g)" strokeWidth="2.4" strokeLinecap="round" />
        <path ref={arrow} d="M0 0 L-11 -5 L-11 5 Z" fill={SIL} transform={`translate(${O.x + LEN} ${O.y})`} />
        {TICKS.map((label, i) => (
          <g key={label} ref={(el) => { ticks.current[i] = el; }} transform={`translate(${O.x + (LEN * i) / 6} ${O.y})`}>
            <line x1="0" y1="0" x2="0" y2="7" stroke={SIL} strokeOpacity="0.6" />
            <text x="0" y="26" textAnchor="middle" fill={i === 0 ? GOLD : INK} fontSize={i === 0 || i === 6 ? 15 : 12} style={MONO}>
              {label}
            </text>
          </g>
        ))}
        <g ref={glow} opacity="0">
          <circle cx={O.x} cy={O.y} r="34" fill="url(#ltl-glow)" />
          <circle cx={O.x} cy={O.y} r="5" fill={GOLD} />
          <text x={O.x - 18} y={O.y - 14} textAnchor="end" fill={GOLD} fontSize="12" style={MONO}>
            ∞ = 0
          </text>
        </g>
        <text x={O.x} y={O.y + 44} textAnchor="middle" fill={DIM} fontSize="10" letterSpacing="2" style={MONO}>
          SHUNYA
        </text>
      </svg>
      <Range
        label="Curvature"
        value={manual ?? 0}
        min={0}
        max={1}
        step={0.01}
        onChange={(v) => setManual(v)}
        readout={<span ref={read}>a straight line</span>}
      />
    </Fig>
  );
}

/* ── Fig. 2 · the zero-energy ledger ─────────────────────────────────────── */

const DOTS = (() => {
  let s = 7;
  const rnd = () => ((s = (s * 16807) % 2147483647) / 2147483647);
  return Array.from({ length: 80 }, () => {
    const a = rnd() * Math.PI * 2;
    const r = Math.sqrt(rnd());
    return { x: Math.cos(a) * r, y: Math.sin(a) * r, s: 0.6 + rnd() * 1.6 };
  });
})();

export function ZeroSum() {
  const dots = useRef<(SVGCircleElement | null)[]>([]);
  const up = useRef<SVGRectElement | null>(null);
  const down = useRef<SVGRectElement | null>(null);
  const ring = useRef<SVGCircleElement | null>(null);
  const read = useRef<SVGTextElement | null>(null);
  const read2 = useRef<SVGTextElement | null>(null);

  const draw = (t: number) => {
    const a = 0.3 + 0.7 * (0.5 - 0.5 * Math.cos((t * 2 * Math.PI) / 9));
    DOTS.forEach((d, i) => {
      const c = dots.current[i];
      c?.setAttribute("cx", String(r1(165 + d.x * 112 * a)));
      c?.setAttribute("cy", String(r1(132 + d.y * 112 * a)));
    });
    ring.current?.setAttribute("r", String(r1(112 * a + 6)));
    const h = r1(96 * a);
    up.current?.setAttribute("y", String(r1(132 - h)));
    up.current?.setAttribute("height", String(h));
    down.current?.setAttribute("height", String(h));
    const e = Math.round(a * 100);
    if (read.current) read.current.textContent = `+${e}`;
    if (read2.current) read2.current.textContent = `−${e}`;
  };
  const ref = useAnim<SVGSVGElement>(draw, 4.5);

  return (
    <Fig
      n={2}
      title="A universe that adds up to zero"
      caption={
        <>
          The zero-energy universe hypothesis, drawn as a ledger: as the cosmos expands, the positive energy of matter and radiation
          grows, and the negative energy of gravity grows with it. The total stays at Shunya. Units are arbitrary.
        </>
      }
    >
      <svg ref={ref} viewBox="0 0 640 264" className="block h-auto w-full">
        <defs>
          <linearGradient id="zs-up" x1="0" x2="0" y1="1" y2="0">
            <stop offset="0" stopColor={GOLD} stopOpacity="0.25" />
            <stop offset="1" stopColor={GOLD} />
          </linearGradient>
          <linearGradient id="zs-dn" x1="0" x2="0" y1="0" y2="1">
            <stop offset="0" stopColor={SIL} stopOpacity="0.25" />
            <stop offset="1" stopColor={SIL} />
          </linearGradient>
        </defs>
        <circle ref={ring} cx="165" cy="132" r="80" fill="none" stroke={SIL} strokeOpacity="0.15" strokeDasharray="2 5" />
        {DOTS.map((d, i) => (
          <circle
            key={i}
            ref={(el) => { dots.current[i] = el; }}
            cx={r1(165 + d.x * 80)}
            cy={r1(132 + d.y * 80)}
            r={r1(d.s)}
            fill={i % 5 === 0 ? ICE : i % 3 === 0 ? SIL : GOLD}
            opacity="0.85"
          />
        ))}
        <text x="165" y="256" textAnchor="middle" fill={DIM} fontSize="10" letterSpacing="2" style={MONO}>
          EXPANDING COSMOS
        </text>

        <line x1="340" x2="612" y1="132" y2="132" stroke="white" strokeOpacity="0.25" />
        <rect ref={up} x="370" y="60" width="56" height="72" rx="6" fill="url(#zs-up)" />
        <rect ref={down} x="456" y="132" width="56" height="72" rx="6" fill="url(#zs-dn)" />
        <text ref={read} x="398" y="152" textAnchor="middle" fill={GOLD} fontSize="13" style={MONO}>
          +60
        </text>
        <text ref={read2} x="484" y="122" textAnchor="middle" fill={SIL} fontSize="13" style={MONO}>
          −60
        </text>
        <text x="398" y="236" textAnchor="middle" fill={INK} fontSize="10" style={MONO}>
          matter
        </text>
        <text x="398" y="250" textAnchor="middle" fill={INK} fontSize="10" style={MONO}>
          + radiation
        </text>
        <text x="484" y="236" textAnchor="middle" fill={INK} fontSize="10" style={MONO}>
          gravity
        </text>
        <text x="484" y="250" textAnchor="middle" fill={INK} fontSize="10" style={MONO}>
          (negative)
        </text>
        <circle cx="574" cy="132" r="14" fill="none" stroke={GOLD} strokeOpacity="0.5" />
        <circle cx="574" cy="132" r="4" fill={GOLD} />
        <text x="574" y="108" textAnchor="middle" fill={GOLD} fontSize="13" style={MONO}>
          Σ = 0
        </text>
        <text x="574" y="164" textAnchor="middle" fill={INK} fontSize="10" style={MONO}>
          total
        </text>
      </svg>
    </Fig>
  );
}

/* ── Fig. 3 · two walkers on the figure-eight ────────────────────────────── */

const C8 = { x: 320, y: 132, a: 250 };
function lem(s: number): [number, number] {
  const d = 1 + Math.sin(s) ** 2;
  return [C8.x + (C8.a * Math.cos(s)) / d, C8.y + (C8.a * Math.sin(s) * Math.cos(s)) / d];
}
const LEM = pathOf(Array.from({ length: 241 }, (_, i) => lem((i / 240) * Math.PI * 2)), true);

export function FigureEightWalk() {
  const w1 = useRef<SVGGElement | null>(null);
  const w2 = useRef<SVGGElement | null>(null);
  const t1 = useRef<SVGPathElement | null>(null);
  const t2 = useRef<SVGPathElement | null>(null);
  const halo = useRef<SVGCircleElement | null>(null);

  const draw = (t: number) => {
    const s = t * 0.55;
    const place = (g: SVGGElement | null, tr: SVGPathElement | null, s0: number) => {
      const [x, y] = lem(s0);
      g?.setAttribute("transform", `translate(${r1(x)} ${r1(y)})`);
      const tail: [number, number][] = [];
      for (let i = 0; i <= 24; i++) tail.push(lem(s0 - i * 0.03));
      tr?.setAttribute("d", pathOf(tail));
    };
    place(w1.current, t1.current, s);
    place(w2.current, t2.current, -s + Math.PI);
    const near = Math.abs(Math.cos(s));
    halo.current?.setAttribute("opacity", String(r1(Math.max(0, 1 - near * 3))));
  };
  const ref = useAnim<SVGSVGElement>(draw, 1);

  return (
    <Fig
      n={3}
      title="Everyone walks the figure-eight"
      caption={
        <>
          One walker seeks Shunya through silence, the other chases it through the cosmos. They travel opposite lobes, one on the
          upward curve while the other is on the downward slope, and every lap brings both to the same coordinate.
        </>
      }
    >
      <svg ref={ref} viewBox="0 0 640 264" className="block h-auto w-full">
        <defs>
          <radialGradient id="f8-h">
            <stop offset="0" stopColor={GOLD} stopOpacity="0.8" />
            <stop offset="1" stopColor={GOLD} stopOpacity="0" />
          </radialGradient>
        </defs>
        <path d={LEM} fill="none" stroke={SIL} strokeOpacity="0.22" strokeWidth="1.5" />
        <circle ref={halo} cx={C8.x} cy={C8.y} r="40" fill="url(#f8-h)" opacity="0" />
        <circle cx={C8.x} cy={C8.y} r="4" fill={GOLD} />
        <text x={C8.x} y={C8.y + 62} textAnchor="middle" fill={GOLD} fontSize="11" letterSpacing="1.5" style={MONO}>
          0 · SHUNYA
        </text>
        <text x="92" y="250" textAnchor="middle" fill={DIM} fontSize="10" style={MONO}>
          −∞ · the mistake
        </text>
        <text x="548" y="250" textAnchor="middle" fill={DIM} fontSize="10" style={MONO}>
          +∞ · the success
        </text>
        <path ref={t1} d="" fill="none" stroke={GOLD} strokeWidth="3" strokeLinecap="round" strokeOpacity="0.55" />
        <path ref={t2} d="" fill="none" stroke={SIL} strokeWidth="3" strokeLinecap="round" strokeOpacity="0.55" />
        <g ref={w1}>
          <circle r="6.5" fill={GOLD} />
          <text y="22" textAnchor="middle" fill={GOLD} fontSize="10.5" style={MONO}>
            the saint
          </text>
        </g>
        <g ref={w2}>
          <circle r="6.5" fill={SIL} />
          <text y="-14" textAnchor="middle" fill={SIL} fontSize="10.5" style={MONO}>
            the scientist
          </text>
        </g>
      </svg>
    </Fig>
  );
}
