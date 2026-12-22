"use client";

/**
 * Constellations: a star chart of skills.
 * - Three real magnitudes (primary craft / working stack / exploring), drawn as
 *   visibly different stars. Lower magnitude = brighter, like the real sky.
 * - Hover a star: the sky dims, its links light up and signal packets run to
 *   its neighbours. A telescope reticle flies to the selected star.
 * - The inspector shows the magnitude tier, the tools behind the star and
 *   "Proven in" links into Missions and the CANVAS Lab.
 * - Ambient: twinkling field, the odd shooting star, a warp-in on load.
 * Everything still renders (without motion) for prefers-reduced-motion.
 */

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { motion, useReducedMotion } from "framer-motion";

export type Group =
  | "VLSI/Digital Design"
  | "Signal & Image Processing"
  | "Embedded/Hardware"
  | "Programming"
  | "ML & Neuromorphic"
  | "Quantum Hardware"
  | "Research";
type Tier = 1 | 2 | 3;

interface Proof {
  label: string;
  href: string;
}

interface SkillStar {
  id: string;
  name: string;
  group: Group;
  mag: number; // apparent magnitude: lower = brighter
  x: number; // 0..980
  y: number; // 0..540
  note: string;
  tools: string;
  proven: Proof[];
}

export const GROUP_COLORS: Record<Group, string> = {
  "VLSI/Digital Design": "#E3B062",
  "Signal & Image Processing": "#C9968C",
  "Embedded/Hardware": "#D9822B",
  Programming: "#C9DAFE",
  "ML & Neuromorphic": "#8FB3FF",
  "Quantum Hardware": "#E8D9B0",
  Research: "#B8893F",
};

const GROUP_NAMES: Record<Group, string> = {
  "VLSI/Digital Design": "Silicium",
  "Signal & Image Processing": "Spectra",
  "Embedded/Hardware": "Machina",
  Programming: "Codex",
  "ML & Neuromorphic": "Neuralis",
  "Quantum Hardware": "Quanta",
  Research: "Methodus",
};

const TIER_NAME: Record<Tier, string> = {
  1: "Primary craft",
  2: "Working stack",
  3: "Exploring",
};
export const tierOf = (mag: number): Tier => (mag < 1 ? 1 : mag < 2.6 ? 2 : 3);

/* ---- proof links (real work only) ---- */
const P = {
  isvlsi: {
    label: "ISVLSI ’26 adder",
    href: "/research#isvlsi-2026-approximate-rca",
  },
  compass: {
    label: "CoMPASS sensor",
    href: "/research#compass-wideband-sensing",
  },
  wss: {
    label: "Wideband sensing · ongoing",
    href: "/research#approximate-dsp-filters",
  },
  cwss: {
    label: "Co-operative sensing · ongoing",
    href: "/research#approximate-restoring-divider",
  },
  harvard: {
    label: "8-bit Harvard → GDSII",
    href: "/projects/harvard-8bit-rtl-to-gdsii",
  },
  cells: { label: "RTL Libraries · cell scripts", href: "/projects/rtl-libraries" },
  tle: { label: "Timed-Lane Engine ASIC", href: "/projects/timed-lane-engine" },
  yolo: {
    label: "YOLOv3-Tiny on FPGA",
    href: "/projects/yolov3-tiny-fpga-accelerator",
  },
  ann: {
    label: "Neural nets from scratch",
    href: "/projects/ann-symbol-detection",
  },
  av: {
    label: "AV zooming · SP Cup",
    href: "/projects/av-zooming-sp-cup-2026",
  },
  shravan: {
    label: "Shravan hearing aid",
    href: "/projects/shravan-hearing-aid",
  },
  pcb: { label: "TwinRail supply", href: "/projects/pcb-power-electronics" },
  sajag: { label: "Sajag threat detection", href: "/projects/sajag" },
  bsnl: { label: "BSNL RF internship", href: "/timeline" },
  labs: { label: "CANVAS Lab · Electronix", href: "/timeline" },
  site: { label: "This website", href: "/" },
  sccordic: {
    label: "SC-CORDIC radar · ongoing",
    href: "/projects/sc-cordic-radar-vital-signs",
  },
  specax: {
    label: "SpecAx FIR · ongoing",
    href: "/projects/specax-approximate-fir",
  },
  orbit: {
    label: "ORBIT QEC decoder · ongoing",
    href: "/projects/orbit-qec-decoder",
  },
  canvas: { label: "CANVAS Lab · ongoing", href: "/timeline" },
} satisfies Record<string, Proof>;

