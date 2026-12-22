"use client";

import React, { useState } from "react";
import { motion } from "framer-motion";
import { BONE, CARD, CardHead, GOLD, ICE, MONO } from "../sajag/kit";
import { OPS } from "./data";
import { PROGS } from "./progs";
import { TICKS, decode } from "./sim";

/*
 * 08 · ISA v1 (frozen 5 Dec 2026). Words are the output of the repo's own
 * assembler (model/tle/asm.py) for the example programs.
 */

const PICK = ["uart_tx", "ws2812", "dshot600", "usb_ls_tx", "can_tx", "manchester_tx", "ps2_rx"] as const;

const FIELDS = [
  { k: "opcode", from: 23, to: 20, c: GOLD },
  { k: "tick", from: 19, to: 18, c: ICE },
  { k: "side / delay", from: 17, to: 13, c: BONE },
  { k: "operands", from: 12, to: 0, c: "#8a91a1" },
];

export function Isa() {
  const [prog, setProg] = useState<(typeof PICK)[number]>("uart_tx");
  const [idx, setIdx] = useState(2);
  const p = PROGS[prog];
  const line = p.lines[Math.min(idx, p.lines.length - 1)];
  const word = parseInt(line[2], 16);
  const d = decode(word);

  return (
    <div className={CARD}>
      <CardHead n="08" kicker="ISA v1 · 24-bit words" title="Sixteen opcodes, a tick tag on every instruction" />
      <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-sand">
        The syntax follows the RP2040&apos;s pioasm, so anyone who has written PIO can read it; what is new is the two-bit tick field, the coding-chain sources and
        destinations (<span style={MONO}>enc</span>, <span style={MONO}>dec</span>, <span style={MONO}>sym</span>) and the <span style={MONO}>sync</span>,{" "}
        <span style={MONO}>crc</span>, <span style={MONO}>cmp</span> and <span style={MONO}>cfg</span> instructions. Pick a program and an instruction to see the word
        the repo&apos;s assembler produced.
      </p>

      <div className="mt-6 flex flex-wrap gap-2">
        {PICK.map((k) => (
          <button
            key={k}
            type="button"
            onClick={() => {
              setProg(k);
              setIdx(0);
            }}
            className={`rounded-full border px-3 py-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.12em] ${k === prog ? "border-gold/60 bg-gold/10 text-gold" : "border-white/10 text-sand hover:text-bone"}`}
          >
            {k} · {PROGS[k].n}
          </button>
        ))}
      </div>

      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,1fr)]">
        <div className="max-h-[420px] overflow-y-auto rounded-[18px] border border-white/[0.08] bg-black/40 p-3">
          {p.lines.map((l, i) => (
            <button
              key={i}
              type="button"
              onClick={() => setIdx(i)}
              className={`grid w-full grid-cols-[22px_64px_minmax(0,1fr)] items-center gap-3 rounded-[10px] px-3 py-1.5 text-left text-[12.5px] ${i === idx ? "bg-gold/[0.12]" : "hover:bg-white/[0.03]"}`}
              style={MONO}
            >
              <span className="text-dust">{i}</span>
              <span className={i === idx ? "text-gold" : "text-dust"}>{l[2]}</span>
              <span className={i === idx ? "text-bone" : "text-sand"}>
                {l[0] && <span className="mr-2 text-gold">{l[0]}:</span>}
                {l[1]}
              </span>
            </button>
          ))}
          {p.notes[0] && <p className="mt-2 px-3 text-[11px] text-dust" style={MONO}>{p.notes[0].replace("tick bank 0:", "NCO:")}</p>}
        </div>

        <div>
          <div className="flex gap-[3px]">
            {Array.from({ length: 24 }, (_, j) => {
              const bit = 23 - j;
              const f = FIELDS.find((x) => bit <= x.from && bit >= x.to)!;
              const v = (word >>> bit) & 1;
              return (
                <motion.span
                  key={`${prog}-${idx}-${j}`}
                  initial={{ opacity: 0, y: -6 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: j * 0.012 }}
                  className="grid h-10 flex-1 place-items-center rounded-[5px] text-[12px]"
                  style={{ ...MONO, background: v ? `${f.c}40` : "rgba(255,255,255,0.03)", color: v ? f.c : "#4f5563", border: `1px solid ${f.c}33` }}
                >
                  {v}
                </motion.span>
              );
            })}
          </div>
          <div className="mt-2 flex gap-[3px] text-[9.5px] uppercase tracking-[0.1em]" style={MONO}>
            {FIELDS.map((f) => (
              <span key={f.k} className="text-center" style={{ flex: f.from - f.to + 1, color: f.c }}>
                {f.k} [{f.from}:{f.to}]
              </span>
            ))}
          </div>
          <div className="mt-6 grid grid-cols-2 gap-3">
            {[
              { k: "opcode", v: `${d.op} · ${OPS[d.op].k}` },
              { k: "tick", v: TICKS[d.tick] },
              { k: "side / delay", v: `0b${d.sd.toString(2).padStart(5, "0")}` },
              { k: "operands", v: `0x${d.a.toString(16).padStart(4, "0")}` },
            ].map((x) => (
              <div key={x.k} className="rounded-[14px] border border-white/[0.07] bg-white/[0.02] px-4 py-3">
                <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-dust">{x.k}</p>
                <p className="mt-1.5 text-[15px] text-bone" style={MONO}>
                  {x.v}
                </p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-[12.5px] leading-relaxed text-dust">{OPS[d.op].d}</p>
        </div>
      </div>

      <div className="mt-10 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-8">
        {OPS.map((o) => (
          <div key={o.op} className={`rounded-[12px] border px-3 py-2.5 ${o.op === d.op ? "border-gold/50 bg-gold/[0.08]" : "border-white/[0.06] bg-white/[0.015]"}`}>
            <p className="text-[11px] text-dust" style={MONO}>
              {o.op.toString(2).padStart(4, "0")}
            </p>
            <p className={`mt-1 text-[13.5px] ${o.k === "—" ? "text-dust" : "text-bone"}`} style={MONO}>
              {o.k}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
}
