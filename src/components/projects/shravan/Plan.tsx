"use client";

import React, { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { CARD, CardHead, GOLD, ICE, ICE2, Tag } from "../sajag/kit";

/*
 * 10 · The proposal's Table I (design checks from simulation), 11 · the plan
 * from paper to silicon, and the reference list.
 */

const CHECKS = [
  { what: "Gain vs. NAL-R target: at test frequencies / in between", res: "≤0.1 dB / ≤1.9 dB", need: "within ±3 dB", pct: 0.63 },
  { what: "Delay, worst case from 250 Hz to 6 kHz (at 1 kHz)", res: "2.3 ms (1.0 ms)", need: "noticed from 3–5 ms", pct: 0.77 },
  { what: "Fixed-point error below signal: maths only / 16-bit output", res: "112 dB / 72 dB", need: "12-bit converters ≈74 dB", pct: 0.97 },
  { what: "Self-test: within ±5 dB / mean error / time per ear", res: "88 % / 2.6 dB / 2.8 min", need: "clinical step is 5 dB", pct: 0.88 },
  { what: "Work per sample: multiply-accumulates / cycles", res: "317 / ≈2,600", need: "6,250 available (≈42 %)", pct: 0.42 },
];

export function Checks() {
  return (
    <div className={CARD}>
      <CardHead n="10" kicker="Design checks · simulation only" title="Every check passes, before anything is built">
        <Tag color={GOLD}>MATLAB model · not hardware</Tag>
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        The team simulated the filterbank, the fitting rule, the arithmetic and the self-test for a typical mild-to-moderate sloping loss. The simulated
        listener is imperfect on purpose: it sometimes says &ldquo;yes&rdquo; to silence, misses clear tones and has 1.5 dB of earphone calibration error.
      </p>
      <div className="mt-8 overflow-x-auto rounded-[20px] border border-white/[0.07]">
        <table className="w-full min-w-[640px] text-left text-[13.5px]">
          <thead>
            <tr className="border-b border-white/[0.07] bg-white/[0.02] font-mono-tech text-[10px] uppercase tracking-[0.16em] text-dust">
              <th className="px-5 py-3 font-normal">What was checked</th>
              <th className="px-5 py-3 font-normal">Simulated result</th>
              <th className="px-5 py-3 font-normal">Needed, or for comparison</th>
              <th className="px-5 py-3 font-normal" />
            </tr>
          </thead>
          <tbody>
            {CHECKS.map((c, i) => (
              <motion.tr
                key={c.what}
                initial={{ opacity: 0, x: -10 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true }}
                transition={{ delay: i * 0.08 }}
                className="border-b border-white/[0.05] last:border-0"
              >
                <td className="px-5 py-4 text-sand">{c.what}</td>
                <td className="px-5 py-4 font-mono-tech text-bone">{c.res}</td>
                <td className="px-5 py-4 text-dust">{c.need}</td>
                <td className="px-5 py-4">
                  <span className="inline-flex items-center gap-1.5 rounded-full border border-dashed border-blue/50 px-2.5 py-0.5 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-blue">
                    ✓ in simulation
                  </span>
                </td>
              </motion.tr>
            ))}
          </tbody>
        </table>
      </div>
      <p className="mt-4 text-[12.5px] text-dust">
        Figures are from the proposal (Table I and Fig. 2). Its self-test histogram over 10,000 runs reads 87 % within ±5 dB; the table rounds to 88 %.
      </p>
    </div>
  );
}

const STEPS = [
  { k: "Proposal + MATLAB model", s: "paper", d: "Signal chain, NAL-R fit, fixed-point maths and self-test modelled and checked in simulation. This is where Shravan is today." },
  { k: "Bit-exact firmware", s: "planned", d: "C for the THEJAS32 that matches the MATLAB model bit for bit: one 16 kHz interrupt, integer maths, log2/exp2 tables." },
  { k: "Board bring-up on ARIES v3.0", s: "planned", d: "Electret mic, preamp and anti-alias filter, SPI ADC and DAC, headphone driver, buttons, I²C OLED, battery on the board's ADC." },
  { k: "Measure it", s: "planned", d: "Delay from an impulse response, real gains against NAL-R with a reference microphone, CPU load from a GPIO pin toggled in the interrupt, repeated self-tests." },
  { k: "Live demo", s: "planned", d: "A judge hears speech as someone with the loss would, then through Shravan, then with noise suppression next to a fan, then watches a self-test draw an audiogram and retune the gains. Output is hard-capped." },
  { k: "Towards silicon", s: "future", d: "Synthesise the filterbank and compression datapath in Cadence Genus as a hearing-aid DSP block for a future Chips-to-Startup tape-out." },
];

const SC: Record<string, string> = { paper: ICE, planned: ICE2, future: GOLD };

export function Roadmap() {
  const [sel, setSel] = useState(0);
  return (
    <div className={CARD}>
      <CardHead n="11" kicker="The plan" title="From paper to the board, then to silicon" />
      <div className="relative mt-10">
        <div className="absolute left-0 right-0 top-[15px] hidden h-px bg-white/10 md:block" />
        <motion.div
          className="absolute left-0 top-[15px] hidden h-px md:block"
          style={{ background: ICE }}
          initial={{ width: 0 }}
          whileInView={{ width: `${(0.5 / STEPS.length) * 100}%` }}
          viewport={{ once: true }}
          transition={{ duration: 1 }}
        />
        <div className="grid gap-3 md:grid-cols-6">
          {STEPS.map((s, i) => (
            <button key={s.k} type="button" onClick={() => setSel(i)} className="group text-left" aria-pressed={sel === i}>
              <span
                className={`relative z-[1] grid h-[30px] w-[30px] place-items-center rounded-full border font-mono-tech text-[11px] transition-colors ${
                  sel === i ? "text-void" : "text-sand"
                } ${s.s === "paper" ? "" : "border-dashed"}`}
                style={{ borderColor: SC[s.s], background: sel === i ? SC[s.s] : "#090a0e" }}
              >
                {i + 1}
              </span>
              <p className={`mt-3 text-[13.5px] leading-snug transition-colors ${sel === i ? "text-bone" : "text-sand group-hover:text-bone"}`}>{s.k}</p>
              <p className="mt-1 font-mono-tech text-[9.5px] uppercase tracking-[0.16em]" style={{ color: SC[s.s] }}>
                {s.s === "paper" ? "done on paper" : s.s}
              </p>
            </button>
          ))}
        </div>
      </div>
      <AnimatePresence mode="wait">
        <motion.p
          key={sel}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -4 }}
          transition={{ duration: 0.22 }}
          className="mt-8 max-w-3xl rounded-[18px] border border-white/[0.07] bg-black/30 px-6 py-5 text-[14.5px] leading-relaxed text-sand"
        >
          {STEPS[sel].d}
        </motion.p>
      </AnimatePresence>
      <div className="mt-6">
        <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Planned signal-chain parts</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {[
            "Electret microphone",
            "Preamp + anti-alias LPF",
            "SPI ADC · 12-bit",
            "SPI DAC · 12-bit",
            "Headphone driver",
            "Earphone",
            "Respond / mode / volume buttons",
            "I²C OLED",
            "Volume pot",
            "Battery",
          ].map((t) => (
            <Tag key={t} color={ICE2}>
              {t}
            </Tag>
          ))}
        </div>
        <p className="mt-3 text-[12.5px] text-dust">About Rs 1,100 of signal-chain parts plus a THEJAS32 at about Rs 300, as estimated in the proposal.</p>
      </div>
    </div>
  );
}

