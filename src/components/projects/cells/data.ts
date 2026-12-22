/*
 * Mk IV · GateForge, a cell library built by script. Every design, file
 * name, library name, transistor count, testbench setting and size below
 * comes from github.com/PiyushSingh0014/RTL-Libraries (README.md and
 * COMMANDS.md in logic_designs/ and tg_gates/).
 */

export type Bit = 0 | 1;
export type Fam = "cmos" | "tgate" | "ptl";

export const FAMILY: Record<Fam, { name: string; short: string; blurb: string }> = {
  cmos: { name: "Static CMOS", short: "cmos", blurb: "Complementary pull-up / pull-down at standard-cell height, with layout and LVS rules." },
  tgate: { name: "Transmission gate", short: "tgate", blurb: "Every output is a 2:1 mux of two transmission gates." },
  ptl: { name: "Pass-transistor logic", short: "ptl", blurb: "nMOS pass devices plus a level-restoring buffer on every pass node." },
};

export interface Design {
  /** target, as rtl.sh and cells.tsv name it: family/cell */
  id: string;
  fam: Fam;
  cell: string;
  name: string;
  lib: string;
  top: string;
  tb: string;
  layout: boolean;
  transistors: number;
  inputs: string[];
  outputs: string[];
  fn: string;
  /** leaf cells in the library, in build order */
  leaves: string[];
  /** key into the logic / mux tables */
  logic: string;
}

/* cells.tsv, one row per cell */
const TSV = `cmos/inv\tNOT_CMOS\tinv\tinv_tb\tyes\t2\ta\ty\tinverter
cmos/nand2\tNAND_CMOS\tnand2\tnand2_tb\tyes\t4\ta b\ty\t2-input NAND
cmos/nor2\tNOR_CMOS\tnor2\tnor2_tb\tyes\t4\ta b\ty\t2-input NOR
cmos/and2\tAND_CMOS\tand2\tand2_tb\tyes\t6\ta b\ty\t2-input AND = nand2 + inv
cmos/or2\tOR_CMOS\tor2\tor2_tb\tyes\t6\ta b\ty\t2-input OR = nor2 + inv
cmos/xor2\tXOR_CMOS\txor2\txor2_tb\tyes\t16\ta b\ty\t2-input XOR = 4 x nand2
cmos/xnor2\tXNOR_CMOS\txnor2\txnor2_tb\tyes\t16\ta b\ty\t2-input XNOR = 4 x nor2
cmos/dlatch\tDLATCH_CMOS\tdlatch\tdlatch_tb\tyes\t16\td clk\tq qb\tgated D latch = 4 x nand2
tgate/inv\tINV_TG\tinv_tg\tinv_tb\tno\t6\ta\ty\tinverter, 2 TGs from the rails
tgate/and2\tAND_TG\tand_tg\tand_tb\tno\t6\ta b\ty\t2-input AND, TG 2:1 mux
tgate/or2\tOR_TG\tor_tg\tor_tb\tno\t6\ta b\ty\t2-input OR, TG 2:1 mux
tgate/nand2\tNAND_TG\tnand_tg\tnand_tb\tno\t8\ta b\ty\t2-input NAND, TG 2:1 mux
tgate/nor2\tNOR_TG\tnor_tg\tnor_tb\tno\t8\ta b\ty\t2-input NOR, TG 2:1 mux
tgate/xor2\tXOR_TG\txor_tg\txor_tb\tno\t8\ta b\ty\t2-input XOR, TG 2:1 mux
tgate/xnor2\tXNOR_TG\txnor_tg\txnor_tb\tno\t8\ta b\ty\t2-input XNOR, TG 2:1 mux
tgate/half_adder\tHA_TG\tha_tg\tha_tb\tno\t12\ta b\tsum carry\thalf adder, 2 inv + 4 tg
tgate/full_adder\tFA_TG\tfa_tg\tfa_tb\tno\t20\ta b cin\tsum cout\tfull adder, 4 inv + 6 tg
tgate/half_subtractor\tHS_TG\ths_tg\ths_tb\tno\t12\ta b\tdiff borrow\thalf subtractor, 2 inv + 4 tg
tgate/full_subtractor\tFS_TG\tfs_tg\tfs_tb\tno\t20\ta b bin\tdiff bout\tfull subtractor, 4 inv + 6 tg
ptl/inv\tINV_PT\tinv_pt\tinv_tb\tno\t9\ta\ty\tinverter, nMOS pass + restoring buffer
ptl/and2\tAND_PT\tand_pt\tand_tb\tno\t9\ta b\ty\t2-input AND, pass-transistor mux
ptl/or2\tOR_PT\tor_pt\tor_tb\tno\t9\ta b\ty\t2-input OR, pass-transistor mux
ptl/nand2\tNAND_PT\tnand_pt\tnand_tb\tno\t11\ta b\ty\t2-input NAND, pass-transistor mux
ptl/nor2\tNOR_PT\tnor_pt\tnor_tb\tno\t11\ta b\ty\t2-input NOR, pass-transistor mux
ptl/xor2\tXOR_PT\txor_pt\txor_tb\tno\t11\ta b\ty\t2-input XOR, pass-transistor mux
ptl/xnor2\tXNOR_PT\txnor_pt\txnor_tb\tno\t11\ta b\ty\t2-input XNOR, pass-transistor mux
ptl/half_adder\tHA_PT\tha_pt\tha_tb\tno\t18\ta b\tsum carry\thalf adder, 2 inv + 4 pt + 2 rbuf
ptl/full_adder\tFA_PT\tfa_pt\tfa_tb\tno\t29\ta b cin\tsum cout\tfull adder, 4 inv + 6 pt + 3 rbuf
ptl/half_subtractor\tHS_PT\ths_pt\ths_tb\tno\t18\ta b\tdiff borrow\thalf subtractor, 2 inv + 4 pt + 2 rbuf
ptl/full_subtractor\tFS_PT\tfs_pt\tfs_tb\tno\t29\ta b bin\tdiff bout\tfull subtractor, 4 inv + 6 pt + 3 rbuf`;

