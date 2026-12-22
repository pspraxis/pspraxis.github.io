/*
 * Mk XIV · Timed-Lane Engine. Every fact here comes from
 * github.com/PiyushSingh0014/ttihp-timed-lane-engine (README, docs/*.md, info.yaml,
 * the CI artifacts of the GDS build of commit 01cad75) or from the approach report
 * (js_asic_approach.pdf, 5 Dec 2026). Values only used to animate an idea are
 * marked "illustrative" where they are shown.
 */

export const CLK = 60_000_000;
export const DEADLINE = "18 Jan 2027";

/* ------------------------------------------------------------ taxonomy */

export const DIMS = [
  { k: "Clock", d: "Clock source and recovery", mech: "NCO per lane with bit, sample and mid-bit ticks; hard and soft (DPLL) resync to edges" },
  { k: "Line code", d: "NRZ, NRZI, Manchester, pulse width, differential", mech: "Encoder / decoder stage; pulse-width codes written in lane code" },
  { k: "Bit transforms", d: "Bit stuffing, parity, bit order", mech: "Run-length stuffer / destuffer (N ones or N identical); parity as CRC x+1" },
  { k: "Framing", d: "Start/stop, START/STOP, SE0, idle, break", mech: "set sym line symbols, ISR pattern match, edge waits" },
  { k: "Integrity", d: "Parity, CRC-4 to CRC-32, checksums", mech: "Programmable Galois LFSR: polynomial, width, init, xor-out, residue check" },
  { k: "Bus discipline", d: "Push-pull, open drain, turnaround, arbitration", mech: "Per-pad open-drain / open-source / invert; pindirs; readback mismatch flag" },
  { k: "Transaction", d: "Addressing, handshakes, retries", mech: "Lane branches and match flags; the host (RP2350) for the rest" },
] as const;

/** One value per dimension, in DIMS order. */
export const TAXO: { k: string; v: string[]; note: string }[] = [
  { k: "UART", v: ["fixed rate, async", "NRZ", "LSB first", "start + stop bits", "optional parity", "push-pull", "none"], note: "Baseline. 6 instructions." },
  { k: "CAN", v: ["async, resync to edges (SJW)", "NRZ", "stuff after 5 identical", "SOF, delimiters, EOF", "CRC-15 0x4599", "open collector + arbitration", "ACK slot"], note: "Stuffing, CRC and arbitration all in the coding chain." },
  { k: "USB LS", v: ["async, resync on transitions", "NRZI, differential pair", "stuff after 6 ones", "SYNC, SE0 end of packet", "CRC-5 / CRC-16", "push-pull pair", "handshakes (host)"], note: "NRZI + stuffing + diff + set sym SE0." },
  { k: "I²C", v: ["separate clock line", "NRZ", "MSB first", "START / STOP conditions", "ACK bit", "open drain + clock stretching", "addressing"], note: "sync hard restarts the quarter clock when SCL is really high." },
  { k: "WS2812", v: ["fixed rate", "pulse width", "MSB first, GRB", "reset gap", "none", "push-pull", "none"], note: "Three slots per bit. 4 instructions." },
  { k: "HDLC", v: ["fixed rate or clocked", "NRZ or NRZI", "stuff after 5 ones", "0x7E flags", "CRC-16-CCITT", "push-pull", "frames"], note: "Never written as a program: every dimension is already a setting." },
  { k: "SENT", v: ["fixed tick", "pulse period", "nibbles", "sync + pause pulse", "CRC-4", "push-pull", "none"], note: "A blind protocol: written after the ISA freeze from public docs." },
];

/* ------------------------------------------------------------ design space */

