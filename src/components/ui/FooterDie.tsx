"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { useGraphics } from "@/components/providers/GraphicsProvider";

const Scene = dynamic(() => import("@/components/home/core/FooterDieScene").then((m) => m.FooterDieScene), { ssr: false });

/** The original die, powered on and slowly turning, for the footer; visitors can grab and spin it. */
export function FooterDie({ className = "" }: { className?: string }) {
  const { ready, mode, tier } = useGraphics();
  const ref = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [seen, setSeen] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        setInView(e.isIntersecting);
        if (e.isIntersecting) setSeen(true);
      },
      { rootMargin: "100px 0px" },
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);
  const live = ready && mode === "high" && tier > 0;
  return (
    <div ref={ref} className={`relative ${className}`} aria-hidden>
      {live && seen ? <Scene active={inView} /> : <div className="footer-die-still" />}
    </div>
  );
}
