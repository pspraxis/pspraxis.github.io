"use client";

import React, { useRef, useState } from "react";
import { DIM, Fig, GOLD, ICE, INK, MONO, Range, SIL, pathOf, r1, useAnim } from "./kit";

/* ── Fig. 1 · Flatland: a sphere passing through a plane ────────────────── */

const FR = 58;
const RECORD = Array.from({ length: 11 }, (_, i) => {
  const z = FR * (1 - (2 * i) / 10);
  return Math.sqrt(Math.max(0, FR * FR - z * z));
});

export function Flatland() {
  const sphere = useRef<SVGCircleElement | null>(null);
  const cut = useRef<SVGEllipseElement | null>(null);
  const seen = useRef<SVGCircleElement | null>(null);
  const dot = useRef<SVGCircleElement | null>(null);
  const read = useRef<SVGTextElement | null>(null);

  const draw = (t: number) => {
    const ph = (t % 9) / 9;
    const z = FR * 1.25 * (1 - 2 * ph);
    const r = Math.sqrt(Math.max(0, FR * FR - z * z));
    sphere.current?.setAttribute("cy", String(r1(158 - z)));
    cut.current?.setAttribute("rx", String(r1(r)));
    cut.current?.setAttribute("ry", String(r1(r * 0.28)));
    cut.current?.setAttribute("opacity", r > 0 ? "1" : "0");
    seen.current?.setAttribute("r", String(r1(r)));
    seen.current?.setAttribute("opacity", r > 0 ? "1" : "0");
    dot.current?.setAttribute("cx", String(r1(372 + ph * 232)));
    if (read.current)
      read.current.textContent = r === 0 ? (z > 0 ? "nothing yet" : "gone") : r < 14 ? (z > 0 ? "a point appears" : "shrinking to a point") : z > 0 ? "a circle grows" : "the circle shrinks";
  };
  const ref = useAnim<SVGSVGElement>(draw, 3.6);

  return (
    <Fig
      n={1}
      title="A sphere, seen by a flat creature"
      caption={
        <>
          Left: a sphere that never changes passes through a plane. Right: everything the creature on the plane ever sees, a point that
          appears, grows into a circle, shrinks and vanishes. Bottom right: its record of the event, a sequence of cross-sections.
        </>
      }
    >
      <svg ref={ref} viewBox="0 0 640 290" className="block h-auto w-full">
        <defs>
          <radialGradient id="fl-sph" cx="0.35" cy="0.3">
            <stop offset="0" stopColor="#F4F1EA" stopOpacity="0.9" />
            <stop offset="0.5" stopColor={SIL} stopOpacity="0.35" />
            <stop offset="1" stopColor={SIL} stopOpacity="0.05" />
          </radialGradient>
        </defs>
        <circle ref={sphere} cx="160" cy="60" r={FR} fill="url(#fl-sph)" stroke={SIL} strokeOpacity="0.3" />
        <path d="M30 186 L230 186 L290 130 L90 130 Z" fill="rgba(143,179,255,0.08)" stroke={ICE} strokeOpacity="0.35" />
        <ellipse ref={cut} cx="160" cy="158" rx="0" ry="0" fill="none" stroke={GOLD} strokeWidth="2.2" opacity="0" />
        <text x="30" y="280" fill={DIM} fontSize="10" letterSpacing="2" style={MONO}>
          OUR VIEW · 3-D
        </text>

        <rect x="372" y="22" width="232" height="168" rx="14" fill="rgba(143,179,255,0.05)" stroke={ICE} strokeOpacity="0.25" />
        <circle ref={seen} cx="488" cy="106" r="0" fill="rgba(227,176,98,0.12)" stroke={GOLD} strokeWidth="2" opacity="0" />
        <text ref={read} x="488" y="180" textAnchor="middle" fill={INK} fontSize="11" style={MONO}>
          a circle grows
        </text>
        <text x="488" y="212" textAnchor="middle" fill={DIM} fontSize="10" letterSpacing="2" style={MONO}>
          THE CREATURE&apos;S VIEW · 2-D
        </text>

        <line x1="372" x2="604" y1="252" y2="252" stroke="white" strokeOpacity="0.12" />
        {RECORD.map((r, i) => (
          <circle key={i} cx={r1(372 + (i / 10) * 232)} cy="252" r={r1(Math.max(1.2, r * 0.2))} fill="none" stroke={GOLD} strokeOpacity="0.7" />
        ))}
        <circle ref={dot} cx="372" cy="252" r="3" fill={SIL} />
        <text x="372" y="278" fill={DIM} fontSize="10" style={MONO}>
          its record →
        </text>
        <text x="604" y="278" textAnchor="end" fill={DIM} fontSize="10" style={MONO}>
          time, as it feels it
        </text>
      </svg>
    </Fig>
  );
}

