"use client";

import React, { useMemo, useState } from "react";
import { CARD, CardHead, GOLD, ICE, ICE2, MONO } from "../sajag/kit";
import { useFrameLoop } from "../air/useFrameLoop";
import { PROGS } from "./progs";
import { WAVES } from "./waves";

/*
 * 09 · Protocol gallery. Each waveform is cut, unchanged, from the repo's golden
 * files: the golden model's pads, cycle by cycle, in a directed lockstep scenario
 * that the RTL has to reproduce exactly. Programs are the examples/ sources.
 */

const LIST: { w: string; p: string; group: string; blind?: boolean }[] = [
  { w: "uart", p: "uart_tx", group: "Baseline" },
  { w: "spi", p: "spi_master", group: "Baseline" },
  { w: "i2c", p: "i2c_controller", group: "Baseline" },
  { w: "can", p: "can_tx", group: "Planned" },
  { w: "jtag", p: "jtag", group: "Planned" },
  { w: "swd", p: "swd", group: "Planned" },
  { w: "ws2812", p: "ws2812", group: "Planned" },
  { w: "usb", p: "usb_ls_tx", group: "Stretch" },
  { w: "manchester", p: "manchester_tx", group: "Stretch" },
  { w: "joybus", p: "joybus", group: "Extra" },
  { w: "onewire", p: "onewire", group: "Extra" },
  { w: "nec", p: "nec_ir_tx", group: "Extra" },
  { w: "dshot", p: "dshot600", group: "Blind", blind: true },
  { w: "sent", p: "sent_tx", group: "Blind", blind: true },
  { w: "wiegand", p: "wiegand_rx", group: "Blind", blind: true },
];

const fmtT = (cyc: number) => {
  const us = cyc / 60;
  return us >= 1000 ? `${(us / 1000).toFixed(us >= 10000 ? 0 : 1)} ms` : `${us >= 10 ? us.toFixed(0) : us.toFixed(1)} µs`;
};

