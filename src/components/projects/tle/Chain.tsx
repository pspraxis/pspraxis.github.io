"use client";

import React, { useMemo, useState } from "react";
import { BONE, CARD, CardHead, GOLD, ICE, ICE2, MONO, Pills } from "../sajag/kit";
import { useFrameLoop } from "../air/useFrameLoop";
import { crcBits, nrzi, stuff, toBits } from "./sim";

/*
 * 07 · The TX coding chain: CRC → bit stuffer → line encoder → pin, with the
 * settings of the repo's can_tx, usb_ls_tx and manchester_tx examples. The
 * CRC is the chip's Galois LFSR (docs/isa.md section 5).
 */

type Mode = "can" | "usb" | "man";

const MODES: { k: Mode; label: string; dir: string; crc?: { poly: number; w: number; name: string }; stuffN: number; stuffMode: "ones" | "identical"; enc: "nrz" | "nrzi" | "man"; diff: boolean; src: string[] }[] = [
  {
    k: "can",
    label: "CAN",
    dir: ".tick 1000000",
    crc: { poly: 0x4599, w: 15, name: "CRC-15 · 0x4599" },
    stuffN: 5,
    stuffMode: "identical",
    enc: "nrz",
    diff: false,
    src: [".encoder nrz", ".stuff 5 identical", ".crc poly=0x4599 width=15", ".readback   ; arbitration"],
  },
  {
    k: "usb",
    label: "USB LS",
    dir: ".tick 1500000",
    stuffN: 6,
    stuffMode: "ones",
    enc: "nrzi",
    diff: true,
    src: [".encoder nrzi pin 0 diff", ".stuff 6 ones", "; CRC bits come from the host", "set sym, 0   ; SE0 end of packet"],
  },
  {
    k: "man",
    label: "Manchester",
    dir: ".tick 10000000",
    stuffN: 0,
    stuffMode: "ones",
    enc: "man",
    diff: false,
    src: [".encoder manchester", "; 0 = high→low, 1 = low→high", "; the 10BASE-T line code", "out enc, 1"],
  },
];

function Cells({ bits, color, mark, cursor, label }: { bits: { b: number; s?: boolean; c?: boolean }[]; color: string; mark?: string; cursor: number; label: string }) {
  return (
    <div>
      <p className="mb-2 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-dust">{label}</p>
      <div className="flex flex-wrap gap-[3px]">
        {bits.map((x, i) => (
          <span
            key={i}
            className="grid h-6 w-[18px] place-items-center rounded-[4px] text-[11px] transition-colors"
            style={{
              ...MONO,
              background: i < cursor ? (x.s ? `${ICE}55` : x.c ? `${GOLD}33` : "rgba(255,255,255,0.07)") : "rgba(255,255,255,0.025)",
              color: x.s ? ICE2 : x.c ? GOLD : i < cursor ? BONE : "#555b68",
              outline: x.s ? `1px solid ${ICE}` : undefined,
            }}
            title={x.s ? "stuff bit" : x.c ? "CRC bit" : "data bit"}
          >
            {x.b}
          </span>
        ))}
        {mark && <span className="ml-2 self-center text-[11px] text-dust">{mark}</span>}
      </div>
      <span className="sr-only">{color}</span>
    </div>
  );
}

