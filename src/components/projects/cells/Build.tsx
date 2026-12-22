"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CARD, CardHead, GOLD, ICE, MONO, Pills, Tag } from "../sajag/kit";
import { COMPOSITES, DESIGNS, FAMILY, famCells, type Design, type Fam } from "./data";

/*
 * 02 · Built by command. A replay of a clean `rtl.sh run`: the command,
 * the per-step lines and the summary are what the repo's rtl.sh prints;
 * for a single cell the build / layout result files are shown too, with
 * the messages the SKILL scripts write. As each step finishes, the
 * library's views light up.
 */

type View = "schematic" | "symbol" | "layout" | "wave";
interface Line {
  text: string;
  kind: "cmd" | "out" | "ok" | "dim";
  /** cell target this line finishes, and which step */
  target?: string;
  step?: "build" | "layout" | "sim";
  /** single-cell views */
  cell?: string;
  view?: View;
}

const pad = (s: string, n: number) => s + " ".repeat(Math.max(1, n - s.length));
const LEAF_SIZE: Record<string, string> = { inv: "1.2 x 2.6", nand2: "2.1 x 2.6", nor2: "2.2 x 2.6" };

function linesFor(target: string, cells: Design[]): Line[] {
  const L: Line[] = [{ text: `bash RTL-Libraries/rtl.sh run ${target}`, kind: "cmd" }];
  for (const d of cells) {
    for (const st of ["build", "layout", "sim"] as const) {
      if (st === "layout" && !d.layout) continue;
      L.push({ text: `  ${pad(st, 8)}${pad(d.id, 25)}ok`, kind: "out", target: d.id, step: st });
    }
  }
  L.push({ text: "", kind: "dim" }, { text: `${cells.length} ok, 0 failed   (logs in ~/524ec0014/FA/runs/)`, kind: "ok" });
  if (cells.length === 1) {
    const d = cells[0];
    const dir = `runs/${d.id.replace("/", "_")}`;
    L.push({ text: `cat ${dir}/build_result.txt`, kind: "cmd" }, { text: "build start", kind: "dim" }, { text: `library ${d.lib}: ok`, kind: "dim" });
    for (const c of [...d.leaves, d.top]) {
      L.push({ text: `${c} saved, check (errors warnings) = (0 0)`, kind: "out", cell: c, view: "schematic" });
      L.push({ text: `${c} symbol: ok`, kind: "out", cell: c, view: "symbol" });
    }
    L.push({ text: `${d.tb} saved, check (errors warnings) = (0 0)`, kind: "out", cell: d.tb, view: "schematic" }, { text: "build done", kind: "ok" });
    if (d.layout) {
      const comp = COMPOSITES.find((c) => c.id === d.top);
      L.push({ text: `cat ${dir}/layout_result.txt | grep saved`, kind: "cmd" });
      for (const c of d.leaves) L.push({ text: `${c} layout saved, ${LEAF_SIZE[c]} um`, kind: "out", cell: c, view: "layout" });
      L.push({ text: `${d.top} layout saved, ${comp?.size.replace("×", "x")} um`, kind: "out", cell: d.top, view: "layout" });
    }
    L.push({ text: `tail -1 ${dir}/sim.log`, kind: "cmd" }, { text: "simulation done", kind: "ok", cell: d.tb, view: "wave" });
  }
  return L;
}

type Scope = "cell" | Fam | "all";