export const MATRIX_COLS = ["A · PIO clone", "B · CPUs", "C · eFPGA", "D · FSM table", "E · Hybrid"] as const;
export const MATRIX: { k: string; v: string[] }[] = [
  { k: "Bit-level timing", v: ["++", "o", "+", "++", "++"] },
  { k: "Transaction flexibility", v: ["--", "++", "--", "--", "++"] },
  { k: "Unforeseen protocols (main criterion)", v: ["+", "+", "o", "o", "++"] },
  { k: "Area in 1 mm²", v: ["+", "o", "--", "++", "o"] },
  { k: "Programmability, toolchain", v: ["o", "++", "--", "-", "+"] },
  { k: "Novelty vs prior art", v: ["--", "o", "o", "o", "++"] },
  { k: "Verification effort", v: ["+", "o", "-", "+", "o"] },
  { k: "Six-week schedule risk", v: ["+", "o", "--", "+", "o"] },
];
export const SCORE: Record<string, number> = { "++": 2, "+": 1, o: 0, "-": -1, "--": -2 };

export const PRIOR = [
  { k: "RP2040 PIO", d: "Excellent bit timing; no CRC, stuffing or clock recovery; costly pin network" },
  { k: "TI PRU", d: "Cycle-counted C; bit-level work costs instructions" },
  { k: "NXP FlexIO", d: "Fixed shifter and timer modes" },
  { k: "XMOS", d: "Needs a full multithreaded CPU" },
  { k: "TI N2HET", d: "Timer-centric, awkward for framing" },
  { k: "BIO", d: "RISC-V bit-banging, IPC under 0.33" },
  { k: "eFPGA", d: "About 35x area overhead" },
  { k: "PRISM", d: "8-state FSM table, no coding support" },
];

/* ------------------------------------------------------------ plan vs built */

export const PLAN_VS_BUILT = [
  { k: "Lanes", plan: "4", built: "3", why: "Four lanes synthesise to 50.6 % of the core but do not route: Metal3 hit 97 %. The register map keeps a slot for lane 3." },
  { k: "Control core", plan: "RV32E + IHP SRAM (Tier 2)", built: "not built", why: "Area went to the lanes; the demo board's RP2350 runs transaction logic over the SPI host port, as the plan's fallback said." },
  { k: "IMEM", plan: "flip-flops", built: "latch array + clock gates", why: "Latches halve the IMEM (33,126 vs 63,807 µm²); 96 row clock gates and two SDC lines keep the resizer out of a 5 h loop." },
  { k: "Lane inputs", plan: "contiguous IN_BASE window", built: "8 taps from 32 sources", why: "Any pad, another lane's pin or an event flag can feed any tap." },
  { k: "Global-time WAIT", plan: "in the draft ISA", built: "left out of v1", why: "The blind Wiegand receiver later showed it would have helped (no timeout)." },
];

/* ------------------------------------------------------------ physical */

export const AREA = [
  { k: "Sequential (5,239: flip-flops + 2,112 IMEM latches)", v: 218338 },
  { k: "Logic", v: 226156 },
  { k: "Timing repair buffers (8,119)", v: 89296 },
  { k: "Clock tree (1,204) + IMEM clock gates (96)", v: 40222 },
];
export const CORE_AREA = 1208173;

export const CORNERS = [
  { k: "Typical", c: "1.20 V · 25 °C", setup: 2.98, fail: 0, fmax: 73, hold: 0.28 },
  { k: "Slow", c: "1.08 V · 125 °C", setup: -5.23, fail: 972, fmax: 46, hold: 0.6 },
  { k: "Fast", c: "1.32 V · −40 °C", setup: 7.81, fail: 0, fmax: 113, hold: 0.08 },
];

export const BUILDS = [
  { n: 1, ch: "4 lanes, template defaults", r: "Placement failed: 102 % density", ok: false },
  { n: 2, ch: "AREA 0 synthesis, async reset behind a 2-flop synchroniser", r: "61 % placed; routing congested", ok: false },
  { n: 3, ch: "Latch IMEM, density 65", r: "53 % placed; Metal3 97 %, routing failed", ok: false },
  { n: 4, ch: "3 lanes (experiment)", r: "Routed (Metal3 68 %); 6 h job limit", ok: false },
  { n: 5, ch: "Each IMEM row behind a clock gate", r: "6 h limit: resizer looped on 2,112 latch pins", ok: false },
  { n: 6, ch: "Latch D inputs as false paths in tle.sdc", r: "Resizer 1 min; DRC/LVS clean; 12 setup endpoints fail", ok: false },
  { n: 7, ch: "Density 65 → 50, 0.5 ns setup margin", r: "Typical setup −1.47 ns", ok: false },
  { n: 8, ch: "Slew, cap and timing repair after global routing", r: "Typical setup +1.71 ns; job stopped at 6 h in the preview render", ok: false },
  { n: 9, ch: "Magic DRC off (precheck runs IHP's KLayout deck)", r: "Flow passed in 2 h 24 min; summary step failed", ok: false },
  { n: 10, ch: "Summary step made report-only", r: "gds, precheck and gl_test pass", ok: true },
];