export function Chain() {
  const [mode, setMode] = useState<Mode>("can");
  const [text, setText] = useState("TLE");
  const [cursor, setCursor] = useState(0);
  const m = MODES.find((x) => x.k === mode)!;

  const r = useMemo(() => {
    const bytes = Array.from(text.slice(0, 4)).map((c) => c.charCodeAt(0) & 0xff);
    const data = bytes.flatMap((v) => (m.k === "usb" ? toBits(v, 8).reverse() : toBits(v, 8)));
    const crc = m.crc ? toBits(crcBits(data, m.crc.poly, m.crc.w), m.crc.w) : [];
    const framed = [...data.map((b) => ({ b, c: false })), ...crc.map((b) => ({ b, c: true }))];
    const st = m.stuffN ? stuff(framed.map((x) => x.b), m.stuffN, m.stuffMode) : framed.map((x) => ({ b: x.b, s: false }));
    // keep the CRC colouring through stuffing
    let k = 0;
    const stuffed = st.map((x) => (x.s ? { b: x.b, s: true } : { b: x.b, c: framed[k++]?.c }));
    const lineBits = stuffed.map((x) => x.b);
    const line = m.enc === "nrzi" ? nrzi(lineBits) : lineBits;
    const nStuff = st.filter((x) => x.s).length;
    const resid = m.crc ? crcBits([...data, ...crc], m.crc.poly, m.crc.w) : null;
    return { data, crc, framed, stuffed, line, nStuff, resid };
  }, [text, m]);

  const total = r.stuffed.length;
  const ref = useFrameLoop((dt) => {
    setCursor((c) => {
      const n = c + dt * 14;
      return n > total + 10 ? 0 : n;
    });
  });
  const cur = Math.floor(cursor);

  const W = 960;
  const bw = (W - 40) / Math.max(1, total);
  const half = m.enc === "man";
  const wave = (inv: boolean) => {
    const pts: string[] = [];
    for (let i = 0; i < Math.min(cur, total); i++) {
      const x0 = 20 + i * bw;
      if (half) {
        const b = r.line[i];
        const a1 = (b ? 0 : 1) ^ (inv ? 1 : 0);
        const a2 = (b ? 1 : 0) ^ (inv ? 1 : 0);
        pts.push(`${x0},${a1 ? 12 : 52}`, `${x0 + bw / 2},${a1 ? 12 : 52}`, `${x0 + bw / 2},${a2 ? 12 : 52}`, `${x0 + bw},${a2 ? 12 : 52}`);
      } else {
        const v = r.line[i] ^ (inv ? 1 : 0);
        pts.push(`${x0},${v ? 12 : 52}`, `${x0 + bw},${v ? 12 : 52}`);
      }
    }
    return pts.join(" ");
  };

  return (
    <div className={CARD} ref={ref}>
      <CardHead n="07" kicker="Algorithm · the coding chain" title="Stuffing, CRC and line codes in hardware, set by four directives">
        <Pills id="tle-chain" items={MODES.map((x) => ({ k: x.k, label: x.label }))} value={mode} onChange={(k) => { setMode(k); setCursor(0); }} />
      </CardHead>
      <p className="mt-6 max-w-3xl text-[15px] leading-relaxed text-sand">
        A program just writes data with <span style={MONO}>out enc, 1</span>. The chain adds the CRC, inserts stuff bits (which never enter the CRC), encodes the line
        and drives the pin, and <span style={MONO}>out enc</span> completes only at a bit boundary with no stuff bit due, so a program can never run ahead of the wire.
      </p>

      <div className="mt-8 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
        <div className="space-y-4">
          <label className="block">
            <span className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-dust">data (up to 4 characters)</span>
            <input
              value={text}
              maxLength={4}
              onChange={(e) => {
                setText(e.target.value || " ");
                setCursor(0);
              }}
              className="lux-input mt-2 w-full rounded-[12px] border border-white/10 bg-black/40 px-4 py-2.5 text-[15px] text-bone outline-none focus:border-gold/50"
              style={MONO}
            />
          </label>
          <div className="rounded-[14px] border border-white/[0.07] bg-black/40 px-4 py-3 text-[12px] leading-[1.8] text-blue-soft" style={MONO}>
            {m.dir}
            {m.src.map((l) => (
              <div key={l}>{l}</div>
            ))}
          </div>
          <div className="space-y-1.5 text-[12.5px]" style={MONO}>
            <p className="text-dust">
              data bits <span className="text-bone">{r.data.length}</span>
            </p>
            {m.crc && (
              <p className="text-dust">
                {m.crc.name} <span className="text-gold">+{m.crc.w}</span>
              </p>
            )}
            {m.stuffN > 0 && (
              <p className="text-dust">
                stuff bits <span className="text-blue-soft">+{r.nStuff}</span>
              </p>
            )}
            {r.resid !== null && (
              <p className="text-dust">
                RX residue <span className="text-bone">{r.resid === 0 ? "0 → crc_ok" : r.resid}</span>
              </p>
            )}
          </div>
        </div>

        <div className="space-y-5">
          <Cells label={m.crc ? "1 · data + CRC" : "1 · data bits"} bits={r.framed} color={BONE} cursor={r.framed.length} />
          {m.stuffN > 0 && <Cells label={`2 · after stuffing (${m.stuffMode === "ones" ? `a 0 after ${m.stuffN} ones` : `the complement after ${m.stuffN} identical bits`})`} bits={r.stuffed} color={ICE} cursor={cur} />}
          <div>
            <p className="mb-2 font-mono-tech text-[10px] uppercase tracking-[0.2em] text-dust">
              {m.stuffN > 0 ? "3" : "2"} · on the pin ({m.enc === "nrzi" ? "NRZI: toggle on 0" : m.enc === "man" ? "Manchester: a transition in every bit" : "NRZ"})
            </p>
            <div className="overflow-hidden rounded-[14px] border border-white/[0.08] bg-[#05060a] p-3">
              <svg viewBox={`0 0 ${W} ${m.diff ? 130 : 64}`} className="w-full" preserveAspectRatio="none" aria-label="Line waveform">
                {r.stuffed.map((x, i) => (x.s && i < cur ? <rect key={i} x={20 + i * bw} y={4} width={bw} height={m.diff ? 122 : 56} fill={ICE} opacity={0.12} /> : null))}
                <polyline fill="none" stroke={ICE2} strokeWidth={2} points={wave(false)} />
                {m.diff && (
                  <g transform="translate(0 66)">
                    <polyline fill="none" stroke={GOLD} strokeWidth={2} points={wave(true)} />
                  </g>
                )}
              </svg>
              {m.diff && (
                <p className="mt-1 text-[11px] text-dust" style={MONO}>
                  <span className="text-blue-soft">D−</span> lane pin 0 · <span className="text-gold">D+</span> pin 1 = complement (diff)
                </p>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
