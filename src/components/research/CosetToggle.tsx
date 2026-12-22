"use client";

import React, { useState } from "react";

/**
 * CoMPASS, in one picture: a wideband input feeds 13 multicoset branches (a
 * delay and a low-rate ADC each). As SNR rises the graded dynamic-coset ladder
 * steps down to 5 active cosets, for 2.61x less energy per decision.
 */
const M = 13;
const ACTIVE: Record<"low" | "high", number[]> = {
  low: [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
  high: [0, 2, 5, 8, 11],
};

export function CosetToggle() {
  const [snr, setSnr] = useState<"low" | "high">("low");
  const on = new Set(ACTIVE[snr]);
  const n = on.size;
  const rowH = 26;
  const top = 30;
  const h = top * 2 + rowH * (M - 1);

  return (
    <figure className="plate ticks p-4 sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div role="tablist" aria-label="Channel condition" className="inline-flex border border-line-strong">
          {(["low", "high"] as const).map((k) => (
            <button
              key={k}
              role="tab"
              aria-selected={snr === k}
              onClick={() => setSnr(k)}
              className={`h-10 px-4 font-mono-tech text-[12px] tracking-[0.14em] uppercase transition-colors ${
                snr === k ? "bg-bone text-void" : "text-sand hover:text-bone"
              }`}
            >
              {k === "low" ? "Low SNR" : "High SNR"}
            </button>
          ))}
        </div>
        <div className="flex gap-6 font-mono-tech text-[13px] text-bone">
          <span>
            Active cosets <span className="text-blue-soft">{n}/{M}</span>
          </span>
          <span>
            Energy per decision <span className="text-gold">{snr === "low" ? "1×" : "2.61× lower"}</span>
          </span>
        </div>
      </div>

      <svg viewBox={`0 0 760 ${h}`} className="mt-6 w-full" role="img" aria-label={`${n} of ${M} coset branches active`}>
        <text x="8" y={h / 2 - 14} className="fill-[var(--sand)]" fontSize="11" fontFamily="var(--font-plex-mono)">
          6.46–9 GHz
        </text>
        <text x="8" y={h / 2 + 2} className="fill-[var(--dust)]" fontSize="11" fontFamily="var(--font-plex-mono)">
          RF input
        </text>
        <line x1="90" y1={h / 2} x2="130" y2={h / 2} stroke="var(--bone)" strokeWidth="1.5" />
        <line x1="130" y1={top} x2="130" y2={top + rowH * (M - 1)} stroke="var(--line-strong)" />
        {Array.from({ length: M }, (_, i) => {
          const y = top + i * rowH;
          const a = on.has(i);
          const col = a ? "var(--blue)" : "var(--dust)";
          return (
            <g key={i} style={{ opacity: a ? 1 : 0.28, transition: "opacity .5s" }}>
              <line x1="130" y1={y} x2="210" y2={y} stroke={col} strokeWidth="1.2" />
              <rect x="210" y={y - 11} width="70" height="22" fill="var(--ink)" stroke={col} />
              <text x="245" y={y + 4} textAnchor="middle" fontSize="10.5" fill="var(--bone)" fontFamily="var(--font-plex-mono)">
                z^-{i}
              </text>
              <line x1="280" y1={y} x2="330" y2={y} stroke={col} strokeWidth="1.2" />
              <rect x="330" y={y - 11} width="70" height="22" fill="var(--ink)" stroke={col} />
              <text x="365" y={y + 4} textAnchor="middle" fontSize="10.5" fill="var(--bone)" fontFamily="var(--font-plex-mono)">
                ADC
              </text>
              <line x1="400" y1={y} x2="480" y2={y} stroke={col} strokeWidth="1.2" strokeDasharray={a ? "4 4" : "0"}>
                {a && <animate attributeName="stroke-dashoffset" from="8" to="0" dur="0.6s" repeatCount="indefinite" />}
              </line>
              <text x="412" y={y - 5} fontSize="9" fill={a ? "var(--blue-soft)" : "var(--dust)"} fontFamily="var(--font-plex-mono)">
                {a ? "on" : "off"}
              </text>
            </g>
          );
        })}
        <rect x="480" y={top - 11} width="120" height={rowH * (M - 1) + 22} fill="var(--ink)" stroke="var(--line-strong)" />
        <text x="540" y={h / 2 - 6} textAnchor="middle" fontSize="11" fill="var(--bone)" fontFamily="var(--font-plex-mono)">
          Sub-Nyquist
        </text>
        <text x="540" y={h / 2 + 10} textAnchor="middle" fontSize="11" fill="var(--bone)" fontFamily="var(--font-plex-mono)">
          recovery
        </text>
        <line x1="600" y1={h / 2} x2="640" y2={h / 2} stroke="var(--bone)" strokeWidth="1.5" />
        <rect x="640" y={h / 2 - 16} width="110" height="32" fill="var(--ink)" stroke="var(--gold)" />
        <text x="695" y={h / 2 + 4} textAnchor="middle" fontSize="11" fill="var(--gold)" fontFamily="var(--font-plex-mono)">
          Adaptive CFAR
        </text>
      </svg>
      <figcaption className="mt-4 text-[13px] leading-relaxed text-dust">
        {snr === "low"
          ? "Weak signals: all 13 coset branches sample so the spectrum can still be recovered (Pd 0.90 at −7.19 dB SNR)."
          : "Strong signals: the graded coset ladder steps down to 5 branches. Fewer low-rate ADCs run, cutting energy per decision by 2.61× while the CFAR detector holds the false-alarm rate."}{" "}
        Which branches switch off is drawn for illustration.
      </figcaption>
    </figure>
  );
}
