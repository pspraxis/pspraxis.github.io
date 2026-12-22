"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Panel } from "./kit";
import { GOLD, MONO, goldText, silverText, softPill } from "../optimus/theme";

const STEPS = [
  {
    tool: "Verilog HDL",
    title: "Structural RTL",
    body: "Every cell written gate by gate (xor3, and2, or2, not1 modules) so synthesis can't hide anything. 48 approximate adders (proposed + 9 existing cells at k = 4…8) plus the exact 12-bit RCA and its testbench.",
    file: "rtl/src/PAL/4bit_approx/design code/approx_bit_case2.v",
  },
  {
    tool: "Python",
    title: "Bit-accurate error models",
    body: "Each adder re-modelled bit by bit and run over all 4096 × 4096 = 16,777,216 input pairs: error rate, accuracy, MED and NMED, with no sampling.",
    file: "model/src/PAL/PAL_metrices.py",
  },
  {
    tool: "Cadence Genus · 45 nm",
    title: "Synthesis",
    body: "All 49 designs synthesised in 45 nm CMOS: cell count, area, leakage, internal, net and switching power, and critical-path delay.",
    file: "outputs/pal_report.pdf · outputs/eal_report.pdf",
  },
  {
    tool: "Python · OpenCV",
    title: "Image kernels",
    body: "3 × 3 box (smoothing), Sobel and Laplacian (edges) on a 512 × 512 test image, every accumulation done through the approximate adder; PSNR against the input and the exact output.",
    file: "model/src/PAL/PAL_4bit_approx_PSNR.py",
  },
  {
    tool: "MATLAB",
    title: "Comparison plots",
    body: "Stacked comparison charts for accuracy, MED, delay, area, power and PSNR across all ten cells and five depths: the figures of the paper.",
    file: "visualization/plotting/*.m",
  },
  {
    tool: "IEEE ISVLSI 2026",
    title: "Paper",
    body: "Full paper in the Digital Circuits and FPGA-based Designs track, presented in Kolkata.",
    file: "",
  },
];

const VERILOG = `module approx_bit_case2 (
    input  wire Ai, Bi, Cin,
    output wire Si, Cout
);
    xor3 u_xor3 (.a(Ai), .b(Bi), .c(Cin), .y(Si));
    and2 u_and  (.a(Ai), .b(Bi),          .y(Cout));
endmodule`;

const PY = `def approx_adder_case2(a, b, approx_bits):
    carry, result = 0, 0
    for i in range(N_BITS):
        Ai, Bi = (a >> i) & 1, (b >> i) & 1
        result |= (Ai ^ Bi ^ carry) << i
        carry = Ai & Bi if i < approx_bits \\
                else (Ai & Bi) | ((Ai ^ Bi) & carry)
    return result | (carry << N_BITS)`;

export function BuildFlow() {
  const [on, setOn] = useState(0);
  return (
    <Panel>
      <div className="relative">
        <div className="absolute top-[22px] right-6 left-6 hidden h-px lg:block" style={{ background: "linear-gradient(90deg, rgba(227,176,98,0.5), rgba(201,206,214,0.35))" }} />
        <motion.span
          className="absolute top-[18px] hidden h-2.5 w-2.5 rounded-full lg:block"
          style={{ background: "#FFF1CF", boxShadow: "0 0 14px 4px rgba(227,176,98,0.7)" }}
          animate={{ left: ["2%", "97%"] }}
          transition={{ duration: 6, repeat: Infinity, ease: "easeInOut", repeatDelay: 0.6 }}
        />
        <ol className="relative grid gap-3 lg:grid-cols-6">
          {STEPS.map((s, i) => (
            <li key={s.title}>
              <button
                type="button"
                onClick={() => setOn(i)}
                className="flex w-full flex-col items-start gap-3 rounded-2xl p-3 text-left transition-colors"
                style={{ background: on === i ? "rgba(227,176,98,0.07)" : "transparent" }}
              >
                <span
                  className="flex h-11 w-11 items-center justify-center rounded-full text-[12px]"
                  style={{ ...MONO, ...softPill, color: on === i ? GOLD : "#C9CED6", boxShadow: on === i ? `0 0 0 1px ${GOLD}` : "none" }}
                >
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="text-[10px] tracking-[0.2em] text-[#8E949D] uppercase" style={MONO}>
                  {s.tool}
                </span>
                <span className="font-display text-[18px] leading-tight" style={on === i ? goldText : silverText}>
                  {s.title}
                </span>
              </button>
            </li>
          ))}
        </ol>
      </div>
      <motion.div key={on} initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }} className="mt-6 grid gap-6 lg:grid-cols-2">
        <div>
          <p className="text-[15px] leading-relaxed text-[#C9CED6]">{STEPS[on].body}</p>
          {STEPS[on].file && (
            <p className="mt-3 text-[11.5px] text-[#B88C46]" style={MONO}>
              {STEPS[on].file}
            </p>
          )}
        </div>
        <pre className="overflow-x-auto rounded-2xl p-4 text-[11.5px] leading-relaxed text-[#D8DDE4]" style={{ ...MONO, background: "rgba(0,0,0,0.45)", boxShadow: "inset 0 0 0 1px rgba(201,206,214,0.1)" }}>
          {on === 1 || on === 3 ? PY : VERILOG}
        </pre>
      </motion.div>
    </Panel>
  );
}

