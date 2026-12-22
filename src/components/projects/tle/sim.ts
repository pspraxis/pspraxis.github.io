/*
 * Small TypeScript re-implementations of the Timed-Lane Engine rules in
 * docs/isa.md, used only to animate them on this page. The real
 * specification is the repo's Python golden model (model/tle/model.py).
 */

import { CLK } from "./data";

export const TWO24 = 1 << 24;
export const ncoInc = (fTick: number) => Math.round((fTick / CLK) * TWO24);
export const ncoActual = (inc: number) => (inc / TWO24) * CLK;

/* ------------------------------------------------------------ coding chain */

/** Galois LFSR, MSB first, as docs/isa.md section 5. */
export function crcBits(bits: number[], poly: number, width: number, init = 0) {
  const mask = width >= 32 ? 0xffffffff : (1 << width) - 1;
  let crc = init & mask;
  for (const b of bits) {
    const fb = ((crc >>> (width - 1)) & 1) ^ b;
    crc = (crc << 1) & mask;
    if (fb) crc ^= poly;
    crc >>>= 0;
  }
  return crc;
}

export const toBits = (v: number, n: number) => Array.from({ length: n }, (_, i) => (v >>> (n - 1 - i)) & 1);

/** Insert the complement after N ones ("ones", USB/HDLC) or N identical bits ("identical", CAN). */
export function stuff(bits: number[], n: number, mode: "ones" | "identical") {
  const out: { b: number; s: boolean }[] = [];
  let run = 0;
  let last = -1;
  for (const b of bits) {
    out.push({ b, s: false });
    if (mode === "ones") run = b === 1 ? run + 1 : 0;
    else run = b === last ? run + 1 : 1;
    last = b;
    if (n > 0 && run >= n) {
      const sb = mode === "ones" ? 0 : 1 - b;
      out.push({ b: sb, s: true });
      if (mode === "ones") run = 0;
      else {
        run = 1;
        last = sb;
      }
    }
  }
  return out;
}

/** NRZI: the line toggles on a 0 (USB) and holds on a 1. */
export function nrzi(bits: number[], start = 1) {
  let lvl = start;
  return bits.map((b) => {
    if (b === 0) lvl ^= 1;
    return lvl;
  });
}

/* ------------------------------------------------------------ ISA */

export function decode(word: number) {
  return { op: (word >>> 20) & 0xf, tick: (word >>> 18) & 3, sd: (word >>> 13) & 0x1f, a: word & 0x1fff };
}
export const TICKS = ["none", "@b", "@s", "@m"];

/* ------------------------------------------------------------ lane stepper (uart_tx) */

/*
 * The uart_tx example (examples/uart_tx.tla), executed with the timing model of
 * docs/isa.md section 2: delay counter, tick arm stall, side-set, execute; the NCO
 * adds inc each cycle and an instruction sees the flags of the previous cycle.
 */
export const UART_PROG = [
  { src: "set pindirs, 1  side 1", tick: 0, side: 1 },
  { src: "pull block      side 1", tick: 0, side: 1 },
  { src: "set x, 7        side 0 @b", tick: 1, side: 0 },
  { src: "out pins, 1            @b", tick: 1, side: -1, label: "bit" },
  { src: "jmp x--, bit", tick: 0, side: -1 },
  { src: "nop             side 1 @b", tick: 1, side: 1 },
] as const;
export const UART_WRAP = { bottom: 1, top: 5 };

export interface LaneState {
  cyc: number;
  pc: number;
  x: number;
  osr: number;
  osrLeft: number;
  armed: boolean;
  phase: number;
  tickB: boolean;
  pin: number;
  dir: number;
  fifo: number[];
  status: string;
  hist: { pin: number; b: boolean; pc: number }[];
}

export function uartInit(fifo: number[]): LaneState {
  return { cyc: 0, pc: 0, x: 0, osr: 0, osrLeft: 0, armed: false, phase: 0, tickB: false, pin: 0, dir: 0, fifo: [...fifo], status: "reset", hist: [] };
}

