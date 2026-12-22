"use client";

import React, { useRef, useState } from "react";
import { BONE, CARD, CardHead, Eq, GOLD, ICE, ICE2, Pills, Tag } from "../sajag/kit";
import { useFrameLoop } from "./useFrameLoop";

/*
 * 04 · The water loop and its automatic drain, as a running simulation.
 * 05 · The Arduino's control logic, including suction that follows the room.
 * Temperatures, rates and limits here are illustrative, not measurements.
 */

type Mode = "run" | "drain" | "refill";
type Sim = { min: number; tw: number; dirt: number; level: number; mode: Mode; hist: { tw: number; out: number }[]; log: string[]; drains: number };

const FRESH = 18;
const ROOM = 38;
const EPS = 0.6;
const outOf = (tw: number) => (tw < ROOM ? ROOM - EPS * (ROOM - tw) : ROOM);
const stamp = (m: number) => `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(Math.floor(m % 60)).padStart(2, "0")}`;
const fresh = (): Sim => ({ min: 0, tw: FRESH, dirt: 0, level: 1, mode: "run", hist: [], log: ["00:00  fresh cold water in, pump on"], drains: 0 });

export function WaterLoop() {
  const [limit, setLimit] = useState(30);
  const [room, setRoom] = useState<"normal" | "dusty">("dusty");
  const [playing, setPlaying] = useState(true);
  const sim = useRef<Sim | null>(null);
  const [snap, setSnap] = useState<Sim>(fresh);

  const ref = useFrameLoop((dt) => {
    const s = sim.current ?? (sim.current = fresh());
    const dm = dt * 2.2; // simulated minutes per real second ≈ 2.2
    s.min += dm;
    if (s.mode === "run") {
      // the loop water creeps towards room temperature (plus a little motor heat)
      s.tw += (0.075 * (ROOM - s.tw) + 0.05) * dm;
      s.dirt = Math.min(1, s.dirt + (room === "dusty" ? 0.045 : 0.018) * dm);
      if (s.tw >= limit || s.dirt >= 1) {
        s.mode = "drain";
        s.drains++;
        s.log = [`${stamp(s.min)}  ${s.tw >= limit ? `water ${s.tw.toFixed(1)} °C ≥ ${limit} °C` : "water too dirty"} → drain OPEN`, ...s.log].slice(0, 5);
      }
    } else if (s.mode === "drain") {
      s.level = Math.max(0, s.level - 0.9 * dm);
      if (s.level <= 0) {
        s.mode = "refill";
        s.tw = FRESH;
        s.dirt = 0;
        s.log = [`${stamp(s.min)}  sump empty → drain CLOSED, refilling`, ...s.log].slice(0, 5);
      }
    } else {
      s.level = Math.min(1, s.level + 0.6 * dm);
      if (s.level >= 1) {
        s.mode = "run";
        s.log = [`${stamp(s.min)}  full of cold water → back to washing`, ...s.log].slice(0, 5);
      }
    }
    s.hist.push({ tw: s.mode === "run" ? s.tw : NaN, out: s.mode === "run" ? outOf(s.tw) : NaN });
    if (s.hist.length > 360) s.hist.shift();
    setSnap({ ...s, hist: [...s.hist], log: [...s.log] });
  }, playing);

  const s = snap;
  const W = 620;
  const H = 230;
  const p = { l: 40, r: 12, t: 14, b: 26 };
  const sy = (c: number) => Math.round((p.t + ((42 - c) / 30) * (H - p.t - p.b)) * 10) / 10;
  const sx = (i: number) => Math.round((p.l + (i / 359) * (W - p.l - p.r)) * 10) / 10;
  const path = (k: "tw" | "out") => {
    let d = "";
    let pen = false;
    s.hist.forEach((h, i) => {
      const v = h[k];
      if (Number.isNaN(v)) {
        pen = false;
        return;
      }
      d += `${pen ? "L" : "M"}${sx(i)} ${sy(v)} `;
      pen = true;
    });
    return d;
  };
  const waterCol = s.mode === "refill" ? ICE : s.tw > limit - 3 || s.dirt > 0.8 ? "#8a7650" : "#4f86ff";

  return (
    <div className={CARD} ref={ref}>
      <CardHead n="04" kicker="Water loop · auto drain" title="It changes its own water">
        <Pills
          id="air-room"
          value={room}
          onChange={setRoom}
          items={[
            { k: "normal", label: "Normal room" },
            { k: "dusty", label: "Dusty room" },
          ]}
        />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        The same water runs round and round: sump, pump, shower, curtain, back to the sump. Each pass it picks up a little heat and a little dust, and as it
        warms up it cools the air less. A temperature sensor in the loop tells the Arduino when the water is spent. The evacuation chamber opens, the hot,
        dirty water drains away, and cold water refills the loop.
      </p>

      <div className="mt-8 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1.25fr)]">
        <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
          <svg viewBox="0 0 420 300" className="w-full" role="img" aria-label="Water loop with drain">
            {/* loop path */}
            <path d="M230 236 H330 V50 H156" fill="none" stroke="#C9DAFE" strokeOpacity={s.mode === "run" ? 0.5 : 0.15} strokeWidth="5" strokeLinejoin="round" />
            <circle cx="330" cy="236" r="18" fill="#1a1d24" stroke="#C9DAFE" strokeOpacity="0.6" />
            <text x="330" y="276" textAnchor="middle" fontSize="11" fill={ICE2}>
              pump
            </text>
            <rect x="96" y="42" width="60" height="16" rx="8" fill="#2a2f3a" stroke="#C9DAFE" strokeOpacity="0.5" />
            <text x="126" y="30" textAnchor="middle" fontSize="11" fill={ICE2}>
              shower
            </text>
            {/* curtain */}
            {s.mode === "run" && <rect x="116" y="60" width="20" height={150} fill="#8FB3FF" fillOpacity="0.16" />}
            {/* sump */}
            <rect x="30" y="200" width="200" height="70" rx="8" fill="none" stroke="#C9DAFE" strokeOpacity="0.35" />
            <rect x="34" y={Math.round(266 - 62 * s.level)} width="192" height={Math.round(62 * s.level)} rx="5" fill={waterCol} fillOpacity="0.45" />
            {/* dust in the water */}
            {Array.from({ length: Math.round(s.dirt * 26 * s.level) }, (_, i) => (
              <circle key={i} cx={40 + ((i * 37) % 180)} cy={Math.round(262 - ((i * 13) % 50) * s.level)} r="2" fill="#b99a5e" />
            ))}
            {/* sensor */}
            <line x1="200" x2="200" y1="180" y2="250" stroke={GOLD} strokeWidth="3" />
            <text x="200" y="172" textAnchor="middle" fontSize="10.5" fill={GOLD}>
              temp sensor
            </text>
            {/* drain door */}
            <g transform={`translate(60 270) rotate(${s.mode === "drain" ? 55 : 0})`}>
              <rect x="0" y="-3" width="46" height="6" rx="3" fill={GOLD} />
            </g>
            {s.mode === "drain" && [0, 1, 2, 3].map((i) => <line key={i} x1={70 + i * 9} x2={70 + i * 9} y1={278} y2={296} stroke="#8a7650" strokeWidth="3" />)}
            <text x="20" y="292" fontSize="10.5" fill={GOLD}>
              drain
            </text>
            {/* refill */}
            {s.mode === "refill" && [0, 1, 2].map((i) => <line key={i} x1={44 + i * 8} x2={44 + i * 8} y1={150} y2={196} stroke={ICE} strokeWidth="3" />)}
            <text x="30" y="142" fontSize="10.5" fill={ICE}>
              cold refill
            </text>
          </svg>
          <div className="mt-2 grid grid-cols-3 gap-px overflow-hidden rounded-[14px] border border-white/[0.07] bg-white/[0.06]">
            {[
              ["Water", s.mode === "run" ? `${s.tw.toFixed(1)} °C` : "—", s.tw > limit - 3 ? GOLD : ICE],
              ["Dirt", `${Math.round(s.dirt * 100)} %`, s.dirt > 0.8 ? GOLD : BONE],
              ["State", s.mode === "run" ? "washing" : s.mode === "drain" ? "draining" : "refilling", s.mode === "run" ? ICE : GOLD],
            ].map(([k, v, c]) => (
              <div key={k} className="bg-[#07080c]/95 px-4 py-3">
                <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">{k}</p>
                <p className="mt-1 font-display text-[19px]" style={{ color: c }}>
                  {v}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-4">
          <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-4">
            <div className="flex flex-wrap items-center justify-between gap-3 px-2">
              <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-dust">
                <span style={{ color: "#6f9bff" }}>━ water</span> and <span className="text-bone">- - air out</span> temperature
              </p>
              <button type="button" onClick={() => setPlaying((v) => !v)} className="glass-pill h-8 rounded-full px-4 font-mono-tech text-[10px] uppercase tracking-[0.16em] text-bone">
                {playing ? "Pause" : "Play"}
              </button>
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} className="mt-2 w-full" role="img" aria-label="Water and outlet air temperature over time">
              {[15, 20, 25, 30, 35, 40].map((c) => (
                <g key={c}>
                  <line x1={p.l} x2={W - p.r} y1={sy(c)} y2={sy(c)} stroke="#fff" strokeOpacity="0.05" />
                  <text x={p.l - 6} y={sy(c) + 4} textAnchor="end" fontSize="10.5" fill="#8d8a83">
                    {c}°
                  </text>
                </g>
              ))}
              <line x1={p.l} x2={W - p.r} y1={sy(ROOM)} y2={sy(ROOM)} stroke={GOLD} strokeOpacity="0.4" strokeDasharray="3 4" />
              <text x={W - p.r} y={sy(ROOM) - 5} textAnchor="end" fontSize="10" fill={GOLD}>
                room air {ROOM}°
              </text>
              <line x1={p.l} x2={W - p.r} y1={sy(limit)} y2={sy(limit)} stroke="#F5C64A" strokeOpacity="0.7" />
              <text x={W - p.r} y={sy(limit) - 5} textAnchor="end" fontSize="10" fill="#F5C64A">
                drain limit {limit}°
              </text>
              <path d={path("tw")} fill="none" stroke="#4f86ff" strokeWidth="2.2" />
              <path d={path("out")} fill="none" stroke={BONE} strokeOpacity="0.85" strokeWidth="2" strokeDasharray="6 4" />
              <text x={p.l} y={H - 6} fontSize="10" fill="#8d8a83">
                gaps = draining and refilling
              </text>
            </svg>
            <label className="mt-1 block px-2">
              <span className="flex justify-between font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">
                <span>Drain when the water reaches</span>
                <span className="text-bone">{limit} °C</span>
              </span>
              <input type="range" min={24} max={36} value={limit} onChange={(e) => setLimit(+e.target.value)} className="lux-input mt-2 w-full accent-[#F5C64A]" />
            </label>
          </div>
          <div className="rounded-[20px] border border-white/[0.07] bg-black/50 p-4 font-mono-tech text-[11.5px] leading-relaxed text-sand">
            <p className="mb-1 text-[9.5px] uppercase tracking-[0.18em] text-dust">Serial monitor · simulated</p>
            {s.log.map((l, i) => (
              <p key={i} style={{ opacity: 1 - i * 0.17 }}>
                {l}
              </p>
            ))}
          </div>
        </div>
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        <Tag color={GOLD}>illustrative temperatures and rates</Tag>
        <Tag>trigger as built: water temperature</Tag>
        <Tag color={ICE2}>dirty water drains too</Tag>
      </div>
    </div>
  );
}

/* ---------------------------------------------------------------- logic */

const NODES = [
  { id: "read", x: 40, y: 40, w: 220, t: "Read the sensors", s: "room temp · air quality · water temp" },
  { id: "fan", x: 330, y: 40, w: 220, t: "Set the suction", s: "hotter or dustier room → faster fan" },
  { id: "check", x: 620, y: 40, w: 220, t: "Water spent?", s: "too hot, or too dirty" },
  { id: "open", x: 620, y: 200, w: 220, t: "Open the drain", s: "the evacuation chamber opens" },
  { id: "empty", x: 330, y: 200, w: 220, t: "Wait till it's empty", s: "hot, dirty water leaves" },
  { id: "refill", x: 40, y: 200, w: 220, t: "Close it, refill cold", s: "back to washing" },
];
const ORDER_NO = ["read", "fan", "check"];
const ORDER_YES = ["read", "fan", "check", "open", "empty", "refill"];

export function Logic() {
  const [temp, setTemp] = useState(34);
  const [aq, setAq] = useState<"clean" | "hazy" | "dusty">("hazy");
  const [spent, setSpent] = useState(false);
  const [tick, setTick] = useState(0);
  const ref = useFrameLoop((dt) => setTick((v) => v + dt));
  const order = spent ? ORDER_YES : ORDER_NO;
  const cur = order[Math.floor(tick / 0.9) % order.length];
  // illustrative mapping from the room to the fan's suction
  const suction = Math.max(30, Math.min(100, Math.round(30 + (temp - 25) * 3.5 + { clean: 0, hazy: 15, dusty: 30 }[aq])));

  return (
    <div className={CARD} ref={ref}>
      <CardHead n="05" kicker="Arduino · the small software part" title="A few lines of logic that keep it running">
        <button
          type="button"
          aria-pressed={spent}
          onClick={() => setSpent((v) => !v)}
          className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] transition-colors ${
            spent ? "border-gold/60 bg-gold/10 text-gold" : "border-white/10 text-sand"
          }`}
        >
          <span className={`h-2 w-2 rounded-full ${spent ? "bg-gold" : "bg-white/20"}`} />
          Water {spent ? "spent" : "fine"}
        </button>
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        This was a hardware project first. The code on the Arduino does two things: it reads the temperature sensor and opens the evacuation chamber when the
        loop water is spent, and it sets the suction from the room&apos;s temperature and air quality.
      </p>

      <div className="mt-8 overflow-x-auto rounded-[20px] border border-white/[0.07] bg-black/30 p-3">
        <svg viewBox="0 0 880 300" className="min-w-[680px] w-full" role="img" aria-label="Control loop">
          <defs>
            <marker id="air-ar" viewBox="0 0 8 8" refX="7" refY="4" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
              <path d="M0 0 L8 4 L0 8 z" fill="#C9DAFE" />
            </marker>
          </defs>
          {[
            ["M260 75 H330", true],
            ["M550 75 H620", true],
            ["M730 110 V200", spent],
            ["M620 235 H550", spent],
            ["M330 235 H260", spent],
            ["M150 200 V110", spent],
            ["M730 40 V18 H150 V40", !spent],
          ].map(([d, lit], i) => (
            <path key={i} d={d as string} fill="none" stroke="#C9DAFE" strokeOpacity={lit ? 0.7 : 0.12} strokeWidth="1.5" markerEnd="url(#air-ar)" />
          ))}
          <text x="742" y="160" fontSize="10.5" fill={GOLD} opacity={spent ? 1 : 0.3}>
            yes
          </text>
          <text x="440" y="12" textAnchor="middle" fontSize="10.5" fill={ICE2} opacity={spent ? 0.3 : 1}>
            no · keep washing
          </text>
          {NODES.map((n) => {
            const active = n.id === cur;
            const inPath = order.includes(n.id);
            const c = ["open", "empty", "refill", "check"].includes(n.id) ? GOLD : ICE;
            return (
              <g key={n.id} opacity={inPath ? 1 : 0.3}>
                <rect x={n.x} y={n.y} width={n.w} height="70" rx={n.id === "check" ? 35 : 14} fill={c} fillOpacity={active ? 0.2 : 0.05} stroke={c} strokeOpacity={active ? 0.95 : 0.35} strokeWidth={active ? 1.8 : 1} />
                <text x={n.x + n.w / 2} y={n.y + 31} textAnchor="middle" fontSize="13" fill="#F4F3EF">
                  {n.t}
                </text>
                <text x={n.x + n.w / 2} y={n.y + 50} textAnchor="middle" fontSize="10.5" fill="#b9b6ae">
                  {n.s}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="space-y-5 rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Suction follows the room</p>
          <label className="block">
            <span className="flex justify-between font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">
              <span>Room temperature</span>
              <span className="text-bone">{temp} °C</span>
            </span>
            <input type="range" min={24} max={45} value={temp} onChange={(e) => setTemp(+e.target.value)} className="lux-input mt-2 w-full accent-[#E3B062]" />
          </label>
          <Pills
            id="air-aq"
            value={aq}
            onChange={setAq}
            items={[
              { k: "clean", label: "Clean air" },
              { k: "hazy", label: "Hazy" },
              { k: "dusty", label: "Dusty" },
            ]}
          />
          <div>
            <div className="flex items-baseline justify-between">
              <span className="text-[13px] text-sand">Fan suction</span>
              <span className="font-display text-[28px] text-blue">{suction}%</span>
            </div>
            <div className="lux-track relative mt-2 h-3 overflow-hidden rounded-full bg-white/[0.06]">
              <div className="absolute inset-y-0 left-0 rounded-full bg-blue transition-[width] duration-500" style={{ width: `${suction}%` }} />
            </div>
            <p className="mt-2 font-mono-tech text-[9.5px] uppercase tracking-[0.14em] text-dust">illustrative mapping</p>
          </div>
        </div>
        <div className="rounded-[20px] border border-white/[0.07] bg-black/50 p-5">
          <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.18em] text-dust">The idea in code · simplified, not the original sketch</p>
          <pre className="mt-3 overflow-x-auto font-mono-tech text-[11.5px] leading-[1.65] text-blue-soft">
            {`void loop() {
  float room  = readRoomTemp();
  int   dust  = readAirQuality();
  float water = readWaterTemp();

  setFanSuction(room, dust);    // hotter or dustier → faster

  if (water >= WATER_LIMIT || waterDirty()) {
    openDrain();                // evacuation chamber opens
    waitUntilEmpty();
    closeDrain();
    refillCold();               // fresh cold water in
  }
}`}
          </pre>
        </div>
      </div>
      <Eq>water ≥ limit (or dirty) → drain → refill · otherwise keep washing · suction = f(room temperature, air quality)</Eq>
    </div>
  );
}
