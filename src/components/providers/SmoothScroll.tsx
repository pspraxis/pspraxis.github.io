"use client";

import React, { createContext, useContext, useEffect, useState } from "react";
import Lenis from "lenis";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { usePathname } from "next/navigation";
import { useGraphics } from "@/components/providers/GraphicsProvider";

gsap.registerPlugin(ScrollTrigger);

const LenisContext = createContext<Lenis | null>(null);

/**
 * Scroll friction: a section can ask for heavier scrolling while it is on
 * screen (1 = normal, lower = each wheel or swipe moves less). The time of the
 * last wheel or swipe is kept so a section can tell when the visitor is idle.
 */
const input = { friction: 1, last: 0 };
export function setScrollFriction(f: number) {
  input.friction = f;
}
export function lastScrollInput() {
  return input.last;
}

/**
 * Lenis smooth scroll on every page, driven by GSAP's ticker so that
 * ScrollTrigger timelines and the 3D scenes read the same scroll position on
 * the same frame. People who ask for reduced motion keep the browser's own
 * scrolling.
 */
export function SmoothScroll({ children }: { children: React.ReactNode }) {
  const { ready, reducedMotion } = useGraphics();
  const [lenis, setLenis] = useState<Lenis | null>(null);
  const pathname = usePathname();

  useEffect(() => {
    if (!ready || reducedMotion) return;
    const l = new Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.9,
      touchMultiplier: 1.4,
      virtualScroll: (d) => {
        input.last = performance.now();
        d.deltaX *= input.friction;
        d.deltaY *= input.friction;
        return true;
      },
    });
    l.on("scroll", ScrollTrigger.update);
    const tick = (time: number) => l.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);
    document.documentElement.classList.add("lenis");
    // eslint-disable-next-line react-hooks/set-state-in-effect -- publish the instance once
    setLenis(l);
    return () => {
      gsap.ticker.remove(tick);
      l.destroy();
      document.documentElement.classList.remove("lenis");
      setLenis(null);
    };
  }, [ready, reducedMotion]);

  // New page: start at the top and let ScrollTrigger re-measure.
  useEffect(() => {
    lenis?.scrollTo(0, { immediate: true });
    const id = window.setTimeout(() => ScrollTrigger.refresh(), 120);
    return () => window.clearTimeout(id);
  }, [pathname, lenis]);

  return <LenisContext.Provider value={lenis}>{children}</LenisContext.Provider>;
}

export function useLenis() {
  return useContext(LenisContext);
}
