"use client";

import React, { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { addTrace, bin, INFO, KS, N_BITS, type AdderId } from "./model";
import { Panel, Pills, Stat } from "./kit";
import { GOLD, MONO, goldButton, silverButton, softPill } from "../optimus/theme";

const PICK: AdderId[] = ["PAL", "EAL1", "EAL3", "EAL4", "EAL6", "EAL9"];

function rand12() {
  return Math.floor(Math.random() * 4096);
}

/**
 * Add two 12-bit numbers yourself. The exact adder's carry walks one bit per
 * step; the approximate adder's low bits settle at once. Bits that differ from
 * the exact sum are marked, and the dropped carries are ringed.
 */
export function CarryLab() {
  const [a, setA] = useState(0b101101110111);
  const [b, setB] = useState(0b011011011101);
  const [k, setK] = useState<number>(4);
  const [id, setId] = useState<AdderId>("PAL");
  const [step, setStep] = useState(N_BITS);

  const ex = useMemo(() => addTrace("EXACT", 0, a, b), [a, b]);
  const ap = useMemo(() => addTrace(id, k, a, b), [id, k, a, b]);

  // replay the ripple whenever inputs change
  useEffect(() => {
    const t0 = window.setTimeout(() => setStep(0), 0);
    let s = 0;
    const iv = window.setInterval(() => {
      s += 1;
      setStep(s);
      if (s >= N_BITS) window.clearInterval(iv);
    }, 170);
    return () => {
      window.clearTimeout(t0);
      window.clearInterval(iv);
    };
  }, [a, b, k, id]);

  const toggle = (which: "a" | "b", bit: number) => (which === "a" ? setA(a ^ (1 << bit)) : setB(b ^ (1 << bit)));
  const cols = Array.from({ length: N_BITS }, (_, i) => N_BITS - 1 - i);
  const err = ex.sum - ap.sum;

  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Pills label="Adder" items={PICK} value={id} onChange={setId} render={(v) => (v === "PAL" ? "Proposed" : v)} />
        <Pills label="Approx bits k" items={KS} value={k as (typeof KS)[number]} onChange={(v) => setK(v)} />
        <div className="flex gap-2">
          <button type="button" className="rounded-full px-4 py-2 text-[11px] tracking-[0.18em] uppercase" style={{ ...MONO, ...goldButton }} onClick={() => { setA(rand12()); setB(rand12()); }}>
            Random pair
          </button>
          <button type="button" className="rounded-full px-4 py-2 text-[11px] tracking-[0.18em] uppercase" style={{ ...MONO, ...silverButton }} onClick={() => { setA(0b000000001111); setB(0b000000000001); }}>
            Worst-case carry
          </button>
        </div>
      </div>

      <div className="mt-8 overflow-x-auto pb-2">
        <table className="mx-auto border-separate border-spacing-x-1 border-spacing-y-1.5 text-center" style={MONO}>
          <thead>
            <tr>
              <th />
              {cols.map((i) => (
                <th key={i} className="pb-1 text-[10px] font-normal" style={{ color: i < k ? "#C9CED6" : "#8C6A2F" }}>
                  {i < k ? "≈" : "FA"}
                  <br />
                  <span className="text-[#5A5F67]">{i}</span>
                </th>
              ))}
              <th className="pl-3 text-left text-[10px] font-normal text-[#5A5F67]">dec</th>
            </tr>
          </thead>
          <tbody>
            {(["a", "b"] as const).map((w) => (
              <tr key={w}>
                <td className="pr-3 text-right text-[11px] text-[#8E949D] uppercase">{w}</td>
                {cols.map((i) => {
                  const v = ((w === "a" ? a : b) >> i) & 1;
                  return (
                    <td key={i}>
                      <button
                        type="button"
                        onClick={() => toggle(w, i)}
                        className="h-8 w-7 rounded-lg text-[13px] transition-colors sm:h-9 sm:w-9"
                        style={{
                          background: v ? "rgba(227,176,98,0.16)" : "rgba(255,255,255,0.03)",
                          color: v ? "#F1D6A6" : "#5A5F67",
                          boxShadow: v ? "inset 0 0 0 1px rgba(227,176,98,0.45)" : "inset 0 0 0 1px rgba(201,206,214,0.08)",
                        }}
                        aria-label={`Toggle bit ${i} of ${w.toUpperCase()}`}
                      >
                        {v}
                      </button>
                    </td>
                  );
                })}
                <td className="pl-3 text-left text-[13px] text-[#C9CED6]">{w === "a" ? a : b}</td>
              </tr>
            ))}
            <tr>
              <td colSpan={N_BITS + 2} className="py-1">
                <div className="h-px" style={{ background: "linear-gradient(90deg, transparent, rgba(227,176,98,0.5), rgba(201,206,214,0.4), transparent)" }} />
              </td>
            </tr>
            <CarryRow label="carry · exact" cols={cols} carries={ex.carries} step={step} exact k={k} other={ap.carries} />
            <CarryRow label={`carry · ${id === "PAL" ? "proposed" : id}`} cols={cols} carries={ap.carries} step={step} k={k} other={ex.carries} />
            <SumRow label="sum · exact" cols={cols} bits={ex.bits} other={ap.bits} step={step} exact k={k} value={ex.sum} />
            <SumRow label={`sum · ${id === "PAL" ? "proposed" : id}`} cols={cols} bits={ap.bits} other={ex.bits} step={step} k={k} value={ap.sum} />
          </tbody>
        </table>
      </div>

      <div className="mt-6 grid gap-3 sm:grid-cols-4">
        <Stat k="Exact sum" v={ex.sum} sub={bin(ex.sum, 13)} />
        <Stat k={`${id === "PAL" ? "Proposed" : id} sum`} v={ap.sum} sub={bin(ap.sum, 13)} gold />
        <Stat k="Error distance" v={Math.abs(err)} sub={err === 0 ? "exactly right" : `${((Math.abs(err) / Math.max(1, ex.sum)) * 100).toFixed(2)} % of the sum`} gold={err === 0} />
        <Stat k="Carry hops" v={`${N_BITS - k} vs ${N_BITS}`} sub={`only the ${N_BITS - k} exact bits ripple; the ${k} low bits settle together`} />
      </div>
      <p className="mt-5 text-[12.5px] leading-relaxed text-[#80868F]">
        {INFO[id].alias}: Sum = {INFO[id].sum}, Cout = {INFO[id].cout}. Click any bit to flip it. Ringed carries are the ones the approximate cell
        never produced. Try <span style={{ color: GOLD }}>Worst-case carry</span>: 15 + 1 makes the exact adder ripple through every low bit.
      </p>
    </Panel>
  );
}

