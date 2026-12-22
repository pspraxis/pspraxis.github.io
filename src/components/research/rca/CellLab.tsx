"use client";

import React, { useState } from "react";
import { exactCell, cell } from "./model";
import { Panel } from "./kit";
import { GOLD, MONO, goldText, silverText, softPill } from "../optimus/theme";

const ON = "#FFD98F";
const OFF = "#3A3E45";

type GateKind = "and" | "or" | "xor";

/** A gate symbol, output on the right at (x + 56, y). */
function Gate({ kind, x, y, out, label }: { kind: GateKind; x: number; y: number; out: number; label?: string }) {
  const stroke = out ? ON : "#8E949D";
  const fill = out ? "rgba(227,176,98,0.14)" : "rgba(255,255,255,0.02)";
  const h = 22;
  let d: string;
  if (kind === "and") d = `M${x},${y - h} L${x + 26},${y - h} A${h},${h} 0 0 1 ${x + 26},${y + h} L${x},${y + h} Z`;
  else d = `M${x - 4},${y - h} Q${x + 30},${y - h} ${x + 52},${y} Q${x + 30},${y + h} ${x - 4},${y + h} Q${x + 10},${y} ${x - 4},${y - h} Z`;
  return (
    <g>
      {kind === "xor" && <path d={`M${x - 12},${y - h} Q${x + 2},${y} ${x - 12},${y + h}`} fill="none" stroke={stroke} strokeWidth={1.4} />}
      <path d={d} fill={fill} stroke={stroke} strokeWidth={1.4} style={{ filter: out ? "drop-shadow(0 0 6px rgba(227,176,98,0.6))" : "none", transition: "all .25s" }} />
      {label && (
        <text x={x + 18} y={y + 4} fontSize={10} textAnchor="middle" fill={out ? "#F1D6A6" : "#6C727B"} style={MONO}>
          {label}
        </text>
      )}
    </g>
  );
}

function Wire({ d, v, dashed }: { d: string; v: number; dashed?: boolean }) {
  return (
    <path
      d={d}
      fill="none"
      stroke={v ? ON : OFF}
      strokeWidth={v ? 2 : 1.4}
      strokeDasharray={dashed ? "4 4" : undefined}
      style={{ transition: "stroke .25s", filter: v ? "drop-shadow(0 0 4px rgba(255,217,143,0.7))" : "none" }}
    />
  );
}

function Dot({ x, y, v }: { x: number; y: number; v: number }) {
  return <circle cx={x} cy={y} r={3} fill={v ? ON : "#555A62"} />;
}

/** Rails: A at x=40, B at x=62, Cin at x=84, running down from y=30. */
function Rails({ a, b, c, bottom, cinUsedBelow }: { a: number; b: number; c: number; bottom: number; cinUsedBelow: number }) {
  return (
    <g>
      {[
        ["A", 40, a, bottom],
        ["B", 62, b, bottom],
        ["Cin", 84, c, cinUsedBelow],
      ].map(([n, x, v, yb]) => (
        <g key={n as string}>
          <text x={x as number} y={18} fontSize={11} textAnchor="middle" fill={v ? ON : "#8E949D"} style={MONO}>
            {n as string}
          </text>
          <Wire d={`M${x},26 L${x},${yb}`} v={v as number} />
        </g>
      ))}
    </g>
  );
}