/* ── Fig. 2 · rotation vs boost ─────────────────────────────────────────── */

const LC = { x: 160, y: 150, r: 92 };
const RC = { x: 476, y: 258, tau: 64 };
const HYP = pathOf(
  Array.from({ length: 121 }, (_, i) => {
    const phi = -2.3 + (4.6 * i) / 120;
    return [RC.x + RC.tau * Math.sinh(phi), RC.y - RC.tau * Math.cosh(phi)] as [number, number];
  }).filter(([x, y]) => x > 316 && x < 636 && y > 4),
);

export function SpaceVsSpacetime() {
  const [manual, setManual] = useState<number | null>(null);
  const pL = useRef<SVGCircleElement | null>(null);
  const lL = useRef<SVGLineElement | null>(null);
  const pR = useRef<SVGCircleElement | null>(null);
  const lR = useRef<SVGLineElement | null>(null);
  const rd = useRef<HTMLSpanElement | null>(null);

  const draw = (t: number) => {
    const v = manual ?? Math.sin(t * 0.45);
    const th = v * Math.PI;
    const phi = v * 2.1;
    const x1 = LC.x + LC.r * Math.sin(th);
    const y1 = LC.y - LC.r * Math.cos(th);
    pL.current?.setAttribute("cx", String(r1(x1)));
    pL.current?.setAttribute("cy", String(r1(y1)));
    lL.current?.setAttribute("x2", String(r1(x1)));
    lL.current?.setAttribute("y2", String(r1(y1)));
    const x2 = RC.x + RC.tau * Math.sinh(phi);
    const y2 = RC.y - RC.tau * Math.cosh(phi);
    pR.current?.setAttribute("cx", String(r1(x2)));
    pR.current?.setAttribute("cy", String(r1(y2)));
    lR.current?.setAttribute("x2", String(r1(x2)));
    lR.current?.setAttribute("y2", String(r1(y2)));
    if (rd.current) {
      const deg = Math.round((th * 180) / Math.PI);
      rd.current.textContent = `θ = ${deg}° · v = ${Math.tanh(phi).toFixed(3)} c`;
    }
  };
  const ref = useAnim<SVGSVGElement>(draw, 1.4);

  return (
    <Fig
      n={2}
      title="Rotations trace circles, boosts trace hyperbolas"
      caption={
        <>
          Turn the same dial on both sides. In space the arrow can swing all the way round, north into east into south. In spacetime
          (c = 1) the tip slides along the hyperbola −t² + x² = −τ²: it leans closer and closer to the light line, its speed v = tanh φ
          creeps towards c but never reaches it, and it never drops below t = τ.
        </>
      }
      note="Exact geometry"
    >
      <svg ref={ref} viewBox="0 0 640 300" className="block h-auto w-full">
        <line x1={LC.x - 128} x2={LC.x + 128} y1={LC.y} y2={LC.y} stroke="white" strokeOpacity="0.2" />
        <line x1={LC.x} x2={LC.x} y1={LC.y + 120} y2={LC.y - 128} stroke="white" strokeOpacity="0.2" />
        <text x={LC.x + 132} y={LC.y + 4} fill={DIM} fontSize="12" fontStyle="italic">x</text>
        <text x={LC.x + 6} y={LC.y - 120} fill={DIM} fontSize="12" fontStyle="italic">y</text>
        <circle cx={LC.x} cy={LC.y} r={LC.r} fill="none" stroke={GOLD} strokeWidth="2" />
        <line ref={lL} x1={LC.x} y1={LC.y} x2={LC.x} y2={LC.y - LC.r} stroke={SIL} strokeWidth="1.6" />
        <circle ref={pL} cx={LC.x} cy={LC.y - LC.r} r="6" fill={GOLD} />
        <text x={LC.x} y="284" textAnchor="middle" fill={INK} fontSize="11" style={MONO}>
          space: x² + y² = r²
        </text>
        <text x={LC.x} y="298" textAnchor="middle" fill={DIM} fontSize="10" style={MONO}>
          every direction reachable
        </text>

        <line x1="320" x2="632" y1={RC.y} y2={RC.y} stroke="white" strokeOpacity="0.2" />
        <line x1={RC.x} x2={RC.x} y1={RC.y + 8} y2="6" stroke="white" strokeOpacity="0.2" />
        <text x="626" y={RC.y - 6} fill={DIM} fontSize="12" fontStyle="italic">x</text>
        <text x={RC.x + 6} y="16" fill={DIM} fontSize="12" fontStyle="italic">t</text>
        <line x1={RC.x} y1={RC.y} x2={RC.x + 240} y2={RC.y - 240} stroke={ICE} strokeOpacity="0.55" strokeDasharray="5 5" />
        <line x1={RC.x} y1={RC.y} x2={RC.x - 240} y2={RC.y - 240} stroke={ICE} strokeOpacity="0.55" strokeDasharray="5 5" />
        <text x={RC.x + 124} y={RC.y - 104} fill={ICE} fontSize="11" style={MONO}>
          light
        </text>
        <path d={HYP} fill="none" stroke={GOLD} strokeWidth="2" />
        <line x1={RC.x - 12} x2={RC.x + 12} y1={RC.y - RC.tau} y2={RC.y - RC.tau} stroke={SIL} strokeOpacity="0.4" />
        <text x={RC.x - 16} y={RC.y - RC.tau + 4} textAnchor="end" fill={DIM} fontSize="11" fontStyle="italic">
          τ
        </text>
        <line ref={lR} x1={RC.x} y1={RC.y} x2={RC.x} y2={RC.y - RC.tau} stroke={SIL} strokeWidth="1.6" />
        <circle ref={pR} cx={RC.x} cy={RC.y - RC.tau} r="6" fill={GOLD} />
        <text x={RC.x} y="284" textAnchor="middle" fill={INK} fontSize="11" style={MONO}>
          spacetime: −t² + x² = −τ²
        </text>
        <text x={RC.x} y="298" textAnchor="middle" fill={DIM} fontSize="10" style={MONO}>
          the time axis never flips
        </text>
      </svg>
      <Range
        label="Turn the dial"
        value={manual ?? 0}
        min={-1}
        max={1}
        step={0.005}
        onChange={(v) => setManual(v)}
        readout={<span ref={rd}>θ = 0° · v = 0.000 c</span>}
      />
    </Fig>
  );
}

