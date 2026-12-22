/**
 * Bit-accurate models of the 12-bit hybrid ripple carry adders in
 * github.com/PiyushSingh0014/An-Efficient-Approximate-Ripple-Carry-Adder-Design-for-Image-Processing
 * (rtl/src/*, model/src/*). The k low bits use an approximate cell, the rest
 * are exact full adders. Checked against the repo: an exhaustive run over all
 * 2^24 input pairs reproduces every accuracy and MED in outputs/*_report.pdf.
 */

export const N_BITS = 12;
export const KS = [4, 5, 6, 7, 8] as const;
export type K = (typeof KS)[number];

export type AdderId = "PAL" | "EAL1" | "EAL2" | "EAL3" | "EAL4" | "EAL5" | "EAL6" | "EAL7" | "EAL8" | "EAL9";
export const ADDERS: AdderId[] = ["EAL1", "EAL2", "EAL3", "EAL4", "EAL5", "EAL6", "EAL7", "EAL8", "EAL9", "PAL"];

export interface AdderInfo {
  id: AdderId;
  /** Name used in the repo / report */
  alias: string;
  sum: string;
  cout: string;
  /** How the cells are arranged when it is not one repeated cell */
  note?: string;
  /** true when every approximate bit is the same 3-input cell, chained */
  cell: boolean;
}

export const INFO: Record<AdderId, AdderInfo> = {
  PAL: { id: "PAL", alias: "Proposed (PAL)", sum: "A ⊕ B ⊕ Cin", cout: "A · B", cell: true },
  EAL1: { id: "EAL1", alias: "AFA2", sum: "A ⊕ B ⊕ Cin", cout: "Cin", cell: true },
  EAL2: {
    id: "EAL2",
    alias: "2-AxB1 + 2-AxB2",
    sum: "S(even) = 1 · S(odd) = A + B",
    cout: "top pair: S = A ⊕ B, C = A · B",
    note: "Works on bit pairs, so only 4, 6 and 8 approximate bits exist.",
    cell: false,
  },
  EAL3: {
    id: "EAL3",
    alias: "LXOA",
    sum: "A + B (top bit A ⊕ B)",
    cout: "only from the top bit: A · B",
    note: "Lower bits are plain OR gates; the top approximate bit makes the carry.",
    cell: false,
  },
  EAL4: {
    id: "EAL4",
    alias: "OR-based (LOA style)",
    sum: "A + B",
    cout: "only from the top bit: A · B",
    note: "Lower-part OR adder: every approximate bit is an OR gate.",
    cell: false,
  },
  EAL5: { id: "EAL5", alias: "Custom", sum: "A·B̄ + Ā·Cin + B·Cin", cout: "A·B + A·Cin", cell: true },
  EAL6: { id: "EAL6", alias: "New custom", sum: "A ⊕ B ⊕ Cin", cout: "B", cell: true },
  EAL7: { id: "EAL7", alias: "ĀB̄ + C̄", sum: "Ā·B̄ + C̄in", cout: "A·B + A·Cin", cell: true },
  EAL8: { id: "EAL8", alias: "B + Cin", sum: "B + Cin", cout: "A·(B + Cin)", cell: true },
  EAL9: { id: "EAL9", alias: "Sum B + Cin, Cout A", sum: "B + Cin", cout: "A", cell: true },
};

/** One approximate cell: returns [sum, cout] */
export function cell(id: AdderId, a: number, b: number, c: number): [number, number] {
  switch (id) {
    case "PAL":
      return [a ^ b ^ c, a & b];
    case "EAL1":
      return [a ^ b ^ c, c];
    case "EAL5":
      return [(a & (b ^ 1)) | ((a ^ 1) & c) | (b & c), (a & b) | (a & c)];
    case "EAL6":
      return [a ^ b ^ c, b];
    case "EAL7":
      return [((a ^ 1) & (b ^ 1)) | (c ^ 1), (a & b) | (a & c)];
    case "EAL8":
      return [b | c, a & (b | c)];
    case "EAL9":
      return [b | c, a];
    default:
      return [a ^ b ^ c, (a & b) | (c & (a ^ b))];
  }
}