/** Block centroids on the die (fraction of width from left, of height from top), from die-blocks.json. */
export const BLOCKS: { k: string; lane: string; x: number; y: number }[] = [
  { k: "IMEM", lane: "0", x: 0.961, y: 0.393 },
  { k: "IMEM", lane: "1", x: 0.892, y: 0.88 },
  { k: "IMEM", lane: "2", x: 0.11, y: 0.862 },
  { k: "FIFOs", lane: "0", x: 0.835, y: 0.626 },
  { k: "FIFOs", lane: "1", x: 0.276, y: 0.886 },
  { k: "FIFOs", lane: "2", x: 0.058, y: 0.639 },
  { k: "NCO", lane: "0", x: 0.588, y: 0.309 },
  { k: "NCO", lane: "1", x: 0.578, y: 0.582 },
  { k: "NCO", lane: "2", x: 0.26, y: 0.574 },
  { k: "Chain", lane: "0", x: 0.69, y: 0.344 },
  { k: "Chain", lane: "1", x: 0.475, y: 0.663 },
  { k: "Chain", lane: "2", x: 0.25, y: 0.308 },
  { k: "Glue", lane: "top", x: 0.353, y: 0.252 },
];

/* ------------------------------------------------------------ verification */

export const VLAYERS = [
  { k: "Golden model", d: "Cycle-accurate Python model = the specification" },
  { k: "Protocol tests", d: "Every program against an independent bus model or reference decoder" },
  { k: "Lockstep", d: "RTL vs model on every pad, every cycle: 24 directed + 2 × 12 random seeds" },
  { k: "Golden waveforms", d: "Each directed scenario must reproduce its stored pad waveform exactly" },
  { k: "Formal proofs", d: "FIFOs, stuffing, CRC and pad safety, by k-induction (for all time)" },
  { k: "Planted bugs", d: "9 bugs put into the RTL one at a time; the proofs must catch each" },
  { k: "Gate level", d: "Tiny Tapeout cocotb test on the RTL and on the routed netlist" },
  { k: "FPGA", d: "The same RTL on a ZedBoard or ZCU104, self-test through the real host port" },
];

export const BUGS = [
  { k: "TX FIFO accepts a 5th word", by: "fifo" },
  { k: "RX FIFO writes one slot too far", by: "fifo" },
  { k: "Stuff bit sent one bit late", by: "stuff" },
  { k: "Stuff bit has the wrong value", by: "stuff" },
  { k: "Destuffer drops the wrong bit", by: "stuff" },
  { k: "CRC feedback from the wrong bit", by: "crc" },
  { k: "CRC polynomial not cut to the width", by: "crc" },
  { k: "Open-drain pad drives high", by: "pads" },
  { k: "A lane takes over the MISO pin", by: "pads" },
];

export const COVERAGE = [
  { k: "opcode", r: 14, a: 14, n: 14 },
  { k: "jmp", r: 26, a: 29, n: 29 },
  { k: "wait", r: 8, a: 8, n: 8 },
  { k: "in", r: 11, a: 11, n: 11 },
  { k: "out", r: 11, a: 11, n: 11 },
  { k: "push/pull", r: 8, a: 8, n: 8 },
  { k: "mov", r: 19, a: 19, n: 19 },
  { k: "set", r: 6, a: 6, n: 6 },
  { k: "evt", r: 6, a: 6, n: 6 },
  { k: "sync/crc/cmp/add/cfg", r: 22, a: 22, n: 22 },
  { k: "issue", r: 9, a: 9, n: 9 },
  { k: "tx chain", r: 10, a: 10, n: 10 },
  { k: "rx chain", r: 7, a: 8, n: 8 },
  { k: "nco/dpll", r: 7, a: 10, n: 11 },
  { k: "fifo", r: 4, a: 4, n: 4 },
];

