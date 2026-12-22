"use client";

import React, { useMemo, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bar, BONE, CARD, CardHead, DANGER, Eq, GOLD, ICE, MONO, SAFE, VCOL, Verdict, VerdictBadge, verdictOf, WARN } from "./kit";

/* ------------------------------------------------------------------ */
/* 05 · Message checker: evidence multiplies the odds                    */
/* ------------------------------------------------------------------ */

type Sender = "reg" | "promo" | "other" | "mobile" | "none";
type LinkV = "none" | "official" | "suspicious" | "dangerous" | "decisive";

const SENDERS: { k: Sender; label: string; ex: string }[] = [
  { k: "reg", label: "Registered -S / -T / -G", ex: "JD-HDFCBK-S" },
  { k: "promo", label: "Promotional -P", ex: "VM-OFFERS-P" },
  { k: "other", label: "Another brand's header", ex: "AD-FOODIE-S" },
  { k: "mobile", label: "Personal mobile", ex: "+91 98xxx x4521" },
  { k: "none", label: "Name / chat", ex: "WhatsApp, unknown" },
];

type Msg = {
  id: string;
  name: string;
  text: string;
  p: number;
  rules: string[];
  link: LinkV;
  linkText?: string;
  sender: Sender;
  risky: boolean; // link, money, urgency, bank words or OTP talk
  namesBrand: boolean; // names a bank, payment app or government body
  cap: boolean; // asks to share an OTP/PIN, or a bank name with a link not called safe
  real?: string;
  hdr?: string;
};

const MSGS: Msg[] = [
  {
    id: "airtel",
    name: "Airtel pack notice",
    text: "Dear customer, your Airtel pack expires today. Recharge now with Rs 299 to keep unlimited calls.",
    p: 0.856,
    rules: ["urgency", "money"],
    link: "none",
    sender: "reg",
    risky: true,
    namesBrand: false,
    cap: false,
    hdr: "AE-AIRTEL-S",
    real: "Real result (25 Oct): 0.856 on its text alone, 0.106 with its real header AE-AIRTEL-S. Text paraphrased.",
  },
  {
    id: "power",
    name: "Electricity cut-off",
    text: "Dear consumer your electricity power will be disconnected tonight at 9.30 pm because previous month bill was not updated. Contact electricity officer 98xxxxxx21 immediately.",
    p: 0.94,
    rules: ["urgency", "utility threat", "call a number"],
    link: "none",
    sender: "mobile",
    risky: true,
    namesBrand: false,
    cap: false,
  },
  {
    id: "kyc",
    name: "Bank KYC + link",
    text: "Dear SBI customer, your YONO account will be blocked today. Update KYC now: sbi-kyc-update-verify[.]xyz",
    p: 0.97,
    rules: ["KYC", "urgency", "bank name + link not on .bank.in"],
    link: "decisive",
    linkText: "brand's name on someone else's site",
    sender: "reg",
    risky: true,
    namesBrand: true,
    cap: true,
  },
  {
    id: "otp",
    name: "Reward points + OTP",
    text: "Your HDFC reward points worth Rs 4,850 expire today. Share the OTP sent to you with our executive to redeem.",
    p: 0.9,
    rules: ["money", "urgency", "asks to share an OTP"],
    link: "none",
    sender: "other",
    risky: true,
    namesBrand: true,
    cap: true,
  },
  {
    id: "genuine",
    name: "Genuine bank OTP",
    text: "482913 is your OTP for login to HDFC Bank NetBanking. Do not share it with anyone.",
    p: 0.72,
    rules: ["OTP talk", "“do not share” (negation: not a request)"],
    link: "none",
    sender: "reg",
    risky: true,
    namesBrand: true,
    cap: false,
  },
  {
    id: "mom",
    name: "“Mom, I paid…”",
    text: "Mom, I paid the electricity bill today, Rs 1,240",
    p: 0.55,
    rules: ["money", "utility words"],
    link: "none",
    sender: "none",
    risky: true,
    namesBrand: false,
    cap: false,
    real: "The hard case of the live test on the S25 (22 Nov): flagged suspicious, from a saved contact over WhatsApp.",
  },
];