/* ── Fig. 3 · the imaginary-time circle ─────────────────────────────────── */

const HBAR_KB = 7.6382e-12; // ħ / k_B in kelvin-seconds
const SUP: Record<string, string> = { "-": "⁻", "0": "⁰", "1": "¹", "2": "²", "3": "³", "4": "⁴", "5": "⁵", "6": "⁶", "7": "⁷", "8": "⁸", "9": "⁹" };
function sci(v: number) {
  const [m, e] = v.toExponential(1).split("e");
  return `${m} × 10${String(Number(e)).split("").map((c) => SUP[c] ?? c).join("")}`;
}
function fmtT(T: number) {
  if (T >= 1000) return `${Math.round(T).toLocaleString("en-US")} K`;
  if (T >= 10) return `${Math.round(T)} K`;
  if (T >= 1) return `${T.toFixed(1)} K`;
  return `${T.toFixed(3)} K`;
}

export function TimeCircle() {
  const [logT, setLogT] = useState(2.5);
  const T = 10 ** logT;
  const R = 26 * (1e4 / T) ** 0.42;
  const top = 70;
  const cy = top + R;
  const dot = useRef<SVGCircleElement | null>(null);

  const draw = (t: number) => {
    const a = ((t * 70) / R) % (Math.PI * 2);
    dot.current?.setAttribute("cx", String(r1(320 + R * Math.sin(a))));
    dot.current?.setAttribute("cy", String(r1(cy - R * Math.cos(a))));
  };
  const ref = useAnim<SVGSVGElement>(draw, 0.5);
  const beta = HBAR_KB / T;

  return (
    <Fig
      n={3}
      title="Hot systems live on small time-circles"
      caption={
        <>
          In imaginary time a system at temperature T is periodic, with period β = ħ / k<sub>B</sub>T. Slide towards absolute zero and the
          circle grows until the part you can see is indistinguishable from a straight line. The circle size is drawn on a compressed
          scale; β is the real value.
        </>
      }
      note="Exact period · scaled drawing"
    >
      <svg ref={ref} viewBox="0 0 640 240" className="block h-auto w-full overflow-hidden">
        <clipPath id="tc-clip">
          <rect x="0" y="0" width="640" height="240" />
        </clipPath>
        <g clipPath="url(#tc-clip)">
          <circle cx="320" cy={r1(cy)} r={r1(R)} fill="rgba(227,176,98,0.05)" stroke={GOLD} strokeWidth="2.2" />
          <circle ref={dot} cx="320" cy={top} r="5.5" fill={SIL} />
        </g>
        <text x="24" y="30" fill={INK} fontSize="12" style={MONO}>
          T = {fmtT(T)}
        </text>
        <text x="616" y="30" textAnchor="end" fill={GOLD} fontSize="12" style={MONO}>
          β = ħ / k<tspan baselineShift="sub" fontSize="9">B</tspan>T = {sci(beta)} s
        </text>
        <text x="24" y="50" fill={DIM} fontSize="10.5" style={MONO}>
          {logT < -0.6 ? "near absolute zero: the circle opens into a line" : logT > 3 ? "hot: a small circle, τ wraps quickly" : "τ runs round the circle and returns after β"}
        </text>
      </svg>
      <Range
        label="Temperature"
        value={logT}
        min={-1.5}
        max={4}
        step={0.01}
        onChange={setLogT}
        readout={fmtT(T)}
      />
    </Fig>
  );
}