export function uartStep(s0: LaneState, inc: number, histLen = 320): LaneState {
  const s: LaneState = { ...s0, fifo: [...s0.fifo] };
  const ins = UART_PROG[s.pc];
  let done = false;
  let status = "";
  const flag = s.tickB; // seen from the previous cycle's NCO update
  if (ins.tick && !s.armed) {
    if (flag) s.armed = true;
    else status = "waits for @b";
  }
  if (!ins.tick || s.armed) {
    if (ins.side >= 0) s.pin = ins.side; // side-set as soon as armed
    switch (s.pc) {
      case 0:
        s.dir = 1;
        done = true;
        break;
      case 1:
        if (s.fifo.length === 0) status = "stalls: TX FIFO empty";
        else {
          s.osr = s.fifo.shift()!;
          s.osrLeft = 8;
          done = true;
        }
        break;
      case 2:
        s.x = 7;
        done = true;
        break;
      case 3:
        s.pin = s.osr & 1;
        s.osr >>>= 1;
        s.osrLeft -= 1;
        done = true;
        break;
      case 4:
        done = true;
        break;
      case 5:
        done = true;
        break;
    }
    if (done) {
      status = status || "executes";
      let next = s.pc + 1;
      if (s.pc === 4) {
        if (s.x !== 0) next = 3;
        s.x = Math.max(0, s.x - 1);
      }
      if (s.pc === UART_WRAP.top) next = UART_WRAP.bottom;
      s.pc = next;
      s.armed = false;
    }
  }
  // NCO
  const p = s.phase + inc;
  s.tickB = p >= TWO24;
  s.phase = p % TWO24;
  s.cyc += 1;
  s.status = status;
  const h = s.hist.length >= histLen ? s.hist.slice(1) : s.hist.slice();
  h.push({ pin: s.dir ? s.pin : 1, b: s.tickB, pc: s0.pc });
  s.hist = h;
  return s;
}

/* ------------------------------------------------------------ DPLL */

/**
 * A receiver lane samples NRZ data whose transmitter clock is off by `ppm`.
 * Soft sync: on each edge the signed phase error (1/256 bit) is corrected by
 * clamp(e, ±sjw) when |e| <= window. Returns the sample instants (in bits) and errors.
 */
export function dpllRun(bits: number[], errPct: number, soft: boolean, sjw: number, window: number, sp = 0.75) {
  const cpb = 60; // 1 Mbit/s at 60 MHz: 60 clocks per bit
  const inc = Math.round(TWO24 / cpb);
  const txBit = cpb * (1 + errPct / 100); // transmitter bit length in clocks
  const total = Math.floor(bits.length * txBit);
  let phase = 0;
  let prevLine = bits[0];
  const samples: { t: number; pos: number; ok: boolean; corr: number }[] = [];
  let lastCorr = 0;
  const spPhase = Math.floor(sp * TWO24);
  for (let c = 1; c < total; c++) {
    const idx = Math.floor(c / txBit);
    const line = bits[Math.min(idx, bits.length - 1)];
    if (line !== prevLine && soft) {
      let e = phase >>> 16; // top 8 bits
      if (e >= 128) e -= 256; // signed: negative = edge came early
      if (Math.abs(e) <= window) {
        const k = Math.max(-sjw, Math.min(sjw, e));
        phase = (phase - k * 65536 + TWO24) % TWO24;
        lastCorr = k;
      }
    }
    prevLine = line;
    const before = phase;
    phase = (phase + inc) % TWO24;
    const crossed = before < spPhase && (phase >= spPhase || phase < before);
    if (crossed) {
      const t = c / txBit;
      const i = samples.length;
      samples.push({ t, pos: t - i, ok: Math.floor(t) === i, corr: lastCorr });
      lastCorr = 0;
    }
  }
  return { samples, txBit, cpb };
}