export function Protocols() {
  const [sel, setSel] = useState("can");
  const [head, setHead] = useState(0);
  const item = LIST.find((x) => x.w === sel)!;
  const wv = WAVES[sel];
  const prog = PROGS[item.p];

  const ref = useFrameLoop((dt) => setHead((h) => (h + dt * 0.18) % 1.08));

  const W = 960;
  const LH = 58;
  const H = wv.lanes.length * LH + 34;
  const paths = useMemo(
    () =>
      wv.lanes.map((ln, li) => {
        const y0 = 14 + li * LH;
        const hi = y0 + 6;
        const lo = y0 + LH - 18;
        const X = (c: number) => (c / wv.cycles) * W;
        let v = ln.init;
        const pts = [`0,${v ? hi : lo}`];
        for (const e of ln.edges) {
          const x = X(e).toFixed(1);
          pts.push(`${x},${v ? hi : lo}`);
          v ^= 1;
          pts.push(`${x},${v ? hi : lo}`);
        }
        pts.push(`${W},${v ? hi : lo}`);
        return { pts: pts.join(" "), y0, label: ln.label };
      }),
    [wv],
  );
  const ticks = Array.from({ length: 5 }, (_, i) => (i * wv.cycles) / 4);
  const groups = Array.from(new Set(LIST.map((x) => x.group)));

  return (
    <div className={`${CARD} lux-card--gold`} ref={ref}>
      <CardHead n="09" kicker="Protocols · real waveforms from the test suite" title="Sixteen protocols, one engine, no new hardware" />
      <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-sand">
        Every trace below is cut straight from the repo&apos;s golden waveform files: the pads of the golden model, cycle by cycle, in the lockstep scenario where the
        RTL must match it on every pad and every clock. Each program is checked against an independent bus model or reference decoder written from the protocol
        specification.
      </p>

      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {groups.map((g) => (
          <div key={g}>
            <p className={`font-mono-tech text-[10px] uppercase tracking-[0.2em] ${g === "Blind" ? "text-gold" : "text-dust"}`}>{g}</p>
            <div className="mt-2 flex flex-wrap gap-1.5">
              {LIST.filter((x) => x.group === g).map((x) => (
                <button
                  key={x.w}
                  type="button"
                  onClick={() => {
                    setSel(x.w);
                    setHead(0);
                  }}
                  className={`rounded-full border px-3 py-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.1em] transition-colors ${
                    x.w === sel ? (x.blind ? "border-gold/70 bg-gold/15 text-gold" : "border-[#8FB3FF]/60 bg-[#8FB3FF]/10 text-blue-soft") : "border-white/10 text-sand hover:text-bone"
                  }`}
                >
                  {WAVES[x.w].title.split(" · ")[0]}
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-8 grid gap-6 lg:grid-cols-[minmax(0,1.6fr)_minmax(0,0.9fr)]">
        <div className="overflow-hidden rounded-[18px] border border-white/[0.08] bg-[#05060a] p-4">
          <div className="flex flex-wrap items-baseline justify-between gap-3">
            <p className="font-display text-[22px] leading-none text-bone">{wv.title}</p>
            <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">
              scenario {wv.scenario} · <span className="normal-case">{fmtT(wv.cycles)}</span> window
            </p>
          </div>
          <svg viewBox={`0 0 ${W} ${H}`} className="mt-4 w-full" preserveAspectRatio="none" aria-label={`${wv.title} waveform`}>
            {paths.map((p, i) => (
              <g key={p.label}>
                <rect x={0} y={p.y0} width={W} height={LH - 6} fill={i % 2 ? "rgba(255,255,255,0.015)" : "rgba(255,255,255,0.03)"} />
                <polyline points={p.pts} fill="none" stroke={i === 0 ? ICE2 : i === 1 ? GOLD : ICE} strokeWidth={1.6} vectorEffect="non-scaling-stroke" />
              </g>
            ))}
            {ticks.map((t) => (
              <line key={t} x1={(t / wv.cycles) * W} x2={(t / wv.cycles) * W} y1={6} y2={H - 22} stroke="rgba(255,255,255,0.08)" strokeDasharray="2 5" />
            ))}
            <line x1={Math.min(1, head) * W} x2={Math.min(1, head) * W} y1={6} y2={H - 22} stroke={GOLD} strokeOpacity={0.7} strokeWidth={1.2} vectorEffect="non-scaling-stroke" />
          </svg>
          <div className="mt-1 flex justify-between text-[10.5px] text-dust" style={MONO}>
            {ticks.map((t) => (
              <span key={t}>{fmtT(t)}</span>
            ))}
          </div>
          <div className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-[11.5px]" style={MONO}>
            {paths.map((p, i) => (
              <span key={p.label} style={{ color: i === 0 ? ICE2 : i === 1 ? GOLD : ICE }}>
                ━ {p.label}
              </span>
            ))}
          </div>
        </div>

        <div className="rounded-[18px] border border-white/[0.08] bg-black/40 p-4">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-dust">
            examples/{item.blind ? "blind/" : ""}
            {item.p}.tla · lane {prog.lane} · {prog.n} instructions
          </p>
          <div className="mt-3 max-h-[300px] overflow-y-auto pr-1">
            {prog.lines.map((l, i) => (
              <div key={i} className="grid grid-cols-[20px_minmax(0,1fr)] gap-2 py-[3px] text-[12px]" style={MONO}>
                <span className="text-dust">{i}</span>
                <span className="text-sand">
                  {l[0] && <span className="mr-2 text-gold">{l[0]}:</span>}
                  {l[1]}
                </span>
              </div>
            ))}
          </div>
          {prog.notes[0] && <p className="mt-3 border-t border-white/[0.06] pt-3 text-[11px] text-dust" style={MONO}>{prog.notes[0].replace("tick bank 0:", "NCO:")}</p>}
        </div>
      </div>
      <p className="mt-5 text-[12.5px] leading-relaxed text-dust">
        Also in the repo, not shown: UART, USB and CAN receivers, an SPI target, and PS/2 host and device sides (the sixteenth protocol). &ldquo;Extra&rdquo; means the
        approach report did not plan it; &ldquo;blind&rdquo; protocols were picked after the ISA and RTL were frozen (section 10).
      </p>
    </div>
  );
}
