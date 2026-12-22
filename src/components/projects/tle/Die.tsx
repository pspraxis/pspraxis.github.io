"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { asset } from "@/lib/asset";
import { CARD, CardHead, GOLD, ICE, MONO, Pills } from "../sajag/kit";
import { BLOCKS } from "./data";

/*
 * The die of tt_um_piyushsingh0014_tle, rendered from the GDS that the repo's
 * own CI built (gds workflow, commit 01cad75, 17 Dec 2026). Lane and function
 * maps colour each flip-flop and latch by the net name it drives (from the final
 * DEF); other cells take the colour of their nearest registers.
 */

const W_UM = 1724.16;
const H_UM = 710.64;
const LENS = { x: 1521.36, y: 122.3, w: 48, h: 20 }; // µm, from the die's lower-left

type View = "layers" | "lanes" | "func" | "ci";

const LAYERS = [
  { k: "m2", label: "Metal2", note: "vertical signal routing (+ Metal1 rails)", col: "#5F8CE6" },
  { k: "m3", label: "Metal3", note: "horizontal signal routing: the layer that fills up", col: "#C9DAFE" },
  { k: "m4", label: "Metal4", note: "vertical routing and the power stripes", col: "#F4F3EF" },
] as const;

const CELL_KEY = [
  { k: "Logic", c: "#586C96" },
  { k: "Buffers", c: "#465676" },
  { k: "Flip-flops", c: ICE },
  { k: "IMEM latches", c: GOLD },
  { k: "Clock gates", c: "#F4F3EF" },
  { k: "Fill / decap", c: "#222630" },
];

const LANE_KEY = [
  { k: "Lane 0", c: "#8FB3FF" },
  { k: "Lane 1", c: "#E3B062" },
  { k: "Lane 2", c: "#ECE8E3" },
  { k: "Host port, pads, glue", c: "#5A6278" },
];

const FUNC_KEY = [
  { k: "IMEM (latches)", c: "#E3B062" },
  { k: "TX / RX FIFOs", c: "#78C8AA" },
  { k: "NCO, DPLL, timebase", c: "#8FB3FF" },
  { k: "Coding chain, CRC, match", c: "#B08CFA" },
  { k: "Lane core: PC, X, Y, OSR, ISR", c: "#C9DAFE" },
  { k: "Host port, pads, glue", c: "#5A6278" },
];

