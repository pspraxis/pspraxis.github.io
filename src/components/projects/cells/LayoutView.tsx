"use client";

import React, { useMemo, useState } from "react";
import { motion } from "framer-motion";
import { CARD, CardHead, GOLD, ICE, MONO, Tag } from "../sajag/kit";
import { COMPOSITES, LEAF, NWELL_Y, RAIL, evalComposite, type Bit, type Composite } from "./data";
import { buildLayout, type Layer, type Shape } from "./geom";

/*
 * 04 · Layout. The eight static CMOS layouts, redrawn from the library's own
 * layout plans (approximate pcell geometry from its Python mirror, the same
 * pictures as cells/cmos/<cell>/<cell>_layout.png). Leaves abut at one
 * height so rails and N-well join; each net between leaves rides its own
 * Metal3 track. Flip the inputs to see logic levels on every net.
 */

const LAYERS: { k: Layer; label: string; color: string }[] = [
  { k: "nwell", label: "N-well", color: "#9b86ff" },
  { k: "diff", label: "Active", color: "#57c3a0" },
  { k: "poly", label: "Poly", color: "#6fd67f" },
  { k: "m1", label: "Metal1", color: "#8FB3FF" },
  { k: "m2", label: "Metal2", color: "#E8A86C" },
  { k: "m3", label: "Metal3", color: "#C9A2FF" },
];
const COL = Object.fromEntries(LAYERS.map((l) => [l.k, l.color])) as Record<Layer, string>;

const S = 100; // px per µm
const PAD = 34;

/** Value of every net, including the series nodes inside nand2 / nor2. */
function netValues(c: Composite, inp: Record<string, Bit>, q: Bit) {
  const v: Record<string, Bit | "z"> = evalComposite(c, inp, q);
  for (const p of c.cells) {
    const g = (k: string) => v[p.map[k]] as Bit;
    if (p.leaf === "nand2") v[`${p.inst}.n1`] = g("b") ? 0 : g("a") ? g("y") : "z";
    if (p.leaf === "nor2") v[`${p.inst}.p1`] = !g("a") ? 1 : !g("b") ? g("y") : "z";
  }
  return v;
}

/** Is a transistor conducting? (nMOS on when its gate is 1, pMOS when 0) */
function mosOn(c: Composite, v: Record<string, Bit | "z">, id: string) {
  const [inst, name] = id.split(".");
  const p = c.cells.find((x) => x.inst === inst);
  if (!p) return false;
  const m = LEAF[p.leaf].mos.find((x) => x.name === name);
  if (!m) return false;
  const gv = v[p.map[m.gate]];
  return m.type === "n" ? gv === 1 : gv === 0;
}