function ExactSchematic({ a, b, c }: { a: number; b: number; c: number }) {
  const [s, co] = exactCell(a, b, c);
  const ab = a & b;
  const ac = a & c;
  const bc = b & c;
  return (
    <svg viewBox="0 0 400 330" className="h-auto w-full">
      <Rails a={a} b={b} c={c} bottom={280} cinUsedBelow={280} />
      {/* XOR3 → S */}
      <Wire d="M40,60 L188,60" v={a} />
      <Wire d="M62,74 L190,74" v={b} />
      <Wire d="M84,88 L188,88" v={c} />
      <Dot x={40} y={60} v={a} />
      <Dot x={62} y={74} v={b} />
      <Dot x={84} y={88} v={c} />
      <Gate kind="xor" x={196} y={74} out={s} label="XOR3" />
      <Wire d="M248,74 L360,74" v={s} />
      <text x={368} y={78} fontSize={12} fill={s ? ON : "#8E949D"} style={MONO}>
        S
      </text>
      {/* three AND gates */}
      <Wire d="M40,140 L150,140" v={a} />
      <Wire d="M62,160 L150,160" v={b} />
      <Dot x={40} y={140} v={a} />
      <Dot x={62} y={160} v={b} />
      <Gate kind="and" x={150} y={150} out={ab} label="A·B" />
      <Wire d="M40,196 L150,196" v={a} />
      <Wire d="M84,216 L150,216" v={c} />
      <Dot x={40} y={196} v={a} />
      <Dot x={84} y={216} v={c} />
      <Gate kind="and" x={150} y={206} out={ac} label="A·C" />
      <Wire d="M62,252 L150,252" v={b} />
      <Wire d="M84,272 L150,272" v={c} />
      <Dot x={62} y={252} v={b} />
      <Dot x={84} y={272} v={c} />
      <Gate kind="and" x={150} y={262} out={bc} label="B·C" />
      {/* OR → Cout */}
      <Wire d="M198,150 L236,150 L236,192 L262,192" v={ab} />
      <Wire d="M198,206 L262,206" v={ac} />
      <Wire d="M198,262 L236,262 L236,220 L262,220" v={bc} />
      <Gate kind="or" x={262} y={206} out={co} label="OR" />
      <Wire d="M314,206 L360,206" v={co} />
      <text x={368} y={210} fontSize={12} fill={co ? ON : "#8E949D"} style={MONO}>
        Cout
      </text>
    </svg>
  );
}

function PalSchematic({ a, b, c }: { a: number; b: number; c: number }) {
  const [s, co] = cell("PAL", a, b, c);
  return (
    <svg viewBox="0 0 400 330" className="h-auto w-full">
      <Rails a={a} b={b} c={c} bottom={170} cinUsedBelow={96} />
      <Wire d="M40,60 L188,60" v={a} />
      <Wire d="M62,74 L190,74" v={b} />
      <Wire d="M84,88 L188,88" v={c} />
      <Dot x={40} y={60} v={a} />
      <Dot x={62} y={74} v={b} />
      <Dot x={84} y={88} v={c} />
      <Gate kind="xor" x={196} y={74} out={s} label="XOR3" />
      <Wire d="M248,74 L360,74" v={s} />
      <text x={368} y={78} fontSize={12} fill={s ? ON : "#8E949D"} style={MONO}>
        S
      </text>
      <Wire d="M40,140 L150,140" v={a} />
      <Wire d="M62,160 L150,160" v={b} />
      <Dot x={40} y={140} v={a} />
      <Dot x={62} y={160} v={b} />
      <Gate kind="and" x={150} y={150} out={co} label="A·B" />
      <Wire d="M198,150 L360,150" v={co} />
      <text x={368} y={154} fontSize={12} fill={co ? ON : "#8E949D"} style={MONO}>
        Cout
      </text>
      <text x={84} y={118} fontSize={10} textAnchor="middle" fill="#6C727B" style={MONO}>
        ⟂
      </text>
      <text x={200} y={222} fontSize={11} textAnchor="middle" fill="#C9CED6" style={MONO}>
        Cin never reaches Cout
      </text>
      <text x={200} y={242} fontSize={11} textAnchor="middle" fill="#8E949D" style={MONO}>
        → the carry chain is cut in every approximate bit
      </text>
      <text x={200} y={280} fontSize={10.5} textAnchor="middle" fill="#6C727B" style={MONO}>
        2 gates instead of 6
      </text>
      <text x={200} y={298} fontSize={9.5} textAnchor="middle" fill="#5A5F67" style={MONO}>
        approx_bit_case2.v vs full_adder_struct.v
      </text>
    </svg>
  );
}

const ROWS = Array.from({ length: 8 }, (_, i) => [(i >> 2) & 1, (i >> 1) & 1, i & 1] as const);

