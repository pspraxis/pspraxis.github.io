"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useInView, useReducedMotion } from "framer-motion";
import { Bar, BONE, CARD, CardHead, DANGER, Eq, GOLD, ICE, MONO, Pills, SAFE, VerdictBadge, WARN } from "./kit";

/* ------------------------------------------------------------------ */
/* 08 · Network monitor + the ESP32's four test modes                    */
/* ------------------------------------------------------------------ */

type Mode = "dga" | "bank" | "tunnel" | "beacon";

const DGA_NAMES = ["kqxzvbtrwmlp.com", "zvtqpwmxkrbl.com", "wmqzxrtvkplb.com", "pbxkqzrwtmvl.com", "tlzqvxmkwrpb.com", "rkvwzxqbtlmp.com", "mxqtbzvlwrkp.com"];
const TUNNEL = ["a9f3k2q8z1x7c4v6b0n5m2l8p3r6t9w1", "q7w2e9r4t1y8u3i6o0p5a2s7d4f9g1h3", "z1x8c3v6b9n2m5l7k4j0h3g6f9d2s5a8", "m4n7b0v3c6x9z2l5k8j1h4g7f0d3s6a9"];

const MODES: Record<
  Mode,
  { label: string; every: number; first: number; need: number; speed: number; tMax: number; rule: string; alert: string; line: (k: number) => string; real: string }
> = {
  dga: {
    label: "DGA names",
    every: 6,
    first: 6,
    need: 5,
    speed: 4,
    tMax: 40,
    rule: "≥ 5 names scored ≥ 0.9 by the DGA model within 10 min",
    alert: "Machine-made web names (DGA)",
    line: (k) => `esp32-lab  DNS  ${DGA_NAMES[k % DGA_NAMES.length]}  · DGA 0.9${(7 + (k % 3)).toString()}`,
    real: "live: alert after about 30 s",
  },
  bank: {
    label: "Fake bank",
    every: 30,
    first: 2,
    need: 1,
    speed: 4,
    tMax: 40,
    rule: "a looked-up name the link checker finds decisive or listed",
    alert: "Phishing site looked up · blocked",
    line: () => "esp32-lab  DNS  sbi-kyc-update-verify.xyz  · brand on another site",
    real: "live: alert at the first look-up, and blocked",
  },
  tunnel: {
    label: "DNS tunnel",
    every: 4,
    first: 4,
    need: 25,
    speed: 12,
    tMax: 120,
    rule: "≥ 25 unique sub-names of ≥ 18 characters under one domain within 10 min",
    alert: "Data hidden in DNS (tunnel)",
    line: (k) => `esp32-lab  DNS  ${TUNNEL[k % TUNNEL.length].slice(0, 30)}.lab-t.net`,
    real: "live: alert after about 2 min",
  },
  beacon: {
    label: "Beacon",
    every: 60,
    first: 60,
    need: 10,
    speed: 60,
    tMax: 660,
    rule: "≥ 10 new connections to one server ≥ 30 s apart, σ/μ of the gaps < 0.15, server outside the device's normal",
    alert: "Regular check-ins to one server (beacon)",
    line: () => "esp32-lab  TCP  example.com:443  · new connection",
    real: "live: alert after about 10 min",
  },
};

function fmt(t: number) {
  const m = Math.floor(t / 60);
  const s = Math.floor(t % 60);
  return `${m}:${s.toString().padStart(2, "0")}`;
}

