"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { Bar, BONE, CARD, CardHead, DANGER, GOLD, ICE, MONO, Pills, SAFE, WARN } from "./kit";

/* ------------------------------------------------------------------ */
/* 13 · Results: messages                                                */
/* ------------------------------------------------------------------ */

const BY_TYPE = [
  { t: "Delivery", n: 11, v: 100 },
  { t: "Banking", n: 456, v: 97.1 },
  { t: "Telecom", n: 145, v: 93.1 },
  { t: "Government", n: 20, v: 70 },
  { t: "Others", n: 223, v: 68.2 },
  { t: "Wrong number", n: 4, v: 0 },
];

type RTab = "accuracy" | "team" | "live" | "parity";

export function MessageResults() {
  const [tab, setTab] = useState<RTab>("accuracy");
  return (
    <div className={CARD}>
      <CardHead n="13" kicker="Results · messages · 95 % Wilson intervals in brackets" title="Measured on data the checker was not built from.">
        <Pills
          id="sj-res"
          value={tab}
          onChange={setTab}
          items={[
            { k: "accuracy", label: "Accuracy test" },
            { k: "team", label: "Real inboxes" },
            { k: "live", label: "Live on S25" },
            { k: "parity", label: "Phone = hub" },
          ]}
        />
      </CardHead>

      <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.3 }} className="mt-8">
        {tab === "accuracy" && (
          <div className="grid gap-8 lg:grid-cols-2">
            <div>
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-gold">Fishing for Smishing, India · scams flagged by type</p>
              <div className="mt-5 space-y-4">
                {BY_TYPE.map((b) => (
                  <Bar key={b.t} label={b.t} sub={`(${b.n})`} value={b.v} color={b.v >= 90 ? SAFE : b.v >= 60 ? WARN : DANGER} />
                ))}
              </div>
              <p className="mt-4 text-[12.5px] leading-relaxed text-dust">
                859 scam campaigns reported by the public from Indian numbers (Agarwal et al., IMC 2025), never used to build Sajag. With the link left out (the
                reports hide links), 86.3 % are still flagged. Most misses carry no link, money or deadline.
              </p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[440px] text-left text-[13px]">
                <thead>
                  <tr className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">
                    <th className="pb-3 font-normal">Set</th>
                    <th className="pb-3 font-normal">Scams flagged</th>
                    <th className="pb-3 font-normal">Normal flagged</th>
                  </tr>
                </thead>
                <tbody>
                  {[
                    ["Fishing for Smishing, India (859)", "755 · 87.9 % (86–90)", "—"],
                    ["Public, never trained on (1,816)", "304 / 318 · 95.6 % (93–97)", "18 / 1,498 · 1.2 % (1–2)"],
                    ["India test set (227, typed senders)", "96 / 100 · 96.0 %", "44 / 75 · 58.7 %"],
                    ["  … with a real registered sender ID", "—", "1 of 10"],
                  ].map((r) => (
                    <tr key={r[0]} className="border-t border-white/[0.06]">
                      <td className="py-3 pr-4 text-bone">{r[0]}</td>
                      <td className="py-3 pr-4 font-mono-tech text-[12px] text-sand">{r[1]}</td>
                      <td className="py-3 font-mono-tech text-[12px] text-sand">{r[2]}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
              <div className="mt-6 space-y-4">
                <Bar label="SMS model alone, F1 on held-out messages" value={0.95} max={1} unit="" color={ICE} note="P 0.941 · R 0.959" />
                <Bar label="Caught India scams with a fixed phrase for Llama" value={89.6} color={GOLD} />
              </div>
              <div className="mt-6">
                <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-dust">Alert titles on caught India scams</p>
                <div className="mt-3 flex h-8 w-full overflow-hidden rounded-full font-mono-tech text-[10.5px] text-[#0b0c10]">
                  <div className="flex items-center justify-center" style={{ width: "54%", background: SAFE }}>
                    right kind 54 %
                  </div>
                  <div className="flex items-center justify-center" style={{ width: "30%", background: WARN }}>
                    general 30 %
                  </div>
                  <div className="flex items-center justify-center" style={{ width: "16%", background: DANGER }}>
                    16 %
                  </div>
                </div>
                <p className="mt-2 text-[12px] text-dust">Wrong titles are mostly SIM-card and reward-point scams called &ldquo;Fake bank KYC&rdquo;: new scam types come in Phase 2.</p>
              </div>
            </div>
          </div>
        )}

        {tab === "team" && (
          <div className="grid gap-8 lg:grid-cols-[1.2fr_1fr]">
            <div className="overflow-x-auto">
              <table className="w-full min-w-[520px] text-left text-[13px]">
                <thead>
                  <tr className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">
                    <th className="pb-3 font-normal">Sender</th>
                    <th className="pb-3 text-right font-normal">Received</th>
                    <th className="pb-3 text-right font-normal">Flagged</th>
                    <th className="pb-3 text-right font-normal">Scam / mkt / normal</th>
                    <th className="pb-3 text-right font-normal">Normal / 100</th>
                  </tr>
                </thead>
                <tbody className="font-mono-tech text-[12px]">
                  {[
                    ["SMS, registered sender ID", "327", "44", "4 / 25 / 14", "4.3"],
                    ["SMS, phone number", "17", "12", "3 / 1 / 8", "47.1"],
                    ["Chat, unknown number", "58", "8", "1 / 2 / 5", "8.6"],
                    ["Chat, saved contact (testing)", "2,723", "243", "50 / 61 / 119", "4.4"],
                    ["All", "3,126", "307", "58 / 89 / 146", "4.7"],
                  ].map((r) => (
                    <tr key={r[0]} className="border-t border-white/[0.06]">
                      <td className="py-3 pr-3 font-sans text-[13px] text-bone">{r[0]}</td>
                      {r.slice(1).map((c, k) => (
                        <td key={k} className={`py-3 text-right ${k === 3 ? "text-gold" : "text-sand"}`}>
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
              <p className="mt-4 text-[12.5px] leading-relaxed text-dust">
                The team&apos;s four phones, as the app decided; every flagged message labelled by hand on 22 November (524 labelled, 14 not). Most false alarms are
                group chats seen through the testing switch and personal SMS with a link or a number, weighed as risky on purpose.
              </p>
            </div>
            <div>
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-gold">What the real sender ID does</p>
              <svg viewBox="0 0 400 260" className="mt-4 block h-auto w-full">
                <text x={70} y={22} textAnchor="middle" fill="#9aa0ab" fontSize="11" style={MONO}>
                  text alone
                </text>
                <text x={330} y={22} textAnchor="middle" fill="#9aa0ab" fontSize="11" style={MONO}>
                  + sender ID
                </text>
                {[
                  { t: "normal flagged", a: 94, b: 15, c: SAFE },
                  { t: "marketing flagged", a: 87, b: 19, c: WARN },
                  { t: "scams flagged", a: 88, b: 88, c: DANGER },
                ].map((r, k) => {
                  const y = (v: number) => 240 - v * 2;
                  return (
                    <g key={r.t}>
                      <motion.line initial={{ pathLength: 0 }} whileInView={{ pathLength: 1 }} viewport={{ once: true }} transition={{ duration: 1, delay: k * 0.15 }} x1={70} y1={y(r.a) + k * 4} x2={330} y2={y(r.b)} stroke={r.c} strokeWidth="2.5" />
                      <circle cx={70} cy={y(r.a) + k * 4} r="5" fill={r.c} />
                      <circle cx={330} cy={y(r.b)} r="5" fill={r.c} />
                      <text x={56} y={y(r.a) + k * 4 + 4} textAnchor="end" fill={BONE} fontSize="11" style={MONO}>
                        {r.a}%
                      </text>
                      <text x={344} y={y(r.b) + 4} fill={BONE} fontSize="11" style={MONO}>
                        {r.b}%
                      </text>
                      <text x={200} y={y((r.a + r.b) / 2) + (k === 2 ? -8 : 16) + k * 2} textAnchor="middle" fill={r.c} fontSize="10.5" style={MONO}>
                        {r.t}
                      </text>
                    </g>
                  );
                })}
              </svg>
              <p className="mt-2 text-[12.5px] leading-relaxed text-sand">
                On the labelled SMS, normal messages flagged fall from 94 % to 15 % and marketing from 87 % to 19 %, while 7 of 8 scams stay flagged. A scam
                from a registered header (a fantasy-league offer) is the open door the sender rules partly close.
              </p>
            </div>
          </div>
        )}

        {tab === "live" && (
          <div className="grid gap-4 md:grid-cols-3">
            {[
              { v: "11 / 11", k: "scams flagged on the hub's Wi-Fi", s: "9 dangerous, 2 suspicious; title right for 9", c: SAFE },
              { v: "8 / 9", k: "normal messages left alone", s: "1 suspicious: “Mom, I paid the electricity bill today, Rs 1,240”", c: WARN },
              { v: "4 / 4", k: "scams alerted again with Wi-Fi off", s: "the phone alone; a message sent twice gets two alerts", c: SAFE },
            ].map((x) => (
              <div key={x.k} className="rounded-[20px] border border-white/[0.07] bg-white/[0.02] p-6">
                <p className="font-display text-[44px] leading-none" style={{ color: x.c }}>
                  {x.v}
                </p>
                <p className="mt-3 text-[14px] text-bone">{x.k}</p>
                <p className="mt-2 text-[12.5px] leading-snug text-sand">{x.s}</p>
              </div>
            ))}
            <p className="text-[12.5px] leading-relaxed text-dust md:col-span-3">
              22 November: a second phone sent 20 test messages (11 scams of different kinds, 9 normal) to the Galaxy S25 running Sajag 3.2 as WhatsApp messages
              from a saved contact. The messages were written by the team, so this tests that the whole app works, not its accuracy. Two real bank debit SMS that
              arrived during the test were flagged suspicious: real false alarms of the kind the inbox table counts.
            </p>
          </div>
        )}

        {tab === "parity" && (
          <div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-[13px]">
                <thead>
                  <tr className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">
                    <th className="pb-3 font-normal">Set</th>
                    <th className="pb-3 text-right font-normal">Messages</th>
                    <th className="pb-3 text-right font-normal">Identical</th>
                    <th className="pb-3 text-right font-normal">Same verdict</th>
                    <th className="pb-3 text-right font-normal">Same Llama prompt</th>
                  </tr>
                </thead>
                <tbody className="font-mono-tech text-[12px]">
                  {[
                    ["India test set, 9 senders each", "2,043", "2,043", "2,043", "1,053 / 1,053"],
                    ["Public messages", "6,053", "6,053", "6,053", "570 / 570"],
                    ["Edge cases, 8 senders each", "176", "168", "176", "137 / 137"],
                    ["Links", "8,000", "8,000", "8,000", "7,073 / 7,073"],
                  ].map((r) => (
                    <tr key={r[0]} className="border-t border-white/[0.06]">
                      <td className="py-3 pr-3 font-sans text-[13px] text-bone">{r[0]}</td>
                      {r.slice(1).map((c, k) => (
                        <td key={k} className="py-3 text-right text-sand">
                          {c}
                        </td>
                      ))}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <p className="mt-4 max-w-4xl text-[12.5px] leading-relaxed text-dust">
              Phone Guard is not new rules: an export script ships the hub&apos;s vocabulary, weights, patterns, brands, sender odds, link model, top sites, scam types,
              playbooks and prompt examples (3.4 MB), and a Kotlin port runs them: Python regexes translated to Java&apos;s, the text cleaning and public-suffix rules
              re-implemented, MurmurHash3 as scikit-learn uses it, logistic regressions summed in the same order. The harness found one porting bug (a missing odds
              factor for shared hosting), fixed before release. The 8 non-identical edge cases are mis-encoded texts.
            </p>
          </div>
        )}
      </motion.div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 14 · How it was built                                                 */
/* ------------------------------------------------------------------ */

const TIMELINE = [
  { d: "25 Sep", t: "Plan: a cascade of fast checkers feeding a Llama advisor, sized for the Pi 4" },
  { d: "19–23 Oct", t: "SMS baseline; message → finding → advisor → app end to end; Llama exported and measured on the Pi; the native C++ engine" },
  { d: "24–26 Oct", t: "India SMS test set; sender-aware scoring; the Android companion with real sender IDs; chats; the link checker" },
  { d: "26 Oct", t: "Network detector (rules, DNS, DGA, each device's normal), evaluated on CIC-IDS2017" },
  { d: "31 Oct–1 Nov", t: "The Pi becomes the hotspot; the ESP32 lab device; all four test modes caught live" },
  { d: "1–5 Nov", t: "Llama explains network alerts; messages meet traffic; a busy hour on the lab Wi-Fi, its 5 false alarms fixed" },
  { d: "7–13 Nov", t: "The file checker, after a mentor asked about documents arriving in WhatsApp" },
  { d: "14–16 Nov", t: "A hard external review, then pairing token, pinned HTTPS, grounding checks, 100 answers graded, DNS blocking, IoT-23 replay" },
  { d: "21 Nov", t: "Phone Guard on the S25, decided as the Pi does; Llama on the phone" },
  { d: "22 Nov", t: "3.6 s on the S25; the app becomes Sajag; prompt v5; the accuracy test: 755 of 859" },
];

const PROBLEMS = [
  ["“Illegal instruction”", "43 Armv8.1 atomics in a wheel built for Armv8.2; the A72 is Armv8.0 → our own engine, per file, for armv8-a"],
  ["42.5 s per alert", "resident model, cached prefix, two-sentence answers, saved answers → 18–31 s, repeats at once"],
  ["Answers drifted", "a reused KV cache rounded differently by call length → fixed 32-token pieces, CRC-32 checked"],
  ["A 1B model invents", "grounding checks and 100 answers graded sentence by sentence; faults in the checks themselves fixed"],
  ["64 % of normal Indian SMS flagged", "text alone cannot tell a bank from a scammer → the phone reads the real TRAI sender ID"],
  ["“A path means phishing”", "the dataset taught a whole-URL model a shortcut → domain-only model, rules for paths"],
  ["False beacons", "keep-alives split by the flow timeout looked like check-ins → only new connections count; 0 in 20,960 flows"],
  ["A capture stopped for two days", "the monitor counts watched time in 5-minute ticks, detects a stuck capture and restarts it"],
  ["Excel rewrote dates", "labelling moved into the hub's terminal"],
  ["S25 refused USB tethering", "another phone gives the Pi internet; the S25 joins the hub's Wi-Fi like any device"],
  ["Phone and hub had to agree", "a field-by-field parity harness on 16,272 messages"],
  ["Same chat twice, one alert", "a message is now known by the time its app gives it"],
];

export function BuildStory() {
  return (
    <div className={CARD}>
      <CardHead n="14" kicker="How it was built · 54 numbered updates, each tested on the real Pi" title="Nine weeks, twelve problems solved." />
      <div className="mt-10 grid gap-10 lg:grid-cols-2">
        <ol className="relative space-y-5 border-l border-white/[0.1] pl-6">
          {TIMELINE.map((x, k) => (
            <motion.li key={x.d} initial={{ opacity: 0, x: -8 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }} transition={{ delay: k * 0.05 }} className="relative">
              <span className="absolute -left-[29px] top-1.5 h-2.5 w-2.5 rounded-full" style={{ background: k === TIMELINE.length - 1 ? GOLD : ICE }} />
              <p className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-gold">{x.d} 2026</p>
              <p className="mt-1 text-[13.5px] leading-snug text-sand">{x.t}</p>
            </motion.li>
          ))}
        </ol>
        <div className="grid gap-2.5 sm:grid-cols-2">
          {PROBLEMS.map(([p, s], k) => (
            <div key={p} className="rounded-[16px] border border-white/[0.07] bg-white/[0.02] p-4">
              <p className="font-mono-tech text-[10px] text-dust">{String(k + 1).padStart(2, "0")}</p>
              <p className="mt-1 text-[13.5px] text-bone">{p}</p>
              <p className="mt-1.5 text-[12px] leading-snug text-sand">{s}</p>
            </div>
          ))}
        </div>
      </div>
      <div className="mt-8 flex flex-wrap gap-2">
        {["66 Python files · ≈ 12,700 lines", "38 Kotlin files · ≈ 5,500 lines", "C++ engine", "ESP32 sketch + simulation", "379 pytest tests", "Kotlin -Werror compile check", "JVM parity harness"].map((t) => (
          <span key={t} className="rounded-full border border-white/[0.1] px-3 py-1.5 font-mono-tech text-[11px] text-sand">
            {t}
          </span>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 15 · Privacy, limits, Phase 2, data                                    */
/* ------------------------------------------------------------------ */

export function Responsible() {
  const [tab, setTab] = useState<"privacy" | "limits" | "next" | "data">("privacy");
  const LISTS: Record<typeof tab, { t: string; d: string }[]> = {
    privacy: [
      { t: "No cloud", d: "Verdicts need no network; phone and hub talk only over the hub's Wi-Fi." },
      { t: "Pinned and paired", d: "HTTPS with the hub's certificate fingerprint pinned at pairing, and a 128-bit token on every request; repeated wrong tokens are refused for a minute." },
      { t: "What the hub keeps", d: "Message texts only for phones whose owner switched the study on, with every digit masked; files never (type, size, verdict only); network data is counts and server names." },
      { t: "Llama never sees the message", d: "Only checked evidence and fixed phrases. Reasons never contain the sender's links or names." },
      { t: "Steps from official advice", d: "1930 and cybercrime.gov.in, from playbooks, never from the model." },
      { t: "Defensive only", d: "No attack tools; the ESP32's modes and the test files only imitate harm; IoT-23 malware traffic is replayed from files." },
    ],
    limits: [
      { t: "Away, the phone is on its own", d: "Same verdicts and explanations, but without the 392,000-site list and the file checker until it is home." },
      { t: "Registered-header scams", d: "The open door: the sender rules close part of it; v1 let through 3 of 4 such scams on the team's phones." },
      { t: "Some normal SMS flagged", d: "4.3 per 100 from registered headers, more marketing ones." },
      { t: "Llama is slow on the Pi 4", d: "18–31 s, and about one shown sentence in eight was judged wrong with prompt v4. The verdict never waits for it." },
      { t: "No content, no encrypted DNS", d: "Web attacks and quiet malware on web ports pass unseen (3 of 5 IoT-23 devices); encrypted DNS hides names." },
      { t: "Only the hotspot's devices", d: "A real home would put the hub in front of its router or make it the home's DNS server." },
    ],
    next: [
      { t: "The loop, automated", d: "Labelling from independent evidence, a correction button on every alert, retraining after 500 labels, a fixed check before deploy." },
      { t: "Better models", d: "SMS v3, then a small multilingual Indic encoder in INT8 on ExecuTorch; a scam-type model with SIM-card, loan, investment, UPI collect and SIM-swap scams." },
      { t: "Llama 3.2 3B on the phone", d: "≈ 3.7 GB while running: fits the S25, not the Pi 4; LoRA fine-tuning on graded explanations; a daily safety digest." },
      { t: "More languages", d: "Hindi everywhere, then Bengali, Tamil, Telugu, Marathi, Gujarati and Hinglish; explanations read aloud." },
      { t: "Wider protection", d: "Phishing list on the phone, a local VPN for the phone's own connections, a learned flow classifier, scam calls, TRAI header registry." },
      { t: "Hardware", d: "Raspberry Pi 5 (CPU, or AI HAT+ via HailoRT as a separate pipeline, Llama staying on the Arm CPU); battery and heat on the phone." },
    ],
    data: [
      { t: "Messages", d: "UCI SMS Spam Collection; Mishra & Soni; Fishing for Smishing (Agarwal et al., IMC 2025, CC BY 4.0), test only." },
      { t: "Links", d: "PhiUSIIL; Phishing.Database (MIT); Chrome UX Report top 1M." },
      { t: "Network", d: "CIC-IDS2017; IoT-23 (Stratosphere Laboratory); ExtraHop DGA names." },
      { t: "Models", d: "SMS LR ≈ 20k weights; link LR 262,151 weights (1.4 MB); DGA LR 262,151 weights; Llama 3.2 1B ≈ 1.2 B parameters." },
      { t: "Built with Llama", d: "Llama 3.2 Community License. Weights are not in the repository or the app." },
      { t: "Team", d: "Piyush Singh (lead), Anshu Patra, Harshit Oraon · Arm Bharat AI-SoC Student Challenge 2026–27, Problem Statement 3." },
    ],
  };
  return (
    <div className={CARD}>
      <CardHead n="15" kicker="Responsible by design · and honest about the gaps" title="What it keeps, what it misses, what comes next.">
        <Pills
          id="sj-resp"
          value={tab}
          onChange={setTab}
          items={[
            { k: "privacy", label: "Privacy" },
            { k: "limits", label: "Limitations" },
            { k: "next", label: "Phase 2" },
            { k: "data", label: "Data & team" },
          ]}
        />
      </CardHead>
      <motion.div key={tab} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {LISTS[tab].map((x) => (
          <div key={x.t} className="rounded-[18px] border border-white/[0.07] bg-white/[0.02] p-5">
            <p className="text-[14.5px] text-bone">{x.t}</p>
            <p className="mt-2 text-[12.5px] leading-relaxed text-sand">{x.d}</p>
          </div>
        ))}
      </motion.div>
      {tab === "next" && <p className="mt-4 text-[12.5px] text-dust">Phase 2 runs until 5 February 2027.</p>}
    </div>
  );
}