/* ── Fig. 4 · a flat torus: straight lines that come home ───────────────── */

const SQ = { x: 270, y: 92, s: 100 };

export function FlatTorus() {
  const [tilt, setTilt] = useState(false);
  const seg = useRef<SVGPathElement | null>(null);
  const dot = useRef<SVGCircleElement | null>(null);
  const ghost = useRef<SVGCircleElement | null>(null);
  const rd = useRef<SVGTextElement | null>(null);
  const dir = tilt ? [2 / Math.sqrt(5), 1 / Math.sqrt(5)] : [1, 0];
  const close = tilt ? Math.sqrt(5) : 1;
  const y0 = 0.5;

  const draw = (t: number) => {
    const s = (t * 0.22) % close;
    const ux = (0.08 + dir[0] * s) % 1;
    const uy = (y0 + dir[1] * s) % 1;
    dot.current?.setAttribute("cx", String(r1(SQ.x + ux * SQ.s)));
    dot.current?.setAttribute("cy", String(r1(SQ.y + SQ.s - uy * SQ.s)));
    const gx = SQ.x - SQ.s + (0.08 + dir[0] * s) * SQ.s;
    const gy = SQ.y + SQ.s - (y0 + dir[1] * s - 0) * SQ.s;
    ghost.current?.setAttribute("cx", String(r1(gx)));
    ghost.current?.setAttribute("cy", String(r1(gy)));
    const pts: string[] = [];
    const steps = 160;
    for (let i = 0; i < steps; i++) {
      const a = (s * i) / steps;
      const b = (s * (i + 1)) / steps;
      const ax = (0.08 + dir[0] * a) % 1, ay = (y0 + dir[1] * a) % 1;
      const bx = (0.08 + dir[0] * b) % 1, by = (y0 + dir[1] * b) % 1;
      if (Math.abs(bx - ax) > 0.5 || Math.abs(by - ay) > 0.5) continue;
      pts.push(`M${r1(SQ.x + ax * SQ.s)} ${r1(SQ.y + SQ.s - ay * SQ.s)}L${r1(SQ.x + bx * SQ.s)} ${r1(SQ.y + SQ.s - by * SQ.s)}`);
    }
    seg.current?.setAttribute("d", pts.join(""));
    if (rd.current) rd.current.textContent = `travelled s = ${(s).toFixed(2)} L`;
  };
  const ref = useAnim<SVGSVGElement>(draw, 0.4);

  const coverLine = (() => {
    const x0 = SQ.x - SQ.s + 0.08 * SQ.s;
    const ya = SQ.y + SQ.s - y0 * SQ.s;
    const len = 3.2 * SQ.s;
    return `M${r1(x0)} ${r1(ya)}L${r1(x0 + dir[0] * len)} ${r1(ya - dir[1] * len)}`;
  })();

  return (
    <Fig
      n={4}
      title="Flat, finite, no edge"
      caption={
        <>
          A two-dimensional slice of the flat three-torus. The square is the whole universe: leave through the right edge and you come
          back through the left, top to bottom likewise. The faint squares are copies of the same square, so a straight line in them
          (dashed) is the same path as the gold track. Along an axis it closes after s = L; tilted 2:1 it closes after s = √5 L.
        </>
      }
    >
      <div className="mb-3 flex gap-2">
        {[
          ["Along an axis", false],
          ["Tilted 2 : 1", true],
        ].map(([label, v]) => (
          <button
            key={String(label)}
            type="button"
            onClick={() => setTilt(v as boolean)}
            className="rounded-full px-3.5 py-1.5 text-[10.5px] tracking-[0.16em] uppercase transition"
            style={{
              ...MONO,
              background: tilt === v ? "linear-gradient(110deg,#9C7633,#E3B062 40%,#FFF1CF 55%,#E3B062 75%)" : "rgba(255,255,255,0.04)",
              color: tilt === v ? "#140F06" : INK,
              border: "1px solid rgba(255,255,255,0.08)",
            }}
          >
            {String(label)}
          </button>
        ))}
      </div>
      <svg ref={ref} viewBox="0 0 640 300" className="block h-auto w-full">
        {[-1, 0, 1].map((i) =>
          [-1, 0, 1].map((j) =>
            i === 0 && j === 0 ? null : (
              <rect key={`${i}${j}`} x={SQ.x + i * SQ.s} y={SQ.y + j * SQ.s} width={SQ.s} height={SQ.s} fill="none" stroke="white" strokeOpacity="0.07" />
            ),
          ),
        )}
        <path d={coverLine} stroke={SIL} strokeOpacity="0.35" strokeDasharray="4 5" />
        <circle ref={ghost} r="3" fill={SIL} opacity="0.5" />
        <rect x={SQ.x} y={SQ.y} width={SQ.s} height={SQ.s} fill="rgba(227,176,98,0.06)" stroke={GOLD} strokeOpacity="0.8" />
        {/* edge identifications */}
        <path d={`M${SQ.x + 44} ${SQ.y - 4}l8 4l-8 4 M${SQ.x + 44} ${SQ.y + SQ.s - 4}l8 4l-8 4`} fill="none" stroke={GOLD} />
        <path
          d={`M${SQ.x - 4} ${SQ.y + 56}l4 -8l4 8 M${SQ.x - 4} ${SQ.y + 62}l4 -8l4 8 M${SQ.x + SQ.s - 4} ${SQ.y + 56}l4 -8l4 8 M${SQ.x + SQ.s - 4} ${SQ.y + 62}l4 -8l4 8`}
          fill="none"
          stroke={GOLD}
        />
        <path ref={seg} d="" fill="none" stroke={GOLD} strokeWidth="2.4" strokeLinecap="round" />
        <circle ref={dot} r="5" fill="#FFF1CF" />
        <text x="24" y="40" fill={INK} fontSize="11" style={MONO}>curvature: 0 everywhere</text>
        <text x="24" y="58" fill={INK} fontSize="11" style={MONO}>edge: none</text>
        <text x="24" y="76" fill={INK} fontSize="11" style={MONO}>centre: none</text>
        <text x="24" y="94" fill={GOLD} fontSize="11" style={MONO}>area: L² (finite)</text>
        <text ref={rd} x="616" y="40" textAnchor="end" fill={SIL} fontSize="11" style={MONO}>
          travelled s = 0.00 L
        </text>
        <text x="616" y="58" textAnchor="end" fill={DIM} fontSize="11" style={MONO}>
          closes at s = {tilt ? "√5 L" : "L"}
        </text>
      </svg>
    </Fig>
  );
}