export function exactCell(a: number, b: number, c: number): [number, number] {
  return [a ^ b ^ c, (a & b) | (c & (a ^ b))];
}

export function supports(id: AdderId, k: number) {
  return id !== "EAL2" || k % 2 === 0;
}

export interface Trace {
  sum: number;
  /** carry INTO each bit 0..12 (index 12 = carry out of the adder) */
  carries: number[];
  /** per-bit sum */
  bits: number[];
}

/** Full 12-bit hybrid addition with the per-bit carries (for animations). */
export function addTrace(id: AdderId | "EXACT", k: number, a: number, b: number): Trace {
  const carries = new Array(N_BITS + 1).fill(0);
  const bits = new Array(N_BITS).fill(0);
  let c = 0;
  for (let i = 0; i < N_BITS; i++) {
    const A = (a >> i) & 1;
    const B = (b >> i) & 1;
    carries[i] = c;
    let s: number;
    if (id !== "EXACT" && i < k) {
      if (id === "EAL3" || id === "EAL4") {
        if (i < k - 1) s = A | B;
        else {
          s = id === "EAL3" ? A ^ B : A | B;
          c = A & B;
        }
      } else if (id === "EAL2") {
        if (i % 2 === 0) s = 1;
        else if (i < k - 1) s = A | B;
        else {
          s = A ^ B;
          c = A & B;
        }
      } else {
        [s, c] = cell(id, A, B, c);
      }
    } else {
      [s, c] = exactCell(A, B, c);
    }
    bits[i] = s;
  }
  carries[N_BITS] = c;
  let sum = c << N_BITS;
  for (let i = 0; i < N_BITS; i++) sum |= bits[i] << i;
  return { sum, carries, bits };
}

/** Fast scalar version (no trace) for image kernels and exhaustive tests. */
export function makeAdder(id: AdderId | "EXACT", k: number): (a: number, b: number) => number {
  if (id === "EXACT") return (a, b) => a + b;
  // Precompute per-bit behaviour once; inner loop stays branch-light.
  return (a: number, b: number) => {
    let c = 0;
    let r = 0;
    for (let i = 0; i < N_BITS; i++) {
      const A = (a >> i) & 1;
      const B = (b >> i) & 1;
      let s: number;
      if (i < k) {
        switch (id) {
          case "PAL":
            s = A ^ B ^ c;
            c = A & B;
            break;
          case "EAL1":
            s = A ^ B ^ c;
            break;
          case "EAL3":
          case "EAL4":
            if (i < k - 1) s = A | B;
            else {
              s = id === "EAL3" ? A ^ B : A | B;
              c = A & B;
            }
            break;
          case "EAL2":
            if (i % 2 === 0) s = 1;
            else if (i < k - 1) s = A | B;
            else {
              s = A ^ B;
              c = A & B;
            }
            break;
          case "EAL5": {
            const ns = (A & (B ^ 1)) | ((A ^ 1) & c) | (B & c);
            c = (A & B) | (A & c);
            s = ns;
            break;
          }
          case "EAL6":
            s = A ^ B ^ c;
            c = B;
            break;
          case "EAL7": {
            const ns = ((A ^ 1) & (B ^ 1)) | (c ^ 1);
            c = (A & B) | (A & c);
            s = ns;
            break;
          }
          case "EAL8": {
            const o = B | c;
            s = o;
            c = A & o;
            break;
          }
          default: {
            // EAL9
            s = B | c;
            c = A;
          }
        }
      } else {
        s = A ^ B ^ c;
        c = (A & B) | (c & (A ^ B));
      }
      r |= s << i;
    }
    return r | (c << N_BITS);
  };
}

/* ───────────────────────── Reported numbers ─────────────────────────
 * From visualization/plotting/*.m (the paper's figures) and
 * outputs/{pal,eal}_report.pdf. Columns are k = 4, 5, 6, 7, 8 approximate
 * bits; null = that depth does not exist (EAL2 works on bit pairs).          */

