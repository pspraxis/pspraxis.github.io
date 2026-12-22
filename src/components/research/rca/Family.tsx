"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion } from "framer-motion";
import { ACCURACY, ADDERS, INFO, KS, MED, TOTAL_PAIRS, cell, exactCell, kIndex, makeAdder, supports, type AdderId } from "./model";
import { Panel, Pills } from "./kit";
import { GOLD, MONO, goldButton, goldText, silverText, softPill } from "../optimus/theme";

const ROWS = Array.from({ length: 8 }, (_, i) => [(i >> 2) & 1, (i >> 1) & 1, i & 1] as const);

/** 8 little squares: which truth-table rows a cell gets wrong (sum / carry). */
function ErrorStrip({ id }: { id: AdderId }) {
  if (!INFO[id].cell) {
    return <p className="text-[10.5px] leading-snug text-[#6C727B]">{INFO[id].note}</p>;
  }
  return (
    <div className="flex flex-col gap-1">
      {(["S", "C"] as const).map((w) => (
        <div key={w} className="flex items-center gap-1">
          <span className="w-3 text-[9px] text-[#6C727B]" style={MONO}>
            {w}
          </span>
          {ROWS.map(([a, b, c]) => {
            const e = exactCell(a, b, c);
            const p = cell(id, a, b, c);
            const bad = w === "S" ? e[0] !== p[0] : e[1] !== p[1];
            return (
              <span
                key={`${a}${b}${c}`}
                title={`A${a} B${b} Cin${c}`}
                className="h-2.5 w-2.5 rounded-[3px]"
                style={{ background: bad ? (id === "PAL" ? GOLD : "#C9CED6") : "rgba(255,255,255,0.06)" }}
              />
            );
          })}
        </div>
      ))}
    </div>
  );
}

interface RunState {
  id: AdderId;
  k: number;
  done: number;
  errors: number;
  sumErr: number;
  finished: boolean;
  ms: number;
}