const LINK_M: Record<LinkV, number> = { none: 1, official: 0.3, suspicious: 1.5, dangerous: 3, decisive: 1 };

function senderM(m: Msg, s: Sender, rules: boolean) {
  if (s === "reg") return 0.02;
  if (s === "promo") return 0.1;
  if (s === "other") return rules && m.namesBrand && m.risky ? 1 : 0.02;
  if (s === "mobile") return m.risky ? 4 : 1;
  return 1;
}

const LO_MIN = -6;
const LO_MAX = 6;

export function MessageChecker() {
  const [id, setId] = useState("airtel");
  const m = MSGS.find((x) => x.id === id)!;
  const [sender, setSender] = useState<Sender>(m.sender);
  const [rulesOn, setRulesOn] = useState(true);

  const pick = (x: Msg) => {
    setId(x.id);
    setSender(x.sender);
  };

  const calc = useMemo(() => {
    const o0 = m.p / (1 - m.p);
    const ms = senderM(m, sender, rulesOn);
    const ml = LINK_M[m.link];
    const o1 = o0 * ms;
    const o2 = o1 * ml;
    const capped = rulesOn && m.cap && m.p >= 0.5 && o2 < 1;
    const o3 = capped ? 1 : o2;
    const decisive = m.link === "decisive";
    const s = decisive ? 1 : o3 / (1 + o3);
    return { o0, ms, ml, o1, o2, o3, capped, decisive, s, v: (decisive ? "dangerous" : verdictOf(s)) as Verdict };
  }, [m, sender, rulesOn]);

  const xOf = (o: number) => {
    const l = Math.max(LO_MIN, Math.min(LO_MAX, Math.log(Math.max(o, 1e-9))));
    return 30 + ((l - LO_MIN) / (LO_MAX - LO_MIN)) * 540;
  };
  const stages = [
    { k: "Text model", o: calc.o0, c: "#9aa0ab" },
    { k: `Sender ×${calc.ms}`, o: calc.o1, c: GOLD },
    { k: `Links ×${calc.ml}`, o: calc.o2, c: ICE },
    ...(calc.capped ? [{ k: "Cap → odds 1", o: calc.o3, c: WARN }] : []),
  ];

  return (
    <div className={CARD}>
      <CardHead n="05" kicker="Algorithm 1 · the message checker" title="Each piece of evidence multiplies the odds of fraud." />

      <div className="mt-8 flex flex-wrap gap-2">
        {MSGS.map((x) => (
          <button
            key={x.id}
            type="button"
            onClick={() => pick(x)}
            className={`rounded-full border px-4 py-2 text-[12.5px] transition-colors ${x.id === id ? "border-bone bg-bone text-void" : "border-white/[0.1] text-sand hover:border-white/30 hover:text-bone"}`}
          >
            {x.name}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.05fr_1fr]">
        {/* the message + steps */}
        <div className="space-y-4">
          <div className="rounded-[20px] border border-white/[0.08] bg-[#0F0F10] p-5">
            <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.2em] text-dust">From {sender === "reg" && m.hdr ? m.hdr : SENDERS.find((s) => s.k === sender)!.ex}</p>
            <p className="mt-3 text-[15px] leading-relaxed text-[#E4E0D8]">{m.text}</p>
          </div>

          <div>
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">Sender ID</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {SENDERS.map((s) => (
                <button
                  key={s.k}
                  type="button"
                  onClick={() => setSender(s.k)}
                  className={`rounded-full border px-3 py-1.5 font-mono-tech text-[10.5px] tracking-[0.06em] transition-colors ${sender === s.k ? "border-gold text-gold" : "border-white/[0.1] text-sand hover:text-bone"}`}
                >
                  {s.label}
                </button>
              ))}
            </div>
          </div>

          <ol className="space-y-2">
            {[
              { n: "1", t: "India red-flag rules", d: m.rules.join(" · "), c: GOLD },
              { n: "2", t: "Text model (char 2–5-grams + 11 rule features)", d: `p = ${m.p.toFixed(3)}  →  odds ${calc.o0.toFixed(2)}`, c: "#9aa0ab" },
              { n: "3", t: "Sender ID", d: `× ${calc.ms}${sender === "other" && calc.ms === 1 ? "  (brand rule: header belongs to none of the named brands)" : ""}`, c: GOLD },
              { n: "4", t: "Links", d: m.link === "none" ? "no link · × 1" : m.link === "decisive" ? `decisive: ${m.linkText} → dangerous whoever sent it` : `${m.link} · × ${calc.ml}`, c: ICE },
              { n: "5", t: "Sender rule cap", d: m.cap ? (calc.capped ? "no header brings this below 0.5 → odds raised to 1" : rulesOn ? "applies, already at or above 0.5" : "switched off") : "does not apply", c: WARN },
            ].map((r) => (
              <li key={r.n} className="flex gap-3 rounded-[14px] border border-white/[0.06] bg-white/[0.015] px-4 py-2.5">
                <span className="font-mono-tech text-[11px]" style={{ color: r.c }}>
                  {r.n}
                </span>
                <div>
                  <p className="text-[13px] text-bone">{r.t}</p>
                  <p className="mt-0.5 font-mono-tech text-[11px] text-sand">{r.d}</p>
                </div>
              </li>
            ))}
          </ol>
          <label className="flex cursor-pointer items-center gap-3 text-[13px] text-sand">
            <input type="checkbox" checked={rulesOn} onChange={(e) => setRulesOn(e.target.checked)} className="accent-[#E3B062]" />
            Sender rules <span className="font-mono-tech text-[11px] text-gold">cap</span> and <span className="font-mono-tech text-[11px] text-gold">brand</span> (update 37)
          </label>
        </div>

        {/* the odds track + verdict */}
        <div className="flex flex-col gap-5">
          <div className="rounded-[20px] border border-white/[0.07] bg-[#05060a] p-4">
            <p className="px-1 font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">Log-odds of fraud, stage by stage</p>
            <svg viewBox="0 0 600 260" className="mt-2 block h-auto w-full">
              {/* zones */}
              <rect x={30} y={30} width={xOf(1) - 30} height={170} fill={SAFE} opacity="0.06" />
              <rect x={xOf(1)} y={30} width={xOf(4) - xOf(1)} height={170} fill={WARN} opacity="0.08" />
              <rect x={xOf(4)} y={30} width={570 - xOf(4)} height={170} fill={DANGER} opacity="0.08" />
              <text x={36} y={22} fill={SAFE} fontSize="12" style={MONO}>
                SAFE
              </text>
              <text x={xOf(1) + 4} y={22} fill={WARN} fontSize="12" style={MONO}>
                ≥ 0.5
              </text>
              <text x={xOf(4) + 4} y={22} fill={DANGER} fontSize="12" style={MONO}>
                ≥ 0.8
              </text>
              {[-6, -4, -2, 0, 2, 4, 6].map((t) => (
                <g key={t}>
                  <line x1={30 + ((t - LO_MIN) / 12) * 540} x2={30 + ((t - LO_MIN) / 12) * 540} y1={200} y2={206} stroke="#5b606b" />
                  <text x={30 + ((t - LO_MIN) / 12) * 540} y={224} textAnchor="middle" fill="#6b707b" fontSize="12" style={MONO}>
                    {t}
                  </text>
                </g>
              ))}
              <text x={300} y={252} textAnchor="middle" fill="#6b707b" fontSize="12" style={MONO}>
                ln(odds)
              </text>
              {stages.map((st, k) => {
                const y = 52 + k * (130 / Math.max(1, stages.length - 1 || 1));
                const prev = k > 0 ? stages[k - 1] : null;
                const py = k > 0 ? 52 + (k - 1) * (130 / Math.max(1, stages.length - 1 || 1)) : 0;
                return (
                  <g key={st.k}>
                    {prev && <motion.line initial={false} animate={{ x1: xOf(prev.o), y1: py, x2: xOf(st.o), y2: y }} stroke="#ffffff" strokeOpacity="0.25" strokeDasharray="3 4" />}
                    <motion.circle initial={false} animate={{ cx: xOf(st.o), cy: y }} r="7" fill={st.c} transition={{ type: "spring", stiffness: 120, damping: 18 }} />
                    <motion.text initial={false} animate={{ x: xOf(st.o) > 420 ? xOf(st.o) - 14 : xOf(st.o) + 14, y: y + 5 }} textAnchor={xOf(st.o) > 420 ? "end" : "start"} fill={BONE} fontSize="14" style={MONO}>
                      {st.k}
                    </motion.text>
                  </g>
                );
              })}
            </svg>
          </div>

          <div className="rounded-[20px] border p-6" style={{ borderColor: `${VCOL[calc.v]}55`, background: `${VCOL[calc.v]}0d` }}>
            <div className="flex items-center justify-between">
              <VerdictBadge v={calc.v} />
              <span className="font-mono-tech text-[11px] text-dust">score s</span>
            </div>
            <p className="font-display mt-4 text-[56px] leading-none" style={{ color: VCOL[calc.v] }}>
              {calc.decisive ? "1.00" : calc.s.toFixed(3)}
            </p>
            <div className="lux-track relative mt-4 h-2.5 overflow-hidden rounded-full bg-white/[0.07]">
              <motion.div className="absolute inset-y-0 left-0 rounded-full" style={{ background: VCOL[calc.v] }} animate={{ width: `${calc.s * 100}%` }} transition={{ duration: 0.6 }} />
              <span className="absolute inset-y-0 w-px bg-white/60" style={{ left: "50%" }} />
              <span className="absolute inset-y-0 w-px bg-white/60" style={{ left: "80%" }} />
            </div>
            {m.real && <p className="mt-4 text-[12.5px] leading-snug text-sand">{m.real}</p>}
          </div>
        </div>
      </div>

      <Eq>
        o = p / (1 − p) · o′ = o · m<sub>sender</sub> · m<sub>links</sub> · s = o′ / (1 + o′) · m<sub>sender</sub> ∈ {"{"}0.02 (-S/-T/-G), 0.1 (-P), 4 (personal number with risky content){"}"} · m
        <sub>links</sub> ∈ {"{"}3 dangerous, 1.5 suspicious, 0.3 all official{"}"}
      </Eq>
      <p className="mt-4 max-w-4xl text-[13px] leading-relaxed text-dust">
        The multipliers follow TRAI&apos;s header rules and were set before any test, not fitted to one. Text-model probabilities here are illustrative except
        where a real result is quoted. Trained on 70 % of 6,053 public messages (UCI SMS Spam Collection, Mishra &amp; Soni), about 20,000 weights. The same
        code runs in Python on the hub and in Kotlin on the phone.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 06 · Link checker                                                     */