type Row = (number | null)[];
const T = (rows: Record<AdderId, Row>) => rows;

export const ACCURACY = T({
  EAL1: [31.64, 23.73, 17.8, 13.35, 10.01],
  EAL2: [18.75, null, 7.03, null, 2.64],
  EAL3: [42.19, 31.64, 23.73, 17.8, 13.35],
  EAL4: [31.64, 23.73, 17.8, 13.35, 10.01],
  EAL5: [21.48, 14.06, 9.2, 6.02, 3.94],
  EAL6: [31.64, 23.73, 17.8, 13.35, 10.01],
  EAL7: [6.25, 3.13, 1.56, 0.78, 0.39],
  EAL8: [6.25, 3.13, 1.56, 0.78, 0.39],
  EAL9: [6.25, 3.13, 1.56, 0.78, 0.39],
  PAL: [64.06, 54.69, 46.68, 39.84, 34.01],
});

export const MED = T({
  EAL1: [7.5, 15.5, 31.5, 63.5, 127.5],
  EAL2: [2.44, null, 9.98, null, 40.05],
  EAL3: [1.75, 3.75, 7.75, 15.75, 31.75],
  EAL4: [2.88, 5.88, 11.88, 23.88, 47.88],
  EAL5: [4.46, 9.13, 18.4, 36.89, 73.85],
  EAL6: [5.52, 11.14, 22.35, 44.76, 89.57],
  EAL7: [6.13, 12.27, 24.48, 48.84, 97.54],
  EAL8: [5.31, 10.66, 21.33, 42.66, 85.33],
  EAL9: [5.31, 10.66, 21.33, 42.66, 85.33],
  PAL: [3.5, 7.5, 15.5, 31.5, 63.5],
});

export const CPD = T({
  EAL1: [513, 441, 369, 298, 226],
  EAL2: [584, null, 441, null, 298],
  EAL3: [584, 513, 441, 369, 298],
  EAL4: [584, 513, 441, 369, 298],
  EAL5: [752, 726, 700, 674, 648],
  EAL6: [568, 496, 424, 352, 281],
  EAL7: [739, 710, 680, 651, 622],
  EAL8: [713, 684, 655, 626, 597],
  EAL9: [568, 496, 424, 352, 281],
  PAL: [584, 513, 441, 369, 298],
});

export const AREA = T({
  EAL1: [110.124, 87.552, 78.66, 69.768, 60.876],
  EAL2: [98.496, null, 76.608, null, 54.72],
  EAL3: [101.232, 90.972, 80.712, 70.452, 60.192],
  EAL4: [99.864, 89.604, 79.344, 69.084, 58.824],
  EAL5: [136.8, 136.116, 135.432, 134.748, 134.064],
  EAL6: [110.124, 103.284, 96.444, 89.604, 82.764],
  EAL7: [119.016, 113.886, 108.756, 103.626, 98.496],
  EAL8: [102.6, 93.708, 84.816, 75.924, 67.032],
  EAL9: [97.128, 86.868, 76.608, 66.348, 56.088],
  PAL: [115.6, 110.12, 104.65, 99.18, 93.71],
});

export const SWITCHING = T({
  EAL1: [2821.74, 2151.792, 1827.585, 1505.585, 1193.454],
  EAL2: [2706.819, null, 2005.642, null, 1305.074],
  EAL3: [2747.262, 2407.259, 2066.307, 1725.002, 1385.961],
  EAL4: [2732.585, 2392.582, 2051.63, 1710.325, 1371.824],
  EAL5: [3363.841, 3231.841, 3099.63, 2966.834, 2835.141],
  EAL6: [2955.5, 2695.5, 2435.966, 2177.492, 1922.093],
  EAL7: [3208.412, 2982.026, 2755.057, 2528.298, 2302.996],
  EAL8: [2870.706, 2579.604, 2287.563, 1995.469, 1705.639],
  EAL9: [2684.253, 2346.548, 2009.107, 1672.724, 1339.417],
  PAL: [3058.122, 2821.74, 2584.407, 2346.723, 2111.302],
});

