"use client";

import React, { useMemo, useState } from "react";
import { BONE, CARD, CardHead, Eq, GOLD, ICE, ICE2, Pills, Tag } from "../sajag/kit";
import { useFrameLoop } from "./useFrameLoop";

/*
 * 02 · How the air moves through the machine, as a live cut-away.
 * 03 · What happens inside the water film (cooling model, illustrative).
 * Built from the user's own description of the prototype.
 */

const N = 120;
const DROPS = 46;
/* chamber layout (SVG units) */
const IN_X = 150;
const CUR_X = 360;
const FAN_X = 680;
const OUT_X = 800;
const TOP = 60;
const SURF = 330;
const BOT = 400;

function seeded(seed: number) {
  let s = seed;
  return () => {
    s = (s * 16807) % 2147483647;
    return s / 2147483647;
  };
}

const STEPS = [
  { k: "all", label: "All", t: "Everything at once. Gold is warm, dusty room air; blue is the cooled, washed air that leaves." },
  { k: "1", label: "1 · Suction", t: "The fan runs in reverse at high speed. It pulls air out of the chamber, so the pressure inside drops below the room's." },
  { k: "2", label: "2 · Inflow", t: "Room air rushes in through the inlet to fill the low-pressure chamber. No fan pushes it in: the suction pulls it." },
  { k: "3", label: "3 · Water film", t: "A pump pushes water to a shower at the top, which sprays it down at high speed and pressure as a thin, continuous film across the whole air path." },
  { k: "4", label: "4 · Wash & cool", t: "The air has to cross the film. Dust and particles hit the water and are carried down into the sump; heat flows from the hot air into the colder water." },
  { k: "5", label: "5 · Clean air out", t: "Washed, cooled air passes through the fan and leaves through the outlet in front of it." },
] as const;
type StepK = (typeof STEPS)[number]["k"];