/* ── Fig. 5 · the infinity sign is a shadow ─────────────────────────────── */

const FLOOR = -1.75;
function proj(x: number, y: number, z: number, az: number) {
  const e = 0.42;
  const sx = x * Math.cos(az) - y * Math.sin(az);
  const d = x * Math.sin(az) + y * Math.cos(az);
  return [320 + 118 * sx, 128 - 82 * (z * Math.cos(e) + d * Math.sin(e))] as [number, number];
}
const gam = (t: number) => [Math.cos(t), Math.sin(t) * Math.cos(t), Math.sin(t)] as const;

export function ShadowLoop() {
  const curve = useRef<SVGPathElement | null>(null);
  const shadow = useRef<SVGPathElement | null>(null);
  const floor = useRef<SVGPathElement | null>(null);
  const drops = useRef<SVGPathElement | null>(null);
  const pts = useRef<(SVGGElement | null)[]>([]);

  const draw = (t: number) => {
    const az = 0.5 + Math.sin(t * 0.32) * 0.75;
    const c: [number, number][] = [];
    const s: [number, number][] = [];
    for (let i = 0; i <= 200; i++) {
      const [x, y, z] = gam((i / 200) * Math.PI * 2);
      c.push(proj(x, y, z, az));
      s.push(proj(x, y, FLOOR, az));
    }
    curve.current?.setAttribute("d", pathOf(c, true));
    shadow.current?.setAttribute("d", pathOf(s, true));
    floor.current?.setAttribute(
      "d",
      pathOf(
        [
          proj(-1.5, -1.1, FLOOR, az),
          proj(1.5, -1.1, FLOOR, az),
          proj(1.5, 1.1, FLOOR, az),
          proj(-1.5, 1.1, FLOOR, az),
        ],
        true,
      ),
    );
    const top = proj(0, 0, 1, az);
    const bot = proj(0, 0, -1, az);
    const fl = proj(0, 0, FLOOR, az);
    drops.current?.setAttribute("d", `M${r1(top[0])} ${r1(top[1])}L${r1(fl[0])} ${r1(fl[1])}`);
    [top, bot, fl].forEach((p, i) => pts.current[i]?.setAttribute("transform", `translate(${r1(p[0])} ${r1(p[1])})`));
  };
  const ref = useAnim<SVGSVGElement>(draw, 0);

  return (
    <Fig
      n={5}
      title="The ∞ is a shadow of a loop"
      caption={
        <>
          The gold curve is γ(t) = (cos t, sin t cos t, sin t), a single closed loop that never touches itself. Its shadow on the floor
          (silver) is a figure-eight. The shadow crosses itself at one point, but above that point the loop passes twice, at heights +1
          and −1.
        </>
      }
      note="Exact curve"
    >
      <svg ref={ref} viewBox="0 0 640 300" className="block h-auto w-full">
        <path ref={floor} d="" fill="rgba(143,179,255,0.05)" stroke={ICE} strokeOpacity="0.25" />
        <path ref={shadow} d="" fill="none" stroke={SIL} strokeOpacity="0.75" strokeWidth="2" />
        <path ref={drops} d="" stroke={SIL} strokeOpacity="0.4" strokeDasharray="3 4" />
        <path ref={curve} d="" fill="none" stroke={GOLD} strokeWidth="2.4" />
        <g ref={(el) => { pts.current[0] = el; }}>
          <circle r="4.5" fill="#FFF1CF" />
          <text x="10" y="-6" fill={GOLD} fontSize="11" style={MONO}>height +1</text>
        </g>
        <g ref={(el) => { pts.current[1] = el; }}>
          <circle r="4.5" fill="#FFF1CF" />
          <text x="10" y="14" fill={GOLD} fontSize="11" style={MONO}>height −1</text>
        </g>
        <g ref={(el) => { pts.current[2] = el; }}>
          <circle r="4" fill={SIL} />
          <text x="12" y="18" fill={SIL} fontSize="11" style={MONO}>the crossing lives only here</text>
        </g>
      </svg>
    </Fig>
  );
}