export function Die() {
  const [view, setView] = useState<View>("layers");
  const [on, setOn] = useState<Record<string, boolean>>({ m2: true, m3: true, m4: true });
  const [lens, setLens] = useState<{ x: number; y: number } | null>(null);

  const lensBox = { left: (LENS.x / W_UM) * 100, top: (1 - (LENS.y + LENS.h) / H_UM) * 100, w: (LENS.w / W_UM) * 100, h: (LENS.h / H_UM) * 100 };

  return (
    <div className={`${CARD} lux-card--gold`}>
      <CardHead n="12" kicker="The die · tt_um_piyushsingh0014_tle.gds" title="1.72 × 0.71 mm of IHP 130 nm, from the CI build">
        <Pills
          id="tle-die"
          items={[
            { k: "layers", label: "Layers" },
            { k: "lanes", label: "Lanes" },
            { k: "func", label: "Blocks" },
            { k: "ci", label: "CI render" },
          ]}
          value={view}
          onChange={setView}
        />
      </CardHead>
      <p className="mt-6 max-w-3xl text-[14.5px] leading-relaxed text-sand">
        The real layout: rendered from the GDS file that the repo&apos;s GitHub Actions flow (LibreLane, Tiny Tapeout <span style={MONO}>ttihp27a</span>) produced for
        commit <span style={MONO}>01cad75</span>, the 8 × 4-tile slot with about 36,000 placed logic cells. The lane and block maps colour every flip-flop and latch by the net
        it drives in the final DEF; other cells take the colour of the registers nearest to them, so block edges are approximate.
      </p>

      <div
        className="relative mt-8 w-full overflow-hidden rounded-[18px] border border-white/10 bg-[#05060a] shadow-[0_40px_90px_-30px_rgba(0,0,0,0.9)]"
        style={{ aspectRatio: `${W_UM} / ${H_UM}` }}
        onMouseMove={(e) => {
          if (view !== "layers") return;
          const r = e.currentTarget.getBoundingClientRect();
          setLens({ x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height });
        }}
        onMouseLeave={() => setLens(null)}
      >
        {view === "layers" && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset("/projects/tle/die-cells.webp")} alt="Placed standard cells of the Timed-Lane Engine die" className="absolute inset-0 h-full w-full" loading="lazy" />
            {LAYERS.map((l) => (
              // eslint-disable-next-line @next/next/no-img-element
              <img
                key={l.k}
                src={asset(`/projects/tle/die-${l.k}.webp`)}
                alt=""
                aria-hidden
                loading="lazy"
                className="absolute inset-0 h-full w-full transition-opacity duration-500"
                style={{ opacity: on[l.k] ? 1 : 0 }}
              />
            ))}
            <div
              aria-hidden
              className="pointer-events-none absolute border border-gold"
              style={{ left: `${lensBox.left}%`, top: `${lensBox.top}%`, width: `${lensBox.w}%`, height: `${lensBox.h}%`, boxShadow: "0 0 0 1px rgba(0,0,0,0.6), 0 0 18px rgba(227,176,98,0.7)" }}
            />
            {lens && (
              <div
                aria-hidden
                className="pointer-events-none absolute h-44 w-44 -translate-x-1/2 -translate-y-1/2 rounded-full border border-gold/60 shadow-[0_0_40px_-6px_rgba(227,176,98,0.6)]"
                style={{
                  left: `${lens.x * 100}%`,
                  top: `${lens.y * 100}%`,
                  backgroundImage: `url(${asset("/projects/tle/die-full.webp")})`,
                  backgroundSize: "500% 500%",
                  backgroundPosition: `${lens.x * 100}% ${lens.y * 100}%`,
                  backgroundColor: "#05060a",
                }}
              />
            )}
            <span className="absolute bottom-3 left-3 rounded-full bg-black/60 px-3 py-1.5 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-bone backdrop-blur">Hover to magnify 5×</span>
          </>
        )}
        {view === "lanes" && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset("/projects/tle/die-lanes.webp")} alt="Die coloured by lane" className="absolute inset-0 h-full w-full" loading="lazy" />
            {BLOCKS.filter((b) => b.k === "IMEM" || b.k === "NCO").map((b, i) => (
              <motion.span
                key={`${b.k}${b.lane}`}
                initial={{ opacity: 0, y: 6 }}
                animate={{ opacity: 1, y: 0 }}
                transition={{ delay: 0.1 + i * 0.06 }}
                className="absolute -translate-x-1/2 -translate-y-1/2 whitespace-nowrap rounded-full bg-black/70 px-2.5 py-1 font-mono-tech text-[9.5px] uppercase tracking-[0.16em] text-bone backdrop-blur sm:text-[10.5px]"
                style={{ left: `${Math.min(92, Math.max(8, b.x * 100))}%`, top: `${b.y * 100}%` }}
              >
                L{b.lane} · {b.k}
              </motion.span>
            ))}
          </>
        )}
        {view === "func" && (
          <>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={asset("/projects/tle/die-func.webp")} alt="Die coloured by block" className="absolute inset-0 h-full w-full" loading="lazy" />
          </>
        )}
        {view === "ci" && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={asset("/projects/tle/die-official.webp")} alt="The die as rendered by the Tiny Tapeout CI (gds_render artifact)" className="absolute inset-0 h-full w-full" loading="lazy" />
        )}
      </div>

      <div className="mt-6 flex flex-wrap items-center gap-x-6 gap-y-3">
        {view === "layers" && (
          <>
            {CELL_KEY.map((c) => (
              <span key={c.k} className="inline-flex items-center gap-2 text-[12.5px] text-sand">
                <span className="h-2.5 w-4 rounded-[3px]" style={{ background: c.c }} />
                {c.k}
              </span>
            ))}
          </>
        )}
        {view === "lanes" &&
          LANE_KEY.map((c) => (
            <span key={c.k} className="inline-flex items-center gap-2 text-[12.5px] text-sand">
              <span className="h-2.5 w-4 rounded-[3px]" style={{ background: c.c }} />
              {c.k}
            </span>
          ))}
        {view === "func" &&
          FUNC_KEY.map((c) => (
            <span key={c.k} className="inline-flex items-center gap-2 text-[12.5px] text-sand">
              <span className="h-2.5 w-4 rounded-[3px]" style={{ background: c.c }} />
              {c.k}
            </span>
          ))}
        {view === "ci" && (
          <span className="text-[13px] text-sand">
            The <span style={MONO}>gds_render</span> image that the Tiny Tapeout action draws with KLayout after every build, scaled down from 17,242 px wide.
          </span>
        )}
      </div>

      {view === "layers" && (
        <div className="mt-6 grid gap-3 sm:grid-cols-3">
          {LAYERS.map((l) => (
            <button
              key={l.k}
              type="button"
              onClick={() => setOn((o) => ({ ...o, [l.k]: !o[l.k] }))}
              aria-pressed={on[l.k]}
              className={`flex w-full items-center gap-4 rounded-[14px] border px-4 py-3 text-left transition-colors ${on[l.k] ? "border-white/15 bg-white/[0.04]" : "border-white/[0.05] opacity-50"}`}
            >
              <span className={`grid h-5 w-9 shrink-0 rounded-full p-0.5 transition-colors ${on[l.k] ? "bg-gold/80" : "bg-white/10"}`}>
                <span className={`h-4 w-4 rounded-full bg-bone transition-transform ${on[l.k] ? "translate-x-4" : ""}`} />
              </span>
              <span>
                <span className="flex items-center gap-2 text-[14.5px] text-bone">
                  <span className="h-2 w-2 rounded-full" style={{ background: l.col }} />
                  {l.label}
                </span>
                <span className="block text-[12px] text-dust">{l.note}</span>
              </span>
            </button>
          ))}
        </div>
      )}
      {view === "lanes" && (
        <p className="mt-6 max-w-3xl text-[13.5px] leading-relaxed text-dust">
          The placer put each lane in its own region with its latch IMEM pushed to an edge, and the host port and pad logic in the top middle, nearest the pins. The
          three lanes are the same RTL; only their positions differ.
        </p>
      )}
      {view === "func" && (
        <p className="mt-6 max-w-3xl text-[13.5px] leading-relaxed text-dust">
          Each lane is a set of islands: a gold IMEM of 704 latches, two FIFOs of 4 × 32 bits, the NCO and DPLL timebase, and the coding chain, wired together
          by the lane core.
        </p>
      )}

      <div className="mt-12 grid gap-8 lg:grid-cols-[minmax(0,1.4fr)_minmax(0,0.6fr)] lg:items-center">
        <div className="relative overflow-hidden rounded-[18px] border border-gold/30 bg-[#05060a]" style={{ aspectRatio: `${LENS.w} / ${LENS.h}` }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={asset(view === "ci" ? "/projects/tle/die-official-zoom.webp" : "/projects/tle/die-lens.webp")}
            alt="Close-up of the layout: transistors, contacts and metal routing"
            className="absolute inset-0 h-full w-full object-cover"
            loading="lazy"
          />
          <span className="absolute left-3 top-3 rounded-full bg-black/70 px-3 py-1.5 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-gold backdrop-blur">
            {view === "ci" ? "CI render · 1:1 crop" : <><span className="normal-case">48 × 20 µm</span> · real geometry</>}
          </span>
        </div>
        <div>
          <p className="font-mono-tech text-[10.5px] uppercase tracking-[0.24em] text-gold">Close-up</p>
          <p className="mt-3 text-[14px] leading-relaxed text-sand">
            {view === "ci"
              ? "A full-resolution crop of the CI render, in KLayout's own layer colours."
              : "The gold square on the die, at about 36 pixels per micron: green active areas, red polysilicon gates, white contacts, Metal1 inside the cells, and the Metal2/3/4 routes above. Boxes mark flip-flops (blue) and IMEM latches (gold); the wide gold bands are Metal4 power stripes."}
          </p>
        </div>
      </div>
    </div>
  );
}
