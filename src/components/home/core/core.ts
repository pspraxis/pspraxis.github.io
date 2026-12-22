/**
 * Shared state for the "chip, powered on" and "signal rings" beats.
 * The DOM layer (hold button, skill tiles, scroll) writes it; the 3D scene
 * reads it every frame, so nothing re-renders React while it animates.
 */

export interface Tune {
  /** ring spacing (higher = tighter rings) */
  k: number;
  /** lobes in the ring wobble */
  n: number;
  /** wobble strength */
  amp: number;
  /** ring speed */
  speed: number;
  /** ring colour, linear RGB 0..1 */
  color: [number, number, number];
}

export interface CoreState {
  /** pinned scroll progress through the section, 0..1 */
  p: number;
  /** how far the chip is powered, 0..1 (hold, tap, or scroll past) */
  power: number;
  /** how far the signal rings are shown, 0..1 */
  rings: number;
  /** where the die sits across the screen, -1..1 of its travel */
  shift: number;
  /** current ring tuning (eases towards `target`) */
  target: Tune;
  /** the visitor turning the die: pixels dragged since the last frame */
  grab: { dx: number; dy: number; down: boolean; last: number };
}

/** This section's one accent: a pale aqua, used sparingly against obsidian. */
export const ACCENT = "#9EE6DA";

const hex = (h: string): [number, number, number] => {
  const n = parseInt(h.slice(1), 16);
  return [((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255];
};

export const BASE_TUNE: Tune = { k: 6.5, n: 3, amp: 0.16, speed: 1.0, color: hex("#9EE6DA") };

export interface Skill {
  id: string;
  name: string;
  line: string;
  href: string;
  tune: Tune;
}

/** The six skills that orbit the die. Lines are taken from the real projects. */
export const SKILLS: Skill[] = [
  {
    id: "rtl",
    name: "RTL design",
    line: "Verilog datapaths, from approximate adders to an 8192-point FFT.",
    href: "/skills",
    tune: { k: 9.5, n: 4, amp: 0.08, speed: 1.3, color: hex("#E8F1EE") },
  },
  {
    id: "fpga",
    name: "FPGA",
    line: "Zynq-7020 and ZCU104 builds. YOLOv3-Tiny runs 10–19× faster than the ARM core.",
    href: "/projects/yolov3-tiny-fpga-accelerator",
    tune: { k: 7.5, n: 6, amp: 0.22, speed: 1.6, color: hex("#7FE3D4") },
  },
  {
    id: "dsp",
    name: "DSP",
    line: "Sub-Nyquist spectrum sensing, approximate FIR filters and CORDIC.",
    href: "/projects/specax-approximate-fir",
    tune: { k: 4.5, n: 2, amp: 0.34, speed: 0.8, color: hex("#5CC8C0") },
  },
  {
    id: "qec",
    name: "Quantum error correction",
    line: "ORBIT: real-time surface-code decoder hardware. Ongoing.",
    href: "/projects/orbit-qec-decoder",
    tune: { k: 8.5, n: 8, amp: 0.14, speed: 0.6, color: hex("#CFEDEF") },
  },
  {
    id: "mlhw",
    name: "ML hardware",
    line: "Fixed-point CNN accelerators on FPGA, and neural networks built from scratch.",
    href: "/projects/yolov3-tiny-fpga-accelerator",
    tune: { k: 11, n: 5, amp: 0.1, speed: 2.0, color: hex("#E9D3A8") },
  },
  {
    id: "verif",
    name: "Verification",
    line: "Self-checking testbenches, bit-true Python references and ILA captures on the board.",
    href: "/skills",
    tune: { k: 5.5, n: 1, amp: 0.05, speed: 1.1, color: hex("#F4F3EF") },
  },
];

export const WORDS = ["RTL.", "Silicon.", "Systems."];

export const smooth = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