const NAME: Record<string, string> = {
  inv: "NOT",
  nand2: "NAND",
  nor2: "NOR",
  and2: "AND",
  or2: "OR",
  xor2: "XOR",
  xnor2: "XNOR",
  half_adder: "Half adder",
  full_adder: "Full adder",
  half_subtractor: "Half subtractor",
  full_subtractor: "Full subtractor",
  dlatch: "D latch",
};
const LOGIC: Record<string, string> = {
  inv: "inv",
  nand2: "nand",
  nor2: "nor",
  and2: "and",
  or2: "or",
  xor2: "xor",
  xnor2: "xnor",
  half_adder: "ha",
  full_adder: "fa",
  half_subtractor: "hs",
  full_subtractor: "fs",
  dlatch: "dlatch",
};
const CMOS_LEAVES: Record<string, string[]> = { and2: ["nand2", "inv"], or2: ["nor2", "inv"], xor2: ["nand2"], xnor2: ["nor2"], dlatch: ["nand2"] };

export const DESIGNS: Design[] = TSV.split("\n").map((row) => {
  const [id, lib, top, tb, layout, t, inp, out, fn] = row.split("\t");
  const [fam, cell] = id.split("/") as [Fam, string];
  return {
    id,
    fam,
    cell,
    name: NAME[cell],
    lib,
    top,
    tb,
    layout: layout === "yes",
    transistors: Number(t),
    inputs: inp.split(" "),
    outputs: out.split(" "),
    fn,
    leaves: fam === "cmos" ? CMOS_LEAVES[cell] ?? [] : fam === "tgate" ? ["inv", "tg"] : ["inv", "pt", "rbuf"],
    logic: LOGIC[cell],
  };
});

export const TOTAL_T = DESIGNS.reduce((s, d) => s + d.transistors, 0);
export const famCells = (f: Fam) => DESIGNS.filter((d) => d.fam === f);

/** The files of one cell, as the repo names them. */
export function filesOf(d: Design) {
  const dir = `cells/${d.id}`;
  const f = [`${dir}/${d.cell}_build.il`, `${dir}/${d.cell}_sim.ocn`];
  if (d.layout) f.push(`${dir}/${d.cell}_layout.il`, `${dir}/lvs.rul`);
  return f;
}

/* ------------------------------------------------------------------ */
/* Logic of every design (README truth tables)                         */
/* ------------------------------------------------------------------ */

