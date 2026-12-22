"use client";

import React, { useEffect, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import type { MemoryMeta } from "@/lib/content";
import { asset } from "@/lib/asset";

/**
 * A contact sheet of film frames, grouped by year. Frames sit a degree or
 * two off-axis like prints on a desk and straighten when you reach for them.
 */
export function MemoriesGallery({ memories }: { memories: MemoryMeta[] }) {
  const [selected, setSelected] = useState<MemoryMeta | null>(null);
  const years = Array.from(new Set(memories.map((m) => m.year))).sort((a, b) => b.localeCompare(a));

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setSelected(null);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  return (
    <>
      <div className="space-y-24">
        {years.map((year) => {
          const items = memories.filter((m) => m.year === year);
          return (
            <section key={year} className="grid gap-10 lg:grid-cols-12">
              <div className="lg:col-span-3">
                <p className="font-display sticky top-28 text-[63px] leading-[1.02] text-bone/90">{year}</p>
              </div>
              <div className="grid gap-10 sm:grid-cols-2 lg:col-span-9">
                {items.map((item, i) => (
                  <motion.button
                    key={item.slug}
                    type="button"
                    onClick={() => setSelected(item)}
                    initial={{ opacity: 0, y: 24, rotate: 0 }}
                    whileInView={{ opacity: 1, y: 0, rotate: i % 2 ? 1.2 : -1.4 }}
                    whileHover={{ rotate: 0, y: -6 }}
                    viewport={{ once: true, margin: "-60px" }}
                    transition={{ duration: 0.8, ease: [0.16, 1, 0.3, 1] }}
                    className="group bg-[#e9dfcc] p-3 pb-5 text-left shadow-[0_30px_60px_-30px_rgba(0,0,0,0.9)]"
                  >
                    <div className="overflow-hidden bg-void">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={asset(item.image)}
                        alt={item.title}
                        loading="lazy"
                        style={item.objectPosition ? { objectPosition: item.objectPosition } : undefined}
                        className="aspect-[4/3] w-full object-cover [filter:sepia(0.25)_saturate(0.9)] transition duration-700 group-hover:scale-[1.03] group-hover:[filter:none]"
                      />
                    </div>
                    <p className="font-display mt-4 text-[17px] leading-tight text-[#1b1510]">{item.title}</p>
                    <p className="mt-1 font-mono-tech text-[10.5px] tracking-[0.1em] text-[#6d604f] uppercase">
                      {item.date} · {item.location}
                    </p>
                  </motion.button>
                ))}
              </div>
            </section>
          );
        })}
      </div>

      <AnimatePresence>
        {selected && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setSelected(null)}
            className="fixed inset-0 z-[65] flex items-center justify-center bg-void/90 p-5 backdrop-blur-md"
            role="dialog"
            aria-modal="true"
            aria-label={selected.title}
          >
            <motion.figure
              initial={{ scale: 0.95, opacity: 0, y: 10 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.97, opacity: 0 }}
              transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
              onClick={(e) => e.stopPropagation()}
              className="relative w-full max-w-4xl"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={asset(selected.image)} alt={selected.title} className="max-h-[70vh] w-full object-contain" />
              <figcaption className="mt-6 grid gap-4 sm:grid-cols-12">
                <div className="sm:col-span-8">
                  <p className="font-display text-[24px] leading-tight text-bone">{selected.title}</p>
                  <p className="mt-2 text-[15px] text-sand">{selected.caption}</p>
                </div>
                <div className="font-mono-tech text-[11px] leading-6 tracking-[0.12em] text-dust uppercase sm:col-span-4 sm:text-right">
                  <div>{selected.date}</div>
                  <div>{selected.location}</div>
                  <button type="button" onClick={() => setSelected(null)} className="mt-3 text-sand hover:text-bone">
                    Close ×
                  </button>
                </div>
              </figcaption>
            </motion.figure>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
