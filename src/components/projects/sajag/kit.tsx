"use client";

import React from "react";
import { motion } from "framer-motion";

/*
 * Shared pieces for the Mk VII · Sajag page. Every number on that page comes
 * from github.com/PiyushSingh0014/ps3-guardian-arm (README, results/ and the
 * Phase 1 report). Where a value is only there to show how a step works, the
 * card says "illustrative".
 */

export const CARD = "lux-card relative overflow-hidden rounded-[28px] border border-white/[0.08] bg-[#090a0e] p-7 sm:p-12";
export const MONO = { fontFamily: "var(--font-plex-mono), monospace" } as const;
export const GOLD = "#E3B062";
export const ICE = "#8FB3FF";
export const ICE2 = "#C9DAFE";
export const BONE = "#F4F3EF";
/* verdict colours, from the app's own colors.xml */
export const DANGER = "#FF5D52";
export const WARN = "#F5C64A";
export const SAFE = "#3FD08A";

export type Verdict = "safe" | "suspicious" | "dangerous";
export const VCOL: Record<Verdict, string> = { safe: SAFE, suspicious: WARN, dangerous: DANGER };
export const verdictOf = (s: number): Verdict => (s >= 0.8 ? "dangerous" : s >= 0.5 ? "suspicious" : "safe");

export const r1 = (v: number) => Math.round(v * 10) / 10;

export function CardHead({ n, kicker, title, children }: { n: string; kicker: string; title?: React.ReactNode; children?: React.ReactNode }) {
  return (
    <div className="flex flex-wrap items-end justify-between gap-5">
      <div>
        <p className="flex items-center gap-3 font-mono-tech text-[10.5px] uppercase tracking-[0.3em] text-dust">
          <span className="text-gold">{n}</span>
          <span className="h-px w-8 bg-line-strong" />
          {kicker}
        </p>
        {title && <h3 className="font-display mt-4 max-w-3xl text-[26px] leading-[1.05] text-bone sm:text-[34px]">{title}</h3>}
      </div>
      {children}
    </div>
  );
}

export function Pills<T extends string>({ items, value, onChange, id }: { items: { k: T; label: string }[]; value: T; onChange: (k: T) => void; id: string }) {
  return (
    <div className="glass-pill flex flex-wrap gap-1 rounded-full p-1">
      {items.map((it) => (
        <button
          key={it.k}
          type="button"
          onClick={() => onChange(it.k)}
          aria-pressed={value === it.k}
          className={`relative h-8 rounded-full px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.16em] transition-colors ${
            value === it.k ? "text-void" : "text-sand hover:text-bone"
          }`}
        >
          {value === it.k && <motion.span layoutId={id} className="absolute inset-0 rounded-full bg-bone" transition={{ type: "spring", stiffness: 400, damping: 34 }} />}
          <span className="relative">{it.label}</span>
        </button>
      ))}
    </div>
  );
}

export function Eq({ children }: { children: React.ReactNode }) {
  return <div className="mt-4 overflow-x-auto rounded-[14px] border border-white/[0.07] bg-black/40 px-4 py-3 font-mono-tech text-[12.5px] leading-relaxed text-blue-soft">{children}</div>;
}

export function Tag({ children, color = ICE }: { children: React.ReactNode; color?: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 font-mono-tech text-[10px] uppercase tracking-[0.14em]" style={{ borderColor: `${color}55`, color }}>
      {children}
    </span>
  );
}

export function VerdictBadge({ v, small }: { v: Verdict; small?: boolean }) {
  return (
    <span
      className={`inline-flex items-center gap-1.5 rounded-full font-mono-tech uppercase tracking-[0.16em] ${small ? "px-2 py-0.5 text-[9.5px]" : "px-3 py-1 text-[10.5px]"}`}
      style={{ background: `${VCOL[v]}1f`, color: VCOL[v], border: `1px solid ${VCOL[v]}55` }}
    >
      <span className="h-1.5 w-1.5 rounded-full" style={{ background: VCOL[v] }} />
      {v}
    </span>
  );
}

/** Horizontal bar with a label and value, for result charts. */
export function Bar({ label, value, max = 100, unit = "%", color = ICE, note, sub }: { label: string; value: number; max?: number; unit?: string; color?: string; note?: string; sub?: string }) {
  return (
    <div>
      <div className="flex items-baseline justify-between gap-3 text-[13px]">
        <span className="text-sand">
          {label} {sub && <span className="text-dust">{sub}</span>}
        </span>
        <span className="font-mono-tech text-bone">
          {value}
          {unit}
          {note && <span className="ml-2 text-dust">{note}</span>}
        </span>
      </div>
      <div className="lux-track relative mt-2 h-2 overflow-hidden rounded-full bg-white/[0.06]">
        <motion.div
          className="absolute inset-y-0 left-0 rounded-full"
          style={{ background: color }}
          initial={{ width: 0 }}
          whileInView={{ width: `${Math.min(100, (value / max) * 100)}%` }}
          viewport={{ once: true, margin: "-40px" }}
          transition={{ duration: 1.1, ease: [0.2, 0.7, 0.2, 1] }}
        />
      </div>
    </div>
  );
}

export function Stat({ v, k, color = BONE, s }: { v: string; k: string; color?: string; s?: string }) {
  return (
    <div className="bg-[#07080c]/95 px-6 py-6">
      <p className="font-display text-[34px] leading-none sm:text-[40px]" style={{ color }}>
        {v}
      </p>
      <p className="mt-3 text-[13.5px] leading-snug text-bone">{k}</p>
      {s && <p className="mt-1.5 font-mono-tech text-[10.5px] uppercase tracking-[0.14em] text-dust">{s}</p>}
    </div>
  );
}