export function CellLab() {
  const [abc, setAbc] = useState<[number, number, number]>([1, 0, 1]);
  const [a, b, c] = abc;
  const flip = (i: 0 | 1 | 2) => setAbc((p) => p.map((v, j) => (j === i ? v ^ 1 : v)) as [number, number, number]);
  const [es, ec] = exactCell(a, b, c);
  const [ps, pc] = cell("PAL", a, b, c);
  const wrong = ec !== pc;

  return (
    <Panel>
      <div className="flex flex-wrap items-center gap-3">
        {(["A", "B", "Cin"] as const).map((n, i) => (
          <button
            key={n}
            type="button"
            onClick={() => flip(i as 0 | 1 | 2)}
            className="flex items-center gap-3 rounded-full px-4 py-2 text-[12px]"
            style={{ ...MONO, ...softPill, color: abc[i] ? "#FFF1CF" : "#8E949D" }}
          >
            {n}
            <span
              className="inline-flex h-5 w-9 items-center rounded-full p-0.5 transition-colors"
              style={{ background: abc[i] ? "linear-gradient(120deg,#B88C46,#FFF1CF)" : "rgba(255,255,255,0.08)" }}
            >
              <span className="h-4 w-4 rounded-full bg-[#0c0c0e] transition-transform" style={{ transform: `translateX(${abc[i] ? 16 : 0}px)` }} />
            </span>
            {abc[i]}
          </button>
        ))}
        <span className="ml-auto text-[12px]" style={{ ...MONO, color: wrong ? GOLD : "#8E949D" }}>
          {wrong ? "This input is one of the 2 rows where Cout differs" : "Both cells agree on this input"}
        </span>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl p-4" style={softPill}>
          <p className="text-[11px] tracking-[0.24em] uppercase" style={{ ...MONO, ...silverText }}>
            Exact full adder · S={es} Cout={ec}
          </p>
          <ExactSchematic a={a} b={b} c={c} />
        </div>
        <div className="rounded-2xl p-4" style={{ ...softPill, boxShadow: "0 0 0 1px rgba(227,176,98,0.25)" }}>
          <p className="text-[11px] tracking-[0.24em] uppercase" style={{ ...MONO, ...goldText }}>
            Proposed cell · S={ps} Cout={pc}
          </p>
          <PalSchematic a={a} b={b} c={c} />
        </div>
      </div>

      <div className="mt-6 overflow-x-auto">
        <table className="w-full min-w-[520px] text-center text-[12.5px]" style={MONO}>
          <thead>
            <tr className="text-[10px] tracking-[0.2em] text-[#6C727B] uppercase">
              <th className="py-2">A</th>
              <th>B</th>
              <th>Cin</th>
              <th>S exact</th>
              <th>Cout exact</th>
              <th style={{ color: GOLD }}>S proposed</th>
              <th style={{ color: GOLD }}>Cout proposed</th>
              <th />
            </tr>
          </thead>
          <tbody>
            {ROWS.map(([x, y, z]) => {
              const [s1, c1] = exactCell(x, y, z);
              const [s2, c2] = cell("PAL", x, y, z);
              const on = x === a && y === b && z === c;
              const diff = c1 !== c2;
              return (
                <tr
                  key={`${x}${y}${z}`}
                  onClick={() => setAbc([x, y, z])}
                  className="cursor-pointer transition-colors"
                  style={{ background: on ? "rgba(227,176,98,0.10)" : "transparent", color: "#C9CED6" }}
                >
                  <td className="py-1.5">{x}</td>
                  <td>{y}</td>
                  <td>{z}</td>
                  <td>{s1}</td>
                  <td>{c1}</td>
                  <td>{s2}</td>
                  <td style={{ color: diff ? GOLD : undefined, fontWeight: diff ? 600 : 400 }}>{c2}</td>
                  <td className="text-left text-[10.5px]" style={{ color: diff ? GOLD : "transparent" }}>
                    {diff ? "carry propagated, not kept" : "·"}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="mt-5 text-[12.5px] leading-relaxed text-[#80868F]">
        The sum stays exact in all 8 rows. Cout is wrong only when A ⊕ B = 1 and Cin = 1, the case where an exact adder would pass the incoming
        carry along. A carry that a bit generates by itself (A = B = 1) is always kept, which is why this cell stays far more accurate than cells
        that guess the carry from one input (Cout = Cin, B or A).
      </p>
    </Panel>
  );
}