/* ── Ledger: what is established, contested, conjectured ────────────────── */

const LEDGER = [
  { k: "Established", c: GOLD, items: ["Minkowski's geometry", "the minus sign", "imaginary-time periodicity", "flat tori", "Krikalev's clock"] },
  { k: "Contested", c: SIL, items: ["the block universe"] },
  { k: "Conjecture", c: ICE, items: ["the Shunya Torus, T³ × S¹"] },
];
const FAILS = [
  "matched circles that close space but not time",
  "a measurable curvature",
  "cosmic rotation",
  "a proof that chronology protection forbids closed timelike curves",
];

export function Ledger() {
  return (
    <div className="not-prose my-10 grid gap-3 sm:-mx-10 sm:grid-cols-3">
      {LEDGER.map((col) => (
        <div key={col.k} className="rounded-[22px] border border-white/8 bg-white/[0.025] p-5">
          <p className="flex items-center gap-2 text-[10.5px] tracking-[0.22em] uppercase" style={{ ...MONO, color: col.c }}>
            <span className="h-1.5 w-1.5 rounded-full" style={{ background: col.c, boxShadow: `0 0 8px ${col.c}` }} />
            {col.k}
          </p>
          <ul className="mt-3 space-y-1.5 text-[14.5px] leading-snug text-[#D9D4C8]">
            {col.items.map((i) => (
              <li key={i}>{i}</li>
            ))}
          </ul>
        </div>
      ))}
      <div className="rounded-[22px] border border-white/8 bg-white/[0.025] p-5 sm:col-span-3">
        <p className="text-[10.5px] tracking-[0.22em] text-[#8A9099] uppercase" style={MONO}>
          The conjecture fails if we find
        </p>
        <ul className="mt-3 grid gap-x-6 gap-y-1.5 text-[14.5px] leading-snug text-[#D9D4C8] sm:grid-cols-2">
          {FAILS.map((f) => (
            <li key={f} className="flex gap-2">
              <span style={{ color: GOLD }}>×</span>
              {f}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}