export const STARS: SkillStar[] = [
  // Silicium
  {
    id: "verilog",
    name: "Verilog & RTL Design",
    group: "VLSI/Digital Design",
    mag: -0.7,
    x: 150,
    y: 112,
    note: "Microarchitecture, pipelining and testbenches, from adders to an 8192-point FFT datapath.",
    tools: "Verilog · SystemC · pipelining · Xcelium · ILA · SymbiYosys · cocotb",
    proven: [P.isvlsi, P.harvard, P.compass, P.tle],
  },
  {
    id: "cadence",
    name: "Cadence ASIC Flow & PPA",
    group: "VLSI/Digital Design",
    mag: 0.2,
    x: 96,
    y: 252,
    note: "RTL-to-GDSII at 45 nm with floorplanning, place and route, and post-route area, power and timing toward tape-out.",
    tools: "Genus · Innovus · Virtuoso · SKILL / OCEAN · Conformal LEC · GPDK045",
    proven: [P.harvard, P.compass, P.cells],
  },
  {
    id: "cmos",
    name: "Approximate Computing & CMOS",
    group: "VLSI/Digital Design",
    mag: 0.4,
    x: 300,
    y: 70,
    note: "Carry-free approximate adders that trade a sliver of accuracy for delay, area and power.",
    tools: "Virtuoso · Spectre · LTspice · ER / MED / PDAP",
    proven: [P.isvlsi, P.cells],
  },
  {
    id: "fpga",
    name: "FPGA, HLS & Vivado",
    group: "VLSI/Digital Design",
    mag: 0.1,
    x: 236,
    y: 200,
    note: "Synthesis, HLS, timing closure and live on-board debug, up to 307.6 MHz on a ZCU104.",
    tools: "Vivado · ILA · Vitis HLS · ZCU104 · ZedBoard · Nexys A7 · Shrike",
    proven: [P.yolo, P.compass, P.tle],
  },
  {
    id: "arith",
    name: "Arithmetic · FFT · CORDIC",
    group: "VLSI/Digital Design",
    mag: 0.8,
    x: 372,
    y: 160,
    note: "Radix-2² SDF FFT, CORDIC engines, CLA, Wallace-tree and non-restoring units, pipelined and not.",
    tools: "radix-2² SDF · CORDIC · CLA · Wallace tree · non-restoring",
    proven: [P.compass, P.harvard],
  },

  // Spectra
  {
    id: "subnyq",
    name: "Sub-Nyquist & Wideband DSP",
    group: "Signal & Image Processing",
    mag: 0.3,
    x: 590,
    y: 78,
    note: "Cognitive-radio wideband sensing: multicoset sampling, adaptive CFAR and CRT frequency disambiguation. Pd = 0.90 at −7.19 dB SNR.",
    tools: "multicoset · adaptive CFAR · CRT · median fusion · MATLAB",
    proven: [P.compass, P.wss, P.cwss],
  },
  {
    id: "fir",
    name: "Approximate FIR Filters",
    group: "Signal & Image Processing",
    mag: 2.2,
    x: 575,
    y: 215,
    note: "Spectral-mask-aware approximate FIR for a wearable ECG front end: 59% of partial-product bits removed at the same 40 dB mask in the pilot.",
    tools: "linear-phase FIR · MCM · spectral mask · MIT-BIH ECG",
    proven: [P.specax],
  },
  {
    id: "img",
    name: "Image Processing & Computer Vision",
    group: "Signal & Image Processing",
    mag: 1.6,
    x: 730,
    y: 160,
    note: "Approximate pixel pipelines judged on real kernels, lip-activity detection, and vision models squeezed onto FPGAs.",
    tools: "Box / Sobel · PSNR · SSIM · OpenCV · lip-ROI DCT",
    proven: [P.isvlsi, P.yolo, P.av],
  },
  {
    id: "beam",
    name: "Beamforming & Audio DSP",
    group: "Signal & Image Processing",
    mag: 1.9,
    x: 520,
    y: 300,
    note: "Visual VAD gating a neural MVDR beamformer: 20 dB SINR gain, 7th worldwide.",
    tools: "MVDR · spectral masking · 2-mic array · Librosa · PESQ",
    proven: [P.av, P.shravan],
  },
  {
    id: "radar",
    name: "Radar Vital-Sign DSP",
    group: "Signal & Image Processing",
    mag: 2.3,
    x: 740,
    y: 270,
    note: "A self-calibrating CORDIC that tracks the drifting I/Q centre for breathing and heartbeat sensing: 4–23× more accurate than the 2024 TMTT method in simulation.",
    tools: "60 GHz FMCW · I/Q phase demodulation · CORDIC · ZCU104",
    proven: [P.sccordic],
  },

  // Codex
  {
    id: "python",
    name: "Python & MATLAB",
    group: "Programming",
    mag: 1.2,
    x: 850,
    y: 82,
    note: "Algorithm models, bit-true reference checks, sweeps and plots before anything becomes RTL.",
    tools: "NumPy · scikit-learn · OpenCV · Librosa · MATLAB",
    proven: [P.av, P.sajag, P.compass, P.ann],
  },
  {
    id: "cpp",
    name: "C / C++ & Embedded C",
    group: "Programming",
    mag: 1.5,
    x: 880,
    y: 186,
    note: "HLS kernels and bare-metal code that has to fit in a fixed budget of cycles and bytes.",
    tools: "Vitis HLS · bare-metal C · SystemC · 8086 / 8051 asm",
    proven: [P.yolo, P.shravan],
  },
  {
    id: "ts",
    name: "TypeScript / Next.js",
    group: "Programming",
    mag: 3.3,
    x: 896,
    y: 286,
    note: "Interactive pages like this one: SVG, motion and a little physics.",
    tools: "Next.js · Framer Motion · SVG · Supabase",
    proven: [P.site],
  },

  // Neuralis
  {
    id: "ml",
    name: "Edge AI & On-Device LLMs",
    group: "ML & Neuromorphic",
    mag: 2.0,
    x: 790,
    y: 372,
    note: "Quantised models on small hardware: Q8.8 FPGA inference, intrusion and scam classifiers, and an on-device Llama 3.2 1B.",
    tools: "Q8.8 · ExecuTorch · Llama 3.2 1B · NFStream · CIC-IDS2017",
    proven: [P.yolo, P.sajag],
  },
  {
    id: "backprop",
    name: "Backprop Neural Networks",
    group: "ML & Neuromorphic",
    mag: 2.5,
    x: 870,
    y: 430,
    note: "Neural networks from the gradient up: backpropagation and the arithmetic it needs in hardware. Ongoing at CANVAS.",
    tools: "backpropagation · gradient descent · fixed-point training",
    proven: [P.ann, P.canvas],
  },
  {
    id: "snn",
    name: "SNN & Neuromorphic (EEG)",
    group: "ML & Neuromorphic",
    mag: 3.0,
    x: 790,
    y: 480,
    note: "Spiking neural-network accelerators for EEG-based seizure prediction, a CANVAS lab thrust.",
    tools: "SNN · LIF neurons · EEG · on-chip inference",
    proven: [P.ann, P.canvas],
  },

  // Quanta
  {
    id: "qec",
    name: "QEC Decoder Hardware",
    group: "Quantum Hardware",
    mag: 2.7,
    x: 880,
    y: 585,
    note: "ORBIT: an orbit-folded, streaming Relay-BP decoder for IBM's gross code, aiming for real time on one mid-range FPGA with about 9× fewer LUTs.",
    tools: "qLDPC · Relay-BP · Stim · cyclic shifters · GPDK045",
    proven: [P.orbit],
  },
  {
    id: "qpu",
    name: "QPU Control & PQC HW",
    group: "Quantum Hardware",
    mag: 3.5,
    x: 760,
    y: 612,
    note: "The classical hardware around a quantum computer: control, readout and quantum-safe cryptography. Next on the list.",
    tools: "QPU control · PQC hardware",
    proven: [P.orbit],
  },

  // Machina
  {
    id: "mcu",
    name: "STM32 · ESP32 · ARM",
    group: "Embedded/Hardware",
    mag: 1.8,
    x: 150,
    y: 384,
    note: "Board bring-up, interrupts, DMA and real-time firmware on microcontrollers.",
    tools: "STM32F405 · ESP32 · bring-up · interrupts · DMA",
    proven: [P.pcb],
  },
  {
    id: "pcb",
    name: "PCB Design (KiCad / Altium)",
    group: "Embedded/Hardware",
    mag: 1.7,
    x: 318,
    y: 446,
    note: "Power rails, regulators and a 65 W SMPS, from schematic to a board that boots.",
    tools: "KiCad · Altium · 7805 / LM317 · InnoSwitch3-Pro",
    proven: [P.pcb],
  },
  {
    id: "edgehw",
    name: "Edge Compute & Bring-up",
    group: "Embedded/Hardware",
    mag: 1.4,
    x: 104,
    y: 500,
    note: "Getting boards to life: Zynq PS–PL links, Raspberry Pi targets, UART and JTAG debug.",
    tools: "Zynq-7000 · Zynq UltraScale+ · RPi 5 · Cortex-A76 · JTAG",
    proven: [P.yolo, P.sajag],
  },
  {
    id: "rf",
    name: "RF & Analog Simulation",
    group: "Embedded/Hardware",
    mag: 2.8,
    x: 300,
    y: 568,
    note: "Live cell-tower RF measurements, and analog/RF simulation for the lab's AMS/RF thrust.",
    tools: "SNR · Q-factor · Ansys Electronics · Virtuoso · LTspice",
    proven: [P.bsnl, P.canvas],
  },

  // Methodus
  {
    id: "bench",
    name: "Experimental Benchmarking",
    group: "Research",
    mag: 0.9,
    x: 590,
    y: 466,
    note: "Ten adders at every depth, three published sensors on area-delay product: fair, reproducible comparisons.",
    tools: "ADP · PDP · accuracy sweeps · ablations",
    proven: [P.isvlsi, P.compass, P.harvard],
  },
  {
    id: "writing",
    name: "Technical Writing & LaTeX",
    group: "Research",
    mag: 1.3,
    x: 500,
    y: 404,
    note: "IEEE-style papers with clear figures: one published at ISVLSI, one in review at ISCAS.",
    tools: "LaTeX · IEEE format · TikZ figures",
    proven: [P.isvlsi, P.compass],
  },
  {
    id: "firstp",
    name: "First-Principles Modeling",
    group: "Research",
    mag: 1.1,
    x: 456,
    y: 524,
    note: "Start from the physics and the math, then decide what the hardware has to do.",
    tools: "math → algorithm → RTL → silicon",
    proven: [P.compass, P.sccordic],
  },
  {
    id: "lead",
    name: "Lab & Workshop Leadership",
    group: "Research",
    mag: 2.4,
    x: 566,
    y: 598,
    note: "Founder of the CANVAS Research Lab; runs Verilog, FPGA and Cadence workshops for the Electronix Club.",
    tools: "CANVAS Lab · Electronix · ASIC-flow workshops",
    proven: [P.labs],
  },
];

