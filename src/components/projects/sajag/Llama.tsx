"use client";

import React, { useEffect, useRef, useState } from "react";
import { motion, useInView, useReducedMotion } from "framer-motion";
import { BONE, CARD, CardHead, DANGER, Eq, GOLD, ICE, ICE2, MONO, Pills, SAFE, WARN } from "./kit";

/* ------------------------------------------------------------------ */
/* 10 · Llama 3.2 1B on two Arm CPUs                                     */
/* ------------------------------------------------------------------ */

const DISASM = [
  { a: "0x3a1f0", i: "ldr     x8, [x19, #24]", bad: false },
  { a: "0x3a1f4", i: "add     x9, x8, #0x1", bad: false },
  { a: "0x3a1f8", i: "ldaddal w1, w0, [x2]", bad: true },
  { a: "0x3a1fc", i: "cbz     w0, 0x3a210", bad: false },
  { a: "0x3a200", i: "casal   x3, x4, [x5]", bad: true },
  { a: "0x3a204", i: "fmla    v0.4s, v1.4s, v2.4s", bad: false },
  { a: "0x3a208", i: "swpal   w6, w7, [x8]", bad: true },
  { a: "0x3a20c", i: "ret", bad: false },
];

function Isa() {
  return (
    <div className="rounded-[20px] border border-white/[0.07] bg-[#05060a] p-5">
      <div className="flex items-center justify-between">
        <p className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">ExecuTorch&apos;s prebuilt wheel on the Pi 4</p>
        <span className="font-mono-tech text-[11px]" style={{ color: DANGER }}>
          Illegal instruction
        </span>
      </div>
      <div className="mt-4 space-y-1 font-mono-tech text-[12px]">
        {DISASM.map((d, k) => (
          <motion.p
            key={d.a}
            initial={{ opacity: 0, x: -4 }}
            whileInView={{ opacity: 1, x: 0 }}
            viewport={{ once: true }}
            transition={{ delay: k * 0.07 }}
            className="flex gap-4 rounded px-2 py-0.5"
            style={{ background: d.bad ? `${DANGER}1a` : "transparent", color: d.bad ? "#ffb3ad" : "#9aa0ab" }}
          >
            <span className="text-[#5b606b]">{d.a}</span>
            {d.i}
            {d.bad && <span className="ml-auto text-[10px] uppercase tracking-[0.16em]">Armv8.1 LSE</span>}
          </motion.p>
        ))}
      </div>
      <div className="mt-5 grid grid-cols-3 gap-2 text-center font-mono-tech text-[10.5px]">
        <div className="rounded-[10px] border px-2 py-2" style={{ borderColor: `${GOLD}66`, color: GOLD }}>
          Armv8.0
          <br />
          <span className="text-dust">Cortex-A72 · Pi 4</span>
        </div>
        <div className="rounded-[10px] border border-white/[0.08] px-2 py-2 text-sand">
          Armv8.1
          <br />
          <span className="text-dust">+ LSE atomics</span>
        </div>
        <div className="rounded-[10px] border border-white/[0.08] px-2 py-2 text-sand">
          Armv8.2
          <br />
          <span className="text-dust">the wheel&apos;s target</span>
        </div>
      </div>
      <p className="mt-4 text-[12.5px] leading-relaxed text-sand">
        Our own tool, <span className="font-mono-tech text-blue-soft">check_arm_isa.py</span>, disassembled the libraries and found{" "}
        <span className="text-bone">43 Armv8.1 atomic instructions</span> in the custom LLM operators. So we built our own engine with the Arm GNU toolchain
        14.3, <span className="font-mono-tech text-blue-soft">-march=armv8-a -mtune=cortex-a72</span>, per file.
      </p>
      <p className="mt-2 text-[11px] text-dust">Lines above show the kind of instruction found; addresses are illustrative.</p>
    </div>
  );
}

