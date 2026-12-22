"use client";

import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/**
 * A full-width bone-coloured section (from Vast): black type, "+" marks in
 * the corners. It wipes in from the bottom as it scrolls up (from Seasats),
 * so moving from a dark page into a light one feels deliberate.
 */
export function LightSection({ children, className = "" }: { children: React.ReactNode; className?: string }) {
  const ref = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const st = ScrollTrigger.create({
      trigger: el,
      start: "top bottom",
      end: "top 35%",
      onUpdate: (s) => {
        const p = s.progress;
        const e = 1 - Math.pow(1 - p, 3);
        el.style.clipPath = `inset(0 ${(1 - e) * 6}% 0 ${(1 - e) * 6}% round ${(1 - e) * 28}px ${(1 - e) * 28}px 0 0)`;
      },
    });
    return () => st.kill();
  }, []);
  return (
    <section ref={ref} className={`theme-light relative ${className}`}>
      <span className="cross top-6 left-5 sm:left-8" aria-hidden />
      <span className="cross top-6 right-5 sm:right-8" aria-hidden />
      <span className="cross bottom-6 left-5 sm:left-8" aria-hidden />
      <span className="cross right-5 bottom-6 sm:right-8" aria-hidden />
      {children}
    </section>
  );
}