const REFS = [
  "WHO India, “World Hearing Day 2023: Ear and hearing care for all,” 2023.",
  "BioSpectrum India, interview with Quadio Technologies.",
  "HTAIn (DHR), policy brief on hearing aids for older adults.",
  "S. Sinha et al., “LoCHAid: An ultra-low-cost hearing aid for age-related hearing loss,” PLOS ONE, vol. 15, no. 9, 2020.",
  "M. C. Knoetze et al., “Comparing self-fitting strategies for OTC hearing aids,” JAMA Otolaryngol., vol. 150, pp. 784–791, 2024.",
  "C. Boven et al., “Over the counter hearing aids self-fitting using the Gaussian Process Classification,” Front. Audiol. Otol., 2024.",
  "D. Byrne and H. Dillon, “The NAL new procedure for selecting the gain and frequency response of a hearing aid,” Ear Hear., vol. 7, pp. 257–265, 1986.",
  "J. Agnew and J. M. Thornton, “Just noticeable and objectionable group delays in digital hearing aids,” J. Am. Acad. Audiol., vol. 11, no. 6, pp. 330–336, 2000.",
  "R. Carhart and J. F. Jerger, “Preferred method for clinical determination of pure-tone thresholds,” J. Speech Hear. Disord., vol. 24, pp. 330–345, 1959.",
  "C-DAC ARIES v3.0 / THEJAS32 datasheets; price: robu.in.",
  "MoSJE, ADIP scheme, myscheme.gov.in.",
];

export function References() {
  const [open, setOpen] = useState(false);
  return (
    <div className="rounded-[28px] border border-white/[0.08] bg-[#090a0e] px-7 py-6 sm:px-12">
      <button type="button" onClick={() => setOpen((v) => !v)} className="flex w-full items-center justify-between gap-4 text-left" aria-expanded={open}>
        <span className="font-mono-tech text-[10.5px] uppercase tracking-[0.3em] text-dust">
          <span className="text-gold">✦</span> References from the proposal · {REFS.length}
        </span>
        <span className="font-mono-tech text-[12px] text-sand">{open ? "−" : "+"}</span>
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.ol
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: "auto", opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            className="mt-5 space-y-2 overflow-hidden text-[13px] leading-relaxed text-sand"
          >
            {REFS.map((r, i) => (
              <li key={i} className="flex gap-3">
                <span className="font-mono-tech text-dust">[{i + 1}]</span>
                <span>{r}</span>
              </li>
            ))}
          </motion.ol>
        )}
      </AnimatePresence>
    </div>
  );
}
