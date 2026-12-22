"use client";

import React from "react";
import { motion } from "framer-motion";
import { GOLD, MONO, duoText, goldText, metalCard, silverText, softPill } from "../optimus/theme";

export { useFrameLoop } from "@/components/projects/air/useFrameLoop";

/** One chapter of the paper page: big numeral, kicker, metallic title. */
export function Chapter({
  n,
  kicker,
  title,
  lead,
  children,
  id,
}: {
  n: string;
  kicker: string;
  title: string;
  lead?: React.ReactNode;
  children: React.ReactNode;
  id?: string;
}) {
  return (
    <section id={id} className="relative scroll-mt-24 py-16 sm:py-24">
      <motion.div
        initial={{ opacity: 0, y: 28 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-80px" }}
        transition={{ duration: 1, ease: [0.16, 1, 0.3, 1] }}
        className="mb-10 grid gap-6 lg:grid-cols-12"
      >
        <div className="lg:col-span-4">
          <p className="flex items-center gap-3 text-[11px] tracking-[0.3em] uppercase" style={{ ...MONO, color: "#9EA4AD" }}>
            <span style={goldText} className="text-[13px] font-semibold">
              {n}
            </span>
            <span className="h-px w-10" style={{ background: `linear-gradient(90deg, ${GOLD}, transparent)` }} />
            {kicker}
          </p>
          <h2 className="font-display mt-5 text-[34px] leading-[1.02] sm:text-[48px]" style={duoText}>
            {title}
          </h2>
        </div>
        {lead && <div className="text-[16px] leading-[1.75] text-[#B7BCC4] lg:col-span-7 lg:col-start-6 lg:pt-10">{lead}</div>}
      </motion.div>
      {children}
    </section>
  );
}

export function Panel({ children, className = "", style }: { children: React.ReactNode; className?: string; style?: React.CSSProperties }) {
  return (
    <div className={`relative overflow-hidden rounded-[28px] p-5 sm:p-8 ${className}`} style={{ ...metalCard(), ...style }}>
      {children}
    </div>
  );
}

export function Pills<T extends string | number>({
  items,
  value,
  onChange,
  label,
  render,
  disabled,
}: {
  items: readonly T[];
  value: T;
  onChange: (v: T) => void;
  label?: string;
  render?: (v: T) => React.ReactNode;
  disabled?: (v: T) => boolean;
}) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {label && (
        <span className="mr-1 text-[10.5px] tracking-[0.24em] text-[#8E949D] uppercase" style={MONO}>
          {label}
        </span>
      )}
      <div className="relative flex flex-wrap gap-1 rounded-full p-1" style={softPill}>
        {items.map((it) => {
          const on = it === value;
          const off = disabled?.(it);
          return (
            <button
              key={String(it)}
              type="button"
              disabled={off}
              onClick={() => onChange(it)}
              className={`relative rounded-full px-3 py-1.5 text-[11.5px] tracking-[0.08em] transition-colors ${off ? "cursor-not-allowed opacity-30" : ""}`}
              style={{ ...MONO, color: on ? "#140F06" : "#C9CED6" }}
            >
              {on && (
                <motion.span
                  layoutId={`pill-${label ?? "x"}-${items.join("")}`}
                  className="absolute inset-0 rounded-full"
                  style={{ backgroundImage: "linear-gradient(110deg,#B88C46,#E3B062 40%,#FFF1CF 55%,#E3B062 75%)" }}
                  transition={{ type: "spring", stiffness: 420, damping: 36 }}
                />
              )}
              <span className="relative">{render ? render(it) : String(it)}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function Stat({ k, v, sub, gold }: { k: string; v: React.ReactNode; sub?: React.ReactNode; gold?: boolean }) {
  return (
    <div className="rounded-2xl p-4" style={softPill}>
      <p className="text-[10px] tracking-[0.24em] text-[#8E949D] uppercase" style={MONO}>
        {k}
      </p>
      <p className="font-display mt-2 text-[26px] leading-none sm:text-[30px]" style={gold ? goldText : silverText}>
        {v}
      </p>
      {sub && <p className="mt-2 text-[12px] leading-snug text-[#8E949D]">{sub}</p>}
    </div>
  );
}

export function Note({ children }: { children: React.ReactNode }) {
  return <p className="mt-5 text-[12.5px] leading-relaxed text-[#80868F]">{children}</p>;
}

export function Kbd({ children }: { children: React.ReactNode }) {
  return (
    <span className="rounded-md px-1.5 py-0.5 text-[12px] text-[#E4E7EC]" style={{ ...MONO, background: "rgba(255,255,255,0.06)" }}>
      {children}
    </span>
  );
}
