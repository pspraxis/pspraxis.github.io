"use client";

import { useEffect, useRef } from "react";

/** Call `cb(dt)` every animation frame while the element is on screen. */
export function useFrameLoop<T extends HTMLElement = HTMLDivElement>(cb: (dt: number) => void, active = true) {
  const ref = useRef<T | null>(null);
  const cbRef = useRef(cb);
  useEffect(() => {
    cbRef.current = cb;
  });
  useEffect(() => {
    const el = ref.current;
    if (!el || !active) return;
    let raf = 0;
    let last = 0;
    let visible = false;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    io.observe(el);
    const tick = (t: number) => {
      const dt = last ? Math.min(0.05, (t - last) / 1000) : 0;
      last = t;
      if (visible) cbRef.current(dt);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [active]);
  return ref;
}