/* ------------------------------------------------------------------ */

type LStep = 1 | 2 | 3 | 4 | 5;
type LinkCase = {
  url: string;
  sub?: string;
  reg: string;
  path?: string;
  decided: LStep;
  verdict: Verdict | "none";
  why: string;
  mults?: { k: string; m: number }[];
  base?: number;
};

const LINKS: LinkCase[] = [
  { url: "sbi.co.in.kyc-check.xyz/login", sub: "sbi.co.in.", reg: "kyc-check.xyz", path: "/login", decided: 2, verdict: "dangerous", why: "The registered domain is kyc-check.xyz: a bank's name on someone else's site, with a sign-in word." },
  { url: "cdn-apps.in/Wedding_Invitation.apk", reg: "cdn-apps.in", path: "/Wedding_Invitation.apk", decided: 2, verdict: "dangerous", why: "An .apk file is a sure sign: scams install remote-control and OTP-stealing apps this way." },
  { url: "bit.ly/3xYzQ9", reg: "bit.ly", path: "/3xYzQ9", decided: 3, verdict: "none", why: "Short links, chat links, shared documents and forms say nothing by themselves: the sender and the text decide." },
  { url: "onlinesbi.sbi.bank.in", sub: "onlinesbi.", reg: "sbi.bank.in", decided: 4, verdict: "safe", why: "Official ending .bank.in (also .gov.in, .nic.in, .fin.in, brand endings, and 157 domains of 33 brands)." },
  {
    url: "103.21.58.7/hdfc/verify",
    reg: "103.21.58.7",
    path: "/hdfc/verify",
    decided: 5,
    verdict: "dangerous",
    base: 0.3,
    mults: [
      { k: "IP address", m: 6 },
      { k: "sign-in words", m: 2 },
    ],
    why: "No sure sign, so the domain model scores it, then its odds are multiplied for what it cannot see.",
  },
  {
    url: "paytm-reward-claim.top",
    reg: "paytm-reward-claim.top",
    decided: 5,
    verdict: "dangerous",
    base: 0.55,
    mults: [{ k: "brand's name", m: 5 }],
    why: "The domain model sees a cheap ending and odd letter runs; a brand's name in it multiplies the odds by 5.",
  },
  {
    url: "po9.in/aB3k",
    reg: "po9.in",
    path: "/aB3k",
    decided: 5,
    verdict: "safe",
    base: 0.2,
    mults: [],
    why: "A real Indian scam short domain. On its own it looks like a genuine bulk-SMS link domain, so the sender, the text and the watch list decide.",
  },
];