function PromptBar() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-80px" });
  const [k, setK] = useState(0);
  const pieces = 6;
  const out = 5;
  useEffect(() => {
    if (!inView || reduce) return;
    const id = setInterval(() => setK((v) => (v + 1) % (pieces + out + 4)), 520);
    return () => clearInterval(id);
  }, [inView, reduce]);
  const shownPieces = reduce ? pieces : Math.min(k, pieces);
  const shownOut = reduce ? out : Math.max(0, Math.min(k - pieces, out));

  return (
    <div ref={ref} className="rounded-[20px] border border-white/[0.07] bg-[#05060a] p-5">
      <p className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">One alert through the engine · 2,048-token context</p>
      <div className="mt-5 flex h-14 w-full overflow-hidden rounded-[12px] border border-white/[0.08]">
        <div className="flex h-full items-center justify-center px-3 text-center font-mono-tech text-[10.5px] leading-tight" style={{ width: "46%", background: `${ICE}22`, color: ICE2 }}>
          system + worked examples · ≈ 512 tokens · KV cache
        </div>
        <div className="flex h-full" style={{ width: "34%" }}>
          {Array.from({ length: pieces }, (_, i) => (
            <div
              key={i}
              className="h-full flex-1 border-l border-black/50 transition-colors duration-300"
              style={{ background: i < shownPieces ? `${GOLD}aa` : "rgba(255,255,255,.03)" }}
              title="32-token piece"
            />
          ))}
        </div>
        <div className="flex h-full" style={{ width: "20%" }}>
          {Array.from({ length: out }, (_, i) => (
            <div key={i} className="h-full flex-1 border-l border-black/50 transition-colors duration-300" style={{ background: i < shownOut ? `${SAFE}aa` : "rgba(255,255,255,.03)" }} />
          ))}
        </div>
      </div>
      <div className="mt-3 grid grid-cols-[46%_34%_20%] font-mono-tech text-[10.5px] leading-snug">
        <p className="pr-3 text-blue-soft">read once at start-up (38.5 s), reused for every alert</p>
        <p className="pr-3 text-gold">the case, in fixed 32-token pieces at fixed positions</p>
        <p className="text-[#3FD08A]">≤ 80 tokens (192 in Hindi), greedy, 2 sentences</p>
      </div>
      <p className="mt-4 text-[12.5px] leading-relaxed text-sand">
        Kernels round differently by call length, so with a free-length tail the same alert could get a slightly different answer after a different earlier
        one. Fixed pieces at fixed positions give the same logits every time (CRC-32 checked), so answers can be saved and a repeated alert is explained at
        once.
      </p>
    </div>
  );
}

function RangeBar({ label, lo, hi, max, color, note }: { label: string; lo: number; hi: number; max: number; color: string; note: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="text-sand">{label}</span>
        <span className="font-mono-tech text-bone">{lo === hi ? `${lo} s` : `${lo}–${hi} s`}</span>
      </div>
      <div className="lux-track relative mt-2 h-2.5 overflow-hidden rounded-full bg-white/[0.06]">
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full"
          style={{ background: color, opacity: 0.45 }}
          initial={{ width: 0 }}
          whileInView={{ width: `${(hi / max) * 100}%` }}
          viewport={{ once: true }}
          transition={{ duration: 1.1 }}
        />
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full"
          style={{ background: color }}
          initial={{ width: 0 }}
          whileInView={{ width: `${(Math.max(lo, 0.4) / max) * 100}%` }}
          viewport={{ once: true }}
          transition={{ duration: 1.1 }}
        />
      </div>
      <p className="mt-1.5 text-[11.5px] text-dust">{note}</p>
    </div>
  );
}

const THREADS = [
  { n: 2, pre: 7.43, dec: 4.5, t: 57.9 },
  { n: 3, pre: 10.06, dec: 4.48, t: 60.3 },
  { n: 4, pre: 12.7, dec: 4.37, t: 60.8 },
];