const REFS = [
  {
    t: "P. Singh and M. A. Basiri M, “An Efficient Approximate Ripple Carry Adder Design for Image Processing,” IEEE Computer Society Annual Symposium on VLSI (ISVLSI), Kolkata, India, 2026.",
    tag: "This paper",
  },
  {
    t: "Source code: RTL, Python models, synthesis reports and plots — github.com/PiyushSingh0014/An-Efficient-Approximate-Ripple-Carry-Adder-Design-for-Image-Processing",
    href: "https://github.com/PiyushSingh0014/An-Efficient-Approximate-Ripple-Carry-Adder-Design-for-Image-Processing",
    tag: "Repository",
  },
  {
    t: "H. R. Mahdiani, A. Ahmadi, S. M. Fakhraie and C. Lucas, “Bio-Inspired Imprecise Computational Blocks for Efficient VLSI Implementation of Soft-Computing Applications,” IEEE Trans. Circuits and Systems I, vol. 57, no. 4, pp. 850–862, 2010.",
    tag: "Lower-part OR adder (the EAL4 structure)",
  },
  {
    t: "V. Gupta, D. Mohapatra, A. Raghunathan and K. Roy, “Low-Power Digital Signal Processing Using Approximate Adders,” IEEE Trans. Computer-Aided Design of Integrated Circuits and Systems, vol. 32, no. 1, pp. 124–137, 2013.",
    tag: "Approximate full-adder cells",
  },
  {
    t: "J. Liang, J. Han and F. Lombardi, “New Metrics for the Reliability of Approximate and Probabilistic Adders,” IEEE Trans. Computers, vol. 62, no. 9, pp. 1760–1771, 2013.",
    tag: "Error distance, MED and NMED",
  },
  {
    t: "J. Han and M. Orshansky, “Approximate Computing: An Emerging Paradigm for Energy-Efficient Design,” 18th IEEE European Test Symposium (ETS), 2013.",
    tag: "Background",
  },
];

export function References() {
  return (
    <Panel>
      <ol className="flex flex-col divide-y divide-white/5">
        {REFS.map((r, i) => (
          <li key={i} className="grid gap-2 py-4 sm:grid-cols-[56px_1fr_220px] sm:items-baseline">
            <span className="text-[12px]" style={{ ...MONO, ...goldText }}>
              [{i + 1}]
            </span>
            {r.href ? (
              <a href={r.href} target="_blank" rel="noreferrer" className="text-[14px] leading-relaxed text-[#D8DDE4] underline decoration-[#E3B062]/40 underline-offset-4 hover:decoration-[#E3B062]">
                {r.t}
              </a>
            ) : (
              <span className="text-[14px] leading-relaxed text-[#D8DDE4]">{r.t}</span>
            )}
            <span className="text-[10.5px] tracking-[0.16em] text-[#8E949D] uppercase sm:text-right" style={MONO}>
              {r.tag}
            </span>
          </li>
        ))}
      </ol>
      <p className="mt-4 text-[12px] leading-relaxed text-[#80868F]">
        [3]–[6] are background reading on approximate adders and their error metrics, not the paper&apos;s own reference list. The nine existing cells
        (EAL1–EAL9) are named as in the repository.
      </p>
    </Panel>
  );
}
