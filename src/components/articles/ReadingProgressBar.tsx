"use client";

import React, { useEffect, useRef } from "react";

/** A thin gold filament under the header that fills as you read. */
export function ReadingProgressBar() {
  const bar = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const onScroll = () => {
      const docHeight = document.documentElement.scrollHeight - window.innerHeight;
      const p = docHeight <= 0 ? 0 : Math.min(1, Math.max(0, window.scrollY / docHeight));
      if (bar.current) bar.current.style.transform = `scaleX(${p})`;
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <div className="fixed top-16 left-0 z-40 h-px w-full" aria-hidden>
      <div ref={bar} className="h-px w-full origin-left bg-gold shadow-[0_0_8px_var(--gold)]" style={{ transform: "scaleX(0)" }} />
    </div>
  );
}