export const CONNECTIONS: [string, string][] = [
  ["verilog", "cmos"],
  ["verilog", "fpga"],
  ["verilog", "cadence"],
  ["cmos", "arith"],
  ["arith", "fpga"],
  ["fpga", "cadence"],
  ["subnyq", "fir"],
  ["subnyq", "img"],
  ["fir", "beam"],
  ["img", "radar"],
  ["beam", "radar"],
  ["python", "cpp"],
  ["cpp", "ts"],
  ["ml", "backprop"],
  ["backprop", "snn"],
  ["snn", "ml"],
  ["qec", "qpu"],
  ["mcu", "pcb"],
  ["mcu", "edgehw"],
  ["pcb", "edgehw"],
  ["pcb", "rf"],
  ["writing", "bench"],
  ["bench", "firstp"],
  ["firstp", "writing"],
  ["firstp", "lead"],
  // across constellations
  ["arith", "subnyq"],
  ["arith", "radar"],
  ["cmos", "fir"],
  ["fpga", "ml"],
  ["img", "python"],
  ["python", "ml"],
  ["edgehw", "ml"],
  ["cpp", "mcu"],
  ["fir", "snn"],
  ["fpga", "qec"],
  ["rf", "firstp"],
];

export const W = 980;
export const H = 640;
/** The map's viewBox: 0 -28 W H+28 (room for the target readout on top). */
export const VIEW_TOP = -28;
const HALO = {
  paintOrder: "stroke" as const,
  stroke: "#05060A",
  strokeWidth: 5,
  strokeLinejoin: "round" as const,
};

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

const FIELD = (() => {
  const r = seeded(42);
  return Array.from({ length: 150 }, () => ({
    x: r() * W,
    y: r() * H,
    r: 0.3 + r() * 0.9,
    o: 0.15 + r() * 0.5,
    d: 2 + r() * 5,
    k: r() * 6,
  }));
})();

const METEORS = [
  { x: 120, y: 30, dx: 260, dy: 120, delay: 3, every: 11 },
  { x: 760, y: 20, dx: -220, dy: 150, delay: 8.5, every: 13 },
  { x: 420, y: 300, dx: 300, dy: 90, delay: 15, every: 17 },
];