const n = (v: Bit): Bit => (v ? 0 : 1);
const and = (a: Bit, b: Bit): Bit => (a && b ? 1 : 0);
const or = (a: Bit, b: Bit): Bit => (a || b ? 1 : 0);
const xor = (a: Bit, b: Bit): Bit => (a !== b ? 1 : 0);

export function evalGate(k: string, v: Record<string, Bit>): Record<string, Bit> {
  const { a = 0, b = 0 } = v;
  switch (k) {
    case "inv":
    case "not":
      return { y: n(a) };
    case "and":
      return { y: and(a, b) };
    case "or":
      return { y: or(a, b) };
    case "nand":
      return { y: n(and(a, b)) };
    case "nor":
      return { y: n(or(a, b)) };
    case "xor":
      return { y: xor(a, b) };
    case "xnor":
      return { y: n(xor(a, b)) };
    case "ha":
      return { sum: xor(a, b), carry: and(a, b) };
    case "hs":
      return { diff: xor(a, b), borrow: and(n(a), b) };
    case "fa": {
      const c = v.cin ?? 0;
      const p = xor(a, b);
      return { sum: xor(p, c), cout: p ? c : a };
    }
    case "fs": {
      const c = v.bin ?? 0;
      const p = xor(a, b);
      return { diff: xor(p, c), bout: p ? n(a) : c };
    }
  }
  return {};
}

/* ------------------------------------------------------------------ */
/* Transmission-gate muxes (README 7.3 / 7.4 tables)                   */
/* ------------------------------------------------------------------ */

/** One TG: passes `vin` onto the mux output when `sel` equals `when`. */
export interface Tg {
  vin: string;
  sel: string;
  when: Bit;
}
export interface Mux {
  out: string;
  t: [Tg, Tg];
}
export interface MuxDesign {
  invs: [string, string][];
  muxes: Mux[];
}

const tg = (vin: string, sel: string, when: Bit): Tg => ({ vin, sel, when });

export const MUX: Record<string, MuxDesign> = {
  inv: { invs: [["a", "ab"]], muxes: [{ out: "y", t: [tg("vdd", "a", 0), tg("vss", "a", 1)] }] },
  and: { invs: [["b", "bb"]], muxes: [{ out: "y", t: [tg("a", "b", 1), tg("vss", "b", 0)] }] },
  or: { invs: [["b", "bb"]], muxes: [{ out: "y", t: [tg("a", "b", 0), tg("vdd", "b", 1)] }] },
  nand: { invs: [["a", "ab"], ["b", "bb"]], muxes: [{ out: "y", t: [tg("ab", "b", 1), tg("vdd", "b", 0)] }] },
  nor: { invs: [["a", "ab"], ["b", "bb"]], muxes: [{ out: "y", t: [tg("ab", "b", 0), tg("vss", "b", 1)] }] },
  xor: { invs: [["a", "ab"], ["b", "bb"]], muxes: [{ out: "y", t: [tg("a", "b", 0), tg("ab", "b", 1)] }] },
  xnor: { invs: [["a", "ab"], ["b", "bb"]], muxes: [{ out: "y", t: [tg("ab", "b", 0), tg("a", "b", 1)] }] },
  ha: {
    invs: [["a", "ab"], ["b", "bb"]],
    muxes: [
      { out: "sum", t: [tg("a", "b", 0), tg("ab", "b", 1)] },
      { out: "carry", t: [tg("a", "b", 1), tg("vss", "b", 0)] },
    ],
  },
  hs: {
    invs: [["a", "ab"], ["b", "bb"]],
    muxes: [
      { out: "diff", t: [tg("a", "b", 0), tg("ab", "b", 1)] },
      { out: "borrow", t: [tg("ab", "b", 1), tg("vss", "b", 0)] },
    ],
  },
  fa: {
    invs: [["a", "ab"], ["b", "bb"], ["cin", "cinb"], ["p", "pb"]],
    muxes: [
      { out: "p", t: [tg("a", "b", 0), tg("ab", "b", 1)] },
      { out: "sum", t: [tg("p", "cin", 0), tg("pb", "cin", 1)] },
      { out: "cout", t: [tg("a", "p", 0), tg("cin", "p", 1)] },
    ],
  },
  fs: {
    invs: [["a", "ab"], ["b", "bb"], ["bin", "binb"], ["p", "pb"]],
    muxes: [
      { out: "p", t: [tg("a", "b", 0), tg("ab", "b", 1)] },
      { out: "diff", t: [tg("p", "bin", 0), tg("pb", "bin", 1)] },
      { out: "bout", t: [tg("bin", "p", 0), tg("ab", "p", 1)] },
    ],
  },
};