export function Build() {
  const [fam, setFam] = useState<Fam>("cmos");
  const [scope, setScope] = useState<Scope>("cell");
  const [id, setId] = useState("cmos/xor2");
  const d = DESIGNS.find((x) => x.id === id) ?? DESIGNS[0];
  const cells = scope === "cell" ? [d] : scope === "all" ? DESIGNS : famCells(scope);
  const target = scope === "cell" ? d.id : scope;
  const lines = useMemo(() => linesFor(target, cells), [target]); // eslint-disable-line react-hooks/exhaustive-deps
  const [step, setStep] = useState(0);
  const [running, setRunning] = useState(false);
  const term = useRef<HTMLDivElement>(null);
  const speed = cells.length > 1 ? 70 : 240;

  const reset = () => {
    setStep(0);
    setRunning(false);
  };

  useEffect(() => {
    if (!running) return;
    const t = setInterval(() => {
      setStep((s) => {
        if (s >= lines.length) {
          setRunning(false);
          return s;
        }
        return s + 1;
      });
    }, speed);
    return () => clearInterval(t);
  }, [running, lines.length, speed]);

  useEffect(() => {
    const el = term.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [step]);

  const shown = lines.slice(0, step);
  const done = new Set(shown.filter((l) => l.cell).map((l) => `${l.cell}:${l.view}`));
  const simDone = new Set(shown.filter((l) => l.step === "sim").map((l) => l.target));
  const builtT = cells.filter((c) => simDone.has(c.id)).reduce((s, c) => s + c.transistors, 0);
  const finished = step >= lines.length;

  return (
    <div className={CARD}>
      <CardHead n="02" kicker="Built by command" title="One command, a whole design">
        <Pills
          id="build-fam"
          items={[
            { k: "cmos", label: "Static CMOS" },
            { k: "tgate", label: "Trans. gate" },
            { k: "ptl", label: "Pass transistor" },
          ]}
          value={fam}
          onChange={(f) => {
            setFam(f);
            setScope("cell");
            setId(famCells(f)[0].id);
            reset();
          }}
        />
      </CardHead>
      <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-sand">
        <span className="text-bone">rtl.sh</span> reads the manifest, then runs each cell&apos;s scripts in Virtuoso with no window: build (schematics, symbols,
        testbench), layout for the CMOS cells, then a Spectre transient. Every step is checked before the next one starts. Pick one cell, a whole family or the
        entire library and press run.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {famCells(fam).map((x) => (
          <Chip
            key={x.id}
            on={scope === "cell" && x.id === id}
            onClick={() => {
              setScope("cell");
              setId(x.id);
              reset();
            }}
          >
            {x.cell}
          </Chip>
        ))}
        <span className="mx-1 w-px self-stretch bg-white/10" />
        <Chip
          gold
          on={scope === fam}
          onClick={() => {
            setScope(fam);
            reset();
          }}
        >
          whole {fam} family
        </Chip>
        <Chip
          gold
          on={scope === "all"}
          onClick={() => {
            setScope("all");
            reset();
          }}
        >
          all 30 cells
        </Chip>
      </div>

      <div className="mt-6 grid gap-4 lg:grid-cols-[1.45fr_1fr]">
        {/* terminal */}
        <div className="relative overflow-hidden rounded-[20px] border border-white/[0.08] bg-black/60">
          <div className="flex items-center justify-between border-b border-white/[0.06] px-4 py-2.5">
            <div className="flex items-center gap-1.5">
              <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
              <span className="h-2.5 w-2.5 rounded-full bg-white/15" />
              <span className="ml-3 hidden font-mono-tech text-[10px] uppercase tracking-[0.2em] text-dust sm:inline">~/524ec0014/FA · bash</span>
            </div>
            <div className="flex gap-2">
              <button
                type="button"
                onClick={() => {
                  if (finished) setStep(0);
                  setRunning((r) => !r);
                }}
                className="rounded-full bg-bone px-4 py-1.5 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-void"
              >
                {running ? "Pause" : finished ? "Run again" : step ? "Resume" : "Run"}
              </button>
              <button
                type="button"
                onClick={() => {
                  setRunning(false);
                  setStep(lines.length);
                }}
                className="rounded-full border border-white/15 px-3 py-1.5 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-sand hover:text-bone"
              >
                Skip
              </button>
            </div>
          </div>
          <div ref={term} className="h-[380px] overflow-y-auto px-4 py-3 text-[11.5px] leading-[1.75]" style={MONO}>
            {shown.length === 0 && <p className="text-dust">Press run: bash RTL-Libraries/rtl.sh run {target}</p>}
            {shown.map((l, i) => (
              <div
                key={i}
                className={`whitespace-pre-wrap break-all ${
                  l.kind === "cmd" ? "mt-1.5 text-bone" : l.kind === "ok" ? "text-gold" : l.kind === "dim" ? "text-dust" : "text-blue-soft/80"
                }`}
              >
                {l.kind === "cmd" && <span className="mr-2 text-blue">$</span>}
                {l.text}
              </div>
            ))}
            {running && <span className="inline-block h-3.5 w-2 translate-y-0.5 animate-pulse bg-bone/70" />}
          </div>
        </div>

        {/* right: library tree for one cell, library grid for many */}
        <div className="rounded-[20px] border border-white/[0.08] bg-white/[0.02] p-5">
          {scope === "cell" ? (
            <CellTree d={d} done={done} started={step > 0} />
          ) : (
            <div>
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">Libraries made</p>
              <div className="mt-4 grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {cells.map((c) => {
                  const ok = simDone.has(c.id);
                  return (
                    <motion.div
                      key={c.id}
                      animate={{ opacity: ok ? 1 : 0.3 }}
                      className="rounded-lg border px-2 py-1.5 text-[10.5px]"
                      style={{ ...MONO, borderColor: ok ? (c.layout ? `${GOLD}66` : `${ICE}55`) : "#ffffff14", color: ok ? (c.layout ? GOLD : "#C9DAFE") : "#777" }}
                    >
                      {c.lib}
                    </motion.div>
                  );
                })}
              </div>
              <div className="mt-5 flex items-end justify-between border-t border-white/[0.06] pt-4">
                <div>
                  <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.2em] text-dust">Transistors placed</p>
                  <p className="font-display mt-1 text-[34px] leading-none text-bone">{builtT}</p>
                </div>
                <p className="text-right text-[12px] text-dust">
                  {simDone.size} / {cells.length} cells
                  <br />
                  gold = has a layout
                </p>
              </div>
            </div>
          )}
          <AnimatePresence>
            {finished && (
              <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4">
                <Tag color={GOLD}>one command · {cells.length === 1 ? (d.layout ? "built, laid out, simulated" : "built and simulated") : `${cells.length} cells`}</Tag>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </div>
      <p className="mt-4 text-[12px] text-dust">
        Replay of a clean run, not a live log: the command and its lines are what rtl.sh and the SKILL scripts print. Logs and result files of a real run are kept
        in runs/&lt;family&gt;_&lt;cell&gt;/. Add <span className="text-sand">-n</span> to print the Virtuoso commands without running them.
      </p>
    </div>
  );
}