export function LayoutView() {
  const [id, setId] = useState("dlatch");
  const c = COMPOSITES.find((x) => x.id === id)!;
  const geo = useMemo(() => buildLayout(c), [c]);
  const offs = c.cells.map((_, i) => c.cells.slice(0, i).reduce((sum, p) => sum + LEAF[p.leaf].w, 0));
  const [inp, setInp] = useState<Record<string, Bit>>({ a: 1, b: 0, d: 1, clk: 1 });
  const [q, setQ] = useState<Bit>(1);
  const [hidden, setHidden] = useState<Set<Layer>>(new Set());
  const [live, setLive] = useState(false);
  const [hover, setHover] = useState<string | null>(null);
  const [run, setRun] = useState(0);

  const ins: Record<string, Bit> = Object.fromEntries(c.inputs.map((i) => [i, inp[i] ?? 0]));
  const v = netValues(c, ins, q);

  const flip = (i: string) => {
    const next = { ...inp, [i]: inp[i] ? 0 : 1 } as Record<string, Bit>;
    setInp(next);
    if (c.id === "dlatch" && next.clk) setQ(next.d ?? 0);
  };

  const X = (x: number) => PAD + x * S;
  const Y = (y: number) => PAD + (2.4 - y) * S;
  const VW = geo.W * S + PAD * 2;
  const VH = 2.62 * S + PAD * 2;

  const shown = (l: string) => {
    if (l === "pdiff" || l === "ndiff" || l === "tap") return !hidden.has("diff");
    if (l === "via") return !hidden.has("m2");
    return !hidden.has(l as Layer);
  };

  // logic view: nets at 1 turn gold, nets at 0 keep their layer colour but fade
  const netColor = (net: string | undefined, base: string) => (live && net && v[net] === 1 ? GOLD : base);
  const dim = (net?: string) => (hover && net !== hover ? 0.18 : 1) * (live && net && v[net] === 0 ? 0.4 : 1);

  const groupAnim = (g: number) => ({
    initial: { opacity: 0, y: g < geo.groups - 1 ? -40 : 0 },
    animate: { opacity: 1, y: 0 },
    transition: { delay: 0.15 + g * 0.32, duration: 0.55, ease: [0.2, 0.7, 0.2, 1] as const },
  });

  const draw = (s: Shape, i: number) => {
    if (!shown(s.layer)) return null;
    if (s.t === "path") {
      const col = netColor(s.net, COL[s.layer]);
      const d = s.pts.map(([x, y], k) => `${k ? "L" : "M"}${X(x)},${Y(y)}`).join(" ");
      return (
        <motion.path
          key={`${run}-${i}`}
          d={d}
          fill="none"
          stroke={col}
          strokeWidth={s.w * S}
          strokeLinecap="square"
          strokeLinejoin="miter"
          initial={{ pathLength: s.group === geo.groups - 1 ? 0 : 1 }}
          animate={{ pathLength: 1 }}
          transition={{ delay: 0.15 + s.group * 0.32, duration: 0.6 }}
          style={{ opacity: (s.layer === "m1" ? 0.75 : 0.85) * dim(s.net) }}
          onMouseEnter={() => setHover(s.net)}
          onMouseLeave={() => setHover(null)}
        />
      );
    }
    let fill = "#888";
    let op = 0.8;
    let stroke: string | undefined;
    if (s.layer === "pdiff" || s.layer === "ndiff") {
      const on = mosOn(c, v, s.net!);
      fill = s.layer === "pdiff" ? "#d6a35e" : COL.diff;
      op = live ? (on ? 0.85 : 0.25) : 0.6;
      stroke = live && on ? fill : undefined;
    } else if (s.layer === "tap") {
      fill = "#6b7180";
      op = 0.55;
    } else if (s.layer === "via") {
      fill = netColor(s.net, "#b0705a");
      op = 0.95;
    } else {
      fill = netColor(s.net, COL[s.layer as Layer]);
      op = s.layer === "poly" ? 0.9 : 0.7;
    }
    const net = s.layer === "pdiff" || s.layer === "ndiff" ? undefined : s.net;
    return (
      <rect
        key={i}
        x={X(Math.min(s.x1, s.x2))}
        y={Y(Math.max(s.y1, s.y2))}
        width={Math.abs(s.x2 - s.x1) * S}
        height={Math.abs(s.y2 - s.y1) * S}
        fill={fill}
        stroke={stroke}
        strokeWidth={stroke ? 1.2 : 0}
        style={{ opacity: op * dim(net) }}
        onMouseEnter={() => net && setHover(net)}
        onMouseLeave={() => setHover(null)}
      />
    );
  };

  const order: Shape["layer"][] = ["tap", "ndiff", "pdiff", "poly", "m1", "m2", "via", "m3"];

  return (
    <div className={CARD}>
      <CardHead n="05" kicker="Static CMOS · layout" title="Cells that snap together like standard cells">
        <button
          type="button"
          onClick={() => setRun((r) => r + 1)}
          className="rounded-full bg-bone px-5 py-2 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-void"
        >
          Run layout script
        </button>
      </CardHead>
      <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-sand">
        Every CMOS leaf has nMOS 240 nm and pMOS 480 nm, so every leaf is the same 2.6 µm tall with its VDD and VSS rails in the same place. A composite cell drops
        its leaves side by side, the rails and N-well join into one strip, and each net between leaves gets its own Metal3 track, reached through Metal2. That is
        how xor2, xnor2 and the D latch are made from four leaves.
      </p>

      <div className="mt-6 flex flex-wrap items-center gap-2">
        {COMPOSITES.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => {
              setId(x.id);
              setRun((r) => r + 1);
              setHover(null);
            }}
            className={`rounded-full border px-3.5 py-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.14em] transition-colors ${
              x.id === id ? "border-gold/60 bg-gold/10 text-gold" : "border-white/10 text-sand hover:border-white/25 hover:text-bone"
            }`}
          >
            {x.id}
          </button>
        ))}
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-x-6 gap-y-3">
        <div className="flex flex-wrap items-center gap-2">
          {c.inputs.map((i) => (
            <button key={i} type="button" onClick={() => flip(i)} className="flex items-center gap-2 rounded-xl border border-white/10 px-3 py-1.5 hover:border-white/25" style={MONO}>
              <span className="text-[12px] text-sand">{i}</span>
              <span className="text-[12px]" style={{ color: ins[i] ? GOLD : "#8a8f9a" }}>
                {ins[i]}
              </span>
            </button>
          ))}
          <span className="ml-1 text-[12px] text-dust" style={MONO}>
            →{" "}
            {c.outputs.map((o) => (
              <span key={o} className="ml-1">
                {o} <span style={{ color: v[o] ? GOLD : ICE }}>{v[o]}</span>
              </span>
            ))}
          </span>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {LAYERS.map((l) => {
            const off = hidden.has(l.k);
            return (
              <button
                key={l.k}
                type="button"
                onClick={() =>
                  setHidden((h) => {
                    const n = new Set(h);
                    if (n.has(l.k)) n.delete(l.k);
                    else n.add(l.k);
                    return n;
                  })
                }
                className="flex items-center gap-1.5 rounded-full border border-white/10 px-2.5 py-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em]"
                style={{ opacity: off ? 0.4 : 1, color: "#cfd3dc" }}
              >
                <span className="h-2 w-2 rounded-sm" style={{ background: l.color }} />
                {l.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => setLive((x) => !x)}
            className={`rounded-full border px-2.5 py-1 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] ${live ? "border-gold/50 text-gold" : "border-white/10 text-sand"}`}
          >
            logic levels {live ? "on" : "off"}
          </button>
        </div>
      </div>

      <div className="mt-5 overflow-x-auto rounded-[20px] border border-white/[0.08] bg-[#05060a] p-2">
        <svg key={`${id}-${run}`} viewBox={`0 0 ${VW} ${VH}`} style={{ width: Math.max(VW, 420), maxWidth: geo.W > 4 ? undefined : "100%", height: "auto" }} className="mx-auto block" role="img" aria-label={`${c.title} layout`}>
          {/* PR boundaries + N-well */}
          {!hidden.has("nwell") && <rect x={X(0)} y={Y(2.4)} width={geo.W * S} height={(2.4 - NWELL_Y) * S} fill="#9b86ff" opacity={0.07} stroke="#9b86ff" strokeOpacity={0.35} strokeWidth={1} />}
          <rect x={X(0)} y={Y(2.4)} width={geo.W * S} height={2.62 * S} fill="none" stroke={ICE} strokeOpacity={0.45} strokeWidth={1} />
          {c.cells.slice(1).map((p, i) => (
            <line key={p.inst} x1={X(offs[i + 1])} y1={Y(2.4)} x2={X(offs[i + 1])} y2={Y(-0.22)} stroke={ICE} strokeOpacity={0.18} strokeDasharray="3 4" />
          ))}
          {/* rails */}
          {!hidden.has("m1") &&
            (["vdd", "vss"] as const).map((r) => (
              <rect
                key={r}
                x={X(0)}
                y={Y(RAIL[r][1])}
                width={geo.W * S}
                height={(RAIL[r][1] - RAIL[r][0]) * S}
                fill={netColor(r, COL.m1)}
                style={{ opacity: 0.75 * dim(r) }}
                onMouseEnter={() => setHover(r)}
                onMouseLeave={() => setHover(null)}
              />
            ))}
          {Array.from({ length: geo.groups }, (_, g) => (
            <motion.g key={`${run}-${g}`} {...groupAnim(g)}>
              {order.flatMap((layer) => geo.shapes.map((s, i) => (s.group === g && s.layer === layer ? draw(s, i) : null)))}
            </motion.g>
          ))}
          {/* labels */}
          <text x={X(0) + 4} y={Y(2.4) - 8} fill="#8a8f9a" fontSize={11} style={MONO}>
            VDD
          </text>
          <text x={X(0) + 4} y={Y(-0.22) + 16} fill="#8a8f9a" fontSize={11} style={MONO}>
            VSS
          </text>
          {geo.pins.map((p) => (
            <text
              key={`${p.name}-${p.side}`}
              x={X(p.x) + (p.side === "l" ? -6 : p.side === "r" ? 6 : 10)}
              y={Y(p.y) + 4}
              textAnchor={p.side === "l" ? "end" : "start"}
              fill={live ? (v[p.name] ? GOLD : ICE) : "#F4F3EF"}
              fontSize={12}
              fontWeight={600}
              style={MONO}
            >
              {p.name.toUpperCase()}
            </text>
          ))}
          {c.cells.length > 1 &&
            c.cells.map((p, i) => (
              <text key={p.inst} x={X(offs[i] + LEAF[p.leaf].w / 2)} y={Y(-0.22) + 16} textAnchor="middle" fill="#5d6370" fontSize={10} style={MONO}>
                {p.inst} · {p.leaf}
              </text>
            ))}
        </svg>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-4">
        <Fact k="Library" v={c.lib} />
        <Fact k="Size" v={`${c.size} µm`} />
        <Fact k="Built from" v={c.cells.length > 1 ? `${c.cells.length} leaves: ${[...new Set(c.cells.map((p) => p.leaf))].join(" + ")}` : "transistors"} />
        <Fact k="Hover" v={hover ? `net ${hover}${live && v[hover] !== undefined ? ` = ${v[hover]}` : ""}` : "any shape for its net"} />
      </div>
      <div className="mt-4 flex flex-wrap items-center gap-3">
        <Tag>approximate pcell geometry</Tag>
        <p className="max-w-3xl text-[12px] text-dust">
          Redrawn from the library&apos;s layout plans (its Python mirror), not a Virtuoso screenshot. In Virtuoso the script places the real gpdk045 pcells, reads
          their terminal boxes and rules from the techfile, and routes to them. Lit transistors are the ones conducting for these inputs.
        </p>
      </div>
    </div>
  );
}

function Fact({ k, v }: { k: string; v: string }) {
  return (
    <div className="rounded-2xl border border-white/[0.07] bg-white/[0.02] px-4 py-3">
      <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.2em] text-dust">{k}</p>
      <p className="mt-1 text-[13px] text-bone" style={MONO}>
        {v}
      </p>
    </div>
  );
}