/** Switch-level run of a mux design: every net's value and which TG conducts. */
export function runMux(k: string, inputs: Record<string, Bit>) {
  const d = MUX[k];
  const v: Record<string, Bit> = { vdd: 1, vss: 0, ...inputs };
  const on: boolean[][] = [];
  const doInvs = () => d.invs.forEach(([i, o]) => v[i] !== undefined && (v[o] = n(v[i])));
  doInvs();
  d.muxes.forEach((m, mi) => {
    doInvs();
    const s = m.t.map((t) => v[t.sel] === t.when);
    on[mi] = s;
    const k2 = s.indexOf(true);
    v[m.out] = v[m.t[k2].vin];
  });
  doInvs();
  return { v, on };
}

/* ------------------------------------------------------------------ */
/* Waveforms (README testbench settings)                               */
/* ------------------------------------------------------------------ */

/** vpulse level at time t (ns): low until td, then high for pw, period per. */
export const pulse = (t: number, td: number, pw: number, per: number): Bit => (t >= td && (t - td) % per < pw ? 1 : 0);

export interface Stim {
  stop: number;
  src: Record<string, [number, number, number]>;
}

export function stimFor(d: Design): Stim {
  if (d.cell === "dlatch") return { stop: 40, src: { clk: [5, 5, 10], d: [3.5, 4, 8] } };
  if (d.inputs.length === 1) return { stop: 40, src: { a: [5, 5, 10] } };
  if (d.inputs.length === 2) return { stop: 40, src: { a: [10, 10, 20], b: [5, 10, 20] } };
  const c = d.inputs[2];
  return { stop: 80, src: { a: [20, 20, 40], b: [10, 20, 40], [c]: [5, 10, 20] } };
}

/* ------------------------------------------------------------------ */
/* Layout geometry, µm (approximate pcell geometry, as in the repo's   */
/* Python mirror plots: <top>_layout_plan.png)                         */
/* ------------------------------------------------------------------ */

export const ROW = { n: [0.1, 0.34] as [number, number], p: [1.52, 2.0] as [number, number] };
export const RAIL = { vss: [-0.22, -0.1] as [number, number], vdd: [2.28, 2.4] as [number, number] };
export const NWELL_Y = 1.24;
export const H = 2.62;

export interface Mos {
  name: string;
  type: "n" | "p";
  gx: number;
  gate: string;
  /** net on the left / right diffusion */
  l: string;
  r: string;
  tap?: "L" | "R";
}
export interface Leaf {
  name: string;
  w: number;
  mos: Mos[];
  /** one poly line per input */
  poly: { x: number; net: string }[];
  /** poly-to-metal1 contact pads */
  pc: { x: number; y: number; gx: number; net: string }[];
  m1: { net: string; pts: [number, number][] }[];
  pins: Record<string, [number, number]>;
}