export function AirPath() {
  const [step, setStep] = useState<StepK>("all");
  const [fan, setFan] = useState(80);
  const [shower, setShower] = useState(true);
  const [t, setT] = useState(0);
  const ref = useFrameLoop((dt) => setT((v) => v + dt));

  const parts = useMemo(() => {
    const r = seeded(7);
    return Array.from({ length: N }, () => ({ ph: r(), y: r(), dust: r() < 0.4, j: r() }));
  }, []);
  const drops = useMemo(() => {
    const r = seeded(19);
    return Array.from({ length: DROPS }, () => ({ ph: r(), dx: r() }));
  }, []);

  const speed = fan / 100;
  const on = (k: string) => step === "all" || step === k;
  const dim = (ks: string[]) => (step === "all" || ks.includes(step) ? 1 : 0.22);

  // travel: the fan sets the pace; with no fan the air just hangs at the inlet
  const flowT = t * 0.07 * (0.15 + speed);

  return (
    <div className={CARD} ref={ref}>
      <CardHead n="02" kicker="How it works" title="Pulled through a wall of water">
        <Pills id="air-step" value={step} onChange={setStep} items={STEPS.map((s) => ({ k: s.k, label: s.label }))} />
      </CardHead>
      <p className="mt-5 max-w-3xl text-[14.5px] leading-relaxed text-sand">{STEPS.find((s) => s.k === step)?.t}</p>

      <div className="mt-6 flex flex-wrap items-center gap-4">
        <label className="flex min-w-[260px] flex-1 items-center gap-3">
          <span className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Fan speed</span>
          <input type="range" min={0} max={100} value={fan} onChange={(e) => setFan(+e.target.value)} className="lux-input w-full max-w-[260px] accent-[#8FB3FF]" />
          <span className="w-12 font-mono-tech text-[12px] text-bone">{fan}%</span>
        </label>
        <button
          type="button"
          aria-pressed={shower}
          onClick={() => setShower((v) => !v)}
          className={`inline-flex h-9 items-center gap-2 rounded-full border px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] transition-colors ${
            shower ? "border-blue/60 bg-blue/10 text-bone" : "border-white/10 text-sand"
          }`}
        >
          <span className={`h-2 w-2 rounded-full ${shower ? "bg-blue" : "bg-white/20"}`} />
          Water shower {shower ? "on" : "off"}
        </button>
      </div>

      <div className="mt-6 overflow-x-auto rounded-[20px] border border-white/[0.07] bg-black/30 p-3">
        <svg viewBox="0 0 1000 470" className="min-w-[720px] w-full" role="img" aria-label="Cut-away of the air purifier and cooler">
          <defs>
            <linearGradient id="air-lowp" x1="0" x2="1">
              <stop offset="0" stopColor="#8FB3FF" stopOpacity="0" />
              <stop offset="1" stopColor="#8FB3FF" stopOpacity="0.16" />
            </linearGradient>
          </defs>

          {/* body (rubber-sheet casing) */}
          <rect x={IN_X} y={TOP} width={OUT_X - IN_X} height={BOT - TOP} rx="16" fill="#0c0e12" stroke="#C9DAFE" strokeOpacity="0.25" />
          <rect x={IN_X - 6} y={TOP - 6} width={OUT_X - IN_X + 12} height={BOT - TOP + 12} rx="20" fill="none" stroke="#C9DAFE" strokeOpacity="0.08" strokeWidth="6" strokeDasharray="2 6" />

          {/* low-pressure zone */}
          <rect x={CUR_X + 15} y={TOP + 4} width={FAN_X - CUR_X - 15} height={SURF - TOP - 8} fill="url(#air-lowp)" opacity={on("1") ? speed : 0.15 * speed} />
          <text x={(CUR_X + FAN_X) / 2 - 10} y={SURF - 16} textAnchor="middle" fontSize="11" fill={ICE} opacity={dim(["1", "2"]) * (0.3 + speed * 0.7)}>
            lower pressure than the room
          </text>

          {/* sump water */}
          <rect x={IN_X + 8} y={SURF} width={560 - IN_X - 8} height={BOT - SURF - 6} rx="6" fill="#4f86ff" fillOpacity={0.22 * dim(["3", "4"])} />
          <text x={IN_X + 20} y={BOT - 16} fontSize="10.5" fill={ICE2} opacity={dim(["3", "4"])}>
            sump · the same water, looping
          </text>

          {/* pump + riser to the shower */}
          <g opacity={dim(["3"])}>
            <path d={`M560 380 H600 V${TOP + 14} H${CUR_X + 14}`} fill="none" stroke="#C9DAFE" strokeOpacity="0.45" strokeWidth="5" strokeLinejoin="round" />
            <circle cx="600" cy="380" r="16" fill="#1a1d24" stroke="#C9DAFE" strokeOpacity="0.6" />
            <text x="600" y="420" textAnchor="middle" fontSize="10.5" fill={ICE2}>
              pump
            </text>
            {shower &&
              [0, 1, 2, 3, 4].map((i) => {
                const u = (t * 0.5 + i / 5) % 1;
                const L1 = 40;
                const L2 = 380 - TOP - 14;
                const L3 = 600 - CUR_X - 14;
                const d = u * (L1 + L2 + L3);
                const [x, y] = d < L1 ? [560 + d, 380] : d < L1 + L2 ? [600, 380 - (d - L1)] : [600 - (d - L1 - L2), TOP + 14];
                return <circle key={i} cx={Math.round(x)} cy={Math.round(y)} r="3.5" fill={ICE} />;
              })}
          </g>

          {/* shower header + water curtain */}
          <g opacity={dim(["3", "4"])}>
            <rect x={CUR_X - 26} y={TOP + 6} width="52" height="14" rx="7" fill="#2a2f3a" stroke="#C9DAFE" strokeOpacity="0.5" />
            {shower && <rect x={CUR_X - 9} y={TOP + 20} width="18" height={SURF - TOP - 20} fill="#8FB3FF" fillOpacity="0.12" />}
            {shower &&
              drops.map((d, i) => {
                const s = (t * 1.4 + d.ph) % 1;
                const y = TOP + 22 + s * s * (SURF - TOP - 22);
                return <line key={i} x1={Math.round(CUR_X - 8 + d.dx * 16)} x2={Math.round(CUR_X - 8 + d.dx * 16)} y1={Math.round(y)} y2={Math.round(y + 9)} stroke="#C9DAFE" strokeOpacity="0.8" strokeWidth="1.6" />;
              })}
            <text x={CUR_X} y={TOP - 14} textAnchor="middle" fontSize="11" fill={ICE2}>
              shower → water curtain
            </text>
          </g>

          {/* grilles */}
          {[IN_X, OUT_X].map((x) => (
            <g key={x}>
              {Array.from({ length: 9 }, (_, i) => (
                <line key={i} x1={x} x2={x} y1={TOP + 30 + i * 28} y2={TOP + 44 + i * 28} stroke="#C9DAFE" strokeOpacity="0.55" strokeWidth="3" />
              ))}
            </g>
          ))}
          <text x={IN_X} y={TOP - 14} textAnchor="middle" fontSize="11" fill={BONE} opacity={dim(["2"])}>
            inlet
          </text>
          <text x={OUT_X} y={TOP - 14} textAnchor="middle" fontSize="11" fill={BONE} opacity={dim(["5"])}>
            outlet
          </text>

          {/* fan, turning in reverse */}
          <g opacity={dim(["1", "5"])} transform={`translate(${FAN_X} 200)`}>
            <ellipse rx="26" ry="112" fill="none" stroke="#C9DAFE" strokeOpacity="0.5" strokeWidth="3" />
            {[0, 1, 2, 3, 4].map((i) => {
              const a = -t * 9 * speed + (i * Math.PI * 2) / 5;
              const y = Math.sin(a) * 92;
              const w = Math.abs(Math.cos(a)) * 16 + 3;
              return <ellipse key={i} cx="0" cy={Math.round(y / 2)} rx={Math.round(w)} ry={Math.round(Math.abs(y) / 2 + 6)} fill="#8FB3FF" fillOpacity="0.18" stroke="#8FB3FF" strokeOpacity="0.5" />;
            })}
            <circle r="12" fill={GOLD} />
            <text y="138" textAnchor="middle" fontSize="11" fill={ICE2}>
              fan · reverse
            </text>
          </g>

          {/* air and dust */}
          {parts.map((p, i) => {
            const s = (flowT + p.ph) % 1;
            const yy = TOP + 50 + p.y * (SURF - TOP - 80);
            let x = 20 + s * 960;
            let y = yy + Math.sin(t * 2 + p.j * 20) * 4;
            let c = GOLD;
            let op = 0.85;
            let r = p.dust ? 3.4 : 2.4;
            if (speed < 0.05) {
              // no suction: the air just drifts outside the inlet
              x = 30 + p.ph * 110 + Math.sin(t + p.j * 9) * 8;
            } else if (x > CUR_X - 8) {
              if (p.dust && shower) {
                // caught: falls with the water
                const f = (x - CUR_X + 8) / (980 - CUR_X);
                x = CUR_X - 6 + p.j * 12;
                y = Math.min(SURF + 6 + p.j * 40, yy + f * 900);
                op = y > SURF ? 0.35 : 0.9;
                c = "#b99a5e";
              } else {
                c = shower ? ICE : GOLD;
                if (x > FAN_X - 80 && x < OUT_X) y = 200 + (yy - 200) * 0.7;
                if (p.dust) r = 3.4;
              }
            }
            return <circle key={i} cx={Math.round(x)} cy={Math.round(y)} r={r} fill={c} opacity={op * dim(["1", "2", "4", "5"])} />;
          })}
        </svg>
      </div>

      <div className="mt-5 grid gap-px overflow-hidden rounded-[18px] border border-white/[0.07] bg-white/[0.06] sm:grid-cols-3">
        {[
          ["Pressure inside", fan < 5 ? "same as the room" : fan < 50 ? "a little lower" : "clearly lower", fan < 5 ? "no suction, no flow" : "so air flows in on its own"],
          ["Air leaving", fan < 5 ? "none" : shower ? "cool and washed" : "still warm and dusty", shower ? "the curtain does both jobs" : "no curtain, no cleaning"],
          ["Dust", shower ? "caught in the water" : "passes straight through", shower ? "it ends up in the sump" : "turn the shower back on"],
        ].map(([k, v, s]) => (
          <div key={k} className="bg-[#07080c]/95 px-6 py-5">
            <p className="font-mono-tech text-[9.5px] uppercase tracking-[0.16em] text-dust">{k}</p>
            <p className="font-display mt-2 text-[22px] leading-tight text-bone">{v}</p>
            <p className="mt-1 text-[12.5px] text-sand">{s}</p>
          </div>
        ))}
      </div>
    </div>
  );
}