/** Ten approximate cells, and an exhaustive test you can run in the browser. */
export function Family() {
  const [k, setK] = useState<(typeof KS)[number]>(4);
  const [sel, setSel] = useState<AdderId>("PAL");
  const [run, setRun] = useState<RunState | null>(null);
  const stopRef = useRef(false);

  useEffect(() => () => void (stopRef.current = true), []);

  const start = () => {
    if (!supports(sel, k)) return;
    stopRef.current = false;
    const f = makeAdder(sel, k);
    let a = 0;
    let errors = 0;
    let sumErr = 0;
    const t0 = performance.now();
    setRun({ id: sel, k, done: 0, errors: 0, sumErr: 0, finished: false, ms: 0 });
    const chunk = () => {
      if (stopRef.current) return;
      const end = Math.min(4096, a + 96);
      for (; a < end; a++) {
        for (let b = 0; b < 4096; b++) {
          const d = a + b - f(a, b);
          if (d !== 0) {
            errors++;
            sumErr += d < 0 ? -d : d;
          }
        }
      }
      const finished = a >= 4096;
      setRun({ id: sel, k, done: a * 4096, errors, sumErr, finished, ms: performance.now() - t0 });
      if (!finished) requestAnimationFrame(chunk);
    };
    requestAnimationFrame(chunk);
  };

  const ki = kIndex(k);
  const sorted = [...ADDERS].sort((x, y) => (ACCURACY[y][ki] ?? -1) - (ACCURACY[x][ki] ?? -1));
  const acc = run ? (100 * (run.done - run.errors)) / Math.max(1, run.done) : 0;
  const med = run ? run.sumErr / Math.max(1, run.done) : 0;
  const repAcc = run ? ACCURACY[run.id][kIndex(run.k)] : null;
  const repMed = run ? MED[run.id][kIndex(run.k)] : null;

  return (
    <Panel>
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Pills label="Approximate bits k" items={KS} value={k} onChange={setK} />
        <p className="text-[11px] text-[#8E949D]" style={MONO}>
          Ranked by accuracy at k = {k} · squares = truth-table rows the cell gets wrong
        </p>
      </div>

      <div className="mt-6 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-5">
        {sorted.map((id, rank) => {
          const on = id === sel;
          const a = ACCURACY[id][ki];
          return (
            <motion.button
              layout
              key={id}
              type="button"
              onClick={() => setSel(id)}
              transition={{ type: "spring", stiffness: 260, damping: 30 }}
              className="relative flex flex-col gap-3 rounded-2xl p-4 text-left"
              style={{
                ...softPill,
                boxShadow: on ? `0 0 0 1.5px ${id === "PAL" ? GOLD : "#E9ECF0"}, 0 20px 40px -24px rgba(227,176,98,0.5)` : "none",
              }}
            >
              <div className="flex items-baseline justify-between">
                <span className="font-display text-[19px]" style={id === "PAL" ? goldText : silverText}>
                  {id === "PAL" ? "Proposed" : id}
                </span>
                <span className="text-[10px] text-[#6C727B]" style={MONO}>
                  #{rank + 1}
                </span>
              </div>
              <div className="text-[10.5px] leading-snug text-[#9EA4AD]" style={MONO}>
                <div>S = {INFO[id].sum}</div>
                <div>C = {INFO[id].cout}</div>
              </div>
              <ErrorStrip id={id} />
              <div className="mt-auto">
                <div className="h-1.5 overflow-hidden rounded-full bg-white/5">
                  <motion.div
                    className="h-full rounded-full"
                    initial={false}
                    animate={{ width: `${a ?? 0}%` }}
                    style={{ background: id === "PAL" ? "linear-gradient(90deg,#8C6A2F,#FFF1CF)" : "linear-gradient(90deg,#6C727B,#F2F4F7)" }}
                  />
                </div>
                <p className="mt-1.5 text-[11px]" style={{ ...MONO, color: id === "PAL" ? GOLD : "#C9CED6" }}>
                  {a === null ? "no 5/7-bit form" : `${a.toFixed(2)} % exact`}
                </p>
              </div>
            </motion.button>
          );
        })}
      </div>

      <div className="mt-8 grid items-center gap-6 rounded-2xl p-5 lg:grid-cols-12" style={softPill}>
        <div className="lg:col-span-4">
          <p className="text-[10.5px] tracking-[0.24em] text-[#8E949D] uppercase" style={MONO}>
            Verify it yourself
          </p>
          <p className="mt-2 text-[14px] leading-relaxed text-[#C9CED6]">
            Add every pair of 12-bit numbers ({TOTAL_PAIRS.toLocaleString("en-IN")} additions) with {sel === "PAL" ? "the proposed adder" : sel} at k = {k}, right here
            in your browser, and compare with the paper.
          </p>
          <button
            type="button"
            onClick={start}
            disabled={!supports(sel, k) || (run !== null && !run.finished)}
            className="mt-4 rounded-full px-5 py-2.5 text-[11px] tracking-[0.2em] uppercase disabled:opacity-40"
            style={{ ...MONO, ...goldButton }}
          >
            {run && !run.finished ? "Running…" : "Run exhaustive test"}
          </button>
        </div>
        <div className="lg:col-span-8">
          <div className="h-2 overflow-hidden rounded-full bg-white/5">
            <div
              className="h-full rounded-full"
              style={{ width: `${run ? (run.done / TOTAL_PAIRS) * 100 : 0}%`, background: "linear-gradient(90deg,#8C6A2F,#E3B062,#FFF1CF)" }}
            />
          </div>
          <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4" style={MONO}>
            <Cell k="Pairs tested" v={run ? run.done.toLocaleString("en-IN") : "—"} />
            <Cell k="Accuracy" v={run ? `${acc.toFixed(4)} %` : "—"} sub={repAcc !== null && run?.finished ? `paper ${repAcc} %` : undefined} />
            <Cell k="MED" v={run ? med.toFixed(4) : "—"} sub={repMed !== null && run?.finished ? `paper ${repMed}` : undefined} />
            <Cell k="Time" v={run ? `${(run.ms / 1000).toFixed(1)} s` : "—"} />
          </div>
          {run?.finished && repAcc !== null && (
            <p className="mt-3 text-[12px]" style={{ ...MONO, color: Math.abs(acc - repAcc) < 0.01 ? GOLD : "#C9CED6" }}>
              {Math.abs(acc - repAcc) < 0.01 ? "✓ Matches the paper's figure." : "Differs from the rounded figure in the paper."} Accuracy = share of pairs with an exactly right
              sum; MED = mean |exact − approximate|.
            </p>
          )}
        </div>
      </div>
    </Panel>
  );
}

function Cell({ k, v, sub }: { k: string; v: string; sub?: string }) {
  return (
    <div>
      <p className="text-[9.5px] tracking-[0.22em] text-[#6C727B] uppercase">{k}</p>
      <p className="mt-1 text-[15px] text-[#F4F3EF]">{v}</p>
      {sub && <p className="mt-0.5 text-[10.5px] text-[#B88C46]">{sub}</p>}
    </div>
  );
}