const fmtMag = (m: number) => `${m < 0 ? "−" : "+"}${Math.abs(m).toFixed(1)}`;
/* A bevelled five-point gold star: each point is two facets (either side of
   its ridge), shaded by a light from the top left. Coordinates are rounded so
   the server and browser draw identical paths. */
const GOLD_DARK = [138, 96, 18];
const GOLD_LIGHT = [255, 233, 160];
const STAR_FACETS = (() => {
  const inner = 0.44;
  const pt = (ang: number, r: number) => [Math.cos(ang) * r, Math.sin(ang) * r];
  const light = [-0.62, -0.78];
  const out: { tri: number[][]; fill: string }[] = [];
  for (let k = 0; k < 5; k++) {
    const a = ((-90 + k * 72) * Math.PI) / 180;
    const tip = pt(a, 1);
    for (const side of [-1, 1]) {
      const iv = pt(a + (side * 36 * Math.PI) / 180, inner);
      // the facet leans toward the outward normal of its outer edge
      const ex = tip[0] - iv[0];
      const ey = tip[1] - iv[1];
      let nx = side > 0 ? ey : -ey;
      let ny = side > 0 ? -ex : ex;
      const cx = (tip[0] + iv[0]) / 3;
      const cy = (tip[1] + iv[1]) / 3;
      if (nx * cx + ny * cy < 0) {
        nx = -nx;
        ny = -ny;
      }
      const l = Math.hypot(nx, ny);
      const b = Math.min(
        1,
        Math.max(0, 0.5 + 0.62 * ((nx / l) * light[0] + (ny / l) * light[1])),
      );
      const c = GOLD_DARK.map((d, i) =>
        Math.round(d + (GOLD_LIGHT[i] - d) * b),
      );
      out.push({
        tri: [[0, 0], tip, iv].map(([x, y]) => [
          Math.round(x * 1e4) / 1e4,
          Math.round(y * 1e4) / 1e4,
        ]),
        fill: `rgb(${c[0]},${c[1]},${c[2]})`,
      });
    }
  }
  return out;
})();

function Star({
  s,
  tier,
  color,
  focused,
  still,
}: {
  s: SkillStar;
  tier: Tier;
  color: string;
  focused: boolean;
  still: boolean;
}) {
  const R = tier === 1 ? 10.5 : tier === 2 ? 7.5 : 5.2;
  const glow = tier === 1 ? 30 : tier === 2 ? 17 : 10;
  const boost = focused ? 1.25 : 1;
  const r2 = (v: number) => Math.round(v * 100) / 100;
  const facets = STAR_FACETS.map((f, i) => (
    <path
      key={i}
      d={`M${f.tri.map(([x, y]) => `${r2(s.x + x * R)} ${r2(s.y + y * R)}`).join("L")}Z`}
      fill={f.fill}
    />
  ));
  return (
    <g>
      <circle cx={s.x} cy={s.y} r={glow * boost} fill={`url(#halo-${tier})`} />
      <circle
        cx={s.x}
        cy={s.y}
        r={glow * 0.55 * boost}
        fill={color}
        fillOpacity={tier === 1 ? 0.18 : 0.1}
      />
      <motion.g
        animate={
          still
            ? undefined
            : { scale: focused ? [1.18, 1.3, 1.18] : [0.96, 1.05, 0.96] }
        }
        transition={{
          duration: 3 + (s.x % 5) * 0.4,
          repeat: Infinity,
          ease: "easeInOut",
        }}
        style={{
          transformOrigin: `${s.x}px ${s.y}px`,
          filter: `drop-shadow(0 0 ${tier === 1 ? 5 : 3}px rgba(255,214,120,${focused ? 0.9 : 0.55}))`,
        }}
      >
        {facets}
      </motion.g>
    </g>
  );
}

export interface SkyState {
  group: Group | "All";
  hover: string | null;
  selected: string;
}

interface MapProps {
  /** Full-screen version used in the pinned sky stage on /skills. */
  immersive?: boolean;
  /** The particle sky draws the background stars, so skip the SVG field. */
  hideField?: boolean;
  /** Box the map's SVG fills, for lining particles up with the stars. */
  mapBoxRef?: (el: HTMLDivElement | null) => void;
  onState?: (s: SkyState) => void;
}

