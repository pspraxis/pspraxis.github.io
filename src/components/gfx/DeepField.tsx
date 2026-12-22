"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { ORIGIN_SKY, sectorForPath } from "@/lib/navigation";
import type { DeepFieldRenderer } from "@/lib/gl/DeepFieldRenderer";

/** Fixed, full-viewport ambient sky behind every page. */
export function DeepField() {
  const { mode, ready, reducedMotion } = useGraphics();
  const pathname = usePathname();
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<DeepFieldRenderer | null>(null);
  const [failed, setFailed] = useState(false);
  const homeRef = useRef(true);
  const live = ready && mode === "high" && !failed;

  useEffect(() => {
    if (!live || !canvasRef.current) return;
    let disposed = false;
    let cleanup = () => {};
    import("@/lib/gl/DeepFieldRenderer")
      .then(({ DeepFieldRenderer }) => {
        if (disposed || !canvasRef.current) return;
        const sector = sectorForPath(window.location.pathname);
        const r = new DeepFieldRenderer(canvasRef.current, sector?.sky ?? ORIGIN_SKY, 0.5);
        rendererRef.current = r;
        // On the home page the ray-traced hero covers the sky: don't pay for both.
        const onScroll = () => {
          r.setScroll(window.scrollY);
          r.setSuspended(homeRef.current && window.scrollY < window.innerHeight * 0.85);
        };
        const onMove = (e: PointerEvent) =>
          r.setPointer(e.clientX / window.innerWidth - 0.5, e.clientY / window.innerHeight - 0.5);
        const onVis = () => (document.hidden ? r.stop() : reducedMotion ? r.still() : r.play());
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("pointermove", onMove, { passive: true });
        document.addEventListener("visibilitychange", onVis);
        onScroll();
        if (reducedMotion) r.still();
        else r.play();
        cleanup = () => {
          window.removeEventListener("scroll", onScroll);
          window.removeEventListener("pointermove", onMove);
          document.removeEventListener("visibilitychange", onVis);
          r.dispose();
          rendererRef.current = null;
        };
      })
      .catch(() => setFailed(true));
    return () => {
      disposed = true;
      cleanup();
    };
  }, [live, reducedMotion]);

  useEffect(() => {
    const sector = sectorForPath(pathname);
    rendererRef.current?.setPalette(sector?.sky ?? ORIGIN_SKY);
    homeRef.current = !sector;
    rendererRef.current?.setSuspended(!sector && window.scrollY < window.innerHeight * 0.85);
    if (reducedMotion) rendererRef.current?.still();
  }, [pathname, reducedMotion]);

  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
      <div className="sky-fallback absolute inset-0" />
      {live && (
        <canvas
          ref={canvasRef}
          className="absolute inset-0 h-full w-full opacity-0"
          data-live
        />
      )}
      <style>{`canvas[data-live]{animation:df-in 1.6s 0.2s forwards} @keyframes df-in{to{opacity:1}}`}</style>
    </div>
  );
}
