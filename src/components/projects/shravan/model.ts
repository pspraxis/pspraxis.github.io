/*
 * Small, readable models behind the Mk VIII · Shravan page. Shravan is a
 * concept: the proposal's own numbers come from the team's MATLAB model.
 * These functions only exist so the page can show HOW each step works, live,
 * in the browser. They are simplified, and every card that uses them says so.
 */

/** Audiometric test frequencies used on the page (Hz). */
export const TEST_F = [250, 500, 1000, 2000, 3000, 4000, 6000] as const;
/** NAL-R is defined on these frequencies; 750 and 1500 Hz are interpolated. */
export const NAL_F = [250, 500, 750, 1000, 1500, 2000, 3000, 4000, 6000] as const;
/** NAL-R frequency constants k(f), dB (Byrne & Dillon, 1986). */
export const NAL_K = [-17, -8, -3, 1, 1, -1, -2, -2, -2] as const;

/** A typical mild-to-moderate sloping loss, dB HL at TEST_F. */
export const DEFAULT_HL = [15, 20, 30, 40, 50, 55, 60];

export const fmtHz = (f: number) => (f >= 1000 ? `${f / 1000}k` : `${f}`);
export const lg = Math.log10;

/** Hearing level at any frequency, interpolated linearly in log-frequency. */
export function hlAt(hl: number[], f: number) {
  const xs = TEST_F.map((v) => lg(v));
  const x = lg(f);
  if (x <= xs[0]) return hl[0];
  for (let i = 1; i < xs.length; i++) {
    if (x <= xs[i]) {
      const u = (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
      return hl[i - 1] + u * (hl[i] - hl[i - 1]);
    }
  }
  return hl[hl.length - 1];
}

/** NAL-R insertion-gain targets (dB) at NAL_F for an audiogram at TEST_F. */
export function nalR(hl: number[]) {
  const H = (f: number) => hlAt(hl, f);
  const X = 0.05 * (H(500) + H(1000) + H(2000));
  return NAL_F.map((f, i) => X + 0.31 * H(f) + NAL_K[i]);
}

/** Target gain at any frequency, interpolated in log-frequency (dB). */
export function targetAt(t: number[], f: number) {
  const xs = NAL_F.map((v) => lg(v));
  const x = lg(f);
  if (x <= xs[0]) return t[0];
  for (let i = 1; i < xs.length; i++) {
    if (x <= xs[i]) {
      const u = (x - xs[i - 1]) / (xs[i] - xs[i - 1]);
      return t[i - 1] + u * (t[i] - t[i - 1]);
    }
  }
  return t[t.length - 1];
}

/* ------------------------------------------------------------------ bands */

export const NB = 8;
/** Band centres, log-spaced from 250 Hz to 6 kHz. */
export const CENTRES = Array.from({ length: NB }, (_, k) => 250 * Math.pow(6000 / 250, k / (NB - 1)));
/** Seven crossovers, halfway (in log) between neighbouring centres. */
export const XOVER = Array.from({ length: NB - 1 }, (_, k) => Math.sqrt(CENTRES[k] * CENTRES[k + 1]));

/**
 * Magnitude of each band at frequency f. A 4th-order Linkwitz–Riley pair has
 * |LP| = 1/(1+x⁴) and |HP| = x⁴/(1+x⁴), which add up to exactly 1. Cascading
 * them (band k = HP of every lower crossover × LP of its own) gives eight
 * bands that sum to a flat response when all gains are 1.
 */
export function bandWeights(f: number) {
  const w = new Array<number>(NB);
  let pass = 1;
  for (let k = 0; k < NB; k++) {
    if (k === NB - 1) {
      w[k] = pass;
      break;
    }
    const x4 = Math.pow(f / XOVER[k], 4);
    const lp = 1 / (1 + x4);
    w[k] = pass * lp;
    pass *= 1 - lp;
  }
  return w;
}

/** Combined gain in dB for linear band gains g. */
export function combinedDb(g: number[], f: number) {
  const w = bandWeights(f);
  let s = 0;
  for (let k = 0; k < NB; k++) s += g[k] * w[k];
  return 20 * lg(Math.max(1e-4, s));
}

/** Naive fit: each band gets the target at its own centre. */
export function naiveGains(t: number[]) {
  return CENTRES.map((c) => Math.pow(10, targetAt(t, c) / 20));
}

/** Solve a small linear system A x = b (Gauss–Jordan with pivoting). */
function solve(A: number[][], b: number[]) {
  const n = b.length;
  const M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c;
    for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    const d = M[c][c] || 1e-12;
    for (let j = c; j <= n; j++) M[c][j] /= d;
    for (let r = 0; r < n; r++) {
      if (r === c) continue;
      const m = M[r][c];
      if (m) for (let j = c; j <= n; j++) M[r][j] -= m * M[c][j];
    }
  }
  return M.map((r) => r[n]);
}

/**
 * Joint fit: all eight gains at once, by least squares on the SUMMED
 * response at the nine NAL-R frequencies. Gains are solved as logs (so they
 * stay positive) with a few Levenberg–Marquardt steps; a very light pull
 * between neighbouring bands keeps the 9-target, 8-band problem smooth.
 */