const LSTEPS: { n: LStep; t: string; d: string }[] = [
  { n: 1, t: "Read the address", d: "offline public-suffix list: registered domain, punycode, Google redirect / Translate / AMP unwrapped" },
  { n: 2, t: "Sure signs → dangerous", d: ".apk · the “@” trick · phishing list (≈ 392,000) · brand on someone else's site" },
  { n: 3, t: "Says nothing by itself", d: "short links, chat links, shared docs and forms: sender and text decide" },
  { n: 4, t: "Official → safe", d: ".bank.in · .gov.in · .nic.in · .fin.in · brand endings · 157 domains of 33 brands" },
  { n: 5, t: "Domain model × odds", d: "LR on hashed 2–5-letter pieces + 7 numbers, 996,256 domains; then IP ×6, brand ×5 (×3 in a subdomain), look-alike ×3, sign-in ×2, many subdomains ×1.5, top-10k ×0.1" },
];

export function LinkChecker() {
  const [i, setI] = useState(0);
  const c = LINKS[i];
  const vcol = c.verdict === "none" ? "#9aa0ab" : VCOL[c.verdict];
  let o = c.base ? c.base / (1 - c.base) : 0;
  (c.mults ?? []).forEach((x) => (o *= x.m));
  const sFinal = o / (1 + o);

  return (
    <div className={CARD}>
      <CardHead n="06" kicker="The link checker · about 1 ms, no network" title="Read the real domain, then decide in five steps." />
      <div className="mt-8 grid gap-6 lg:grid-cols-[300px_1fr]">
        <div className="flex flex-col gap-1.5">
          {LINKS.map((l, k) => (
            <button
              key={l.url}
              type="button"
              onClick={() => setI(k)}
              className={`truncate rounded-[12px] border px-4 py-2.5 text-left font-mono-tech text-[12px] transition-colors ${k === i ? "border-white/30 bg-white/[0.06] text-bone" : "border-white/[0.06] text-sand hover:text-bone"}`}
            >
              {l.url}
            </button>
          ))}
        </div>

        <div>
          <div className="rounded-[18px] border border-white/[0.08] bg-[#05060a] px-5 py-4 font-mono-tech text-[15px] sm:text-[17px]">
            <span className="text-dust">https://</span>
            {c.sub && <span className="text-sand">{c.sub}</span>}
            <span style={{ color: GOLD }} className="underline decoration-dotted underline-offset-4">
              {c.reg}
            </span>
            {c.path && <span className="text-dust">{c.path}</span>}
            <p className="mt-2 font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-dust">registered domain underlined</p>
          </div>

          <ol className="mt-4 space-y-2">
            {LSTEPS.map((s) => {
              const passed = s.n < c.decided;
              const here = s.n === c.decided;
              return (
                <motion.li
                  key={s.n}
                  initial={false}
                  animate={{ opacity: s.n > c.decided ? 0.32 : 1 }}
                  className="flex gap-4 rounded-[14px] border px-4 py-3"
                  style={{ borderColor: here ? `${vcol}77` : "rgba(255,255,255,.06)", background: here ? `${vcol}10` : "transparent" }}
                >
                  <span className="mt-0.5 grid h-6 w-6 shrink-0 place-items-center rounded-full font-mono-tech text-[11px]" style={{ background: here ? vcol : passed ? "#1d2029" : "#12141a", color: here ? "#0b0c10" : "#9aa0ab" }}>
                    {passed ? "✓" : s.n}
                  </span>
                  <div className="min-w-0">
                    <p className="text-[13.5px] text-bone">
                      {s.t} {here && <span className="ml-2 font-mono-tech text-[10.5px] uppercase tracking-[0.16em]" style={{ color: vcol }}>decides here</span>}
                    </p>
                    <p className="mt-0.5 text-[12px] leading-snug text-sand">{s.d}</p>
                  </div>
                </motion.li>
              );
            })}
          </ol>

          <AnimatePresence mode="wait">
            <motion.div key={i} initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="mt-4 rounded-[16px] border border-white/[0.07] bg-white/[0.02] p-5">
              <div className="flex flex-wrap items-center gap-3">
                {c.verdict === "none" ? <span className="font-mono-tech text-[11px] uppercase tracking-[0.16em] text-sand">no verdict of its own</span> : <VerdictBadge v={c.verdict} />}
                {c.base !== undefined && (
                  <span className="font-mono-tech text-[11.5px] text-blue-soft">
                    model p = {c.base}
                    {(c.mults ?? []).map((x) => ` · ${x.k} ×${x.m}`)} → s = {sFinal.toFixed(2)}
                  </span>
                )}
              </div>
              <p className="mt-3 text-[13.5px] leading-relaxed text-sand">{c.why}</p>
              {c.base !== undefined && <p className="mt-2 text-[11.5px] text-dust">Model probabilities are illustrative; the multipliers are the checker&apos;s own.</p>}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <div>
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-gold">Why it reads only the domain</p>
          <div className="mt-4 grid grid-cols-2 gap-3 font-mono-tech text-[11.5px]">
            <div className="rounded-[14px] border border-white/[0.06] p-4">
              <p className="text-[10px] uppercase tracking-[0.18em] text-dust">Legit, in the dataset</p>
              {["example-bank.com", "news-site.in", "shop.co.uk"].map((u) => (
                <p key={u} className="mt-2 text-[#3FD08A]">{u}</p>
              ))}
            </div>
            <div className="rounded-[14px] border border-white/[0.06] p-4">
              <p className="text-[10px] uppercase tracking-[0.18em] text-dust">Phishing, in the dataset</p>
              {["x.top/verify/acct", "y.xyz/login.php", "z.ml/secure/upd"].map((u) => (
                <p key={u} className="mt-2 text-[#FF5D52]">{u}</p>
              ))}
            </div>
          </div>
          <p className="mt-4 text-[13px] leading-relaxed text-sand">
            In the main public dataset every legitimate URL is a bare home page and phishing URLs have paths. A whole-URL model learns &ldquo;a path means
            phishing&rdquo;, and every genuine SMS link has a path. So the model sees only the registered domain, and rules handle paths.
          </p>
        </div>
        <div className="space-y-4">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-gold">Measured, held out by domain</p>
          <Bar label="Brand-new phishing sites flagged" sub="(not on any list)" value={80.9} color={DANGER} note="69.7 % dangerous" />
          <Bar label="Popular websites flagged" sub="(Chrome UX top 1M)" value={7.6} color={WARN} note="1.1 % dangerous" />
          <Bar label="Phishing with an Indian brand's name" value={95.2} unit="" color={DANGER} note="20 of 21" />
          <Bar label="Popular .in websites called dangerous" value={0.3} color={SAFE} />
          <Bar label="Domain model alone, ROC AUC" value={0.92} max={1} unit="" color={ICE} />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 07 · File checker                                                     */
/* ------------------------------------------------------------------ */

type FileCase = {
  shown: string;
  real: string;
  hex: string;
  magicLen: number;
  claims: string;
  is: string;
  checks: { t: string; hit: boolean }[];
  verdict: Verdict;
  note: string;
};

const FILES: FileCase[] = [
  {
    shown: "Invitation.pdf",
    real: "Invitation.pdf",
    hex: "50 4B 03 04 14 00 08 08 08 00 41 6E 64 72 6F 69",
    magicLen: 4,
    claims: "PDF document",
    is: "Android app (zip with AndroidManifest.xml + classes.dex)",
    checks: [
      { t: "first bytes say what it is", hit: true },
      { t: "name disagrees with content: disguise", hit: true },
      { t: "permissions OTP thieves need: read SMS, control the screen, read notifications", hit: true },
    ],
    verdict: "dangerous",
    note: "An app named like a document. APKs that arrive in a chat are dangerous.",
  },
  {
    shown: "Bill_kpa.pdf",
    real: "Bill_\u202Efdp.apk",
    hex: "50 4B 03 04 0A 00 00 00 00 00 41 6E 64 72 6F 69",
    magicLen: 4,
    claims: "PDF (as displayed)",
    is: "Android app: a hidden right-to-left character flips the ending",
    checks: [
      { t: "hidden right-to-left character U+202E in the name", hit: true },
      { t: "first bytes: zip / APK", hit: true },
    ],
    verdict: "dangerous",
    note: "Also caught: double endings such as Card.pdf.apk.",
  },
  {
    shown: "statement.pdf",
    real: "statement.pdf",
    hex: "25 50 44 46 2D 31 2E 37 0A 25 E2 E3 CF D3 0A 31",
    magicLen: 5,
    claims: "PDF document",
    is: "PDF with /OpenAction → /JavaScript and /Launch",
    checks: [
      { t: "JavaScript that runs on opening", hit: true },
      { t: "launch command", hit: true },
      { t: "embedded files (checked too)", hit: false },
    ],
    verdict: "dangerous",
    note: "Read only from the PDF's dictionaries and object streams: the file is never opened in a reader.",
  },
  {
    shown: "power-supply-schematic.pdf",
    real: "power-supply-schematic.pdf",
    hex: "25 50 44 46 2D 31 2E 35 0A 25 C3 A4 C3 BC C3 B6",
    magicLen: 5,
    claims: "PDF document",
    is: "PDF with KiCad's own menu script",
    checks: [
      { t: "JavaScript present", hit: true },
      { t: "recognised as harmless: KiCad schematic menu fingerprint", hit: true },
    ],
    verdict: "safe",
    note: "Harmless scripts are recognised: Acrobat form helpers, page jumps, KiCad menus. 0 false alarms on 521 ordinary PDFs.",
  },
  {
    shown: "invoice.docm",
    real: "invoice.docm",
    hex: "50 4B 03 04 14 00 06 00 08 00 00 00 21 00 76 62",
    magicLen: 4,
    claims: "Word document",
    is: "Office file with word/vbaProject.bin (macros)",
    checks: [
      { t: "macros", hit: true },
      { t: "remote templates and objects", hit: false },
      { t: "DDE, programs in embedded objects", hit: false },
    ],
    verdict: "dangerous",
    note: "Office: macros, remote templates and objects, DDE, programs in embedded objects.",
  },
  {
    shown: "photos.zip",
    real: "photos.zip",
    hex: "50 4B 03 04 14 00 09 00 08 00 B2 4C 7E 59 00 00",
    magicLen: 4,
    claims: "Zip of photos",
    is: "Password-locked zip with an app inside",
    checks: [
      { t: "password lock (flag bit 0 set)", hit: true },
      { t: "apps inside; up to 20 inner files checked", hit: true },
      { t: "zip-bomb limits: 25 MB per file, 50 MB unpacked", hit: false },
    ],
    verdict: "dangerous",
    note: "A password is how scammers hide an app from scanners.",
  },
  {
    shown: "KYC_update.html",
    real: "KYC_update.html",
    hex: "3C 21 44 4F 43 54 59 50 45 20 68 74 6D 6C 3E 0A",
    magicLen: 9,
    claims: "Saved web page",
    is: "A fake sign-in page that needs no website",
    checks: [
      { t: "password box", hit: true },
      { t: "redirects, scripts", hit: true },
      { t: "links → link checker", hit: true },
    ],
    verdict: "dangerous",
    note: "A saved page with a password box is a sign-in form sent as a file.",
  },
];

export function FileChecker() {
  const [i, setI] = useState(0);
  const f = FILES[i];
  const bytes = f.hex.split(" ");
  return (
    <div className={CARD}>
      <CardHead n="07" kicker="The file checker · about 20 ms, in memory only" title="It reads what a file is, not what it is called." />
      <div className="mt-8 flex flex-wrap gap-2">
        {FILES.map((x, k) => (
          <button
            key={x.real}
            type="button"
            onClick={() => setI(k)}
            className={`rounded-full border px-4 py-2 font-mono-tech text-[12px] transition-colors ${k === i ? "border-bone bg-bone text-void" : "border-white/[0.1] text-sand hover:text-bone"}`}
          >
            {x.shown}
          </button>
        ))}
      </div>

      <AnimatePresence mode="wait">
        <motion.div key={i} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.25 }} className="mt-6 grid gap-5 lg:grid-cols-2">
          <div className="rounded-[20px] border border-white/[0.07] bg-[#05060a] p-6">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">First 16 bytes</p>
            <div className="mt-4 grid grid-cols-8 gap-1.5 font-mono-tech text-[13px] sm:text-[14px]">
              {bytes.map((b, k) => (
                <motion.span
                  key={k}
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: k * 0.035 }}
                  className="rounded-[6px] py-1.5 text-center"
                  style={{ background: k < f.magicLen ? `${GOLD}22` : "rgba(255,255,255,.03)", color: k < f.magicLen ? GOLD : "#9aa0ab" }}
                >
                  {b}
                </motion.span>
              ))}
            </div>
            <div className="mt-6 grid grid-cols-2 gap-3">
              <div className="rounded-[14px] border border-white/[0.06] p-4">
                <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Name claims</p>
                <p className="mt-2 text-[14px] text-bone">{f.claims}</p>
              </div>
              <div className="rounded-[14px] border p-4" style={{ borderColor: `${VCOL[f.verdict]}55` }}>
                <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Really is</p>
                <p className="mt-2 text-[14px] text-bone">{f.is}</p>
              </div>
            </div>
          </div>
          <div className="rounded-[20px] border border-white/[0.07] bg-white/[0.02] p-6">
            <div className="flex items-center justify-between">
              <p className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-dust">Checks</p>
              <VerdictBadge v={f.verdict} />
            </div>
            <ul className="mt-4 space-y-2.5">
              {f.checks.map((c, k) => (
                <motion.li key={c.t} initial={{ opacity: 0, x: -6 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 0.15 + k * 0.12 }} className="flex gap-3 text-[13.5px]">
                  <span className="mt-[3px] h-3 w-3 shrink-0 rounded-full border" style={{ background: c.hit ? (f.verdict === "safe" ? SAFE : DANGER) : "transparent", borderColor: c.hit ? "transparent" : "#4a4e58" }} />
                  <span className={c.hit ? "text-bone" : "text-dust"}>{c.t}</span>
                </motion.li>
              ))}
            </ul>
            <p className="mt-5 text-[13px] leading-relaxed text-sand">{f.note}</p>
          </div>
        </motion.div>
      </AnimatePresence>

      <div className="mt-8 grid gap-px overflow-hidden rounded-[18px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-4">
        {[
          { v: "21 / 21", k: "harmless test files judged right (6 safe, 15 dangerous)" },
          { v: "0", k: "false alarms on 521 ordinary PDFs" },
          { v: "53 / 54", k: "team's everyday files safe; 1 suspicious (a link in an e-book)" },
          { v: "20 ms", k: "per file on the Pi; never stored, opened or run" },
        ].map((s) => (
          <div key={s.k} className="bg-[#07080c]/95 px-5 py-5">
            <p className="font-display text-[30px] leading-none text-bone">{s.v}</p>
            <p className="mt-2 text-[12.5px] leading-snug text-sand">{s.k}</p>
          </div>
        ))}
      </div>
      <p className="mt-4 text-[12px] text-dust">
        Byte dumps show each format&apos;s real signature (zip &ldquo;PK&rdquo;, &ldquo;%PDF-&rdquo;, &ldquo;&lt;!DOCTYPE&rdquo;); the files themselves are examples. Built after a mentor asked
        about documents arriving in WhatsApp.
      </p>
    </div>
  );
}

