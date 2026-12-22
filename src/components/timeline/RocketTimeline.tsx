"use client";

import React, { useRef } from "react";
import { motion, useReducedMotion, useScroll, useSpring } from "framer-motion";
import type { TimelineMeta } from "@/lib/content";

const PHASE_COLORS = ["#8FB3FF", "#A9C3FF", "#C9DAFE", "#F4F3EF"];

/**
 * The flight path: a glowing spine that is drawn as you scroll, with each
 * milestone as a waypoint lighting up as it enters the screen.
 */
export function RocketTimeline({ items }: { items: TimelineMeta[] }) {
  const reducedMotion = useReducedMotion();
  const ref = useRef<HTMLDivElement | null>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start 70%", "end 60%"] });
  const progress = useSpring(scrollYProgress, { stiffness: 80, damping: 24 });

  return (
    <div ref={ref} className="relative">
      <div className="absolute top-0 bottom-0 left-[7px] w-px bg-line md:left-[calc(25%+7px)]" aria-hidden />
      <motion.div
        aria-hidden
        className="absolute top-0 bottom-0 left-[7px] w-px origin-top md:left-[calc(25%+7px)]"
        style={{
          scaleY: reducedMotion ? 1 : progress,
          background: "linear-gradient(180deg, #2B4A8A, #8FB3FF 45%, #C9DAFE 80%, #FFFFFF)",
          boxShadow: "0 0 12px rgba(143,179,255,0.6)",
        }}
      />
      <ol className="space-y-24">
        {items.map((item, idx) => {
          const color = PHASE_COLORS[Math.min(PHASE_COLORS.length - 1, Math.round((idx / Math.max(1, items.length - 1)) * (PHASE_COLORS.length - 1)))];
          return (
            <motion.li
              key={item.slug}
              initial={reducedMotion ? false : { opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, margin: "-80px" }}
              transition={{ duration: 0.9, ease: [0.16, 1, 0.3, 1] }}
              className="relative grid gap-6 pl-10 md:grid-cols-4 md:gap-0 md:pl-0"
            >
              <div className="md:pr-12 md:text-right">
                <p className="font-display text-[46px] leading-[1.02] sm:text-[63px]" style={{ color }}>
                  {item.year}
                </p>
                <p className="label mt-3">{item.phase}</p>
              </div>
              <span
                aria-hidden
                className="absolute top-6 left-0 h-[15px] w-[15px] rounded-full border border-void md:left-[25%] md:top-10"
                style={{ background: `radial-gradient(circle at 35% 30%, #ffffff, ${color} 45%, #0b1424)`, boxShadow: `0 0 0 4px #030304, 0 0 22px ${color}` }}
              />
              <div className="md:col-span-3 md:pl-16">
                <p className="font-mono-tech text-[12px] text-dust">{item.institution}</p>
                <h2 className="font-display mt-3 text-[26px] leading-[1.05] text-bone sm:text-[35px]">{item.title}</h2>
                <p className="mt-4 max-w-2xl text-[16.5px] leading-relaxed text-sand">{item.summary}</p>
                {item.highlights.length > 0 && (
                  <ul className="mt-6 space-y-2 border-l border-line pl-5">
                    {item.highlights.map((h) => (
                      <li key={h} className="text-[15px] text-sand">
                        {h}
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </motion.li>
          );
        })}
      </ol>
    </div>
  );
}