export const LEAF: Record<string, Leaf> = {
  inv: {
    name: "inv",
    w: 1.2,
    mos: [
      { name: "MN", type: "n", gx: 0.72, gate: "a", l: "vss", r: "y", tap: "L" },
      { name: "MP", type: "p", gx: 0.72, gate: "a", l: "vdd", r: "y", tap: "L" },
    ],
    poly: [{ x: 0.72, net: "a" }],
    pc: [{ x: 0.47, y: 0.87, gx: 0.72, net: "a" }],
    m1: [
      { net: "y", pts: [[0.82, 0.16], [0.82, 1.94]] },
      { net: "vss", pts: [[0.47, -0.1], [0.47, 0.2]] },
      { net: "vdd", pts: [[0.47, 2.28], [0.47, 1.8]] },
    ],
    pins: { a: [0.47, 0.87], y: [0.82, 1.05] },
  },
  nand2: {
    name: "nand2",
    w: 2.1,
    mos: [
      { name: "MNB", type: "n", gx: 0.72, gate: "b", l: "vss", r: "n1", tap: "L" },
      { name: "MNA", type: "n", gx: 1.39, gate: "a", l: "n1", r: "y" },
      { name: "MPB", type: "p", gx: 0.72, gate: "b", l: "vdd", r: "y", tap: "L" },
      { name: "MPA", type: "p", gx: 1.39, gate: "a", l: "y", r: "vdd", tap: "R" },
    ],
    poly: [
      { x: 0.72, net: "b" },
      { x: 1.39, net: "a" },
    ],
    pc: [
      { x: 0.48, y: 0.72, gx: 0.72, net: "b" },
      { x: 1.15, y: 0.72, gx: 1.39, net: "a" },
    ],
    m1: [
      { net: "n1", pts: [[0.82, 0.22], [1.27, 0.22]] },
      { net: "y", pts: [[0.82, 1.78], [1.27, 1.78]] },
      { net: "y", pts: [[1.24, 1.78], [1.24, 1.05], [1.52, 1.05], [1.52, 0.2]] },
      { net: "vss", pts: [[0.47, -0.1], [0.47, 0.2]] },
      { net: "vdd", pts: [[0.47, 2.28], [0.47, 1.8]] },
      { net: "vdd", pts: [[1.66, 2.28], [1.66, 1.8]] },
    ],
    pins: { b: [0.48, 0.72], a: [1.15, 0.72], y: [1.52, 0.95] },
  },
  nor2: {
    name: "nor2",
    w: 2.2,
    mos: [
      { name: "MNA", type: "n", gx: 0.72, gate: "a", l: "vss", r: "y", tap: "L" },
      { name: "MNB", type: "n", gx: 1.54, gate: "b", l: "y", r: "vss", tap: "R" },
      { name: "MPA", type: "p", gx: 0.72, gate: "a", l: "vdd", r: "p1", tap: "L" },
      { name: "MPB", type: "p", gx: 1.54, gate: "b", l: "p1", r: "y" },
    ],
    poly: [
      { x: 0.72, net: "a" },
      { x: 1.54, net: "b" },
    ],
    pc: [
      { x: 0.48, y: 1.05, gx: 0.72, net: "a" },
      { x: 1.3, y: 1.05, gx: 1.54, net: "b" },
    ],
    m1: [
      { net: "y", pts: [[0.82, 0.22], [1.42, 0.22]] },
      { net: "p1", pts: [[0.82, 1.78], [1.42, 1.78]] },
      { net: "y", pts: [[1.64, 1.8], [1.64, 0.78], [1.42, 0.78], [1.42, 0.22]] },
      { net: "vss", pts: [[0.47, -0.1], [0.47, 0.2]] },
      { net: "vss", pts: [[1.82, -0.1], [1.82, 0.2]] },
      { net: "vdd", pts: [[0.47, 2.28], [0.47, 1.8]] },
    ],
    pins: { a: [0.48, 1.05], b: [1.3, 1.05], y: [1.42, 0.6] },
  },
};

/** A placed leaf: its pins mapped onto the composite's nets. */
export interface Placed {
  inst: string;
  leaf: string;
  map: Record<string, string>;
}
export interface Composite {
  id: string;
  title: string;
  lib: string;
  size: string;
  inputs: string[];
  outputs: string[];
  cells: Placed[];
  /** metal3 track per net, index 0–5 (0–3 over the pmos row, 4–5 over the nmos row) */
  tracks: Record<string, number>;
}

export const TRACK_Y = [2.05, 1.85, 1.65, 1.45, 0.3, 0.1];

const one = (leaf: string, lib: string, size: string, inputs: string[]): Composite => ({
  id: leaf,
  title: leaf,
  lib,
  size,
  inputs,
  outputs: ["y"],
  cells: [{ inst: "I0", leaf, map: Object.fromEntries([...inputs, "y"].map((p) => [p, p])) }],
  tracks: {},
});

