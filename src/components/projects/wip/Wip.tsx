"use client";

import React from "react";
import { motion } from "framer-motion";
import { CARD, CardHead } from "../sajag/kit";

/*
 * Shared pieces for work-in-progress mission pages (Mk X ORBIT, Mk XI
 * SC-CORDIC): the dashed gold banner at the top, and the "in progress"
 * cards for the parts the user will send once the work is complete.
 */

export function WipBanner({ children }: { children: React.ReactNode }) {
  return (
    <div className="relative overflow-hidden rounded-[28px] border border-dashed border-[#E3B062]/45 bg-[#E3B062]/[0.04] px-7 py-6 sm:px-10">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
        <span className="inline-flex items-center gap-2 font-mono-tech text-[11px] uppercase tracking-[0.24em] text-gold">
          <span className="h-2 w-2 animate-pulse rounded-full bg-gold" />
          Work in progress
        </span>
        <p className="max-w-3xl text-[14px] leading-relaxed text-sand">{children}</p>
      </div>
    </div>
  );
}

export function Coming({ n, items, baselines }: { n: string; items: { k: string; d: string }[]; baselines: string[] }) {
  return (
    <div className={CARD}>
      <CardHead n={n} kicker="Coming when the work is done" title="The full story lands here" />
      <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {items.map((c, i) => (
          <motion.div
            key={c.k}
            initial={{ opacity: 0, y: 12 }}
            whileInView={{ opacity: 1, y: 0 }}
            viewport={{ once: true }}
            transition={{ delay: i * 0.08 }}
            className="relative overflow-hidden rounded-[20px] border border-dashed border-white/15 bg-black/20 p-6"
          >
            <span className="inline-flex items-center gap-2 font-mono-tech text-[9.5px] uppercase tracking-[0.18em] text-gold">
              <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-gold" />
              in progress
            </span>
            <p className="font-display mt-3 text-[24px] leading-none text-bone">{c.k}</p>
            <p className="mt-3 text-[13px] leading-relaxed text-dust">{c.d}</p>
            <div className="mt-5 space-y-2" aria-hidden>
              {[0.9, 0.7, 0.8].map((w, k) => (
                <span key={k} className="block h-2 rounded-full bg-white/[0.05]" style={{ width: `${w * 100}%` }} />
              ))}
            </div>
          </motion.div>
        ))}
      </div>
      <div className="mt-8">
        <p className="font-mono-tech text-[10px] uppercase tracking-[0.18em] text-dust">Baselines it will be measured against</p>
        <ul className="mt-3 space-y-1.5 text-[13px] leading-relaxed text-sand">
          {baselines.map((b) => (
            <li key={b}>{b}</li>
          ))}
        </ul>
      </div>
    </div>
  );
}