export function ConstellationMap({
  immersive = false,
  hideField = false,
  mapBoxRef,
  onState,
}: MapProps = {}) {
  const still = !!useReducedMotion();
  const [activeGroup, setActiveGroup] = useState<Group | "All">("All");
  const [selected, setSelected] = useState<SkillStar>(STARS[0]);
  const [hoverId, setHoverId] = useState<string | null>(null);

  const groups = Object.keys(GROUP_COLORS) as Group[];
  const byId = useMemo(
    () => Object.fromEntries(STARS.map((s) => [s.id, s])),
    [],
  );
  const neighbours = useMemo(() => {
    const m: Record<string, Set<string>> = {};
    for (const [a, b] of CONNECTIONS) {
      (m[a] ??= new Set()).add(b);
      (m[b] ??= new Set()).add(a);
    }
    return m;
  }, []);

  useEffect(() => {
    onState?.({ group: activeGroup, hover: hoverId, selected: selected.id });
  }, [onState, activeGroup, hoverId, selected.id]);

  const focusId = hoverId;
  const isLit = (id: string) =>
    !focusId || id === focusId || neighbours[focusId]?.has(id);
  const inGroup = (s: SkillStar) =>
    activeGroup === "All" || s.group === activeGroup;

  const centroids = groups.map((g) => {
    const m = STARS.filter((s) => s.group === g);
    return {
      g,
      x: m.reduce((a, s) => a + s.x, 0) / m.length,
      y: Math.min(...m.map((s) => s.y)) - 40,
    };
  });

  const surprise = () => {
    const pool = STARS.filter((s) => s.id !== selected.id && inGroup(s));
    setSelected(pool[Math.floor(Math.random() * pool.length)] ?? selected);
  };

  const selTier = tierOf(selected.mag);
  const magPct = ((selected.mag + 1) / 5) * 100; // scale from −1 (bright) to +4 (faint)
  const cx = W / 2;
  const cy = H / 2;

  return (
    <div className={immersive ? "flex h-full flex-col gap-4" : "space-y-8"}>
      {immersive ? (
        <div className="flex items-center justify-between gap-6">
          <p className="font-mono-tech text-[10px] tracking-[0.34em] text-bone/45 uppercase">
            <span className="text-bone/80">02</span> / Constellations
          </p>
          <nav
            aria-label="Filter constellations"
            className="glass-pill flex items-center gap-0.5 rounded-full p-1"
          >
            {(["All", ...groups] as const).map((g) => {
              const active = activeGroup === g;
              return (
                <button
                  key={g}
                  type="button"
                  title={g === "All" ? "Every skill" : g}
                  onClick={() => setActiveGroup(g)}
                  className={`rounded-full px-3.5 py-1.5 font-mono-tech text-[10px] tracking-[0.22em] uppercase transition-colors duration-300 ${
                    active
                      ? "bg-bone text-void"
                      : "text-bone/55 hover:text-bone"
                  }`}
                >
                  {g === "All" ? "All" : GROUP_NAMES[g]}
                </button>
              );
            })}
          </nav>
          <button
            type="button"
            onClick={surprise}
            className="glass-pill group/t flex items-center gap-2 rounded-full px-4 py-2 font-mono-tech text-[10px] tracking-[0.22em] text-bone/80 uppercase transition-colors hover:text-bone"
          >
            Random star
            <span className="text-gold transition-transform duration-300 group-hover/t:rotate-90">
              ✦
            </span>
          </button>
        </div>
      ) : (
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          {(["All", ...groups] as const).map((g) => {
            const active = activeGroup === g;
            return (
              <button
                key={g}
                type="button"
                onClick={() => setActiveGroup(g)}
                className={`flex items-center gap-2 border-b pb-1 font-mono-tech text-[11px] tracking-[0.16em] uppercase transition ${
                  active
                    ? "border-gold text-bone"
                    : "border-transparent text-sand hover:text-bone"
                }`}
              >
                {g !== "All" && (
                  <span
                    className="h-1.5 w-1.5 rounded-full"
                    style={{ backgroundColor: GROUP_COLORS[g] }}
                  />
                )}
                {g === "All" ? "Whole sky" : `${GROUP_NAMES[g]} · ${g}`}
              </button>
            );
          })}
          <button
            type="button"
            onClick={surprise}
            className="ml-auto border border-gold/50 px-3 py-1.5 font-mono-tech text-[11px] tracking-[0.16em] text-gold uppercase transition hover:bg-gold/10"
          >
            ✦ Point the telescope
          </button>
        </div>
      )}

      <div
        className={
          immersive
            ? "relative grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_360px]"
            : "plate ticks relative overflow-hidden lg:grid lg:grid-cols-[minmax(0,1fr)_340px]"
        }
      >
        <div
          ref={mapBoxRef}
          className={immersive ? "relative min-h-0" : "contents"}
        >
          <svg
            viewBox={`0 -28 ${W} ${H + 28}`}
            className={
              immersive
                ? "absolute inset-0 h-full w-full overflow-visible select-none"
                : "mx-auto h-auto max-h-[calc(100vh-10rem)] w-full select-none"
            }
            role="img"
            aria-label="Constellation map of engineering skills"
          >
            <defs>
              {([1, 2, 3] as Tier[]).map((t) => (
                <radialGradient key={t} id={`halo-${t}`}>
                  <stop
                    offset="0%"
                    stopColor="#FFF3D6"
                    stopOpacity={t === 1 ? 0.75 : t === 2 ? 0.45 : 0.3}
                  />
                  <stop
                    offset="30%"
                    stopColor="#FFE9C2"
                    stopOpacity={t === 1 ? 0.28 : 0.14}
                  />
                  <stop offset="100%" stopColor="#FFE9C2" stopOpacity="0" />
                </radialGradient>
              ))}
              <linearGradient id="spikeH" x1="0" x2="1">
                <stop offset="0%" stopColor="#FFF3D6" stopOpacity="0" />
                <stop offset="50%" stopColor="#FFF3D6" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#FFF3D6" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="spikeV" x1="0" x2="0" y1="0" y2="1">
                <stop offset="0%" stopColor="#FFF3D6" stopOpacity="0" />
                <stop offset="50%" stopColor="#FFF3D6" stopOpacity="0.95" />
                <stop offset="100%" stopColor="#FFF3D6" stopOpacity="0" />
              </linearGradient>
              <linearGradient id="meteor" x1="0" x2="1">
                <stop offset="0%" stopColor="#FFF3D6" stopOpacity="0" />
                <stop offset="100%" stopColor="#FFF3D6" stopOpacity="0.95" />
              </linearGradient>
              <pattern
                id="chartGrid"
                width="70"
                height="70"
                patternUnits="userSpaceOnUse"
              >
                <path
                  d="M70 0H0V70"
                  fill="none"
                  stroke="rgba(236,224,202,0.045)"
                />
              </pattern>
              <radialGradient id="milky" cx="0.5" cy="0.5" r="0.5">
                <stop offset="0%" stopColor="#8FB3FF" stopOpacity="0.07" />
                <stop offset="100%" stopColor="#8FB3FF" stopOpacity="0" />
              </radialGradient>
            </defs>

            {!immersive && (
              <rect y={-28} width={W} height={H + 28} fill="url(#chartGrid)" />
            )}
            {!hideField && (
              <ellipse
                cx={500}
                cy={300}
                rx={560}
                ry={120}
                fill="url(#milky)"
                transform="rotate(-14 500 300)"
              />
            )}
            {!immersive &&
              [260, 420, 600].map((r) => (
                <circle
                  key={r}
                  cx="490"
                  cy="900"
                  r={r}
                  fill="none"
                  stroke="rgba(236,224,202,0.05)"
                />
              ))}

            {/* twinkling field */}
            {!hideField &&
              FIELD.map((f, i) => (
                <motion.circle
                  key={i}
                  cx={f.x}
                  cy={f.y}
                  r={f.r}
                  fill="#EDE4D3"
                  initial={{ opacity: f.o }}
                  animate={
                    still
                      ? { opacity: f.o }
                      : { opacity: [f.o, f.o * 0.2, f.o] }
                  }
                  transition={
                    still
                      ? undefined
                      : {
                          duration: f.d,
                          repeat: Infinity,
                          delay: f.k,
                          ease: "easeInOut",
                        }
                  }
                />
              ))}

            {/* shooting stars */}
            {!still &&
              METEORS.map((m, i) => {
                const len = Math.hypot(m.dx, m.dy);
                const ang = (Math.atan2(m.dy, m.dx) * 180) / Math.PI;
                return (
                  <motion.g
                    key={i}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: [0, 1, 0], x: [0, m.dx], y: [0, m.dy] }}
                    transition={{
                      duration: 0.9,
                      delay: m.delay,
                      repeat: Infinity,
                      repeatDelay: m.every,
                      ease: "easeIn",
                    }}
                  >
                    <g transform={`translate(${m.x} ${m.y}) rotate(${ang})`}>
                      <line
                        x1={-Math.min(90, len * 0.35)}
                        y1={0}
                        x2={0}
                        y2={0}
                        stroke="url(#meteor)"
                        strokeWidth={1.2}
                      />
                      <circle r={1.4} fill="#FFF8EA" />
                    </g>
                  </motion.g>
                );
              })}

            {/* links */}
            {CONNECTIONS.map(([aId, bId], i) => {
              const a = byId[aId];
              const b = byId[bId];
              const same = a.group === b.group;
              const touches = focusId && (aId === focusId || bId === focusId);
              const groupDim =
                activeGroup !== "All" &&
                a.group !== activeGroup &&
                b.group !== activeGroup;
              const base = same ? 0.4 : 0.18;
              const op = groupDim
                ? 0.05
                : focusId
                  ? touches
                    ? 0.95
                    : 0.06
                  : base;
              return (
                <motion.line
                  key={`${aId}-${bId}`}
                  x1={a.x}
                  y1={a.y}
                  x2={b.x}
                  y2={b.y}
                  stroke={
                    immersive
                      ? touches
                        ? "#FFF3D6"
                        : "#DCE6FF"
                      : same
                        ? GROUP_COLORS[a.group]
                        : touches
                          ? "#FFF3D6"
                          : "#EDE4D3"
                  }
                  strokeWidth={touches ? 1.4 : 1}
                  strokeDasharray={same ? undefined : "3 5"}
                  initial={still ? false : { pathLength: 0, opacity: 0 }}
                  animate={{ pathLength: 1, opacity: op }}
                  transition={{
                    pathLength: { duration: 1.1, delay: 0.9 + i * 0.03 },
                    opacity: { duration: 0.35 },
                  }}
                />
              );
            })}

            {/* signal packets from the focused star to its neighbours */}
            {!still &&
              focusId &&
              [...(neighbours[focusId] ?? [])].map((nid, i) => {
                const a = byId[focusId];
                const b = byId[nid];
                return (
                  <motion.circle
                    key={`${focusId}-${nid}`}
                    r={2.4}
                    fill="#FFF3D6"
                    style={{
                      filter: "drop-shadow(0 0 4px rgba(255,243,214,0.95))",
                    }}
                    initial={{ cx: a.x, cy: a.y, opacity: 0 }}
                    animate={{
                      cx: [a.x, b.x],
                      cy: [a.y, b.y],
                      opacity: [0, 1, 1, 0],
                    }}
                    transition={{
                      duration: Math.hypot(b.x - a.x, b.y - a.y) / 260,
                      repeat: Infinity,
                      delay: i * 0.18,
                      repeatDelay: 0.35,
                      ease: "easeInOut",
                    }}
                  />
                );
              })}

            {/* constellation names */}
            {centroids.map(({ g, x, y }) => (
              <text
                key={g}
                x={x}
                y={y}
                textAnchor="middle"
                fill={immersive ? "#EAF1FF" : GROUP_COLORS[g]}
                fillOpacity={
                  activeGroup === "All" || activeGroup === g
                    ? focusId
                      ? immersive
                        ? 0.22
                        : 0.35
                      : immersive
                        ? 0.5
                        : 0.75
                    : immersive
                      ? 0.08
                      : 0.12
                }
                fontSize={immersive ? 13 : 24}
                fontWeight={immersive ? 300 : undefined}
                letterSpacing={immersive ? "0.5em" : undefined}
                fontFamily="var(--font-display), sans-serif"
                style={
                  immersive
                    ? {
                        transition: "fill-opacity 0.35s",
                        filter: "drop-shadow(0 1px 8px rgba(0,0,0,0.9))",
                      }
                    : {
                        ...HALO,
                        strokeWidth: 6,
                        transition: "fill-opacity 0.35s",
                      }
                }
              >
                {immersive ? GROUP_NAMES[g].toUpperCase() : GROUP_NAMES[g]}
              </text>
            ))}

            {/* stars */}
            {STARS.map((s) => {
              const tier = tierOf(s.mag);
              const color = GROUP_COLORS[s.group];
              const isSel = selected.id === s.id;
              const lit = isLit(s.id);
              const op = !inGroup(s) ? 0.15 : lit ? 1 : 0.25;
              const dist = Math.hypot(s.x - cx, s.y - cy);
              return (
                <motion.g
                  key={s.id}
                  className="cursor-pointer outline-none"
                  tabIndex={0}
                  role="button"
                  aria-label={`${s.name}, magnitude ${fmtMag(s.mag)}, ${TIER_NAME[tier]}`}
                  onClick={() => setSelected(s)}
                  onMouseEnter={() => setHoverId(s.id)}
                  onMouseLeave={() => setHoverId(null)}
                  onFocus={() => {
                    setHoverId(s.id);
                    setSelected(s);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      setSelected(s);
                    }
                  }}
                  onBlur={() => setHoverId(null)}
                  initial={
                    still
                      ? false
                      : {
                          opacity: 0,
                          x: (cx - s.x) * 0.6,
                          y: (cy - s.y) * 0.6,
                          scale: 0.2,
                        }
                  }
                  animate={{ opacity: op, x: 0, y: 0, scale: 1 }}
                  transition={{
                    opacity: { duration: 0.35 },
                    default: {
                      duration: 0.9,
                      delay: 0.1 + dist / 900,
                      ease: [0.16, 1, 0.3, 1],
                    },
                  }}
                  style={{ transformOrigin: `${s.x}px ${s.y}px` }}
                >
                  <circle cx={s.x} cy={s.y} r={24} fill="transparent" />
                  <Star
                    s={s}
                    tier={tier}
                    color={color}
                    focused={focusId === s.id || isSel}
                    still={still}
                  />
                  <text
                    x={s.x}
                    y={s.y + (isSel ? 40 : tier === 1 ? 28 : 22)}
                    textAnchor="middle"
                    fill={
                      immersive
                        ? isSel
                          ? "#FFFFFF"
                          : tier === 1
                            ? "rgba(244,243,239,0.9)"
                            : tier === 2
                              ? "rgba(244,243,239,0.7)"
                              : "rgba(244,243,239,0.52)"
                        : isSel
                          ? "#FFF3D6"
                          : tier === 1
                            ? "#E9DFCC"
                            : tier === 2
                              ? "#B5A994"
                              : "#8C8270"
                    }
                    fontSize={
                      immersive
                        ? tier === 1
                          ? 9.5
                          : 8.5
                        : tier === 1
                          ? 12
                          : 11
                    }
                    fontWeight={immersive ? 400 : tier === 1 ? 600 : 400}
                    letterSpacing={immersive ? "0.16em" : "0.05em"}
                    fontFamily="var(--font-plex-mono), monospace"
                    style={
                      immersive
                        ? {
                            transition: "fill 0.3s",
                            filter: "drop-shadow(0 1px 5px rgba(0,0,0,0.95))",
                          }
                        : { ...HALO, transition: "fill 0.3s" }
                    }
                  >
                    {immersive ? s.name.toUpperCase() : s.name}
                  </text>
                </motion.g>
              );
            })}

            {/* telescope reticle, flies to the selected star */}
            <motion.g
              initial={false}
              animate={{ x: selected.x, y: selected.y }}
              transition={
                still
                  ? { duration: 0 }
                  : { type: "spring", stiffness: 90, damping: 15 }
              }
              style={{ pointerEvents: "none" }}
            >
              <motion.g
                animate={still ? undefined : { rotate: 360 }}
                transition={{ duration: 22, repeat: Infinity, ease: "linear" }}
              >
                <circle
                  r={26}
                  fill="none"
                  stroke={immersive ? "#C9DAFE" : GROUP_COLORS[selected.group]}
                  strokeOpacity={0.75}
                  strokeWidth={0.9}
                  strokeDasharray="2 4"
                />
              </motion.g>
              <path
                d="M-34 -22V-34H-22M22 -34H34V-22M34 22V34H22M-22 34H-34V22"
                fill="none"
                stroke="#FFF3D6"
                strokeOpacity={0.8}
                strokeWidth={1}
              />
              <path
                d="M-44 0H-36M36 0H44M0 -44V-36M0 36V44"
                stroke="#FFF3D6"
                strokeOpacity={0.6}
                strokeWidth={0.8}
              />
            </motion.g>
            <text
              x={16}
              y={-10}
              fontSize={immersive ? 8.5 : 10}
              fill="#C9DAFE"
              fillOpacity={immersive ? 0.6 : 1}
              fontFamily="var(--font-plex-mono), monospace"
              letterSpacing={immersive ? "0.26em" : "0.12em"}
            >
              ✦ CLICK ANY STAR TO KNOW MORE
            </text>

            {/* magnitude legend */}
            <g
              transform={`translate(${W - 196} -10)`}
              fontFamily="var(--font-plex-mono), monospace"
              fontSize={immersive ? 8 : 9}
              fill={immersive ? "rgba(201,218,254,0.55)" : "#8C8270"}
              letterSpacing={immersive ? "0.24em" : "0.1em"}
            >
              {([1, 2, 3] as Tier[]).map((t, i) => (
                <g key={t} transform={`translate(${i * 62} 0)`}>
                  {immersive ? (
                    <g
                      transform={`translate(0 -3) scale(${t === 1 ? 5.4 : t === 2 ? 4.2 : 3.2})`}
                    >
                      {STAR_FACETS.map((f, j) => (
                        <path
                          key={j}
                          d={`M${f.tri.map(([x, y]) => `${x} ${y}`).join("L")}Z`}
                          fill={f.fill}
                        />
                      ))}
                    </g>
                  ) : (
                    <circle
                      cx={0}
                      cy={-3}
                      r={t === 1 ? 3.6 : t === 2 ? 2.5 : 1.6}
                      fill={
                        t === 1 ? "#FFF3D6" : t === 2 ? "#F4EEE2" : "#D8D2C6"
                      }
                    />
                  )}
                  <text x={8} y={0}>
                    {["CORE", "STACK", "NEW"][i]}
                  </text>
                </g>
              ))}
            </g>
          </svg>
        </div>

        {/* inspector: locked to the clicked star, beside the map on wide screens */}
        {immersive ? (
          <aside
            data-lenis-prevent
            className="glass-panel my-1 ml-6 flex min-h-0 flex-col overflow-y-auto rounded-[22px] px-7 py-7"
            aria-live="polite"
          >
            <div className="flex items-center justify-between font-mono-tech text-[10px] tracking-[0.3em] text-bone/40 uppercase">
              <span className="flex items-center gap-2">
                <span className="h-1 w-1 rounded-full bg-gold shadow-[0_0_8px_rgba(227,176,98,0.9)]" />
                Locked on
              </span>
              <span className="tabular-nums">
                {String(
                  STARS.findIndex((x) => x.id === selected.id) + 1,
                ).padStart(2, "0")}{" "}
                / {STARS.length}
              </span>
            </div>
            <div key={selected.id} className="story-now">
              <p className="mt-8 font-mono-tech text-[10px] tracking-[0.3em] text-blue-soft/80 uppercase">
                {GROUP_NAMES[selected.group]}{" "}
                <span className="text-bone/25">—</span> {selected.group}
              </p>
              <h3 className="font-display mt-3 text-[30px] leading-[1.04] font-medium tracking-[-0.015em] text-bone">
                {selected.name}
              </h3>
              <p className="mt-4 text-[14px] leading-[1.7] text-bone/65">
                {selected.note}
              </p>
              <ul className="mt-5 flex flex-wrap gap-x-3 gap-y-1.5 font-mono-tech text-[9.5px] tracking-[0.2em] text-bone/45 uppercase">
                {selected.tools.split("·").map((t) => (
                  <li key={t}>{t.trim()}</li>
                ))}
              </ul>
            </div>

            <div className="mt-7 h-px w-full bg-gradient-to-r from-white/15 via-white/8 to-transparent" />
            <div className="mt-6 flex items-end justify-between gap-4">
              <div>
                <p className="font-mono-tech text-[9.5px] tracking-[0.3em] text-bone/40 uppercase">
                  Magnitude
                </p>
                <p className="font-display mt-2 text-[44px] leading-none font-light tracking-[-0.03em] text-bone tabular-nums">
                  {fmtMag(selected.mag)}
                </p>
              </div>
              <p className="pb-1 font-mono-tech text-[9.5px] tracking-[0.3em] text-gold/90 uppercase">
                {TIER_NAME[selTier]}
              </p>
            </div>
            <div className="relative mt-5 h-px w-full bg-white/12">
              <span
                className="absolute -top-[3px] block h-[7px] w-[7px] -translate-x-1/2 rounded-full bg-gold shadow-[0_0_12px_rgba(227,176,98,0.9)] transition-[left] duration-700"
                style={{ left: `${magPct}%` }}
              />
            </div>
            <div className="mt-2 flex justify-between font-mono-tech text-[9px] tracking-[0.22em] text-bone/30 uppercase">
              <span>Brighter</span>
              <span>Fainter</span>
            </div>

            <div className="mt-7 h-px w-full bg-gradient-to-r from-white/15 via-white/8 to-transparent" />
            <p className="mt-6 font-mono-tech text-[9.5px] tracking-[0.3em] text-bone/40 uppercase">
              Proven in
            </p>
            <ul className="mt-3">
              {selected.proven.map((p) => (
                <li key={p.label}>
                  <Link
                    href={p.href}
                    className="group/row flex items-center justify-between border-b border-white/[0.07] py-3 font-mono-tech text-[10.5px] tracking-[0.18em] text-bone/80 uppercase transition-colors hover:text-bone"
                  >
                    <span>{p.label}</span>
                    <span className="text-bone/40 transition-all duration-300 group-hover/row:translate-x-0.5 group-hover/row:-translate-y-0.5 group-hover/row:text-gold">
                      ↗
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </aside>
        ) : (
          <aside
            data-lenis-prevent
            className="border-t border-line p-6 sm:p-8 lg:flex lg:flex-col lg:border-t-0 lg:border-l lg:p-7"
            aria-live="polite"
          >
            <p className="font-mono-tech text-[10.5px] tracking-[0.18em] text-dust uppercase">
              <span className="text-gold">●</span> Locked on · click another
              star to switch
            </p>
            <p
              className="label mt-5"
              style={{ color: GROUP_COLORS[selected.group] }}
            >
              {GROUP_NAMES[selected.group]} · {selected.group}
            </p>
            <h3 className="font-display mt-3 text-[26px] leading-tight text-bone sm:text-[30px] lg:text-[26px]">
              {selected.name}
            </h3>
            <p className="mt-2 text-[15px] text-sand">{selected.note}</p>
            <p className="mt-3 font-mono-tech text-[11.5px] leading-relaxed tracking-[0.08em] text-blue-soft">
              {selected.tools}
            </p>

            <div className="mt-6 border-t border-line pt-5">
              <p className="label">Apparent magnitude</p>
              <div className="mt-2 flex items-baseline justify-between gap-4">
                <p className="font-display text-[38px] leading-[1.02] text-bone">
                  <span className="text-[18px] text-dust">MAG </span>
                  {fmtMag(selected.mag)}
                </p>
                <p className="font-mono-tech text-[11px] tracking-[0.18em] text-gold uppercase">
                  {TIER_NAME[selTier]}
                </p>
              </div>
              <div className="relative mt-4 h-px w-full bg-line">
                <span
                  className="absolute -top-[5px] block h-[11px] w-[11px] -translate-x-1/2 rounded-full bg-gold shadow-[0_0_10px_rgba(227,176,98,0.9)] transition-[left] duration-700"
                  style={{ left: `${magPct}%` }}
                />
              </div>
              <div className="mt-2 flex justify-between font-mono-tech text-[10px] tracking-[0.12em] text-dust uppercase">
                <span>−1 brighter</span>
                <span>fainter +4</span>
              </div>
            </div>

            <div className="mt-6 border-t border-line pt-5">
              <p className="font-mono-tech text-[11px] tracking-[0.18em] text-dust uppercase">
                Proven in
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                {selected.proven.map((p) => (
                  <Link
                    key={p.label}
                    href={p.href}
                    className="group/chip inline-flex items-center gap-2 border border-gold/40 px-3 py-1.5 font-mono-tech text-[11.5px] tracking-[0.06em] text-bone transition hover:border-gold hover:bg-gold/10"
                  >
                    <span className="text-gold transition-transform group-hover/chip:translate-x-0.5">
                      →
                    </span>
                    {p.label}
                  </Link>
                ))}
              </div>
            </div>
          </aside>
        )}
      </div>
    </div>
  );
}