export const COMPOSITES: Composite[] = [
  one("inv", "NOT_CMOS", "1.2 × 2.6", ["a"]),
  one("nand2", "NAND_CMOS", "2.1 × 2.6", ["a", "b"]),
  one("nor2", "NOR_CMOS", "2.2 × 2.6", ["a", "b"]),
  {
    id: "and2",
    title: "and2",
    lib: "AND_CMOS",
    size: "3.3 × 2.6",
    inputs: ["a", "b"],
    outputs: ["y"],
    cells: [
      { inst: "I0", leaf: "nand2", map: { a: "a", b: "b", y: "n1" } },
      { inst: "I1", leaf: "inv", map: { a: "n1", y: "y" } },
    ],
    tracks: { a: 0, b: 1, n1: 2, y: 3 },
  },
  {
    id: "or2",
    title: "or2",
    lib: "OR_CMOS",
    size: "3.4 × 2.6",
    inputs: ["a", "b"],
    outputs: ["y"],
    cells: [
      { inst: "I0", leaf: "nor2", map: { a: "a", b: "b", y: "n1" } },
      { inst: "I1", leaf: "inv", map: { a: "n1", y: "y" } },
    ],
    tracks: { a: 0, b: 1, n1: 2, y: 3 },
  },
  {
    id: "xor2",
    title: "xor2",
    lib: "XOR_CMOS",
    size: "8.4 × 2.6",
    inputs: ["a", "b"],
    outputs: ["y"],
    cells: [
      { inst: "I0", leaf: "nand2", map: { a: "a", b: "b", y: "n1" } },
      { inst: "I1", leaf: "nand2", map: { a: "a", b: "n1", y: "n2" } },
      { inst: "I2", leaf: "nand2", map: { a: "n1", b: "b", y: "n3" } },
      { inst: "I3", leaf: "nand2", map: { a: "n2", b: "n3", y: "y" } },
    ],
    tracks: { a: 0, b: 1, n1: 2, n2: 3, n3: 4, y: 5 },
  },
  {
    id: "xnor2",
    title: "xnor2",
    lib: "XNOR_CMOS",
    size: "8.8 × 2.6",
    inputs: ["a", "b"],
    outputs: ["y"],
    cells: [
      { inst: "I0", leaf: "nor2", map: { a: "a", b: "b", y: "n1" } },
      { inst: "I1", leaf: "nor2", map: { a: "a", b: "n1", y: "n2" } },
      { inst: "I2", leaf: "nor2", map: { a: "n1", b: "b", y: "n3" } },
      { inst: "I3", leaf: "nor2", map: { a: "n2", b: "n3", y: "y" } },
    ],
    tracks: { a: 0, b: 1, n1: 2, n2: 3, n3: 4, y: 5 },
  },
  {
    id: "dlatch",
    title: "dlatch",
    lib: "DLATCH_CMOS",
    size: "8.4 × 2.6",
    inputs: ["d", "clk"],
    outputs: ["q", "qb"],
    cells: [
      { inst: "I0", leaf: "nand2", map: { a: "d", b: "clk", y: "n1" } },
      { inst: "I1", leaf: "nand2", map: { a: "n1", b: "clk", y: "n2" } },
      { inst: "I2", leaf: "nand2", map: { a: "n1", b: "qb", y: "q" } },
      { inst: "I3", leaf: "nand2", map: { a: "n2", b: "q", y: "qb" } },
    ],
    tracks: { d: 0, clk: 1, n1: 2, n2: 3, q: 4, qb: 5 },
  },
];

/** Net values of a composite for the given inputs (the latch keeps `q`). */
export function evalComposite(c: Composite, inp: Record<string, Bit>, qPrev: Bit): Record<string, Bit> {
  const v: Record<string, Bit> = { vdd: 1, vss: 0, ...inp };
  const nand = (x: Bit, y: Bit) => n(and(x, y));
  const nor = (x: Bit, y: Bit) => n(or(x, y));
  if (c.id === "dlatch") {
    const q = v.clk ? v.d : qPrev;
    v.n1 = nand(v.d, v.clk);
    v.n2 = nand(v.n1, v.clk);
    v.q = q;
    v.qb = n(q);
    return v;
  }
  for (const p of c.cells) {
    const g = (k: string) => v[p.map[k]];
    const y = p.leaf === "inv" ? n(g("a")) : p.leaf === "nand2" ? nand(g("a"), g("b")) : nor(g("a"), g("b"));
    v[p.map.y] = y;
  }
  return v;
}