export function jointGains(t: number[]) {
  const th = naiveGains(t).map((g) => Math.log(g));
  const K = 20 / Math.LN10;
  const smooth = 0.02;
  let mu = 1e-2;
  const cost = (v: number[]) => {
    const g = v.map(Math.exp);
    let c = 0;
    NAL_F.forEach((f, i) => (c += (combinedDb(g, f) - t[i]) ** 2));
    for (let k = 1; k < NB; k++) c += smooth * (K * (v[k] - v[k - 1])) ** 2 * 0.01;
    return c;
  };
  let cur = cost(th);
  for (let it = 0; it < 60; it++) {
    const g = th.map(Math.exp);
    const A = Array.from({ length: NB }, () => new Array<number>(NB).fill(0));
    const b = new Array<number>(NB).fill(0);
    NAL_F.forEach((f, i) => {
      const w = bandWeights(f);
      let S = 0;
      for (let k = 0; k < NB; k++) S += g[k] * w[k];
      const r = 20 * lg(S) - t[i];
      const J = w.map((wk, k) => (K * g[k] * wk) / S);
      for (let a = 0; a < NB; a++) {
        b[a] -= J[a] * r;
        for (let c = 0; c < NB; c++) A[a][c] += J[a] * J[c];
      }
    });
    for (let k = 1; k < NB; k++) {
      const s = smooth * 0.01 * K * K;
      const d = th[k] - th[k - 1];
      A[k][k] += s;
      A[k - 1][k - 1] += s;
      A[k][k - 1] -= s;
      A[k - 1][k] -= s;
      b[k] -= s * d;
      b[k - 1] += s * d;
    }
    for (let k = 0; k < NB; k++) A[k][k] *= 1 + mu;
    const step = solve(A, b);
    const next = th.map((v, k) => v + step[k]);
    const c = cost(next);
    if (c < cur) {
      th.splice(0, NB, ...next);
      cur = c;
      mu = Math.max(1e-6, mu / 3);
    } else mu *= 4;
  }
  return th.map(Math.exp);
}

/** Worst error at the test frequencies and in between (dB). */
export function fitErrors(g: number[], t: number[]) {
  const atTest = Math.max(...NAL_F.map((f, i) => Math.abs(combinedDb(g, f) - t[i])));
  let between = 0;
  for (let i = 0; i <= 120; i++) {
    const f = 250 * Math.pow(6000 / 250, i / 120);
    between = Math.max(between, Math.abs(combinedDb(g, f) - targetAt(t, f)));
  }
  return { atTest, between };
}

/* ------------------------------------------------------------ compression */

export const KNEE = 45; // dB SPL, where compression starts (illustrative)
export const MPO = 100; // dB SPL, output limiter ceiling (illustrative)
/** Compression ratio rises with the loss (illustrative mapping). */
export const crFor = (lossDb: number) => Math.round((1 + Math.max(0, lossDb - 10) / 40) * 10) / 10;

/** Output level of one band for an input level L (dB SPL). */
export function wdrcOut(L: number, g0: number, cr: number) {
  const gain = L <= KNEE ? g0 : g0 - (1 - 1 / cr) * (L - KNEE);
  return Math.min(MPO, L + gain);
}

/* ---------------------------------------------------------------- random */

/** Small seeded PRNG so server and client draw the same numbers. */
export function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s >>>= 0;
    s ^= s >>> 17;
    s ^= s << 5;
    s >>>= 0;
    return s / 4294967296;
  };
}

export function gauss(r: () => number) {
  const u = Math.max(1e-9, r());
  const v = r();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
}

/* -------------------------------------------------------------- self-test */

export type Trial = { level: number; heard: boolean; ascending: boolean };

/**
 * The simulated listener is imperfect on purpose, like the proposal's: it
 * sometimes says "yes" to a tone it cannot hear, sometimes misses a clear
 * one, and the earphone is off by a random calibration error.
 */
export function makeListener(r: () => number, trueHl: number, calSd = 1.5) {
  const cal = gauss(r) * calSd;
  const falseYes = 0.04;
  const miss = 0.04;
  const slope = 3.2; // dB, spread of the psychometric curve
  return (level: number) => {
    const x = (level + cal - trueHl) / slope;
    const p = 1 / (1 + Math.exp(-1.7 * x));
    return r() < falseYes + (1 - falseYes - miss) * p;
  };
}

/**
 * Modified Hughson–Westlake: down 10 dB after each "heard", up 5 dB after
 * each miss. The threshold is the lowest level heard on two upward runs,
 * minus half a step (2.5 dB) to remove the method's known bias.
 */
export function hughsonWestlake(hear: (l: number) => boolean, start = 40) {
  const trials: Trial[] = [];
  const ascHits = new Map<number, number>();
  let level = start;
  let prevHeard: boolean | null = null;
  let threshold: number | null = null;
  for (let n = 0; n < 40 && threshold === null; n++) {
    const heard = hear(level);
    const ascending = prevHeard === false;
    trials.push({ level, heard, ascending });
    if (heard && ascending) {
      const c = (ascHits.get(level) ?? 0) + 1;
      ascHits.set(level, c);
      if (c >= 2) threshold = level;
    }
    prevHeard = heard;
    level = Math.max(-10, Math.min(100, heard ? level - 10 : level + 5));
  }
  if (threshold === null) {
    const hits = [...ascHits.keys()];
    threshold = hits.length ? Math.min(...hits) : level;
  }
  return { trials, estimate: threshold - 2.5 };
}