function CarryRow({
  label,
  cols,
  carries,
  other,
  step,
  exact,
  k,
}: {
  label: string;
  cols: number[];
  carries: number[];
  other: number[];
  step: number;
  exact?: boolean;
  k: number;
}) {
  return (
    <tr>
      <td className="pr-3 text-right text-[10px] whitespace-nowrap text-[#6C727B] uppercase">{label}</td>
      {cols.map((i) => {
        const shown = exact ? step >= i : i < k ? step >= 0 : step >= i;
        const v = carries[i];
        const dropped = !exact && i < k + 1 && v === 0 && other[i] === 1;
        return (
          <td key={i} className="relative h-6">
            <motion.span
              initial={false}
              animate={{ opacity: shown ? 1 : 0.15, scale: shown && v ? 1 : 0.85 }}
              className="inline-flex h-6 w-6 items-center justify-center rounded-full text-[11px]"
              style={{
                color: v ? "#140F06" : dropped ? GOLD : "#4A4F57",
                background: v ? (exact ? "linear-gradient(120deg,#B88C46,#FFF1CF)" : "linear-gradient(120deg,#8A9099,#F2F4F7)") : "transparent",
                boxShadow: dropped ? `0 0 0 1.5px ${GOLD}` : "none",
              }}
            >
              {i === 0 ? "·" : v}
            </motion.span>
          </td>
        );
      })}
      <td />
    </tr>
  );
}

function SumRow({
  label,
  cols,
  bits,
  other,
  step,
  exact,
  k,
  value,
}: {
  label: string;
  cols: number[];
  bits: number[];
  other: number[];
  step: number;
  exact?: boolean;
  k: number;
  value: number;
}) {
  return (
    <tr>
      <td className="pr-3 text-right text-[10px] whitespace-nowrap text-[#8E949D] uppercase">{label}</td>
      {cols.map((i) => {
        const shown = exact ? step >= i : i < k ? true : step >= i;
        const wrong = !exact && bits[i] !== other[i];
        return (
          <td key={i}>
            <motion.span
              initial={false}
              animate={{ opacity: shown ? 1 : 0.12 }}
              className="inline-flex h-8 w-7 items-center justify-center rounded-lg text-[13px] sm:h-9 sm:w-9"
              style={{
                ...softPill,
                color: wrong ? "#140F06" : bits[i] ? "#F4F3EF" : "#6C727B",
                background: wrong ? "linear-gradient(120deg,#B88C46,#E3B062 45%,#FFF1CF)" : (softPill.background as string),
              }}
            >
              {bits[i]}
            </motion.span>
          </td>
        );
      })}
      <td className="pl-3 text-left text-[13px] whitespace-nowrap" style={{ color: exact ? "#C9CED6" : GOLD }}>
        {value}
      </td>
    </tr>
  );
}