function Chip({ on, gold, onClick, children }: { on: boolean; gold?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={`rounded-full border px-3.5 py-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.14em] transition-colors ${
        on ? "border-gold/60 bg-gold/10 text-gold" : gold ? "border-gold/25 text-gold/70 hover:text-gold" : "border-white/10 text-sand hover:border-white/25 hover:text-bone"
      }`}
    >
      {children}
    </button>
  );
}

function CellTree({ d, done, started }: { d: Design; done: Set<string>; started: boolean }) {
  const tree = [...d.leaves, d.top, d.tb];
  return (
    <div>
      <p className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">Library manager</p>
      <div className="mt-4 flex items-center gap-2" style={MONO}>
        <span className="h-2 w-2 rounded-full" style={{ background: done.size ? GOLD : "#333" }} />
        <span className={`text-[13px] ${started ? "text-bone" : "text-dust"}`}>{d.lib}</span>
        <span className="text-[10.5px] text-dust">→ gpdk045</span>
      </div>
      <ul className="mt-3 space-y-2 border-l border-white/10 pl-4">
        {tree.map((c) => {
          const isTb = c === d.tb;
          const views: View[] = isTb ? ["schematic", "wave"] : d.layout ? ["schematic", "symbol", "layout"] : ["schematic", "symbol"];
          const any = views.some((v) => done.has(`${c}:${v}`));
          return (
            <li key={c} className="flex flex-wrap items-center gap-2" style={MONO}>
              <span className={`min-w-[74px] text-[12.5px] transition-colors ${any ? "text-bone" : "text-dust/60"}`}>{c}</span>
              {views.map((v) => {
                const on = done.has(`${c}:${v}`);
                return (
                  <motion.span
                    key={v}
                    animate={{ opacity: on ? 1 : 0.28 }}
                    className="rounded-full border px-2 py-0.5 text-[9.5px] uppercase tracking-[0.12em]"
                    style={{ borderColor: on ? (v === "layout" ? `${GOLD}88` : `${ICE}77`) : "#ffffff22", color: on ? (v === "layout" ? GOLD : ICE) : "#777" }}
                  >
                    {v === "wave" ? "waveform" : v}
                  </motion.span>
                );
              })}
            </li>
          );
        })}
      </ul>
      <div className="mt-6 grid grid-cols-2 gap-3 border-t border-white/[0.06] pt-4">
        <Mini k="Transistors" v={String(d.transistors)} />
        <Mini k="Family" v={FAMILY[d.fam].short} />
        <Mini k="Leaf cells" v={d.leaves.length ? d.leaves.join(" · ") : "none"} />
        <Mini k="Pins" v={[...d.inputs, ...d.outputs].join(" ")} />
      </div>
    </div>
  );
}

function Mini({ k, v }: { k: string; v: string }) {
  return (
    <div>
      <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.2em] text-dust">{k}</p>
      <p className="mt-1 text-[13px] text-bone" style={MONO}>
        {v}
      </p>
    </div>
  );
}
