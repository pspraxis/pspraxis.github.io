"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { asset } from "@/lib/asset";

/*
 * Mk II · 8-bit Harvard processor, RTL → GDSII.
 * Every number on this page comes from the project repository
 * (github.com/PiyushSingh0014/8-bit-harvard-processor): the Verilog in PD/design,
 * the Genus reports, the Innovus timeDesign / verify logs and the GDS itself.
 */

const CARD = "lux-card relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#090a0e] p-7 sm:p-12";

function CardHead({ n, kicker, title, children }: { n: string; kicker: string; title?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-5">
      <div>
        <p className="flex items-center gap-3 font-mono-tech text-[10.5px] uppercase tracking-[0.3em] text-dust">
          <span className="text-gold">{n}</span>
          <span className="h-px w-8 bg-line-strong" />
          {kicker}
        </p>
        {title && <h3 className="font-display mt-4 text-[26px] leading-[1.05] text-bone sm:text-[34px]">{title}</h3>}
      </div>
      {children}
    </div>
  );
}

function Pills<T extends string>({ items, value, onChange, id }: { items: { k: T; label: string }[]; value: T; onChange: (k: T) => void; id: string }) {
  return (
    <div className="glass-pill flex flex-wrap gap-1 rounded-full p-1">
      {items.map((it) => (
        <button
          key={it.k}
          type="button"
          onClick={() => onChange(it.k)}
          aria-pressed={value === it.k}
          className={`relative h-8 rounded-full px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] transition-colors ${
            value === it.k ? "text-void" : "text-sand hover:text-bone"
          }`}
        >
          {value === it.k && <motion.span layoutId={id} className="absolute inset-0 rounded-full bg-bone" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
          <span className="relative">{it.label}</span>
        </button>
      ))}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 1. Sign-off numbers                                                  */
/* ------------------------------------------------------------------ */

const SIGNOFF = [
  { v: "+2.18 ns", k: "worst setup slack after routing at 100 MHz", tag: "WNS" },
  { v: "0 / 5,788", k: "timing paths violating (TNS 0.000)", tag: "Paths" },
  { v: "0", k: "DRC violations, 0 connectivity errors over 5,000 nets", tag: "Verify" },
  { v: "80.5 %", k: "placement density, 0.00 % routing overflow", tag: "Density" },
  { v: "3,968", k: "standard cells · 18,028 µm² cell area", tag: "Cells" },
  { v: "162 × 160 µm", k: "die (core 156.2 × 153.9 µm), GPDK045, 11 metals", tag: "Die" },
];

function Signoff() {
  return (
    <div className={`${CARD} lux-card--gold`}>
      <CardHead n="01" kicker="Sign-off · Innovus post-route" title="It closes timing, and it is clean." />
      <div className="mt-10 grid gap-px overflow-hidden rounded-[20px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-3">
        {SIGNOFF.map((s) => (
          <div key={s.tag} className="bg-[#07080c]/95 px-6 py-6">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.26em] text-gold">{s.tag}</p>
            <p className="font-display mt-3 text-[34px] leading-none text-bone sm:text-[40px]">{s.v}</p>
            <p className="mt-3 text-[13.5px] leading-snug text-sand">{s.k}</p>
          </div>
        ))}
      </div>
      <p className="mt-6 text-[13px] leading-relaxed text-dust">
        Library fast_vdd1v0 (PVT 1.1 V, 0 °C), 10 ns clock. Still open: 25 nets over the max-transition limit (worst −0.96 ns), the
        next thing to fix with buffering.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 2. Architecture                                                      */
/* ------------------------------------------------------------------ */

type BlockId = "pc" | "imem" | "dec" | "rf" | "alu" | "wb" | "dmem";
const BLOCKS: Record<BlockId, { x: number; y: number; w: number; h: number; t: string; s: string; gold?: boolean; body: string[] }> = {
  pc: { x: 30, y: 200, w: 110, h: 90, t: "PC", s: "6-bit", body: ["Resets to 0 and steps by one every clock.", "While load_en is high it also walks the instruction memory so the testbench can write a program into it."] },
  imem: { x: 180, y: 160, w: 170, h: 170, t: "Instruction memory", s: "64 × 32-bit", gold: true, body: ["Holds the program. Its own bus, separate from data: that split is what makes it Harvard.", "Asynchronous read: instr_mem[pc] goes straight to decode."] },
  dec: { x: 400, y: 160, w: 160, h: 170, t: "Decode", s: "opcode [31:26]", body: ["Splits the 32-bit word into fields.", "For ALU ops (format e) it drives Rsrc1 = [4:0] and Rsrc2 = [9:5] into the register file."] },
  rf: { x: 610, y: 160, w: 170, h: 170, t: "Register file", s: "32 × 8-bit", body: ["Two asynchronous read ports (A, B) and one synchronous write port.", "Written on the rising edge when reg_write_en is high."] },
  alu: { x: 830, y: 175, w: 130, h: 140, t: "ALU", s: "8-bit", body: ["ADD, SUB, OR, XOR and NOT in this top-level build.", "MUL, DIV and the shifts are decoded; their datapaths were built as separate pipelined units (section 04)."] },
  wb: { x: 1010, y: 160, w: 160, h: 170, t: "Write-back", s: "17 opcodes", body: ["Chooses what gets written and where: immediate (MOV #), ALU result, register or memory.", "Rdst = [25:21] for MOV/LOAD, [20:16] for ALU ops, store address [25:18]."] },
  dmem: { x: 1010, y: 400, w: 160, h: 100, t: "Data memory", s: "256 × 8-bit", gold: true, body: ["Separate data store, written on the clock edge when mem_write_en is high (STORE)."] },
};
const WIRES: { d: string; label?: string; lx?: number; ly?: number; gold?: boolean }[] = [
  { d: "M140 245 H180", label: "6", lx: 160, ly: 236 },
  { d: "M350 245 H400", label: "32", lx: 375, ly: 236, gold: true },
  { d: "M560 225 H610", label: "Rs1", lx: 585, ly: 216 },
  { d: "M560 265 H610", label: "Rs2", lx: 585, ly: 286 },
  { d: "M780 220 H830", label: "A", lx: 805, ly: 211 },
  { d: "M780 270 H830", label: "B", lx: 805, ly: 291 },
  { d: "M960 245 H1010", label: "C", lx: 985, ly: 236 },
  { d: "M1090 330 V400", label: "mem", lx: 1112, ly: 370, gold: true },
  { d: "M1090 160 V110 H695 V160", label: "write-back · 8-bit data + Rdst", lx: 892, ly: 100 },
  { d: "M480 160 V70 H1090 V160", label: "instruction → write-back (opcode, Rdst, #imm)", lx: 785, ly: 60, gold: true },
];

function Architecture() {
  const reduce = useReducedMotion();
  const [sel, setSel] = useState<BlockId>("imem");
  const b = BLOCKS[sel];
  return (
    <div className={CARD}>
      <CardHead n="02" kicker="Architecture" title="One instruction, one clock, two memories">
        <p className="max-w-[340px] text-[13.5px] leading-relaxed text-sand">Hover or tap a block. The gold paths are the program side, the blue paths are data.</p>
      </CardHead>

      <div className="mt-10 grid gap-8 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="overflow-x-auto rounded-[20px] border border-white/[0.07] bg-[#06070b] p-4">
          <svg viewBox="0 0 1200 540" className="min-w-[760px]" role="img" aria-label="Block diagram of the 8-bit Harvard processor datapath">
            <defs>
              <pattern id="hv-grid" width="20" height="20" patternUnits="userSpaceOnUse">
                <path d="M20 0H0V20" fill="none" stroke="rgba(143,179,255,0.06)" strokeWidth="1" />
              </pattern>
              <filter id="hv-glow" x="-50%" y="-50%" width="200%" height="200%">
                <feGaussianBlur stdDeviation="4" />
              </filter>
            </defs>
            <rect width="1200" height="540" fill="url(#hv-grid)" />
            <text x="30" y="40" fill="rgba(201,218,254,0.45)" fontSize="11" letterSpacing="3" fontFamily="var(--font-plex-mono), monospace">
              PROCESSOR_TOP · CLK 100 MHZ · SINGLE-CYCLE
            </text>
            <text x="30" y="515" fill="rgba(227,176,98,0.6)" fontSize="11" letterSpacing="3" fontFamily="var(--font-plex-mono), monospace">
              HARVARD: PROGRAM AND DATA ON SEPARATE MEMORIES AND BUSES
            </text>

            {WIRES.map((w, i) => (
              <g key={i}>
                <path d={w.d} fill="none" stroke={w.gold ? "rgba(227,176,98,0.55)" : "rgba(143,179,255,0.5)"} strokeWidth="2" />
                {!reduce && (
                  <circle r="3.5" fill={w.gold ? "#E3B062" : "#C9DAFE"} filter="url(#hv-glow)">
                    <animateMotion dur={`${2.2 + (i % 4) * 0.35}s`} repeatCount="indefinite" path={w.d} begin={`${i * 0.25}s`} />
                  </circle>
                )}
                {!reduce && (
                  <circle r="2" fill={w.gold ? "#FFE3B0" : "#FFFFFF"}>
                    <animateMotion dur={`${2.2 + (i % 4) * 0.35}s`} repeatCount="indefinite" path={w.d} begin={`${i * 0.25}s`} />
                  </circle>
                )}
                {w.label && (
                  <text x={w.lx} y={w.ly} textAnchor="middle" fill="rgba(201,218,254,0.55)" fontSize="10" letterSpacing="1.5" fontFamily="var(--font-plex-mono), monospace">
                    {w.label}
                  </text>
                )}
              </g>
            ))}

            {(Object.keys(BLOCKS) as BlockId[]).map((id) => {
              const k = BLOCKS[id];
              const on = sel === id;
              const c = k.gold ? "227,176,98" : "143,179,255";
              return (
                <g
                  key={id}
                  onMouseEnter={() => setSel(id)}
                  onFocus={() => setSel(id)}
                  onClick={() => setSel(id)}
                  tabIndex={0}
                  role="button"
                  aria-label={`${k.t}, ${k.s}`}
                  className="cursor-pointer outline-none"
                >
                  <rect x={k.x} y={k.y} width={k.w} height={k.h} rx="16" fill={on ? `rgba(${c},0.14)` : "rgba(12,14,22,0.92)"} stroke={`rgba(${c},${on ? 0.95 : 0.4})`} strokeWidth={on ? 2 : 1.2} style={{ transition: "all .3s" }} />
                  {on && <rect x={k.x} y={k.y} width={k.w} height={k.h} rx="16" fill="none" stroke={`rgb(${c})`} strokeWidth="6" opacity="0.25" filter="url(#hv-glow)" />}
                  <text x={k.x + 16} y={k.y + 30} fill="#F4F3EF" fontSize="15" fontFamily="var(--font-display), sans-serif" fontWeight="600">
                    {k.t}
                  </text>
                  <text x={k.x + 16} y={k.y + 50} fill={`rgba(${c},0.85)`} fontSize="10.5" letterSpacing="1.5" fontFamily="var(--font-plex-mono), monospace">
                    {k.s.toUpperCase()}
                  </text>
                  {id === "imem" || id === "rf" || id === "dmem"
                    ? Array.from({ length: id === "dmem" ? 3 : 6 }, (_, r) => (
                        <rect key={r} x={k.x + 16} y={k.y + 66 + r * 14} width={k.w - 32} height="8" rx="2" fill={`rgba(${c},${0.08 + (r % 2) * 0.06})`} />
                      ))
                    : null}
                  {id === "alu" && <path d={`M${k.x + 30} ${k.y + 70} L${k.x + 100} ${k.y + 85} V${k.y + 115} L${k.x + 30} ${k.y + 130} V${k.y + 105} L${k.x + 45} ${k.y + 100} L${k.x + 30} ${k.y + 95} Z`} fill="none" stroke={`rgba(${c},0.6)`} strokeWidth="1.5" />}
                  {id === "dec" && (
                    <g fontFamily="var(--font-plex-mono), monospace" fontSize="9.5" fill="rgba(201,218,254,0.6)">
                      <text x={k.x + 16} y={k.y + 84}>[31:26] op</text>
                      <text x={k.x + 16} y={k.y + 102}>[25:21] Rdst a–c</text>
                      <text x={k.x + 16} y={k.y + 120}>[20:16] Rdst e</text>
                      <text x={k.x + 16} y={k.y + 138}>[9:5] [4:0] Rsrc</text>
                    </g>
                  )}
                  {id === "pc" && <text x={k.x + 16} y={k.y + 76} fill="rgba(201,218,254,0.55)" fontSize="10" fontFamily="var(--font-plex-mono), monospace">pc ← pc + 1</text>}
                  {id === "wb" && (
                    <g fontFamily="var(--font-plex-mono), monospace" fontSize="9.5" fill="rgba(201,218,254,0.6)">
                      <text x={k.x + 16} y={k.y + 84}>reg_write_en</text>
                      <text x={k.x + 16} y={k.y + 102}>mem_write_en</text>
                      <text x={k.x + 16} y={k.y + 120}>data ← #imm | C</text>
                    </g>
                  )}
                </g>
              );
            })}
          </svg>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={sel}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="rounded-[20px] border border-white/[0.07] bg-white/[0.025] p-6"
          >
            <p className={`font-mono-tech text-[10px] uppercase tracking-[0.26em] ${b.gold ? "text-gold" : "text-blue"}`}>{b.s}</p>
            <p className="font-display mt-3 text-[26px] leading-tight text-bone">{b.t}</p>
            {b.body.map((t) => (
              <p key={t} className="mt-3 text-[14px] leading-relaxed text-sand">
                {t}
              </p>
            ))}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 3. ISA                                                               */
/* ------------------------------------------------------------------ */

const OPS: { op: string; m: string; f: "a" | "b" | "c" | "d" | "e"; d: string }[] = [
  { op: "000000", m: "MOV #", f: "a", d: "Rdst ← 8-bit immediate" },
  { op: "000001", m: "MOV", f: "b", d: "Rdst ← register" },
  { op: "000010", m: "LOAD", f: "c", d: "Rdst ← data memory" },
  { op: "000011", m: "STORE", f: "d", d: "data memory[addr] ← value" },
  { op: "000100", m: "ADD", f: "e", d: "Rdst ← Rs1 + Rs2" },
  { op: "000101", m: "SUB", f: "e", d: "Rdst ← Rs1 − Rs2" },
  { op: "000110", m: "NEG", f: "e", d: "Rdst ← −Rs1" },
  { op: "000111", m: "MUL", f: "e", d: "Rdst ← Rs1 × Rs2 (low byte)" },
  { op: "001000", m: "DIV", f: "e", d: "Rdst ← Rs1 ÷ Rs2" },
  { op: "001001", m: "OR", f: "e", d: "Rdst ← Rs1 | Rs2" },
  { op: "001010", m: "XOR", f: "e", d: "Rdst ← Rs1 ^ Rs2" },
  { op: "001011", m: "NAND", f: "e", d: "Rdst ← ~(Rs1 & Rs2)" },
  { op: "001100", m: "NOR", f: "e", d: "Rdst ← ~(Rs1 | Rs2)" },
  { op: "001101", m: "XNOR", f: "e", d: "Rdst ← ~(Rs1 ^ Rs2)" },
  { op: "001110", m: "NOT", f: "e", d: "Rdst ← ~Rs1" },
  { op: "001111", m: "LLSH", f: "e", d: "Rdst ← Rs1 << Rs2" },
  { op: "010000", m: "LRSH", f: "e", d: "Rdst ← Rs1 >> Rs2" },
];

type Field = { hi: number; lo: number; name: string; tone: "op" | "dst" | "src" | "imm" | "addr" | "x" };
const FORMATS: Record<"a" | "d" | "e", Field[]> = {
  a: [
    { hi: 31, lo: 26, name: "opcode", tone: "op" },
    { hi: 25, lo: 21, name: "Rdst", tone: "dst" },
    { hi: 20, lo: 8, name: "—", tone: "x" },
    { hi: 7, lo: 0, name: "immediate", tone: "imm" },
  ],
  d: [
    { hi: 31, lo: 26, name: "opcode", tone: "op" },
    { hi: 25, lo: 18, name: "dst address", tone: "addr" },
    { hi: 17, lo: 0, name: "—", tone: "x" },
  ],
  e: [
    { hi: 31, lo: 26, name: "opcode", tone: "op" },
    { hi: 25, lo: 21, name: "—", tone: "x" },
    { hi: 20, lo: 16, name: "Rdst", tone: "dst" },
    { hi: 15, lo: 10, name: "—", tone: "x" },
    { hi: 9, lo: 5, name: "Rsrc2", tone: "src" },
    { hi: 4, lo: 0, name: "Rsrc1", tone: "src" },
  ],
};
const TONE: Record<Field["tone"], string> = {
  op: "bg-gold/25 text-gold border-gold/40",
  dst: "bg-[#8FB3FF]/20 text-[#C9DAFE] border-[#8FB3FF]/40",
  src: "bg-[#8FB3FF]/10 text-[#C9DAFE] border-[#8FB3FF]/25",
  imm: "bg-white/10 text-bone border-white/25",
  addr: "bg-white/10 text-bone border-white/25",
  x: "bg-white/[0.02] text-dust border-white/[0.06]",
};

function Isa() {
  const [i, setI] = useState(10);
  const op = OPS[i];
  const fmt = op.f === "a" || op.f === "b" || op.f === "c" ? "a" : op.f === "d" ? "d" : "e";
  const fields = FORMATS[fmt].map((f) => (f.tone === "op" ? f : fmt === "a" && op.f !== "a" && f.tone === "imm" ? { ...f, name: "—", tone: "x" as const } : f));
  return (
    <div className={CARD}>
      <CardHead n="03" kicker="Instruction set" title="32-bit words, 6-bit opcodes, 17 instructions" />
      <div className="mt-10">
        <div className="flex overflow-hidden rounded-[14px] border border-white/[0.08]">
          {fields.map((f) => (
            <div key={`${f.hi}`} style={{ flexGrow: f.hi - f.lo + 1 }} className={`flex min-w-0 flex-col justify-between border-r px-2 py-3 last:border-r-0 sm:px-3 ${TONE[f.tone]}`}>
              <span className="flex justify-between font-mono-tech text-[9px] opacity-70">
                <span>{f.hi}</span>
                {f.hi !== f.lo && <span>{f.lo}</span>}
              </span>
              <span className="mt-3 truncate font-mono-tech text-[10.5px] uppercase tracking-[0.12em] sm:text-[11.5px]">{f.tone === "op" ? op.op : f.name}</span>
            </div>
          ))}
        </div>
        <p className="mt-4 font-mono-tech text-[11px] uppercase tracking-[0.2em] text-dust">
          Format {op.f} · <span className="text-bone">{op.m}</span> · {op.d}
        </p>
      </div>

      <div className="mt-8 grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {OPS.map((o, k) => (
          <button
            key={o.op}
            type="button"
            onMouseEnter={() => setI(k)}
            onClick={() => setI(k)}
            className={`rounded-[14px] border px-3.5 py-3 text-left transition-colors ${
              k === i ? "border-gold/60 bg-gold/[0.08]" : "border-white/[0.07] bg-white/[0.02] hover:border-white/20"
            }`}
          >
            <span className="block font-display text-[16px] text-bone">{o.m}</span>
            <span className="mt-1 block font-mono-tech text-[10px] tracking-[0.12em] text-dust">{o.op}</span>
          </button>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 4. The test program, replayed                                        */
/* ------------------------------------------------------------------ */

const PROG = [
  { hex: "00200001", asm: "MOV R1, #01", rd: 1, v: 0x01 },
  { hex: "00400002", asm: "MOV R2, #02", rd: 2, v: 0x02 },
  { hex: "00600004", asm: "MOV R3, #04", rd: 3, v: 0x04 },
  { hex: "00800008", asm: "MOV R4, #08", rd: 4, v: 0x08 },
  { hex: "00A00010", asm: "MOV R5, #10", rd: 5, v: 0x10 },
  { hex: "00C00020", asm: "MOV R6, #20", rd: 6, v: 0x20 },
  { hex: "28070022", asm: "XOR R7, R1, R2", rd: 7, v: 0x03 },
  { hex: "28080064", asm: "XOR R8, R3, R4", rd: 8, v: 0x0c },
  { hex: "280900A6", asm: "XOR R9, R5, R6", rd: 9, v: 0x30 },
  { hex: "240A00E8", asm: "OR R10, R7, R8", rd: 10, v: 0x0f },
  { hex: "240B0149", asm: "OR R11, R10, R9", rd: 11, v: 0x3f },
  { hex: "380C000B", asm: "NOT R12, R11", rd: 12, v: 0xc0 },
];
const hx = (v: number) => v.toString(16).toUpperCase().padStart(2, "0");

function ProgramRun() {
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, { margin: "-120px" });
  const reduce = useReducedMotion();
  const [pc, setPc] = useState(-1);
  const [playing, setPlaying] = useState(true);

  useEffect(() => {
    if (!inView || !playing) return;
    const id = window.setInterval(() => setPc((p) => (p >= PROG.length + 2 ? -1 : p + 1)), reduce ? 400 : 900);
    return () => window.clearInterval(id);
  }, [inView, playing, reduce]);

  const regs = Array.from({ length: 32 }, (_, r) => {
    const w = PROG.findIndex((p) => p.rd === r);
    return w >= 0 && w <= pc ? PROG[w].v : null;
  });

  return (
    <div ref={ref} className={CARD}>
      <CardHead n="04" kicker="Simulation · tb_processor" title="The test program, replayed cycle by cycle">
        <div className="flex gap-2">
          <button type="button" onClick={() => setPlaying((p) => !p)} className="glass-pill rounded-full px-5 py-2.5 font-mono-tech text-[10.5px] uppercase tracking-[0.22em] text-sand hover:text-bone">
            {playing ? "❚❚ Pause" : "▶ Play"}
          </button>
          <button
            type="button"
            onClick={() => {
              setPlaying(false);
              setPc((p) => Math.min(PROG.length - 1, p + 1));
            }}
            className="glass-pill rounded-full px-5 py-2.5 font-mono-tech text-[10.5px] uppercase tracking-[0.22em] text-sand hover:text-bone"
          >
            Step →
          </button>
        </div>
      </CardHead>

      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <ol className="space-y-1.5">
          {PROG.map((p, k) => {
            const done = k < pc;
            const now = k === pc;
            return (
              <li
                key={p.hex}
                className={`grid grid-cols-[28px_92px_minmax(0,1fr)_56px] items-center gap-3 rounded-[12px] px-3 py-2 font-mono-tech text-[12px] transition-colors duration-300 ${
                  now ? "bg-gold/[0.12] text-bone" : done ? "text-sand" : "text-dust"
                }`}
              >
                <span className={now ? "text-gold" : ""}>{String(k).padStart(2, "0")}</span>
                <span className="tracking-[0.08em]">{p.hex}</span>
                <span className="truncate">{p.asm}</span>
                <span className={`text-right ${now ? "text-gold" : done ? "text-[#C9DAFE]" : ""}`}>{done || now ? `0x${hx(p.v)}` : "··"}</span>
              </li>
            );
          })}
        </ol>

        <div>
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.26em] text-dust">Register file · 32 × 8-bit</p>
          <div className="mt-4 grid grid-cols-8 gap-1.5">
            {regs.map((v, r) => {
              const hot = PROG[pc]?.rd === r;
              return (
                <div
                  key={r}
                  className={`relative rounded-[10px] border px-1.5 py-2 text-center transition-all duration-500 ${
                    hot ? "border-gold/70 bg-gold/15 shadow-[0_0_24px_-6px_rgba(227,176,98,0.8)]" : v !== null ? "border-[#8FB3FF]/35 bg-[#8FB3FF]/[0.07]" : "border-white/[0.06] bg-white/[0.015]"
                  }`}
                >
                  <span className="block font-mono-tech text-[8.5px] text-dust">R{r}</span>
                  <span className={`block font-mono-tech text-[12px] ${hot ? "text-gold" : v !== null ? "text-bone" : "text-dust/50"}`}>{v !== null ? hx(v) : "xx"}</span>
                </div>
              );
            })}
          </div>
          <p className="mt-6 text-[13.5px] leading-relaxed text-sand">
            R1–R6 are loaded with one-hot bytes, then pairs are XORed, ORed and finally inverted: R12 = ~(0x3F) = <span className="text-gold">0xC0</span>. The same values
            appear on <span className="font-mono-tech text-[12px]">data_to_write</span> in the SimVision waveform below, one per 10 ns clock.
          </p>
        </div>
      </div>

      <div className="mt-8 overflow-hidden rounded-[16px] border border-white/[0.07]">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={asset("/projects/harvard/waveform.webp")} alt="SimVision waveform: data_to_write steps 01 02 04 08 10 20 03 0C 30 0F 3F C0 while write_reg_addr counts 01 to 0C" className="w-full" loading="lazy" />
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 5. Arithmetic units: theory + pipelined vs combinational            */
/* ------------------------------------------------------------------ */

type Unit = {
  k: string;
  name: string;
  algo: string;
  theory: string[];
  stages: string;
  rows: { m: string; comb: number; pipe: number; unit: string; fmt?: (v: number) => string }[];
  diagram: "prefix" | "wallace" | "divider" | "shifter";
};
const UNITS: Unit[] = [
  {
    k: "cla",
    name: "8-bit carry look-ahead adder",
    algo: "Recursive doubling (parallel prefix)",
    theory: [
      "Every bit first makes a generate g = a·b and a propagate p = a ⊕ b. The carry recurrence cᵢ = gᵢ + pᵢ·cᵢ₋₁ is then solved in log₂8 = 3 prefix stages with strides 1, 2 and 4, instead of rippling through 8 bits.",
      "Each dot operator (g, p) ∘ (g′, p′) = (g + p·g′, p·p′) is built from two 4:1 muxes. The pipelined version puts registers between P/G generation, the prefix tree and the sum stage.",
    ],
    stages: "3-stage pipeline",
    rows: [
      { m: "Critical path", comb: 227, pipe: 121, unit: "ps" },
      { m: "Area", comb: 99.864, pipe: 594.396, unit: "µm²" },
      { m: "Cells", comb: 47, pipe: 148, unit: "" },
      { m: "Leakage", comb: 6.271, pipe: 36.294, unit: "nW" },
    ],
    diagram: "prefix",
  },
  {
    k: "wallace",
    name: "8 × 8 Wallace-tree multiplier",
    algo: "Carry-save reduction, O(log n) depth",
    theory: [
      "Eight partial products (A AND each bit of B) are squeezed with rows of full adders used as 3:2 carry-save compressors, 8 → 6 → 4 → 3 → 2 rows, with no carry propagation until the very end.",
      "One 16-bit ripple adder then adds the last two rows. The 3-stage version registers between reduction levels, giving a new 16-bit product every clock after a 3-cycle latency.",
    ],
    stages: "3-stage pipeline",
    rows: [
      { m: "Critical path", comb: 693, pipe: 512, unit: "ps" },
      { m: "Area", comb: 391.59, pipe: 971.622, unit: "µm²" },
      { m: "Cells", comb: 128, pipe: 224, unit: "" },
    ],
    diagram: "wallace",
  },
  {
    k: "div",
    name: "8-bit non-restoring divider",
    algo: "Add or subtract by the sign of the remainder",
    theory: [
      "Each iteration shifts the partial remainder left and, instead of restoring it after a failed subtraction, decides from its sign: subtract the divisor if it is positive, add it if it is negative. The quotient bit is the inverted sign.",
      "Eight identical iteration cells are cascaded, then a final correction fixes a negative remainder. The pipelined build puts registers after every iteration: 8 cycles of latency, then one result per clock.",
    ],
    stages: "8-stage pipeline",
    rows: [
      { m: "Critical path", comb: 3555, pipe: 516, unit: "ps" },
      { m: "Area", comb: 536.94, pipe: 1772.586, unit: "µm²" },
      { m: "Cells", comb: 172, pipe: 372, unit: "" },
      { m: "Leakage", comb: 35.587, pipe: 112.825, unit: "nW" },
    ],
    diagram: "divider",
  },
  {
    k: "shift",
    name: "8-bit logarithmic shifter",
    algo: "Shift by 1, 2, 4 in three mux columns",
    theory: [
      "A barrel-style log shifter decomposes any shift amount 0–7 into its binary digits: stage k shifts by 2ᵏ or passes through, so 3 columns of 2:1 muxes cover every shift. Left and right versions were both built.",
      "The pipelined variant registers each mux column, trading area for a shorter register-to-register path.",
    ],
    stages: "3-stage pipeline",
    rows: [
      { m: "Critical path", comb: 213, pipe: 180, unit: "ps" },
      { m: "Area", comb: 108.414, pipe: 243.846, unit: "µm²" },
      { m: "Leakage", comb: 6.287, pipe: 13.814, unit: "nW" },
    ],
    diagram: "shifter",
  },
];

function UnitDiagram({ kind }: { kind: Unit["diagram"] }) {
  const mono = { fontFamily: "var(--font-plex-mono), monospace" };
  if (kind === "prefix") {
    const xs = Array.from({ length: 8 }, (_, i) => 30 + (7 - i) * 40);
    return (
      <svg viewBox="0 0 392 210" className="w-full">
        {xs.map((x, i) => (
          <g key={i}>
            <line x1={x} y1="20" x2={x} y2="190" stroke="rgba(143,179,255,0.25)" />
            <text x={x} y="14" textAnchor="middle" fill="rgba(201,218,254,0.6)" fontSize="9" style={mono}>
              {i}
            </text>
          </g>
        ))}
        {[1, 2, 4].map((s, st) =>
          xs.map((x, i) => {
            const y = 60 + st * 50;
            if (i < s) return <rect key={`${s}-${i}`} x={x - 4} y={y - 4} width="8" height="8" fill="none" stroke="rgba(201,218,254,0.35)" />;
            return (
              <g key={`${s}-${i}`}>
                <line x1={xs[i - s]} y1={y - 30} x2={x} y2={y} stroke="rgba(227,176,98,0.55)" />
                <circle cx={x} cy={y} r="6" fill="#E3B062" />
              </g>
            );
          }),
        )}
        {["stride 1", "stride 2", "stride 4"].map((t, k) => (
          <text key={t} x="388" y={64 + k * 50} textAnchor="end" fill="rgba(227,176,98,0.7)" fontSize="8.5" style={mono}>
            {t}
          </text>
        ))}
      </svg>
    );
  }
  if (kind === "wallace") {
    const levels = [8, 6, 4, 3, 2];
    return (
      <svg viewBox="0 0 340 210" className="w-full">
        {levels.map((n, l) => (
          <g key={l}>
            {Array.from({ length: n }, (_, r) =>
              Array.from({ length: 8 }, (_, c) => <circle key={`${r}-${c}`} cx={60 + l * 58 + c * 5.4 - r * 2} cy={30 + r * 19} r="1.9" fill={l === 4 ? "#E3B062" : "rgba(201,218,254,0.75)"} />),
            )}
            <text x={78 + l * 58} y="200" textAnchor="middle" fill="rgba(201,218,254,0.6)" fontSize="9" style={mono}>
              {n} rows
            </text>
            {l < 4 && (
              <text x={108 + l * 58} y="100" textAnchor="middle" fill="rgba(227,176,98,0.7)" fontSize="11">
                →
              </text>
            )}
          </g>
        ))}
      </svg>
    );
  }
  if (kind === "divider") {
    return (
      <svg viewBox="0 0 340 210" className="w-full">
        {Array.from({ length: 8 }, (_, i) => (
          <g key={i}>
            <rect x={12 + i * 40} y="70" width="32" height="56" rx="8" fill="rgba(143,179,255,0.08)" stroke="rgba(143,179,255,0.5)" />
            <text x={28 + i * 40} y="96" textAnchor="middle" fill="#F4F3EF" fontSize="10" style={mono}>
              ±D
            </text>
            <text x={28 + i * 40} y="114" textAnchor="middle" fill="rgba(227,176,98,0.8)" fontSize="9" style={mono}>
              q{7 - i}
            </text>
            {i < 7 && <line x1={44 + i * 40} y1="98" x2={52 + i * 40} y2="98" stroke="rgba(227,176,98,0.7)" />}
            <line x1={28 + i * 40} y1="70" x2={28 + i * 40} y2="46" stroke="rgba(201,218,254,0.3)" strokeDasharray="2 3" />
          </g>
        ))}
        <text x="170" y="36" textAnchor="middle" fill="rgba(201,218,254,0.6)" fontSize="9" style={mono}>
          sign(R) = 0 → R − D · sign(R) = 1 → R + D
        </text>
        <text x="170" y="160" textAnchor="middle" fill="rgba(227,176,98,0.75)" fontSize="9" style={mono}>
          8 iterations → final correction → Q, R
        </text>
      </svg>
    );
  }
  return (
    <svg viewBox="0 0 340 210" className="w-full">
      {[0, 1, 2].map((s) =>
        Array.from({ length: 8 }, (_, b) => {
          const x = 40 + s * 100;
          const y = 22 + b * 22;
          const src = b - (1 << s);
          return (
            <g key={`${s}-${b}`}>
              <rect x={x} y={y - 7} width="26" height="14" rx="4" fill="rgba(143,179,255,0.08)" stroke="rgba(143,179,255,0.45)" />
              <line x1={x - 74} y1={y} x2={x} y2={y} stroke="rgba(201,218,254,0.25)" />
              {src >= 0 && <line x1={x - 74} y1={22 + src * 22} x2={x} y2={y} stroke="rgba(227,176,98,0.55)" />}
            </g>
          );
        }),
      )}
      {["<<1", "<<2", "<<4"].map((t, s) => (
        <text key={t} x={53 + s * 100} y="204" textAnchor="middle" fill="rgba(227,176,98,0.75)" fontSize="9.5" style={mono}>
          {t}
        </text>
      ))}
    </svg>
  );
}

function Units() {
  const [k, setK] = useState(UNITS[0].k);
  const u = UNITS.find((x) => x.k === k)!;
  return (
    <div className={CARD}>
      <CardHead n="05" kicker="Arithmetic units · Genus, 45 nm" title="Pipelined or not: what each register buys">
        <Pills id="hv-unit" items={UNITS.map((x) => ({ k: x.k, label: x.k === "cla" ? "CLA" : x.k === "wallace" ? "Wallace" : x.k === "div" ? "Divider" : "Shifter" }))} value={k} onChange={setK} />
      </CardHead>

      <AnimatePresence mode="wait">
        <motion.div key={u.k} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -10 }} transition={{ duration: 0.3 }} className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.05fr)_minmax(0,1fr)]">
          <div>
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.24em] text-gold">{u.algo}</p>
            <p className="font-display mt-3 text-[28px] leading-tight text-bone">{u.name}</p>
            {u.theory.map((t) => (
              <p key={t} className="mt-4 text-[14.5px] leading-relaxed text-sand">
                {t}
              </p>
            ))}
            <div className="mt-6 rounded-[18px] border border-white/[0.07] bg-[#06070b] p-4">
              <UnitDiagram kind={u.diagram} />
            </div>
          </div>

          <div>
            <div className="flex items-center gap-5 font-mono-tech text-[10px] uppercase tracking-[0.22em]">
              <span className="inline-flex items-center gap-2 text-sand">
                <span className="h-2 w-5 rounded-full bg-[#C9DAFE]/50" /> Combinational
              </span>
              <span className="inline-flex items-center gap-2 text-gold">
                <span className="h-2 w-5 rounded-full bg-gold" /> {u.stages}
              </span>
            </div>
            <div className="mt-7 space-y-7">
              {u.rows.map((r) => {
                const max = Math.max(r.comb, r.pipe);
                const delta = r.m === "Critical path" ? `${(r.comb / r.pipe).toFixed(1)}× shorter` : `${(r.pipe / r.comb).toFixed(1)}× larger`;
                const fmt = (v: number) => (v >= 1000 ? v.toLocaleString("en-US", { maximumFractionDigits: 0 }) : String(+v.toFixed(1)));
                return (
                  <div key={r.m}>
                    <div className="flex items-baseline justify-between gap-3">
                      <span className="text-[14.5px] text-bone">{r.m}</span>
                      <span className={`font-mono-tech text-[10.5px] uppercase tracking-[0.18em] ${r.m === "Critical path" ? "text-gold" : "text-dust"}`}>{delta}</span>
                    </div>
                    {(["comb", "pipe"] as const).map((w) => (
                      <div key={w} className="mt-2.5 flex items-center gap-3">
                        <div className="lux-track relative h-[6px] flex-1 rounded-full">
                          <motion.div
                            className="absolute inset-y-0 left-0 rounded-full"
                            style={{ background: w === "pipe" ? "linear-gradient(90deg, rgba(227,176,98,0.35), #E3B062)" : "linear-gradient(90deg, rgba(201,218,254,0.12), rgba(201,218,254,0.55))" }}
                            initial={{ width: 0 }}
                            animate={{ width: `${(r[w] / max) * 100}%` }}
                            transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
                          />
                        </div>
                        <span className={`w-[96px] text-right font-mono-tech text-[11.5px] tabular-nums ${w === "pipe" ? "text-gold" : "text-sand"}`}>
                          {fmt(r[w])} {r.unit}
                        </span>
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
            <p className="mt-8 text-[13px] leading-relaxed text-dust">
              Same library and flow for both builds (Genus 20.11, fast_vdd1v0). Registers shorten the longest combinational path, so the clock can go faster,
              at the cost of flip-flop area, leakage and latency.
            </p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 6. Physical design flow                                              */
/* ------------------------------------------------------------------ */

const FLOW = [
  { t: "Synthesis", d: "Genus maps the RTL to fast_vdd1v0 cells under a 10 ns clock: 3,968 cells, 18,028 µm², 8.84 ns slack (critical path ≈ 1.17 ns, through the adder into the register file).", c: ["Genus 20.11", "syn_generic → map → opt"] },
  { t: "Floorplan", d: "Core sized by aspect ratio 0.985 at 80.5 % utilisation: 156.2 × 153.9 µm core inside a 162.2 × 159.98 µm die, 3 µm margins.", c: ["H/W 0.985", "util 0.80"] },
  { t: "Power plan", d: "VDD/VSS rings around the core on Metal11 (horizontal) and Metal10 (vertical), 0.5 µm wide; Metal10 stripes every 5 µm; SRoute drops the rails and pins.", c: ["rings M11/M10", "stripes M10 · 5 µm"] },
  { t: "Placement", d: "Full placement with pre-place optimisation; 1,920 scan flip-flops (SDFFQX1) carry the register file and data memory.", c: ["placeDesign", "1,920 SDFFQX1"] },
  { t: "Clock tree", d: "CTS with CLKBUFX/CLKINVX cells; setup re-checked pre- and post-CTS: WNS stays at +2.177 ns.", c: ["ccopt", "WNS +2.177 ns"] },
  { t: "Route", d: "NanoRoute global + detail routing across Metal1–Metal11 with antenna fixing, wire and via optimisation.", c: ["NanoRoute", "M1–M11"] },
  { t: "Verify + GDS", d: "verify_drc: 0 violations in 4 sub-areas. verify_connectivity: 0 errors, 0 warnings. Streamed out to processor_top.gds.", c: ["0 DRC", "0 opens"] },
];

function PdFlow() {
  const [a, setA] = useState(0);
  return (
    <div className={CARD}>
      <CardHead n="06" kicker="Physical design · Innovus 20.14" title="From netlist to GDSII in seven steps" />
      <div className="mt-10 grid gap-8 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
        <ol className="relative">
          <span aria-hidden className="absolute bottom-5 left-[21px] top-5 w-px bg-gradient-to-b from-gold/60 via-[#8FB3FF]/40 to-gold/60" />
          {FLOW.map((f, i) => (
            <li key={f.t}>
              <button type="button" onMouseEnter={() => setA(i)} onClick={() => setA(i)} className="group flex w-full items-center gap-5 py-2.5 text-left">
                <span
                  className={`relative z-[1] grid h-11 w-11 shrink-0 place-items-center rounded-full border font-mono-tech text-[11px] transition-all ${
                    a === i ? "border-gold bg-[#1a1408] text-gold shadow-[0_0_24px_-4px_rgba(227,176,98,0.7)]" : "border-white/15 bg-[#0a0d16] text-dust group-hover:text-bone"
                  }`}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className={`font-display text-[20px] transition-colors ${a === i ? "text-bone" : "text-sand group-hover:text-bone"}`}>{f.t}</span>
              </button>
            </li>
          ))}
        </ol>
        <AnimatePresence mode="wait">
          <motion.div key={a} initial={{ opacity: 0, x: 12 }} animate={{ opacity: 1, x: 0 }} exit={{ opacity: 0, x: -12 }} transition={{ duration: 0.28 }} className="self-center rounded-[22px] border border-white/[0.07] bg-white/[0.025] p-7">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.26em] text-gold">Step {String(a + 1).padStart(2, "0")}</p>
            <p className="font-display mt-3 text-[30px] leading-tight text-bone">{FLOW[a].t}</p>
            <p className="mt-4 text-[15px] leading-relaxed text-sand">{FLOW[a].d}</p>
            <div className="mt-6 flex flex-wrap gap-2">
              {FLOW[a].c.map((c) => (
                <span key={c} className="rounded-full border border-white/10 px-3.5 py-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-[#C9DAFE]">
                  {c}
                </span>
              ))}
            </div>
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 7. The die                                                           */
/* ------------------------------------------------------------------ */

const LAYERS = [
  { k: "cells", label: "Cells", note: "4,737 placed standard-cell outlines (COMP layer)" },
  { k: "m1", label: "Metal1", note: "Local wiring and the VDD/VSS rails along every row" },
  { k: "m2", label: "Metal2", note: "Vertical signal routing, 33.7 k shapes" },
  { k: "m3", label: "Metal3", note: "Horizontal signal routing, 24.2 k shapes" },
  { k: "m45", label: "Metal4–5", note: "Longer upper-level routes" },
  { k: "power", label: "Power grid", note: "Metal6/10 stripes and the Metal10/11 core ring" },
] as const;

function Die() {
  const [on, setOn] = useState<Record<string, boolean>>({ cells: true, m1: true, m2: true, m3: true, m45: true, power: true });
  const [lens, setLens] = useState<{ x: number; y: number } | null>(null);
  const [view, setView] = useState<"render" | "innovus">("render");
  return (
    <div className={`${CARD} lux-card--gold`}>
      <CardHead n="07" kicker="The die · processor_top.gds" title="162 µm of silicon, layer by layer">
        <Pills
          id="hv-die"
          items={[
            { k: "render", label: "GDS render" },
            { k: "innovus", label: "Innovus view" },
          ]}
          value={view}
          onChange={setView}
        />
      </CardHead>

      <div className="mt-10 grid gap-10 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,0.75fr)]">
        <div
          className="relative mx-auto aspect-[162.2/159.98] w-full max-w-[640px] overflow-hidden rounded-[18px] border border-white/10 bg-[#05060a] shadow-[0_40px_90px_-30px_rgba(0,0,0,0.9)]"
          onMouseMove={(e) => {
            if (view !== "render") return;
            const r = e.currentTarget.getBoundingClientRect();
            setLens({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
          }}
          onMouseLeave={() => setLens(null)}
        >
          {view === "render" ? (
            <>
              {LAYERS.map((l) => (
                // eslint-disable-next-line @next/next/no-img-element
                <img
                  key={l.k}
                  src={asset(`/projects/harvard/layer-${l.k}.webp`)}
                  alt=""
                  aria-hidden
                  loading="lazy"
                  className="absolute inset-0 h-full w-full transition-opacity duration-500"
                  style={{ opacity: on[l.k] ? 1 : 0, mixBlendMode: l.k === "cells" ? "normal" : "screen" }}
                />
              ))}
              {lens && (
                <div
                  aria-hidden
                  className="pointer-events-none absolute h-40 w-40 -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold/60 shadow-[0_0_40px_-6px_rgba(227,176,98,0.6)]"
                  style={{
                    left: `${lens.x * 100}%`,
                    top: `${lens.y * 100}%`,
                    backgroundImage: `url(${asset("/projects/harvard/die.webp")})`,
                    backgroundSize: "600% 600%",
                    backgroundPosition: `${lens.x * 100}% ${lens.y * 100}%`,
                    backgroundColor: "#05060a",
                  }}
                />
              )}
              <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1.5 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-bone backdrop-blur">Hover to magnify 6×</span>
            </>
          ) : (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={asset("/projects/harvard/innovus-layout.webp")} alt="The routed processor layout as shown in Cadence Innovus" className="h-full w-full object-cover" loading="lazy" />
          )}
        </div>

        <div className="flex flex-col">
          {view === "render" ? (
            <>
              <p className="text-[14px] leading-relaxed text-sand">
                Rendered straight from the streamed-out GDS: every polygon of every layer, coloured per layer. Switch layers off to see how the routing is stacked.
              </p>
              <ul className="mt-6 space-y-2">
                {LAYERS.map((l) => (
                  <li key={l.k}>
                    <button
                      type="button"
                      onClick={() => setOn((o) => ({ ...o, [l.k]: !o[l.k] }))}
                      aria-pressed={on[l.k]}
                      className={`flex w-full items-center gap-4 rounded-[14px] border px-4 py-3 text-left transition-colors ${on[l.k] ? "border-white/15 bg-white/[0.04]" : "border-white/[0.05] opacity-50"}`}
                    >
                      <span className={`grid h-5 w-9 shrink-0 rounded-full p-0.5 transition-colors ${on[l.k] ? "bg-gold/80" : "bg-white/10"}`}>
                        <span className={`h-4 w-4 rounded-full bg-bone transition-transform ${on[l.k] ? "translate-x-4" : ""}`} />
                      </span>
                      <span>
                        <span className="block text-[14.5px] text-bone">{l.label}</span>
                        <span className="block text-[12.5px] text-dust">{l.note}</span>
                      </span>
                    </button>
                  </li>
                ))}
              </ul>
            </>
          ) : (
            <p className="text-[14px] leading-relaxed text-sand">
              The same layout in Cadence Innovus after NanoRoute: the gold power grid on top, signal routing underneath, and the standard-cell rows filling the core at 80 % density.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 8. Synthesis: free-running vs constrained                            */
/* ------------------------------------------------------------------ */

function SynthCompare() {
  const rows = [
    { k: "Cells", a: "3,974", b: "3,968" },
    { k: "Cell area", a: "18,034.3 µm²", b: "18,028.2 µm²" },
    { k: "Critical path", a: "1.18 ns", b: "1.17 ns (8.84 ns slack)" },
    { k: "Leakage", a: "0.91 µW", b: "0.93 µW" },
    { k: "Internal + net", a: "130.6 µW", b: "561.6 µW" },
  ];
  return (
    <div className={CARD}>
      <CardHead n="08" kicker="Synthesis reports" title="Unconstrained vs a 100 MHz clock" />
      <div className="mt-9 overflow-hidden rounded-[18px] border border-white/[0.07]">
        <div className="grid grid-cols-3 bg-white/[0.04] px-5 py-3 font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">
          <span>Metric</span>
          <span>No constraint</span>
          <span className="text-gold">create_clock 10 ns</span>
        </div>
        {rows.map((r) => (
          <div key={r.k} className="grid grid-cols-3 border-t border-white/[0.06] px-5 py-4 text-[14px]">
            <span className="text-sand">{r.k}</span>
            <span className="font-mono-tech text-[12.5px] text-bone">{r.a}</span>
            <span className="font-mono-tech text-[12.5px] text-bone">{r.b}</span>
          </div>
        ))}
      </div>
      <p className="mt-5 text-[13px] leading-relaxed text-dust">
        The timing-critical path runs from the register file through the ALU adder chain into the write port of reg_array (an OAI211 with fan-out 33 is the slowest stage). Dynamic power rises once a real clock
        rate is given to the power engine.
      </p>
    </div>
  );
}

/** Visual section for the 8-bit Harvard processor mission page. */
export function HarvardVisuals() {
  return (
    <section className="py-10">
      <div className="mb-10 flex flex-wrap items-end justify-between gap-6 border-b border-line pb-6">
        <div>
          <p className="label">03 · Engineering</p>
          <h2 className="font-display mt-4 text-[34px] leading-none text-bone sm:text-[52px]">Inside the chip</h2>
        </div>
        <p className="max-w-[360px] text-[13.5px] leading-relaxed text-dust md:text-right">
          Verilog, Genus and Innovus results from the project repository. GPDK045, 100 MHz target.
        </p>
      </div>
      <div className="space-y-4">
        <Signoff />
        <Architecture />
        <Isa />
        <ProgramRun />
        <Units />
        <PdFlow />
        <Die />
        <SynthCompare />
      </div>
    </section>
  );
}