/** 03 · Inside the water film: why it cleans and why it cools. */
export function WaterFilm() {
  const [room, setRoom] = useState(38);
  const [water, setWater] = useState(18);
  const EPS = 0.6; // illustrative: how close the air gets to the water's temperature
  const out = water < room ? room - EPS * (room - water) : room;
  const drop = room - out;
  const W = 620;
  const sx = (c: number) => Math.round(30 + ((c - 10) / 36) * (W - 60));

  return (
    <div className={CARD}>
      <CardHead n="03" kicker="The water film" title="One curtain, two jobs" />
      <div className="mt-8 grid gap-4 md:grid-cols-3">
        {[
          ["Catch the dust", "Dust and particles are heavier than air. They can't swerve around the falling water the way air does, so they hit it, get wet and are carried down into the sump.", GOLD],
          ["Take the heat", "Hot air touching colder water gives its heat to the water. The bigger the gap between the two, the more the air cools.", ICE],
          ["Evaporation helps", "A little of the water evaporates into the air as it passes. Evaporating takes heat, so the air cools a bit further, like a wet cloth in the wind.", ICE2],
        ].map(([t, d, c]) => (
          <div key={t} className="rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
            <span className="block h-1.5 w-10 rounded-full" style={{ background: c }} />
            <p className="font-display mt-4 text-[22px] leading-tight text-bone">{t}</p>
            <p className="mt-2 text-[13.5px] leading-relaxed text-sand">{d}</p>
          </div>
        ))}
      </div>

      <div className="mt-5 grid gap-5 lg:grid-cols-[minmax(0,1.3fr)_minmax(0,1fr)]">
        <div className="rounded-[20px] border border-white/[0.07] bg-black/30 p-5">
          <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-dust">Air temperature, in → out</p>
          <svg viewBox={`0 0 ${W} 150`} className="mt-3 w-full" role="img" aria-label="Air temperature before and after the water curtain">
            <defs>
              <linearGradient id="air-temp" x1="0" x2="1">
                <stop offset="0" stopColor={ICE} />
                <stop offset="1" stopColor={GOLD} />
              </linearGradient>
            </defs>
            <rect x={30} y={62} width={W - 60} height={10} rx={5} fill="url(#air-temp)" opacity="0.25" />
            {[10, 20, 30, 40].map((c) => (
              <text key={c} x={sx(c)} y={98} textAnchor="middle" fontSize="11" fill="#8d8a83">
                {c} °C
              </text>
            ))}
            <line x1={sx(out)} x2={sx(room)} y1={67} y2={67} stroke={BONE} strokeOpacity="0.5" strokeWidth="2" strokeDasharray="4 4" />
            <circle cx={sx(water)} cy={67} r={8} fill="#4f86ff" />
            <text x={sx(water)} y={40} textAnchor="middle" fontSize="11.5" fill="#8fb0ff">
              water {water}°
            </text>
            <circle cx={sx(room)} cy={67} r={9} fill={GOLD} />
            <text x={sx(room)} y={130} textAnchor="middle" fontSize="11.5" fill={GOLD}>
              room air {room}°
            </text>
            <circle cx={sx(out)} cy={67} r={9} fill={ICE} />
            <text x={sx(out)} y={130} textAnchor="middle" fontSize="11.5" fill={ICE}>
              air out {out.toFixed(1)}°
            </text>
          </svg>
          <div className="mt-2 grid gap-4 sm:grid-cols-2">
            <label className="block">
              <span className="flex justify-between font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">
                <span>Room air</span>
                <span className="text-bone">{room} °C</span>
              </span>
              <input type="range" min={26} max={45} value={room} onChange={(e) => setRoom(+e.target.value)} className="lux-input mt-2 w-full accent-[#E3B062]" />
            </label>
            <label className="block">
              <span className="flex justify-between font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">
                <span>Loop water</span>
                <span className="text-bone">{water} °C</span>
              </span>
              <input type="range" min={10} max={42} value={water} onChange={(e) => setWater(+e.target.value)} className="lux-input mt-2 w-full accent-[#8FB3FF]" />
            </label>
          </div>
        </div>
        <div className="flex flex-col justify-between rounded-[20px] border border-white/[0.07] bg-black/30 p-6">
          <div>
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Cooling right now</p>
            <p className="font-display mt-3 text-[48px] leading-none" style={{ color: drop > 3 ? ICE : GOLD }}>
              −{drop.toFixed(1)} °C
            </p>
            <p className="mt-4 text-[13.5px] leading-relaxed text-sand">
              {drop > 6
                ? "Fresh cold water: a big gap, strong cooling."
                : drop > 0.5
                  ? "The loop water has warmed up, so the gap is small and the cooling is fading."
                  : "The water is as warm as the room. It cools nothing any more, and it is dirty too. Time to change it, which the machine does on its own."}
            </p>
          </div>
          <div className="mt-5 flex flex-wrap gap-2">
            <Tag color={GOLD}>illustrative model</Tag>
            <Tag>air gets {Math.round(EPS * 100)}% of the way to the water&apos;s temperature</Tag>
          </div>
        </div>
      </div>
      <Eq>T_out = T_room − ε·(T_room − T_water) · ε ≈ 0.6 here, for illustration · when T_water → T_room, cooling → 0</Eq>
    </div>
  );
}