export function LlamaEngine() {
  const [dev, setDev] = useState<"pi" | "s25">("pi");
  return (
    <div className={`${CARD} lux-card--gold`}>
      <CardHead n="10" kicker="Implementation on Arm · Llama 3.2 1B" title="A 1B model on a Cortex-A72, without the cloud and without a GPU." />

      <div className="mt-8 grid gap-px overflow-hidden rounded-[18px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-4">
        {[
          { v: "INT4", k: "Meta's SpinQuant checkpoint: 4-bit weights in groups of 32, 8-bit dynamic activations" },
          { v: "1.0 GB", k: ".pte via ExecuTorch 1.5 export_llm, XNNPACK (Arm NEON), custom SDPA + KV cache" },
          { v: "2,048", k: "tokens of context; 8-bit embedding and output layer" },
          { v: "1 file", k: "the same .pte runs on the hub and on the phone" },
        ].map((s) => (
          <div key={s.v} className="bg-[#07080c]/95 px-5 py-5">
            <p className="font-display text-[30px] leading-none text-bone">{s.v}</p>
            <p className="mt-2 text-[12.5px] leading-snug text-sand">{s.k}</p>
          </div>
        ))}
      </div>

      <div className="mt-6 grid gap-5 lg:grid-cols-2">
        <Isa />
        <PromptBar />
      </div>

      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <div className="space-y-5">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-gold">Time to an explanation</p>
          <RangeBar label="ExecuTorch's llama_main, per alert" lo={42.5} hi={42.5} max={45} color="#6b707b" note="11.7 s of it loading the model every time" />
          <RangeBar label="Our engine on the Pi 4, a new alert" lo={18} hi={31} max={45} color={GOLD} note="model resident (13.7 s, once), cached prefix, decode 3.3 tokens/s" />
          <RangeBar label="Galaxy S25, ExecuTorch Android" lo={3.6} hi={5.2} max={45} color={ICE} note="3.6 s; 5.2 s when the model loads first (1.3 s)" />
          <RangeBar label="A repeated alert" lo={0} hi={0} max={45} color={SAFE} note="saved answers: at once" />
        </div>

        <div>
          <div className="flex items-center justify-between">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-gold">What limits it</p>
            <Pills
              id="sj-llm"
              value={dev}
              onChange={setDev}
              items={[
                { k: "pi", label: "Pi 4" },
                { k: "s25", label: "S25" },
              ]}
            />
          </div>
          {dev === "pi" ? (
            <>
              <svg viewBox="0 0 420 200" className="mt-4 block h-auto w-full">
                {[0, 5, 10, 15].map((v) => (
                  <g key={v}>
                    <line x1={40} x2={410} y1={170 - v * 10} y2={170 - v * 10} stroke="#ffffff" strokeOpacity="0.06" />
                    <text x={32} y={174 - v * 10} textAnchor="end" fill="#5b606b" fontSize="10" style={MONO}>
                      {v}
                    </text>
                  </g>
                ))}
                {THREADS.map((t, k) => {
                  const x = 80 + k * 115;
                  return (
                    <g key={t.n}>
                      <motion.rect initial={{ height: 0, y: 170 }} whileInView={{ height: t.pre * 10, y: 170 - t.pre * 10 }} viewport={{ once: true }} transition={{ duration: 0.9, delay: k * 0.1 }} x={x} width={36} rx={4} fill={GOLD} />
                      <motion.rect initial={{ height: 0, y: 170 }} whileInView={{ height: t.dec * 10, y: 170 - t.dec * 10 }} viewport={{ once: true }} transition={{ duration: 0.9, delay: 0.2 + k * 0.1 }} x={x + 42} width={36} rx={4} fill={ICE} />
                      <text x={x + 18} y={164 - t.pre * 10} textAnchor="middle" fill={BONE} fontSize="10.5" style={MONO}>
                        {t.pre}
                      </text>
                      <text x={x + 60} y={164 - t.dec * 10} textAnchor="middle" fill={BONE} fontSize="10.5" style={MONO}>
                        {t.dec}
                      </text>
                      <text x={x + 39} y={188} textAnchor="middle" fill="#9aa0ab" fontSize="10.5" style={MONO}>
                        {t.n} threads · {t.t} °C
                      </text>
                    </g>
                  );
                })}
              </svg>
              <div className="mt-1 flex gap-5 font-mono-tech text-[10.5px]">
                <span style={{ color: GOLD }}>■ reading the prompt (tok/s)</span>
                <span style={{ color: ICE }}>■ writing (tok/s)</span>
              </div>
              <p className="mt-3 text-[13px] leading-relaxed text-sand">
                Reading scales 1.71× from 2 to 4 threads (compute-bound). Writing stays flat: each new token reads about 0.85 GB of weights, so it is limited by
                the Pi 4&apos;s 32-bit LPDDR4, and more threads do not help. Hence: read the long fixed prompt once, keep answers short, reuse saved answers.
              </p>
              <Eq>0.85 GB / token × 4.4 tokens / s ≈ 3.7 GB / s ≈ what the Pi 4&apos;s LPDDR4 delivers in practice</Eq>
            </>
          ) : (
            <div className="mt-4 space-y-4">
              {[
                { k: "Load the model", v: "1.3 s" },
                { k: "Read the 678-token prompt", v: "2.0–2.6 s · ≈ 340 tok/s" },
                { k: "Write 54 tokens", v: "1.2–1.5 s · ≈ 36 tok/s" },
                { k: "A new explanation", v: "3.6 s (5.2 s with loading)" },
                { k: "Phone Guard data · one message", v: "3.4 MB · 2–11 ms" },
                { k: "Model copied from the hub", v: "once, over pinned HTTPS, SHA-256 checked; leaves memory after 3 idle min" },
              ].map((r) => (
                <div key={r.k} className="flex items-baseline justify-between gap-4 border-b border-white/[0.06] pb-3 text-[13.5px]">
                  <span className="text-sand">{r.k}</span>
                  <span className="text-right font-mono-tech text-[12px] text-bone">{r.v}</span>
                </div>
              ))}
              <p className="text-[13px] text-sand">Five to eight times faster than the Pi 4. Llama&apos;s weights are not in the app (Meta&apos;s licence): a paired phone copies the hub&apos;s own file.</p>
            </div>
          )}
        </div>
      </div>

      <div className="mt-10 grid gap-px overflow-hidden rounded-[18px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-3 lg:grid-cols-6">
        {[
          { v: "≈ 1 %", k: "CPU, hub idle" },
          { v: "4.1 %", k: "CPU, Llama on average (96 % peak)" },
          { v: "1,248 MB", k: "Llama resident" },
          { v: "193 MB", k: "app server" },
          { v: "≥ 1,848 MB", k: "always left of 3.7 GiB" },
          { v: "39–74 °C", k: "no throttling, no under-voltage" },
        ].map((s) => (
          <div key={s.k} className="bg-[#07080c]/95 px-4 py-4">
            <p className="font-display text-[22px] leading-none text-bone">{s.v}</p>
            <p className="mt-2 text-[11.5px] leading-snug text-sand">{s.k}</p>
          </div>
        ))}
      </div>
      <p className="mt-3 text-[12px] text-dust">Pi 4 utilisation measured over a 23-minute run with one explanation.</p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 11 · Prompt v5 + the grounding checker                                 */
/* ------------------------------------------------------------------ */

const CASE_LINES = [
  ["Scam type", "Electricity disconnection scam"],
  ["Scammer wants", "to make you pay a fake bill or install a remote-control app"],
  ["Fact", "Real electricity companies send notices with the bill and do not ask you to call a personal number."],
  ["Scanner result", "scam (high confidence)"],
  ["Pretends to be", "your electricity company"],
];
const SAYS = ["says your electricity will be cut off", "says you must act now", "asks you to call or message someone"];

const ANSWER = [
  { s: "This message pretends to be from your electricity company and says your power will be cut off soon unless you call a number, to scare you into paying a scammer.", ok: true },
  { s: "Real electricity companies send notices with the bill and do not ask you to call a personal number.", ok: true },
  { s: "Your pending bill of ₹3,240 must be cleared by 5 December.", ok: false, why: "a number the case does not have" },
];

const CHECKS = [
  "rejects an answer that contradicts the verdict (“this is safe”) or is in the wrong language",
  "drops any sentence with a phone number or a link not on an allowlist",
  "keeps at most two complete sentences",
  "drops a sentence with a number or an organisation the case does not have",
  "drops “never” / “always” where the case does not say it, and claims about where a link goes",
  "drops rules about what real companies do that the case's fact does not state",
];

export function Grounding() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-100px", once: true });
  const [checkedRaw, setChecked] = useState(false);
  const checked = checkedRaw || !!reduce;
  useEffect(() => {
    if (!inView || reduce) return;
    const id = setTimeout(() => setChecked(true), 2600);
    return () => clearTimeout(id);
  }, [inView, reduce]);

  return (
    <div ref={ref} className={CARD}>
      <CardHead n="11" kicker="Prompt v5 + the grounding checker" title="Llama never sees the message. A scammer's words cannot steer it.">
        <button type="button" onClick={() => setChecked((c) => !c)} className="glass-pill h-10 rounded-full px-5 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-sand hover:text-bone">
          {checked ? "Show raw answer" : "Run the checker"}
        </button>
      </CardHead>

      <div className="mt-8 grid gap-5 lg:grid-cols-2">
        <div className="rounded-[20px] border border-white/[0.07] bg-[#05060a] p-5 font-mono-tech text-[12px] leading-relaxed">
          <p className="text-[10px] uppercase tracking-[0.22em] text-dust">The case Llama is shown</p>
          <div className="mt-3 space-y-1.5">
            {CASE_LINES.map(([k, v]) => (
              <p key={k}>
                <span className="text-gold">{k}:</span> <span className="text-[#E4E0D8]">{v}</span>
              </p>
            ))}
            <p className="text-gold">The message:</p>
            {SAYS.map((s) => (
              <p key={s} className="pl-3 text-blue-soft">
                - {s}
              </p>
            ))}
          </div>
          <p className="mt-4 text-[11px] leading-snug text-dust">
            Fixed phrases from 24 patterns (claim, amount, deadline, ask; at most four), never the text or the sender. The organisation comes from a fixed list
            of 157 domains of 33 brands. Worked examples in English and Hindi carry the style: a 1B model copies examples far better than it follows
            instructions.
          </p>
        </div>

        <div className="rounded-[20px] border border-white/[0.07] bg-white/[0.02] p-5">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">Llama&apos;s answer {checked ? "after the checker" : "(raw)"}</p>
          <div className="mt-3 space-y-2 text-[14px] leading-relaxed">
            {ANSWER.map((a, k) => (
              <motion.p key={k} initial={false} animate={{ opacity: checked && !a.ok ? 0.45 : 1 }} className={checked && !a.ok ? "line-through decoration-[#FF5D52]" : ""} style={{ color: k < 2 ? BONE : "#E4E0D8" }}>
                {a.s}
                {checked && !a.ok && <span className="ml-2 font-mono-tech text-[10.5px] no-underline" style={{ color: DANGER }}>dropped: {a.why}</span>}
              </motion.p>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-dust">The first two sentences are Llama&apos;s real answer from the report; the third is an example of what gets dropped.</p>
          <ul className="mt-4 space-y-1.5">
            {CHECKS.map((c, k) => (
              <motion.li key={c} initial={false} animate={{ opacity: checked ? 1 : 0.35 }} transition={{ delay: checked ? k * 0.08 : 0 }} className="flex gap-2.5 text-[12.5px] text-sand">
                <span style={{ color: checked ? SAFE : "#4a4e58" }}>✓</span>
                {c}
              </motion.li>
            ))}
          </ul>
          <p className="mt-3 text-[12px] text-dust">If the answer is rejected, the playbook&apos;s advice stays. The steps people see always come from the playbook.</p>
        </div>
      </div>

      <div className="mt-10">
        <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-gold">Are Llama&apos;s sentences true? · prompt v4, 100 cases, graded blind</p>
        <div className="mt-4 flex h-10 w-full overflow-hidden rounded-full">
          {[
            { v: 72, c: SAFE, t: "72 % supported" },
            { v: 17, c: WARN, t: "17 % not supported" },
            { v: 11, c: DANGER, t: "12 % wrong" },
          ].map((x) => (
            <motion.div key={x.t} initial={{ width: 0 }} whileInView={{ width: `${x.v}%` }} viewport={{ once: true }} transition={{ duration: 1 }} className="flex items-center justify-center overflow-hidden whitespace-nowrap font-mono-tech text-[10.5px] text-[#0b0c10]" style={{ background: x.c }}>
              {x.t}
            </motion.div>
          ))}
        </div>
        <div className="mt-5 grid gap-px overflow-hidden rounded-[16px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-4">
          {[
            { v: "163", k: "sentences users see, after the checks (of 183)" },
            { v: "16 / 16", k: "network-alert sentences supported" },
            { v: "20", k: "sentences dropped by the checks, 19 of them unsupported or wrong" },
            { v: "κ 0.52", k: "AI pre-check vs the human grader (78 % agreement)" },
          ].map((s) => (
            <div key={s.k} className="bg-[#07080c]/95 px-5 py-4">
              <p className="font-display text-[26px] leading-none text-bone">{s.v}</p>
              <p className="mt-2 text-[12px] leading-snug text-sand">{s.k}</p>
            </div>
          ))}
        </div>
        <p className="mt-3 text-[12px] text-dust">Prompt v5&apos;s answers to the same 87 cases are generated and will be graded in Phase 2, by two graders.</p>
      </div>
    </div>
  );
}
