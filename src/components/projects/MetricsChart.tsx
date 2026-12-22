"use client";

import React, { useRef } from "react";
import { motion, useInView } from "framer-motion";
import type { ProjectMetric } from "@/lib/content";

/** Results as instrument gauges: a hairline track, a gold needle, big numerals. */
export function MetricsChart({ metrics }: { metrics: ProjectMetric[] }) {
  const ref = useRef<HTMLDivElement | null>(null);
  const inView = useInView(ref, { once: true, margin: "-60px" });
  if (!metrics || metrics.length === 0) return null;

  return (
    <div ref={ref} className="plate ticks p-7 sm:p-10">
      <p className="label">Measured results</p>
      <div className="mt-8 grid gap-10 sm:grid-cols-2 lg:grid-cols-3">
        {metrics.map((m, idx) => {
          const max = m.baseline && m.baseline > 0 ? m.baseline : 100;
          const pct = Math.min(100, Math.max(3, (m.value / max) * 100));
          return (
            <div key={m.label}>
              <p className="font-display text-[43px] leading-[1.02] text-bone">
                {m.value}
                <span className="ml-1 text-[22px] text-dust">{(m.unit ?? "").trim()}</span>
              </p>
              <p className="mt-3 text-[14px] text-sand">{m.label}</p>
              <div className="relative mt-4 h-px w-full bg-line-strong">
                <motion.div
                  className="absolute top-0 left-0 h-px bg-gold"
                  initial={{ width: 0 }}
                  animate={inView ? { width: `${pct}%` } : { width: 0 }}
                  transition={{ duration: 1.1, delay: idx * 0.12, ease: [0.16, 1, 0.3, 1] }}
                />
                <motion.span
                  className="absolute -top-[3px] h-[7px] w-[7px] -translate-x-1/2 rounded-full bg-gold-soft shadow-[0_0_10px_var(--gold)]"
                  initial={{ left: 0 }}
                  animate={inView ? { left: `${pct}%` } : { left: 0 }}
                  transition={{ duration: 1.1, delay: idx * 0.12, ease: [0.16, 1, 0.3, 1] }}
                />
              </div>
              {m.baseline ? (
                <p className="font-mono-tech mt-2 text-[10.5px] text-dust">
                  of {m.baseline}
                  {m.unit ?? ""} reference
                </p>
              ) : null}
            </div>
          );
        })}
      </div>
    </div>
  );
}