export const LEAKAGE = T({
  EAL1: [7.886, 6.09, 5.43, 4.769, 4.106],
  EAL2: [6.991, null, 5.422, null, 3.851],
  EAL3: [7.159, 6.417, 5.675, 4.932, 4.188],
  EAL4: [7.076, 6.334, 5.592, 4.849, 4.105],
  EAL5: [9.725, 9.61, 9.495, 9.38, 9.265],
  EAL6: [7.865, 7.399, 6.392, 6.465, 5.998],
  EAL7: [8.184, 7.746, 7.307, 6.868, 6.428],
  EAL8: [7.297, 6.658, 6.019, 5.379, 4.739],
  EAL9: [6.872, 6.13, 5.388, 4.646, 3.903],
  PAL: [8.261, 7.886, 7.511, 7.135, 6.758],
});

/** PSNR (dB) of the original image vs the approximate box-filtered image */
export const PSNR_BOX = T({
  EAL1: [27.2, 23.06, 17.09, 12.78, 6.13],
  EAL2: [29.07, null, 23.74, null, 13.71],
  EAL3: [29.07, 27.59, 23.72, 17.77, 13.42],
  EAL4: [29.5, 28.58, 24.87, 17.32, 13.32],
  EAL5: [26.82, 22.41, 16.29, 11.26, 5.15],
  EAL6: [29.44, 28.16, 23.99, 17.26, 13.12],
  EAL7: [29.44, 28.23, 24.41, 21.68, 12.1],
  EAL8: [29.11, 27.25, 22.86, 14.64, 8.47],
  EAL9: [27.98, 24.88, 20.07, 13.23, 7.2],
  PAL: [28.88, 27.16, 23.23, 17.32, 13.24],
});

/** PSNR (dB) original vs approximate Sobel output */
export const PSNR_SOBEL = T({
  EAL1: [6.59, 6.68, 6.43, 6.17, 6.38],
  EAL2: [6.48, null, 6.46, null, 5.6],
  EAL3: [6.46, 6.48, 6.46, 6.25, 5.93],
  EAL4: [6.51, 6.44, 6.27, 5.69, 5.85],
  EAL5: [6.48, 6.4, 5.98, 5.3, 5.15],
  EAL6: [6.62, 6.67, 6.63, 5.87, 6.17],
  EAL7: [6.65, 6.82, 6.74, 6.64, 6.88],
  EAL8: [6.66, 6.74, 6.81, 6.46, 5.02],
  EAL9: [6.53, 6.57, 6.54, 6.23, 5.42],
  PAL: [6.58, 6.76, 7.06, 7.04, 7.07],
});

/** Synthesis of the 12-bit adder, Cadence Genus, 45 nm (outputs/pal_report.pdf) */
export const EXACT_RCA = { cells: 79, area: 132.01, leakage: 9.385, internal: 2894.658, net: 868.248, switching: 3762.906, cpd: 800 };
export const PAL_SYN = {
  cells: [67, 63, 59, 55, 51],
  internal: [2345.973, 2161.933, 1977.148, 1792.098, 1608.861],
  net: [712.149, 659.807, 607.259, 554.625, 502.44],
};
/** Exhaustive error counts for PAL out of 16,777,216 input pairs */
export const PAL_ERRORS = [6029312, 7602176, 8945664, 10092544, 11071488];
export const TOTAL_PAIRS = 16777216;

/** Exact-adder output vs approximate output, from outputs/pal_report.pdf */
export const PAL_PSNR_EXACT_VS_APPROX = {
  box: [35.41, 30.34, 24.25, 17.53, 13.33],
  laplacian: [13.42, 13.33, 12.89, 11.38, 10.0],
  sobel: [23.4, 21.43, 18.11, 13.67, 11.64],
};

export function kIndex(k: number) {
  return Math.max(0, Math.min(4, k - 4));
}

export function bin(v: number, n: number) {
  return v.toString(2).padStart(n, "0");
}