/* ------------------------------------------------------------ schedule */

/** The report's work items (Table 9) and where each stands in the repo. */
export const PLAN: { k: string; s: "done" | "partly" | "open" | "dropped"; note: string }[] = [
  { k: "ISA v1, golden model, assembler", s: "done", note: "ISA frozen 5 Dec 2026; the Python model is the specification" },
  { k: "Block synthesis for area numbers", s: "done", note: "synth/area.py: lane 142,529 µm² with latch IMEM" },
  { k: "Lane RTL, NCO/DPLL, host port", s: "done", note: "src/tle_lane.v, src/tt_um_piyushsingh0014_tle.v" },
  { k: "Coding chain + pin fabric RTL", s: "done", note: "CRC, stuffer, NRZI, Manchester, diff, readback; pp/od/os/inv pads" },
  { k: "Weekly full 8×4 hardening", s: "done", note: "10 builds; gds, precheck and gl_test green since 16 Dec" },
  { k: "UART/SPI/I²C/JTAG/SWD/PS2/WS2812 programs", s: "done", note: "plus CAN, USB LS, 1-Wire, NEC IR, Joybus, Manchester" },
  { k: "Lockstep random tests, formal proofs", s: "done", note: "5 proofs pass, 9 planted bugs caught, coverage 175/176" },
  { k: "CAN; FPGA prototype with real devices", s: "partly", note: "CAN tx/rx pass in model and RTL; FPGA self-test built, real devices next" },
  { k: "Tier 2: RV32E + SRAM", s: "dropped", note: "no area left after three lanes; the host does transaction logic" },
  { k: "Tier 3: 10BASE-T", s: "partly", note: "only the 10 Mbit/s Manchester line code so far (stretch goal)" },
  { k: "Timing closure, GL sim, precheck", s: "partly", note: "typical corner and GL pass; slow corner −5.23 ns still open" },
  { k: "Docs and write-up", s: "partly", note: "ISA, verification, area, protocols, blind, FPGA docs in the repo" },
  { k: "Freeze and submit", s: "open", note: "due 18 Jan 2027, 23:59 AoE" },
];
export const PLAN_START = "2026-12-05";
export const PLAN_END = "2027-01-18";
export const TODAY = "2026-12-21";

export const OPS = [
  { op: 0, k: "jmp", d: "cond[8:5] target[4:0]" },
  { op: 1, k: "wait", d: "pol, src (pin / gpio / evt / edge), idx" },
  { op: 2, k: "in", d: "src, n · dec = next decoded RX bit" },
  { op: 3, k: "out", d: "dst, n · enc = one bit into the TX chain" },
  { op: 4, k: "push/pull", d: "dir, iffull/ifempty, block" },
  { op: 5, k: "mov", d: "dst, op (invert / reverse), src" },
  { op: 6, k: "set", d: "dst (pins, pindirs, x, y, sym), imm8" },
  { op: 7, k: "evt", d: "set / clr / wait1 / wait0 an event flag" },
  { op: 8, k: "sync", d: "hard, arm, soft, off, clrf, chain, nostuff, stuff" },
  { op: 9, k: "crc", d: "init, hold, run" },
  { op: 10, k: "cmp", d: "match := ((window ^ value) & mask) == 0" },
  { op: 11, k: "add", d: "x / y += signed imm8" },
  { op: 12, k: "cfg", d: "select NCO bank (e.g. CAN-FD data phase)" },
  { op: 13, k: "—", d: "reserved (NOP)" },
  { op: 14, k: "—", d: "reserved (NOP)" },
  { op: 15, k: "—", d: "reserved (NOP)" },
];
