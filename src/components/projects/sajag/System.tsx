"use client";

import React, { useEffect, useMemo, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { BONE, CARD, CardHead, DANGER, GOLD, ICE, ICE2, MONO, Pills, SAFE, Stat, Tag, WARN } from "./kit";

/* ------------------------------------------------------------------ */
/* 01 · Results at a glance                                             */
/* ------------------------------------------------------------------ */

export function Glance() {
  return (
    <div className={`${CARD} lux-card--gold`}>
      <CardHead n="01" kicker="Phase 1 · measured, not projected" title="A scam guard that never sends a message to the cloud.">
        <div className="flex flex-wrap gap-2">
          <Tag color={GOLD}>Arm Bharat AI-SoC 2026–27</Tag>
          <Tag>PS3 · Cybersecurity</Tag>
        </div>
      </CardHead>
      <div className="mt-10 grid gap-px overflow-hidden rounded-[20px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-2 lg:grid-cols-4">
        <Stat v="87.9 %" k="of 859 real Indian scam campaigns flagged" s="never used to build Sajag" color={GOLD} />
        <Stat v="0.950" k="F1 of the SMS model on held-out messages" s="precision 0.941 · recall 0.959" />
        <Stat v="1.2 %" k="of normal held-out messages flagged" s="18 of 1,498" />
        <Stat v="10 / 10" k="network-level CIC-IDS2017 attacks detected" s="7 within the first minute" />
        <Stat v="0" k="false alarms in 20,960 flows on the lab Wi-Fi" s="after the fixes" color={SAFE} />
        <Stat v="3.6 s" k="Llama 3.2 1B explanation on the Galaxy S25" s="18–31 s on the Pi 4" color={ICE2} />
        <Stat v="16,272" k="messages where phone and hub give the same verdict" s="Kotlin vs Python, field by field" />
        <Stat v="379" k="automated tests behind 54 numbered updates" s="66 Python files · 38 Kotlin files" />
      </div>
      <div className="mt-8 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {[
          { t: "Messages", d: "SMS and WhatsApp / RCS chats, with the real sender ID", c: "1–10 ms on the phone" },
          { t: "Links", d: "registered domain, sure signs, official list, a domain model and 392,000 phishing sites", c: "about 1 ms" },
          { t: "Files", d: "what a file really is: disguised apps, PDF scripts, macros, zips, fake sign-in pages", c: "about 20 ms" },
          { t: "Network", d: "every device on the hub's Wi-Fi: scans, floods, guessing, beacons, DGA, DNS tunnels", c: "flows, never content" },
        ].map((x) => (
          <div key={x.t} className="rounded-[18px] border border-white/[0.07] bg-white/[0.02] p-5">
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-gold">{x.t}</p>
            <p className="mt-3 text-[13.5px] leading-snug text-sand">{x.d}</p>
            <p className="mt-3 font-mono-tech text-[11px] text-blue-soft">{x.c}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 02 · The environment: the lab set-up                                  */
/* ------------------------------------------------------------------ */

type EnvMode = "detect" | "internet" | "intrusion" | "away";
type Dev = "net" | "tether" | "hub" | "s25" | "laptop" | "esp" | "cam" | "bulb" | "speaker";
type Leaf = Exclude<Dev, "hub">;

const DEVICES: Record<Dev, { name: string; role: string; facts: string[] }> = {
  net: {
    name: "Internet",
    role: "Only for the devices' own browsing and for refreshing the phishing list. Detection never needs it.",
    facts: ["dashed lines = internet", "no message, verdict or explanation goes here"],
  },
  tether: {
    name: "Second phone · USB tethering",
    role: "Gives the hub internet over its USB port. The Galaxy S25 refused USB tethering, so another phone does it and the S25 joins the hub's Wi-Fi like any device.",
    facts: ["internet for browsing only", "problem 10 of 12 solved"],
  },
  hub: {
    name: "Home Hub",
    role: "Sajag's hub is the home's Wi-Fi hotspot and DNS server, so every device's traffic passes through it. It checks messages, links and files, watches every device, blocks scam sites and explains alerts with Llama, all offline. In the lab it is a Raspberry Pi 4 Model B: 4 × Arm Cortex-A72 (Armv8.0), 4 GB, CPU only.",
    facts: ["hotspot PS3-Guardian-Lab · 10.42.0.1", "ps3-guardian: app server + Llama", "ps3-netmon: network monitor", "dnsmasq: DNS + blocking", "idle ≈ 1 % CPU · 39–74 °C, no throttling"],
  },
  s25: {
    name: "Galaxy S25 · Sajag app",
    role: "Phone Guard checks every SMS and chat on the phone, alerts at once, sends it to the hub when at home, gets the hub's network alerts, and runs Llama itself when the hub is out of reach.",
    facts: ["Sajag 3.2 · Android 8.0+ (API 26–36)", "Llama 3.2 1B · ExecuTorch Android 1.5.1", "3.6 s per explanation"],
  },
  laptop: {
    name: "Laptop",
    role: "Opens the hub's web page to check a message, link or file. Also the build machine: exports the model, builds the C++ engine (WSL2) and the Android app.",
    facts: ["web page over HTTPS", "build host, not part of detection"],
  },
  esp: {
    name: "ESP32 · lab IoT device",
    role: "A small IoT device on the lab Wi-Fi sending DHT11 and BMP180 readings every 15 s, with four harmless test modes that imitate an infected device: DGA names, a fake bank site, a DNS tunnel and a beacon.",
    facts: ["DHT11 + BMP180 · every 15 s", "4 test modes, all caught live"],
  },
  cam: {
    name: "Smart camera",
    role: "Cameras are what Mirai-style malware takes over first: an infected one sweeps the network on Telnet and calls home to its controller. Sajag's sweep rule calls a Telnet sweep dangerous, and the device's own normal is learned after 2 h.",
    facts: ["≥ 15 machines on one port in 60 s → sweep", "Telnet sweep → dangerous (Mirai)", "home example; the lab used the ESP32 + IoT-23"],
  },
  bulb: {
    name: "Smart lamp",
    role: "A Philips Hue lamp is one of the three real smart-home devices in the IoT-23 captures replayed on the hub: 28.8 hours with no false alarm.",
    facts: ["IoT-23 replay · 0 false alarms", "small device → its own normal is learned"],
  },
  speaker: {
    name: "Smart speaker",
    role: "An Amazon Echo is another of the IoT-23 smart-home devices replayed on the hub, alongside a Somfy door lock: no false alarm.",
    facts: ["IoT-23 replay · 0 false alarms", "2 of 5 infected IoT-23 devices flagged (both Mirai)"],
  },
};

const HUB = { x: 470, y: 230 };
const POS: Record<Leaf, { x: number; y: number }> = {
  net: { x: 80, y: 230 },
  tether: { x: 240, y: 230 },
  bulb: { x: 330, y: 95 },
  s25: { x: 810, y: 70 },
  laptop: { x: 910, y: 180 },
  speaker: { x: 910, y: 300 },
  esp: { x: 800, y: 395 },
  cam: { x: 640, y: 395 },
};
const LABEL: Record<Leaf, [string, string]> = {
  net: ["Internet", "browsing · list updates"],
  tether: ["Tethering phone", "USB → hub"],
  bulb: ["Smart lamp", "IoT"],
  s25: ["Galaxy S25", "Sajag 3.2"],
  laptop: ["Laptop", "hub web page"],
  speaker: ["Smart speaker", "IoT"],
  esp: ["ESP32", "lab IoT device"],
  cam: ["Smart camera", "IoT"],
};
const WIFI: Leaf[] = ["bulb", "s25", "laptop", "speaker", "esp", "cam"];

function Flow({ d, on, color, dashed, reduce, dur = 2.2, back }: { d: string; on: boolean; color: string; dashed?: boolean; reduce: boolean | null; dur?: number; back?: boolean }) {
  return (
    <g>
      <path d={d} fill="none" stroke={color} strokeOpacity={on ? 0.7 : 0.12} strokeWidth={dashed ? 1.6 : 2} strokeDasharray={dashed ? "6 7" : undefined} style={{ transition: "stroke-opacity .5s, stroke .5s" }} />
      {on && !reduce && (
        <>
          <circle r="3.6" fill={color}>
            <animateMotion dur={`${dur}s`} repeatCount="indefinite" path={d} keyPoints={back ? "1;0" : "0;1"} keyTimes="0;1" calcMode="linear" />
          </circle>
          <circle r="2.6" fill={color} opacity="0.6">
            <animateMotion dur={`${dur}s`} begin={`${dur / 2}s`} repeatCount="indefinite" path={d} keyPoints={back ? "0;1" : "1;0"} keyTimes="0;1" calcMode="linear" />
          </circle>
        </>
      )}
    </g>
  );
}

function DevIcon({ k }: { k: Leaf }) {
  const s = { fill: "none", stroke: "currentColor", strokeWidth: 1.6, strokeLinecap: "round" as const, strokeLinejoin: "round" as const };
  switch (k) {
    case "net":
      return <path {...s} d="M-20 8a11 11 0 0 1 4-21 15 15 0 0 1 28 2 10 10 0 0 1 9 19z" />;
    case "tether":
    case "s25":
      return (
        <g {...s}>
          <rect x="-10" y="-17" width="20" height="34" rx="4" />
          <path d="M-4 12h8" />
        </g>
      );
    case "laptop":
      return (
        <g {...s}>
          <rect x="-15" y="-12" width="30" height="20" rx="2" />
          <path d="M-20 11h40" />
        </g>
      );
    case "esp":
      return (
        <g {...s}>
          <rect x="-12" y="-12" width="24" height="24" rx="2" />
          <path d="M-6-18v6M0-18v6M6-18v6M-6 12v6M0 12v6M6 12v6M-18-5h6M-18 5h6M12-5h6M12 5h6" />
        </g>
      );
    case "cam":
      return (
        <g {...s}>
          <rect x="-16" y="-9" width="24" height="16" rx="4" />
          <circle cx="-5" cy="-1" r="4.5" />
          <path d="M8-4l9-5v14l-9-5M-4 7v8M-10 15h12" />
        </g>
      );
    case "bulb":
      return (
        <g {...s}>
          <path d="M-8 4a11 11 0 1 1 16 0c-2 2-3 4-3 7h-10c0-3-1-5-3-7z" />
          <path d="M-5 15h10M-3 19h6" />
        </g>
      );
    case "speaker":
      return (
        <g {...s}>
          <rect x="-10" y="-17" width="20" height="34" rx="9" />
          <circle cx="0" cy="5" r="5" />
          <path d="M-5-10h10" />
        </g>
      );
    default:
      return null;
  }
}

/** The Home Hub: a small router-like box with three antennas and status lights. */
function HubDevice({ sel, alarm, dim, reduce }: { sel: boolean; alarm: boolean; dim: boolean; reduce: boolean | null }) {
  const { x, y } = HUB;
  const stroke = alarm ? DANGER : sel ? GOLD : "#6a5a3a";
  return (
    <g opacity={dim ? 0.3 : 1} style={{ transition: "opacity .4s" }}>
      {[-50, 0, 50].map((dx, i) => (
        <g key={dx}>
          <rect x={x + dx - 3} y={y - 92} width="6" height="44" rx="3" fill="#1b1d22" stroke="#3a3d45" transform={`rotate(${(i - 1) * 9} ${x + dx} ${y - 48})`} />
        </g>
      ))}
      <rect x={x - 100} y={y - 54} width="200" height="118" rx="20" fill="#0f1116" stroke={stroke} strokeWidth={sel || alarm ? 2 : 1.4} style={{ transition: "stroke .3s" }} />
      <rect x={x - 100} y={y - 54} width="200" height="118" rx="20" fill="url(#sj-hub-sheen)" />
      <text x={x} y={y - 12} textAnchor="middle" fill={BONE} fontSize="19" fontWeight="700" letterSpacing="1.5">
        HOME HUB
      </text>
      <text x={x} y={y + 10} textAnchor="middle" fill={GOLD} fontSize="10" style={MONO}>
        Sajag · Arm Cortex-A72
      </text>
      <text x={x} y={y + 27} textAnchor="middle" fill="#8a8f99" fontSize="9.5" style={MONO}>
        Wi-Fi · DNS · checkers · Llama
      </text>
      {Array.from({ length: 5 }, (_, i) => (
        <circle key={i} cx={x - 40 + i * 20} cy={y + 46} r="3.2" fill={alarm && i === 4 ? DANGER : i === 2 ? GOLD : SAFE} opacity="0.9">
          {!reduce && <animate attributeName="opacity" values="0.9;0.25;0.9" dur={`${0.9 + i * 0.37}s`} repeatCount="indefinite" />}
        </circle>
      ))}
    </g>
  );
}

export function Environment() {
  const reduce = useReducedMotion();
  const [mode, setMode] = useState<EnvMode>("detect");
  const [sel, setSel] = useState<Dev>("hub");
  const wifiOn = mode !== "away";
  const internet = mode === "internet";
  const intrusion = mode === "intrusion";

  const lit = (k: Leaf) => (mode === "away" ? k === "s25" : k === "net" || k === "tether" ? internet : true);
  const edge = (k: Leaf) => {
    const p = POS[k];
    const dx = p.x - HUB.x;
    const dy = p.y - HUB.y;
    const len = Math.hypot(dx, dy);
    const ex = p.x - (dx / len) * 34;
    const ey = p.y - (dy / len) * 34;
    const cx = HUB.x + dx * 0.55;
    const cy = HUB.y + dy * 0.15;
    return `M${HUB.x} ${HUB.y} Q ${Math.round(cx)} ${Math.round(cy)}, ${Math.round(ex)} ${Math.round(ey)}`;
  };
  const camToHub = `M${POS.cam.x} ${POS.cam.y} L ${HUB.x + 40} ${HUB.y + 64}`;
  const hubToPhone = edge("s25");

  const pick = (m: EnvMode) => {
    setMode(m);
    if (m === "intrusion") setSel("cam");
    if (m === "away") setSel("s25");
  };

  return (
    <div className={CARD}>
      <CardHead n="02" kicker="The environment · a home on Sajag" title="The Home Hub is the home's Wi-Fi. Everything else joins it.">
        <Pills
          id="sj-env"
          value={mode}
          onChange={pick}
          items={[
            { k: "detect", label: "Detection path" },
            { k: "internet", label: "+ Internet" },
            { k: "intrusion", label: "Intrusion" },
            { k: "away", label: "Phone away" },
          ]}
        />
      </CardHead>

      <div className="mt-8 grid gap-6 lg:grid-cols-[1fr_340px]">
        <div className="relative overflow-hidden rounded-[22px] border border-white/[0.07] bg-[#05060a]">
          <svg viewBox="0 0 1000 460" className="block h-auto w-full" role="img" aria-label="A home on Sajag: internet, tethering phone, the Home Hub, a phone, a laptop and IoT devices">
            <defs>
              <radialGradient id="sj-hub-glow" cx="50%" cy="50%" r="50%">
                <stop offset="0%" stopColor={intrusion ? DANGER : GOLD} stopOpacity="0.2" />
                <stop offset="100%" stopColor={intrusion ? DANGER : GOLD} stopOpacity="0" />
              </radialGradient>
              <linearGradient id="sj-hub-sheen" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#ffffff" stopOpacity="0.06" />
                <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
              </linearGradient>
              <pattern id="sj-grid" width="40" height="40" patternUnits="userSpaceOnUse">
                <path d="M40 0H0V40" fill="none" stroke="#ffffff" strokeOpacity="0.035" />
              </pattern>
            </defs>
            <rect width="1000" height="460" fill="url(#sj-grid)" />

            {/* home boundary */}
            <rect x="170" y="14" width="816" height="432" rx="26" fill="none" stroke={ICE} strokeOpacity="0.18" strokeDasharray="3 6" />
            <text x="190" y="38" fill={ICE} fillOpacity="0.55" fontSize="11" letterSpacing="3" style={MONO}>
              THE HOME · ARROWS NEVER LEAVE IT
            </text>

            {/* wifi rings */}
            {wifiOn &&
              !reduce &&
              [0, 1, 2].map((i) => (
                <circle key={i} cx={HUB.x} cy={HUB.y} r="110" fill="none" stroke={intrusion ? DANGER : ICE} strokeOpacity="0.4">
                  <animate attributeName="r" from="110" to="330" dur="3.6s" begin={`${i * 1.2}s`} repeatCount="indefinite" />
                  <animate attributeName="stroke-opacity" from="0.3" to="0" dur="3.6s" begin={`${i * 1.2}s`} repeatCount="indefinite" />
                </circle>
              ))}
            <circle cx={HUB.x} cy={HUB.y} r="190" fill="url(#sj-hub-glow)" opacity={wifiOn ? 1 : 0.2} />

            {/* links */}
            <Flow d={`M${POS.net.x + 32} ${POS.net.y} L ${POS.tether.x - 26} ${POS.tether.y}`} on={internet} color="#9aa0ab" dashed reduce={reduce} />
            <Flow d={`M${POS.tether.x + 26} ${POS.tether.y} L ${HUB.x - 100} ${HUB.y}`} on={internet} color="#9aa0ab" dashed reduce={reduce} dur={1.8} />
            {WIFI.map((k, i) => (
              <Flow key={k} d={edge(k)} on={wifiOn && !(intrusion && (k === "cam" || k === "s25"))} color={ICE} reduce={reduce} dur={2 + (i % 3) * 0.4} back={i % 2 === 1} />
            ))}
            <text x={POS.tether.x + 60} y={HUB.y - 10} fill="#9aa0ab" fontSize="10" style={MONO} opacity={internet ? 0.8 : 0.25}>
              USB
            </text>

            {/* intrusion: the camera sweeps the network, the hub catches it and tells the phone */}
            {intrusion && (
              <g>
                {(["laptop", "speaker", "esp", "bulb"] as Leaf[]).map((k, i) => (
                  <path key={k} d={`M${POS.cam.x} ${POS.cam.y} Q ${HUB.x + 120} ${HUB.y + 60}, ${POS[k].x} ${POS[k].y}`} fill="none" stroke={DANGER} strokeOpacity="0.3" strokeDasharray="3 6">
                    {!reduce && <animate attributeName="stroke-dashoffset" from="0" to="-36" dur={`${1 + i * 0.2}s`} repeatCount="indefinite" />}
                  </path>
                ))}
                <path d={camToHub} fill="none" stroke={DANGER} strokeWidth="2.2" strokeOpacity="0.8" />
                {!reduce &&
                  [0, 0.25, 0.5, 0.75].map((b) => (
                    <circle key={b} r="3.6" fill={DANGER}>
                      <animateMotion dur="1s" begin={`${b}s`} repeatCount="indefinite" path={camToHub} />
                    </circle>
                  ))}
                <path d={hubToPhone} fill="none" stroke={GOLD} strokeWidth="2.2" strokeOpacity="0.85" />
                {!reduce && (
                  <circle r="4.5" fill={GOLD}>
                    <animateMotion dur="1.6s" repeatCount="indefinite" path={hubToPhone} />
                  </circle>
                )}
                <circle cx={POS.cam.x} cy={POS.cam.y} r="34" fill="none" stroke={DANGER} strokeWidth="2">
                  {!reduce && <animate attributeName="r" values="34;46;34" dur="1.4s" repeatCount="indefinite" />}
                  {!reduce && <animate attributeName="stroke-opacity" values="0.9;0;0.9" dur="1.4s" repeatCount="indefinite" />}
                </circle>
                <g>
                  <rect x={POS.cam.x - 262} y={POS.cam.y - 48} width="150" height="40" rx="10" fill="#341614" stroke={DANGER} strokeOpacity="0.6" />
                  <text x={POS.cam.x - 187} y={POS.cam.y - 32} textAnchor="middle" fill="#ffb3ad" fontSize="10" style={MONO}>
                    SWEEP · TELNET :23
                  </text>
                  <text x={POS.cam.x - 187} y={POS.cam.y - 17} textAnchor="middle" fill="#F5F2EC" fontSize="10.5">
                    15+ machines in 60 s
                  </text>
                </g>
                <g>
                  <rect x={POS.s25.x - 250} y={POS.s25.y - 26} width="170" height="44" rx="10" fill="#151208" stroke={GOLD} strokeOpacity="0.6" />
                  <text x={POS.s25.x - 165} y={POS.s25.y - 8} textAnchor="middle" fill={GOLD} fontSize="10" style={MONO}>
                    ALERT ON THE PHONE
                  </text>
                  <text x={POS.s25.x - 165} y={POS.s25.y + 8} textAnchor="middle" fill="#F5F2EC" fontSize="10.5">
                    Smart camera · AT RISK
                  </text>
                </g>
              </g>
            )}

            {/* the hub */}
            <g onClick={() => setSel("hub")} style={{ cursor: "pointer" }}>
              <HubDevice sel={sel === "hub"} alarm={intrusion} dim={mode === "away"} reduce={reduce} />
            </g>

            {(Object.keys(POS) as Leaf[]).map((k) => {
              const on = lit(k);
              const p = POS[k];
              const bad = intrusion && k === "cam";
              const ring = bad ? DANGER : sel === k ? GOLD : k === "net" || k === "tether" ? "#5b606b" : ICE;
              return (
                <g key={k} onClick={() => setSel(k)} style={{ cursor: "pointer", transition: "opacity .4s" }} opacity={on ? 1 : 0.3}>
                  <circle cx={p.x} cy={p.y} r="30" fill={bad ? "#1d0c0b" : "#0b0d12"} stroke={ring} strokeOpacity={sel === k || bad ? 1 : 0.6} strokeWidth={sel === k || bad ? 2 : 1.3} />
                  <g transform={`translate(${p.x} ${p.y})`} color={bad ? DANGER : k === "s25" && (mode === "away" || intrusion) ? GOLD : BONE}>
                    <DevIcon k={k} />
                  </g>
                  <text x={p.x} y={p.y + 48} textAnchor="middle" fill={BONE} fontSize="12" fontWeight="600">
                    {LABEL[k][0]}
                  </text>
                  <text x={p.x} y={p.y + 62} textAnchor="middle" fill="#8a8f99" fontSize="9.5" style={MONO}>
                    {LABEL[k][1]}
                  </text>
                </g>
              );
            })}

            {mode === "away" && (
              <g>
                <rect x={POS.s25.x - 310} y={POS.s25.y - 28} width="250" height="52" rx="12" fill="#151208" stroke={GOLD} strokeOpacity="0.5" />
                <text x={POS.s25.x - 185} y={POS.s25.y - 8} textAnchor="middle" fill={GOLD} fontSize="10.5" style={MONO}>
                  PHONE ALONE · STILL PROTECTED
                </text>
                <text x={POS.s25.x - 185} y={POS.s25.y + 10} textAnchor="middle" fill={BONE} fontSize="10.5">
                  Phone Guard + Llama on the phone, 3.6 s
                </text>
              </g>
            )}
          </svg>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={sel}
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.25 }}
            className="rounded-[22px] border border-white/[0.07] bg-white/[0.02] p-6"
          >
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-gold">Selected</p>
            <p className="font-display mt-3 text-[22px] leading-tight text-bone">{DEVICES[sel].name}</p>
            <p className="mt-3 text-[14px] leading-relaxed text-sand">{DEVICES[sel].role}</p>
            <ul className="mt-4 space-y-2">
              {DEVICES[sel].facts.map((f) => (
                <li key={f} className="flex gap-2.5 font-mono-tech text-[11.5px] text-blue-soft">
                  <span className="text-gold">›</span>
                  {f}
                </li>
              ))}
            </ul>
            <p className="mt-5 text-[12px] text-dust">Click any device in the picture.</p>
          </motion.div>
        </AnimatePresence>
      </div>
      <p className="mt-6 max-w-3xl text-[13.5px] leading-relaxed text-dust">
        Solid lines (the hub&apos;s Wi-Fi) are all that detection needs; the dashed internet is only for browsing and refreshing the phishing list. In{" "}
        <span className="text-sand">Intrusion</span>, an infected camera sweeps the home on Telnet the way Mirai does: the hub sees it in the flows, marks the
        camera AT RISK and alerts the phone. The lamp, speaker and camera stand for a typical home; the lab tested with the ESP32&apos;s modes and replayed IoT-23
        captures.
      </p>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 03 · Architecture block diagram                                       */
/* ------------------------------------------------------------------ */

type Path = "sms" | "link" | "file" | "net";
type NodeId =
  | "pin" | "guard" | "palert" | "pllama" | "wait"
  | "app" | "web" | "wifi" | "msg" | "link" | "file" | "cap" | "watch" | "mon" | "finding" | "advisor" | "llama" | "dns" | "log";

type N = { x: number; y: number; w: number; h: number; t: string; s: string; side: "phone" | "hub"; info: string; where: string };

const NODES: Record<NodeId, N> = {
  pin: { x: 30, y: 60, w: 250, h: 64, t: "SMS + chats", s: "sender ID · WhatsApp · RCS · shares", side: "phone", info: "Every SMS arrives with its real registered header (JD-HDFCBK-S); WhatsApp and RCS chats are read from their notifications, only from senders shown as a number. Texts and files can also be shared to Sajag.", where: "phone-app/ SmsReceiver.kt · ChatListener.kt · ShareActivity.kt" },
  guard: { x: 30, y: 168, w: 250, h: 64, t: "Phone Guard", s: "rules · model · sender · 2–11 ms", side: "phone", info: "The hub's own rules, weights and thresholds exported to the phone (3.4 MB) and run by a Kotlin port: same verdict as the hub on all 16,272 test messages.", where: "phone-app/ PhoneGuard.kt · guard/" },
  palert: { x: 30, y: 276, w: 250, h: 64, t: "Alert at once", s: "verdict · sender · steps", side: "phone", info: "A notification that names the sender, the start of the message and the time, with 'What to do' and 'Call 1930' buttons. Nothing of it shows on a locked screen.", where: "phone-app/ Notifier.kt · AlertActivity.kt" },
  pllama: { x: 30, y: 384, w: 250, h: 64, t: "Llama 3.2 1B on the phone", s: "ExecuTorch Android · 3.6 s", side: "phone", info: "The hub's own 1.0 GB .pte, copied once over the pinned HTTPS link and SHA-256 checked, run on the phone's Arm CPU with XNNPACK. Same prompt, same grounding checker. Leaves memory after 3 idle minutes.", where: "phone-app/ PhoneLlama.kt · PhoneExplainWorker.kt" },
  wait: { x: 30, y: 492, w: 250, h: 64, t: "Waiting list · History", s: "500 waiting · newest 60 kept", side: "phone", info: "Messages checked away from home wait here and go to the hub as soon as it can be reached.", where: "phone-app/ FlushWorker.kt · History.kt" },

  app: { x: 360, y: 60, w: 300, h: 64, t: "App server · FastAPI", s: "HTTPS 8443 · pinned cert · token", side: "hub", info: "Endpoints /sms, /check, /url, /file, /explain/{id}, /alerts, /devices, /blocked, /iot, /health. Ten wrong tokens in a minute block an address for a minute.", where: "home-hub/app/" },
  web: { x: 680, y: 60, w: 170, h: 64, t: "Web page", s: "message, link, file", side: "hub", info: "Any laptop on the hub's Wi-Fi can paste a message or a link, or drop a file.", where: "home-hub/app/static" },
  wifi: { x: 870, y: 60, w: 200, h: 64, t: "Devices on the Wi-Fi", s: "laptops · phones · IoT", side: "hub", info: "The hub is the hotspot, so every device's traffic passes through it.", where: "NetworkManager hotspot · dnsmasq" },
  msg: { x: 360, y: 168, w: 140, h: 64, t: "Message checker", s: "rules · n-grams", side: "hub", info: "India red-flag rules, a character 2–5-gram logistic regression, sender-ID odds and link odds, sender rules cap and brand, then a scam type. About 30 ms on the Pi.", where: "home-hub/detectors/sms/" },
  link: { x: 515, y: 168, w: 145, h: 64, t: "Link checker", s: "+ phishing list", side: "hub", info: "Registered domain, sure signs, official list (157 domains of 33 brands), a domain-only model with odds multipliers, and a 19 MB SQLite phishing list. About 1 ms per link.", where: "home-hub/detectors/url/" },
  file: { x: 680, y: 168, w: 170, h: 64, t: "File checker", s: "bytes · scripts · macros", side: "hub", info: "What a file really is, APK permissions, PDF scripts, Office macros, zips, saved web pages. In memory only, never stored or opened. About 20 ms.", where: "home-hub/detectors/files/" },
  cap: { x: 870, y: 168, w: 200, h: 64, t: "Traffic capture", s: "NFStream flows", side: "hub", info: "Packets become flows: addresses, ports, bytes, packets, duration, server name. Content is never read.", where: "service ps3-netmon" },
  watch: { x: 605, y: 276, w: 150, h: 64, t: "Watch list", s: "flagged sites · 24 h", side: "hub", info: "When a message is flagged, its websites are watched for 24 h. A device that looks one up raises 'Link from a scam message opened'.", where: "home-hub/detectors/net/" },
  mon: { x: 870, y: 276, w: 200, h: 64, t: "Network monitor", s: "rules · DNS · DGA · beacons", side: "hub", info: "Sliding-window rules per device, DNS checks, a DGA model, beacons and each small device's own normal. One report per 10 minutes per problem.", where: "home-hub/detectors/net/" },
  finding: { x: 360, y: 384, w: 710, h: 56, t: "Finding", s: "verdict (safe · suspicious ≥ 0.5 · dangerous ≥ 0.8) · score 0–1 · scam type · reasons", side: "hub", info: "Every checker writes the same finding with the same thresholds, so the advisor never needs to know which checker made it.", where: "home-hub/detectors/common" },
  advisor: { x: 360, y: 476, w: 220, h: 64, t: "Advisor", s: "playbook steps, at once", side: "hub", info: "25 playbooks (11 message, 3 file, 11 network) written from official Indian advice. The steps people see come from here, word for word.", where: "home-hub/advisor/playbooks/" },
  llama: { x: 600, y: 476, w: 250, h: 64, t: "Llama 3.2 1B · own C++ engine", s: "INT4 · ExecuTorch · grounding", side: "hub", info: "Explains in two sentences from checked evidence only, 18–31 s on the Cortex-A72. A grounding checker drops any sentence it cannot back.", where: "home-hub/llama-engine/ · advisor/validator.py" },
  dns: { x: 870, y: 476, w: 200, h: 64, t: "DNS block list", s: "7 days · dnsmasq NXDOMAIN", side: "hub", info: "Sites of dangerous messages, phishing look-ups and opened scam links are refused for every device for 7 days. One tap to undo.", where: "home-hub/app/dns_block" },
  log: { x: 360, y: 576, w: 710, h: 44, t: "Message log", s: "study phones only · digits masked → labels → next model", side: "hub", info: "With consent, flagged messages are labelled and train the next model, which must pass a rule fixed in advance before it replaces the current one.", where: "home-hub/detectors/sms/train_v2.py" },
};

type E = { a: NodeId; b: NodeId; p: Path[]; kind?: "v" | "h" | "back" | "elbow"; label?: string };
const EDGES: E[] = [
  { a: "pin", b: "guard", p: ["sms"] },
  { a: "guard", b: "palert", p: ["sms"] },
  { a: "palert", b: "pllama", p: ["sms"] },
  { a: "pllama", b: "wait", p: ["sms"] },
  { a: "guard", b: "app", p: ["sms", "link", "file"], kind: "h", label: "at home" },
  { a: "app", b: "msg", p: ["sms"] },
  { a: "app", b: "link", p: ["link"] },
  { a: "web", b: "link", p: ["link"] },
  { a: "app", b: "file", p: ["file"] },
  { a: "web", b: "file", p: ["file"] },
  { a: "msg", b: "link", p: ["sms"], kind: "h" },
  { a: "wifi", b: "cap", p: ["net"] },
  { a: "cap", b: "mon", p: ["net"] },
  { a: "msg", b: "finding", p: ["sms"] },
  { a: "link", b: "finding", p: ["link"] },
  { a: "file", b: "finding", p: ["file"] },
  { a: "msg", b: "watch", p: ["sms"], kind: "elbow" },
  { a: "watch", b: "mon", p: ["sms", "net"], kind: "h" },
  { a: "mon", b: "finding", p: ["net"] },
  { a: "finding", b: "advisor", p: ["sms", "link", "file", "net"] },
  { a: "advisor", b: "llama", p: ["sms", "link", "file", "net"], kind: "h" },
  { a: "finding", b: "dns", p: ["sms", "link", "net"] },
  { a: "llama", b: "palert", p: ["sms"], kind: "back" },
];

function edgePath(e: E): string {
  const A = NODES[e.a];
  const B = NODES[e.b];
  if (e.kind === "h") {
    const x1 = A.x + A.w;
    const y1 = A.y + A.h / 2;
    const x2 = B.x;
    const y2 = B.y + B.h / 2;
    const mx = (x1 + x2) / 2;
    return `M${x1} ${y1} C ${mx} ${y1}, ${mx} ${y2}, ${x2} ${y2}`;
  }
  if (e.kind === "elbow") {
    const x1 = A.x + A.w - 30;
    const y2 = B.y + B.h / 2;
    return `M${x1} ${A.y + A.h} L ${x1} ${y2} L ${B.x} ${y2}`;
  }
  if (e.kind === "back") {
    // from the bottom of Llama, under the finding row, back to the phone alert
    const x1 = A.x + 40;
    const y1 = A.y + A.h;
    const x2 = B.x + B.w;
    const y2 = B.y + B.h / 2 + 10;
    return `M${x1} ${y1} L ${x1} ${y1 + 18} L 330 ${y1 + 18} L 330 ${y2} L ${x2} ${y2}`;
  }
  // vertical, bottom of A to top of B, aligned to whichever centre fits
  const ax = A.x + A.w / 2;
  const bx = B.w > 400 ? Math.max(B.x + 30, Math.min(B.x + B.w - 30, ax)) : B.x + B.w / 2;
  const x1 = B.w > 400 ? bx : ax;
  const y1 = A.y + A.h;
  const y2 = B.y;
  const my = (y1 + y2) / 2;
  return `M${x1} ${y1} C ${x1} ${my}, ${bx} ${my}, ${bx} ${y2}`;
}

const PATH_INFO: Record<Path, string> = {
  sms: "An SMS: checked on the phone first, again on the hub with the phishing list; its sites go on the watch list and, if dangerous, the DNS block list; Llama's explanation returns to the same alert.",
  link: "A link pasted or shared: the link checker decides, a dangerous site is blocked for the whole home.",
  file: "A file shared from WhatsApp or dropped on the page: checked in memory, never stored; its links go to the link checker.",
  net: "A device's traffic: flows, never content; rules, DNS checks, the DGA model, beacons and each device's normal.",
};

export function Architecture() {
  const reduce = useReducedMotion();
  const [path, setPath] = useState<Path>("sms");
  const [sel, setSel] = useState<NodeId>("finding");
  const activeNodes = useMemo(() => {
    const s = new Set<NodeId>();
    EDGES.filter((e) => e.p.includes(path)).forEach((e) => {
      s.add(e.a);
      s.add(e.b);
    });
    return s;
  }, [path]);

  return (
    <div className={CARD}>
      <CardHead n="03" kicker="System architecture · block diagram" title="Small checkers decide. Llama only explains.">
        <Pills
          id="sj-arch"
          value={path}
          onChange={setPath}
          items={[
            { k: "sms", label: "SMS" },
            { k: "link", label: "Link" },
            { k: "file", label: "File" },
            { k: "net", label: "Network" },
          ]}
        />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14px] leading-relaxed text-sand">{PATH_INFO[path]}</p>

      <div className="mt-7 overflow-x-auto rounded-[22px] border border-white/[0.07] bg-[#05060a]">
        <svg viewBox="0 0 1100 650" className="block h-auto w-full min-w-[820px]" role="img" aria-label="Sajag block diagram: phone on the left, Home Hub on the right">
          <rect x="14" y="16" width="282" height="560" rx="20" fill="none" stroke={GOLD} strokeOpacity="0.28" strokeDasharray="3 6" />
          <text x="30" y="42" fill={GOLD} fontSize="11" letterSpacing="2.5" style={MONO}>
            SAJAG ON THE PHONE
          </text>
          <rect x="344" y="16" width="742" height="620" rx="20" fill="none" stroke={ICE} strokeOpacity="0.22" strokeDasharray="3 6" />
          <text x="360" y="42" fill={ICE} fontSize="11" letterSpacing="2.5" style={MONO}>
            HOME HUB · RASPBERRY PI 4 · CORTEX-A72 · NO CLOUD
          </text>

          {EDGES.map((e, i) => {
            const on = e.p.includes(path);
            const d = edgePath(e);
            const col = e.kind === "back" ? GOLD : ICE;
            return (
              <g key={i}>
                <path d={d} fill="none" stroke={col} strokeOpacity={on ? 0.75 : 0.1} strokeWidth={on ? 1.9 : 1.2} strokeDasharray={e.kind === "back" ? "5 5" : undefined} markerEnd="none" style={{ transition: "stroke-opacity .4s" }} />
                {on && !reduce && (
                  <circle r="3.4" fill={col}>
                    <animateMotion dur={e.kind === "back" ? "3.4s" : "1.8s"} begin={`${(i % 5) * 0.25}s`} repeatCount="indefinite" path={d} />
                  </circle>
                )}
                {e.label && on && (
                  <text
                    x={(NODES[e.a].x + NODES[e.a].w + NODES[e.b].x) / 2}
                    y={(NODES[e.a].y + NODES[e.b].y) / 2 + NODES[e.a].h / 2 - 6}
                    textAnchor="middle"
                    fill={GOLD}
                    fontSize="9.5"
                    style={MONO}
                  >
                    {e.label}
                  </text>
                )}
              </g>
            );
          })}

          {(Object.keys(NODES) as NodeId[]).map((k) => {
            const n = NODES[k];
            const on = activeNodes.has(k);
            const isSel = sel === k;
            const accent = n.side === "phone" ? GOLD : k === "llama" ? ICE2 : k === "dns" ? DANGER : ICE;
            return (
              <g
                key={k}
                onClick={() => setSel(k)}
                onMouseEnter={() => setSel(k)}
                style={{ cursor: "pointer", transition: "opacity .35s" }}
                opacity={on ? 1 : 0.38}
              >
                <rect x={n.x} y={n.y} width={n.w} height={n.h} rx="12" fill={isSel ? "#141824" : "#0b0d13"} stroke={accent} strokeOpacity={isSel ? 1 : on ? 0.55 : 0.25} strokeWidth={isSel ? 1.8 : 1.1} />
                <rect x={n.x} y={n.y + 12} width="3" height={n.h - 24} rx="1.5" fill={accent} opacity={on ? 0.9 : 0.3} />
                <text x={n.x + 16} y={n.y + (n.h > 50 ? 26 : 20)} fill={BONE} fontSize="13" fontWeight="600">
                  {n.t}
                </text>
                <text x={n.x + 16} y={n.y + (n.h > 50 ? 45 : 36)} fill="#9aa0ab" fontSize="10" style={MONO}>
                  {n.s}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <AnimatePresence mode="wait">
        <motion.div
          key={sel}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          className="mt-5 grid gap-4 rounded-[20px] border border-white/[0.07] bg-white/[0.02] p-6 md:grid-cols-[220px_1fr]"
        >
          <div>
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.24em] text-gold">{NODES[sel].side === "phone" ? "Phone" : "Home Hub"}</p>
            <p className="font-display mt-2 text-[20px] leading-tight text-bone">{NODES[sel].t}</p>
          </div>
          <div>
            <p className="text-[14px] leading-relaxed text-sand">{NODES[sel].info}</p>
            <p className="mt-3 font-mono-tech text-[11px] text-blue-soft">{NODES[sel].where}</p>
          </div>
        </motion.div>
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* 04 · One message, from arrival to explanation                         */
/* ------------------------------------------------------------------ */

type Lane = 0 | 1 | 2; // phone, wifi, hub
type Step = { lane: Lane; t: string; title: string; text: string; color?: string };

const HOME: Step[] = [
  { lane: 0, t: "0 ms", title: "An SMS arrives", text: "over the mobile network, with its real sender ID." },
  { lane: 0, t: "≈ 1–10 ms", title: "Phone Guard decides", text: "verdict, scam type and steps; an alert at once naming the sender and the start of the message.", color: WARN },
  { lane: 1, t: "at home", title: "Sent to the hub", text: "text, real sender ID and the pairing token, over HTTPS with a pinned certificate." },
  { lane: 2, t: "≈ 30 ms", title: "The hub checks again", text: "with its 392,000-site phishing list; a dangerous message's websites are blocked on the hub's Wi-Fi.", color: DANGER },
  { lane: 0, t: "+ 30 ms", title: "Same alert, hub's verdict", text: "the notification updates in place." },
  { lane: 2, t: "18–31 s", title: "Llama writes two sentences", text: "on the Cortex-A72, from checked evidence only, then the grounding checker.", color: ICE2 },
  { lane: 0, t: "+ 18–31 s", title: "Explanation replaces the advice", text: "in the same alert, marked 'Explained by Llama 3.2 on your Home Hub'.", color: SAFE },
];
const AWAY: Step[] = [
  { lane: 0, t: "0 ms", title: "An SMS arrives", text: "away from home, no hub in reach." },
  { lane: 0, t: "2–11 ms", title: "Phone Guard decides", text: "same rules and weights as the hub; an alert at once.", color: WARN },
  { lane: 0, t: "queued", title: "Waits for the hub", text: "up to 500 messages, sent as soon as the hub can be reached." },
  { lane: 0, t: "3.6 s", title: "Llama on the phone", text: "ExecuTorch on the S25's Arm CPU: 678-token prompt in 2.0–2.6 s, 54 tokens in 1.2–1.5 s (5.2 s if the model loads first).", color: ICE2 },
  { lane: 0, t: "+ 3.6 s", title: "Explanation in the alert", text: "'Explained on this phone by Llama 3.2.'", color: SAFE },
];

export function Journey() {
  const reduce = useReducedMotion();
  const [where, setWhere] = useState<"home" | "away">("home");
  const steps = where === "home" ? HOME : AWAY;
  const [i, setI] = useState(0);
  const [play, setPlay] = useState(true);

  useEffect(() => {
    if (!play || reduce) return;
    const id = setTimeout(() => setI((v) => (v + 1) % (steps.length + 1)), i === steps.length ? 2600 : 1700);
    return () => clearTimeout(id);
  }, [i, play, steps.length, reduce]);

  const shown = reduce ? steps.length : i;
  const LANES = ["Phone · Sajag", "Wi-Fi", "Home Hub · Pi 4"];

  return (
    <div className={CARD}>
      <CardHead n="04" kicker="One message, from arrival to explanation" title="Answer at once. Explain after.">
        <div className="flex items-center gap-3">
          <Pills
            id="sj-jr"
            value={where}
            onChange={(k) => {
              setWhere(k);
              setI(0);
            }}
            items={[
              { k: "home", label: "At home" },
              { k: "away", label: "Away" },
            ]}
          />
          <button type="button" onClick={() => setPlay((p) => !p)} className="glass-pill h-10 rounded-full px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] text-sand hover:text-bone">
            {play ? "Pause" : "Play"}
          </button>
        </div>
      </CardHead>

      <div className="mt-8 overflow-x-auto">
        <div className="min-w-[720px]">
          <div className="grid grid-cols-[90px_1fr_1fr_1fr] gap-3 border-b border-white/[0.07] pb-3">
            <span />
            {LANES.map((l, k) => (
              <p key={l} className="font-mono-tech text-[10px] uppercase tracking-[0.24em]" style={{ color: k === 0 ? GOLD : k === 1 ? "#9aa0ab" : ICE }}>
                {l}
              </p>
            ))}
          </div>
          <div className="relative">
            {steps.map((s, k) => {
              const vis = k < shown;
              return (
                <div key={`${where}-${k}`} className="grid grid-cols-[90px_1fr_1fr_1fr] items-center gap-3 border-b border-white/[0.04] py-3">
                  <span className="font-mono-tech text-[11px] transition-colors" style={{ color: vis ? s.color ?? BONE : "#3a3d45" }}>
                    {s.t}
                  </span>
                  {[0, 1, 2].map((ln) => (
                    <div key={ln} className="min-h-[58px]">
                      {ln === s.lane && (
                        <motion.div
                          initial={false}
                          animate={{ opacity: vis ? 1 : 0.12, x: vis ? 0 : -6 }}
                          transition={{ duration: 0.45 }}
                          className="rounded-[14px] border bg-white/[0.02] px-4 py-3"
                          style={{ borderColor: vis ? `${s.color ?? ICE}55` : "rgba(255,255,255,.05)" }}
                        >
                          <p className="text-[13.5px] font-semibold text-bone">{s.title}</p>
                          <p className="mt-1 text-[12.5px] leading-snug text-sand">{s.text}</p>
                        </motion.div>
                      )}
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        </div>
      </div>
      <p className="mt-6 max-w-3xl text-[13.5px] leading-relaxed text-dust">
        A chat follows the same path; a shared file goes to the hub&apos;s file checker. The verdict and the steps never wait for Llama, which runs in the
        background, one alert at a time.
      </p>
    </div>
  );
}