export function NetworkMonitor() {
  const reduce = useReducedMotion();
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { margin: "-120px" });
  const [mode, setMode] = useState<Mode>("dga");
  const [tRaw, setT] = useState(0);
  const [run, setRun] = useState(0);
  const M = MODES[mode];
  const t = reduce ? M.tMax : tRaw;

  useEffect(() => {
    if (!inView || reduce) return;
    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      setT((v) => Math.min(M.tMax, v + dt * M.speed));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reduce, M.speed, M.tMax, mode, run]);

  const events: number[] = [];
  for (let e = M.first; e <= t; e += M.every) events.push(e);
  const count = events.length;
  const fireAt = M.first + (M.need - 1) * M.every;
  const fired = t >= fireAt;
  const W = 860;
  const xOf = (v: number) => 20 + (v / M.tMax) * W;

  return (
    <div ref={ref} className={CARD}>
      <CardHead n="08" kicker="Network monitor · the ESP32's harmless test modes" title="It watches who talks to whom, when and how much. Never the content.">
        <Pills
          id="sj-net"
          value={mode}
          onChange={(k) => {
            setMode(k);
            setT(0);
            setRun((r) => r + 1);
          }}
          items={(Object.keys(MODES) as Mode[]).map((k) => ({ k, label: MODES[k].label }))}
        />
      </CardHead>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_320px]">
        <div className="rounded-[22px] border border-white/[0.07] bg-[#05060a] p-5">
          <div className="flex items-center justify-between font-mono-tech text-[11px]">
            <span className="text-dust">
              sim clock <span className="text-bone">{fmt(t)}</span> · ×{M.speed}
            </span>
            <button
              type="button"
              onClick={() => {
                setT(0);
                setRun((r) => r + 1);
              }} className="rounded-full border border-white/[0.12] px-3 py-1 uppercase tracking-[0.16em] text-sand hover:text-bone">
              Replay
            </button>
          </div>
          <svg viewBox="0 0 900 120" className="mt-3 block h-auto w-full">
            <line x1={20} x2={20 + W} y1={70} y2={70} stroke="#2a2d35" />
            {Array.from({ length: 6 }, (_, k) => (k * M.tMax) / 5).map((v) => (
              <text key={v} x={xOf(v)} y={100} textAnchor="middle" fill="#5b606b" fontSize="10" style={MONO}>
                {fmt(v)}
              </text>
            ))}
            {events.map((e, k) => (
              <g key={k}>
                <line x1={xOf(e)} x2={xOf(e)} y1={46} y2={70} stroke={k + 1 >= M.need ? DANGER : ICE} strokeWidth="2" />
                <circle cx={xOf(e)} cy={46} r="3.5" fill={k + 1 >= M.need ? DANGER : ICE} />
              </g>
            ))}
            <line x1={xOf(fireAt)} x2={xOf(fireAt)} y1={18} y2={78} stroke={DANGER} strokeOpacity="0.5" strokeDasharray="3 4" />
            <text x={Math.min(xOf(fireAt) + 6, 800)} y={26} fill={DANGER} fontSize="10.5" style={MONO}>
              rule fires
            </text>
            <rect x={xOf(Math.min(t, M.tMax)) - 1} y={10} width="2" height="70" fill={BONE} opacity="0.7" />
          </svg>

          <div className="mt-2 flex items-center gap-4">
            <p className="font-mono-tech text-[11px] text-dust">
              {count} / {M.need}
            </p>
            <div className="lux-track relative h-2 flex-1 overflow-hidden rounded-full bg-white/[0.06]">
              <div className="absolute inset-y-0 left-0 rounded-full transition-[width] duration-200" style={{ width: `${Math.min(100, (count / M.need) * 100)}%`, background: fired ? DANGER : ICE }} />
            </div>
          </div>
          <p className="mt-2 font-mono-tech text-[11px] text-blue-soft">{M.rule}</p>

          <div className="mt-4 h-[150px] overflow-hidden rounded-[14px] border border-white/[0.06] bg-black/40 p-3 font-mono-tech text-[11px] leading-[1.7]">
            {events.slice(-6).map((e, k, arr) => {
              const idx = events.length - arr.length + k;
              return (
                <p key={idx} className="truncate" style={{ color: idx + 1 >= M.need ? "#ffb3ad" : "#9aa0ab" }}>
                  <span className="text-dust">{fmt(e)}</span> {M.line(idx)}
                </p>
              );
            })}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <AnimatePresence mode="wait">
            {fired ? (
              <motion.div key={`a-${mode}-${run}`} initial={{ opacity: 0, scale: 0.96 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} className="rounded-[20px] border p-5" style={{ borderColor: `${DANGER}66`, background: "#341614" }}>
                <VerdictBadge v="dangerous" small />
                <p className="mt-3 text-[15px] font-semibold text-[#F5F2EC]">{M.alert}</p>
                <p className="mt-1 font-mono-tech text-[11px] text-[#BDB8B0]">esp32-lab · at {fmt(fireAt)} on the sim clock</p>
                <p className="mt-3 text-[12.5px] text-[#E4E0D8]">Device risk → AT RISK. Reported once per 10 minutes per device and peer, unless its score rises.</p>
              </motion.div>
            ) : (
              <motion.div key={`w-${mode}-${run}`} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="rounded-[20px] border border-white/[0.07] p-5">
                <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-dust">Watching esp32-lab</p>
                <p className="mt-3 text-[13.5px] text-sand">The ESP32 keeps sending its DHT11 / BMP180 readings every 15 s while the test mode runs.</p>
              </motion.div>
            )}
          </AnimatePresence>
          <div className="rounded-[20px] border border-white/[0.07] bg-white/[0.02] p-5">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.22em] text-gold">On the real Pi</p>
            <p className="mt-2 text-[13.5px] text-bone">{M.real}</p>
            <p className="mt-2 text-[12px] text-dust">All four modes caught live, each naming esp32-lab. They only imitate harmful behaviour.</p>
          </div>
        </div>
      </div>

      <div className="mt-10 overflow-x-auto rounded-[18px] border border-white/[0.07]">
        <table className="w-full min-w-[680px] text-left text-[13px]">
          <thead>
            <tr className="bg-white/[0.03] font-mono-tech text-[10px] uppercase tracking-[0.2em] text-dust">
              <th className="px-5 py-3 font-normal">Detector</th>
              <th className="px-5 py-3 font-normal">Rule (per device, sliding windows)</th>
            </tr>
          </thead>
          <tbody>
            {[
              ["Port scan", "≥ 20 ports tried without an answer within 60 s (100 ports: dangerous)"],
              ["Network sweep", "≥ 15 machines tried on one port within 60 s, more unanswered than answered; Telnet: dangerous (Mirai)"],
              ["Flood, slow DoS", "≥ 300 flows or ≥ 200 SYN-only flows to one service within 10 s; ≥ 50 long near-empty flows within 60 s"],
              ["Password guessing", "≥ 15 short flows to a login port (SSH, FTP, Telnet, mail, databases) within 60 s"],
              ["Risky ports", "a home device connecting out on Telnet, IRC, Tor, SMB or 4444"],
              ["Beacon", "≥ 10 new connections to one server ≥ 30 s apart, gap CV < 0.15, outside the device's normal"],
              ["Phishing look-up", "a looked-up name the link checker finds decisive or listed"],
              ["DGA names", "≥ 5 names scored ≥ 0.9 by a DGA model (char n-grams, 800,000 names) within 10 min"],
              ["DNS tunnel", "≥ 25 unique sub-names of ≥ 18 characters under one domain within 10 min"],
              ["Device's normal", "per 5 min, after 2 h of learning: above max(3 × p99, floor) with ≥ 5 new servers; small devices only"],
              ["Scam link opened", "a device looks up a site from a message flagged in the last 24 h (the watch list)"],
            ].map((r) => (
              <tr key={r[0]} className="border-t border-white/[0.05]">
                <td className="whitespace-nowrap px-5 py-2.5 text-bone">{r[0]}</td>
                <td className="px-5 py-2.5 text-sand">{r[1]}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <Eq>
        beacon ⇔ n ≥ 10 · min Δ<sub>i</sub> ≥ 30 s · σ(Δ) / μ(Δ) &lt; 0.15 · server ∉ normal(device) — only new connections count (keep-alives split by NFStream&apos;s 10 s
        idle timeout once looked like beacons)
      </Eq>

      <div className="mt-10 grid gap-8 lg:grid-cols-2">
        <div>
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-gold">CIC-IDS2017 · 2,830,743 flows, 40.7 h</p>
          <div className="mt-4 flex flex-wrap gap-2">
            {["FTP guessing", "SSH guessing", "DoS slowloris", "DoS Slowhttptest", "DoS Hulk", "DoS GoldenEye", "DDoS", "Port scan", "Infiltration", "Bot (beacon)"].map((a) => (
              <span key={a} className="rounded-full border px-3 py-1.5 text-[12px]" style={{ borderColor: `${SAFE}55`, color: SAFE }}>
                ✓ {a}
              </span>
            ))}
            {["Heartbleed", "Web attack", "Web attack", "Web attack"].map((a, k) => (
              <span key={k} className="rounded-full border border-white/[0.1] px-3 py-1.5 text-[12px] text-dust">
                ✕ {a}
              </span>
            ))}
          </div>
          <p className="mt-4 text-[13px] leading-relaxed text-sand">
            All 10 attacks that show in the shape of the traffic, 7 within the first minute. The misses need packet content, which the monitor never reads. 144
            false alarms in 40.7 h, 116 of them beacons on the dataset&apos;s minute-rounded timestamps; 28 without beacons.
          </p>
        </div>
        <div className="space-y-4">
          <Bar label="DGA model: machine-made names caught" value={89.8} color={ICE} note="at 0.35 % false" />
          <Bar label="DGA model, ROC AUC" value={0.997} max={1} unit="" color={ICE} />
          <Bar label="IoT-23 infected devices flagged" value={2} max={5} unit=" / 5" color={WARN} note="both Mirai" />
          <Bar label="IoT-23 smart-home false alarms" sub="(Hue, Echo, Somfy lock · 28.8 h)" value={0} max={10} unit="" color={SAFE} />
          <Bar label="Lab Wi-Fi false alarms, after the fixes" sub="(20,960 flows)" value={0} max={5} unit="" color={SAFE} note="before: 5 in 4,415" />
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 09 · Watch list + DNS blocking                                        */
/* ------------------------------------------------------------------ */

export function DnsBlock() {
  const reduce = useReducedMotion();
  const [blocked, setBlocked] = useState(true);
  const [q, setQ] = useState(0);
  const site = "sbi-kyc-update-verify.xyz";

  return (
    <div className={CARD}>
      <CardHead n="09" kicker="Messages meet traffic · DNS blocking" title="Protect, not only detect." />
      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="rounded-[22px] border border-white/[0.07] bg-[#05060a] p-5">
          <svg viewBox="0 0 860 250" className="block h-auto w-full">
            {[
              { x: 20, t: "Flagged SMS", s: "on the phone", c: WARN },
              { x: 230, t: "Watch list", s: "its sites · 24 h", c: ICE },
              { x: 440, t: "Block list", s: "dangerous · 7 days", c: DANGER },
              { x: 650, t: "dnsmasq", s: "the hotspot's DNS", c: GOLD },
            ].map((b, k) => (
              <g key={b.t}>
                <rect x={b.x} y={30} width={190} height={64} rx="14" fill="#0b0d13" stroke={b.c} strokeOpacity={k === 2 && !blocked ? 0.2 : 0.6} />
                <text x={b.x + 16} y={57} fill={BONE} fontSize="14" fontWeight="600">
                  {b.t}
                </text>
                <text x={b.x + 16} y={77} fill="#9aa0ab" fontSize="10.5" style={MONO}>
                  {b.s}
                </text>
                {k < 3 && <path d={`M${b.x + 190} 62 L ${b.x + 210} 62`} stroke="#5b606b" strokeWidth="1.5" />}
              </g>
            ))}
            {/* laptop asks */}
            <rect x={20} y={160} width={190} height={64} rx="14" fill="#0b0d13" stroke={ICE} strokeOpacity="0.5" />
            <text x={36} y={187} fill={BONE} fontSize="14" fontWeight="600">
              Laptop on the Wi-Fi
            </text>
            <text x={36} y={207} fill="#9aa0ab" fontSize="10.5" style={MONO}>
              opens the link
            </text>
            <path id="sj-dnsq" d="M210 192 C 420 192, 560 192, 745 94" fill="none" stroke="#5b606b" strokeDasharray="4 5" />
            {!reduce && (
              <g key={q}>
                <circle r="5" fill={ICE}>
                  <animateMotion dur="1.1s" fill="freeze" path="M210 192 C 420 192, 560 192, 745 94" />
                </circle>
                <circle r="5" fill={blocked ? DANGER : SAFE} opacity="0">
                  <animate attributeName="opacity" from="0" to="1" begin="1.1s" dur="0.01s" fill="freeze" />
                  <animateMotion dur="1.1s" begin="1.1s" fill="freeze" path="M745 94 C 560 192, 420 192, 210 192" />
                </circle>
              </g>
            )}
            <text x={470} y={210} fill={blocked ? DANGER : SAFE} fontSize="12" style={MONO} textAnchor="middle">
              {blocked ? `${site} → NXDOMAIN` : `${site} → resolves`}
            </text>
          </svg>
          <div className="mt-3 flex flex-wrap gap-2">
            <button type="button" onClick={() => setQ((v) => v + 1)} className="rounded-full border border-white/[0.14] px-4 py-2 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-bone hover:border-white/40">
              Look it up again
            </button>
            <button
              type="button"
              onClick={() => {
                setBlocked((b) => !b);
                setQ((v) => v + 1);
              }}
              className="rounded-full border border-white/[0.14] px-4 py-2 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-sand hover:text-bone"
            >
              {blocked ? "Unblock (one tap)" : "Block again"}
            </button>
          </div>
        </div>
        <div className="space-y-3 text-[13.5px] leading-relaxed text-sand">
          <p>
            When a message is flagged, its websites go on a <span className="text-bone">watch list for 24 h</span>. If any device then looks one up, the monitor
            raises <span className="text-bone">&ldquo;Link from a scam message opened&rdquo;</span>. This catches real Indian scams whose short domains look
            genuine on their own.
          </p>
          <p>
            Sites of dangerous messages, phishing look-ups and opened scam links are refused for <span className="text-bone">7 days, for every device</span>.
            Official, popular and shared sites are never blocked.
          </p>
          <p className="text-dust">
            The app only writes a list; a small root helper run by systemd keeps valid names and makes dnsmasq answer NXDOMAIN. The set-up script undoes
            itself after 10 minutes unless confirmed, so a wrong setting cannot lock anyone out.
          </p>
          <div className="flex gap-2 pt-1">
            {[
              { t: "AT RISK", c: DANGER },
              { t: "CHECK", c: WARN },
              { t: "OK", c: SAFE },
            ].map((x) => (
              <span key={x.t} className="rounded-full px-3 py-1 font-mono-tech text-[10px] tracking-[0.16em]" style={{ color: x.c, background: `${x.c}18`, border: `1px solid ${x.c}44` }}>
                {x.t}
              </span>
            ))}
            <span className="self-center text-[12px] text-dust">each device, from its last 24 h</span>
          </div>
        </div>
      </div>
    </div>
  );
}
