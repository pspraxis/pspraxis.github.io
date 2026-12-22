import { rng } from "../stage/kit";

/*
 * In-browser copies of the repo's synthetic data generators
 * (github.com/PiyushSingh0014/ANN-Symbol-Detection-LMS). Seeded, so server
 * and client draw the same picture. Every image is row-major, length size².
 */

export type Sym = "+" | "-" | "*" | "/";
export const SYMS: Sym[] = ["+", "-", "*", "/"];
export const SYM_NAME: Record<Sym, string> = { "+": "plus", "-": "minus", "*": "multiply", "/": "divide" };
export const SYM_GLYPH: Record<Sym, string> = { "+": "+", "-": "−", "*": "×", "/": "÷" };

/** ANN_math_symbol_detector/dataset_generation.py: 40×40, 1-pixel lines at 255, 15 % of pixels get noise up to 50. */
export function genManual(sym: Sym, seed: number) {
  const S = 40;
  const r = rng(`m${seed}`);
  const img = new Array<number>(S * S).fill(0);
  const mid = S >> 1;
  for (let i = 0; i < S; i++) {
    if (sym === "+") {
      img[mid * S + i] = 255;
      img[i * S + mid] = 255;
    } else if (sym === "-") img[mid * S + i] = 255;
    else if (sym === "*") {
      img[i * S + i] = 255;
      img[i * S + (S - i - 1)] = 255;
    } else img[i * S + (S - i - 1)] = 255;
  }
  for (let i = 0; i < img.length; i++) if (r() * 100 < 15) img[i] = Math.max(img[i], Math.floor(r() * 51));
  return img;
}

/** ANN_math_symbol_detector_LMS/dataset.py: 32×32, white page (1) with 2-px black strokes (0), ±2 px shift; ÷ is a bar and two dots. */
export function genCv(sym: Sym, seed: number) {
  const S = 32;
  const r = rng(`c${seed}`);
  const img = new Array<number>(S * S).fill(1);
  const sx = Math.floor(r() * 5) - 2;
  const sy = Math.floor(r() * 5) - 2;
  const cx = 16 + sx;
  const cy = 16 + sy;
  const ext = 10;
  const ink = (x: number, y: number) => {
    for (let dy = 0; dy <= 1; dy++)
      for (let dx = 0; dx <= 1; dx++) {
        const X = x + dx;
        const Y = y + dy;
        if (X >= 0 && Y >= 0 && X < S && Y < S) img[Y * S + X] = 0;
      }
  };
  const line = (x0: number, y0: number, x1: number, y1: number) => {
    const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0));
    for (let k = 0; k <= n; k++) ink(Math.round(x0 + ((x1 - x0) * k) / n) - 1, Math.round(y0 + ((y1 - y0) * k) / n) - 1);
  };
  if (sym === "+" || sym === "-" || sym === "/") line(cx - ext, cy, cx + ext, cy);
  if (sym === "+") line(cx, cy - ext, cx, cy + ext);
  if (sym === "*") {
    line(cx - ext, cy - ext, cx + ext, cy + ext);
    line(cx + ext, cy - ext, cx - ext, cy + ext);
  }
  if (sym === "/") {
    ink(cx - 1, cy - 6);
    ink(cx - 1, cy + 4);
  }
  return img;
}

/** ANN_math_symbol_detector_2layer and _CNN dataset.py: 40×40 in 0..1, uniform noise up to 0.1, 4-px bars, an asterisk for ×. */
export function genMlp(sym: Sym, seed: number) {
  const S = 40;
  const r = rng(`p${seed}`);
  const img = Array.from({ length: S * S }, () => r() * 0.1);
  const m = 8;
  const mid = S >> 1;
  const set = (y: number, x: number) => {
    if (x >= 0 && x < S && y >= 0 && y < S) img[y * S + x] = 1;
  };
  const rect = (y0: number, y1: number, x0: number, x1: number) => {
    for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) set(y, x);
  };
  if (sym === "+") {
    rect(m, S - m, mid - 2, mid + 2);
    rect(mid - 2, mid + 2, m, S - m);
  } else if (sym === "-") rect(mid - 2, mid + 2, m, S - m);
  else if (sym === "*") {
    for (let i = m; i < S - m; i++) {
      set(i, i);
      set(i, i + 1);
      set(i, S - 1 - i);
      set(i, S - i);
    }
    rect(m, S - m, mid - 1, mid + 1);
    rect(mid - 1, mid + 1, m, S - m);
  } else
    for (let i = m; i < S - m; i++) {
      set(S - 1 - i, i);
      set(S - 1 - i, i + 1);
    }
  return img;
}

/** SNN_math_symbol_detect/dataset.py: 32×32, strokes at 200 plus noise up to 79, then spikes = pixel ≥ 128. */
export function genSnn(sym: Sym, seed: number) {
  const S = 32;
  const r = rng(`s${seed}`);
  const img = new Array<number>(S * S).fill(0);
  const set = (y: number, x: number) => (img[y * S + x] = 200);
  if (sym === "+" || sym === "-") for (let y = 14; y < 18; y++) for (let x = 6; x < 26; x++) set(y, x);
  if (sym === "+") for (let y = 6; y < 26; y++) for (let x = 14; x < 18; x++) set(y, x);
  if (sym === "*")
    for (let i = 8; i < 24; i++) {
      set(i, i);
      set(i, 31 - i);
      set(i, Math.min(31, i + 1));
      set(i, Math.max(0, 30 - i));
    }
  if (sym === "/")
    for (let i = 6; i < 26; i++) {
      set(i, 31 - i);
      set(i, Math.max(0, 30 - i));
      set(i, Math.min(31, 32 - i));
    }
  const gray = img.map((v) => Math.min(255, v + Math.floor(r() * 80)));
  const spikes: number[] = gray.map((v) => (v >= 128 ? 1 : 0));
  return { gray, spikes };
}

export const sigmoid = (x: number) => 1 / (1 + Math.exp(-Math.max(-500, Math.min(500, x))));
