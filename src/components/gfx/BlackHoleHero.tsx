"use client";

import React, { useEffect, useRef, useState } from "react";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import type { BlackHoleRenderer } from "@/lib/gl/BlackHoleRenderer";
import { asset } from "@/lib/asset";

interface Props {
  children?: React.ReactNode;
  className?: string;
}

/**
 * Full-bleed hero. A pre-rendered still of the same shader paints instantly
 * (and is all that low-power devices ever load); the live ray tracer is
 * imported only on capable devices, starts when the hero is on screen,
 * pauses when it is not, and cross-fades over the still once its first frame
 * is ready.
 */
export function BlackHoleHero({ children, className = "" }: Props) {
  const { mode, ready, reducedMotion } = useGraphics();
  const sectionRef = useRef<HTMLElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const rendererRef = useRef<BlackHoleRenderer | null>(null);
  const [liveReady, setLiveReady] = useState(false);
  const [failed, setFailed] = useState(false);
  const live = ready && mode === "high" && !failed;
  const showLive = live && liveReady;

  useEffect(() => {
    if (!live) return;
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section) return;
    let disposed = false;
    let cleanup = () => {};

    import("@/lib/gl/BlackHoleRenderer")
      .then(({ BlackHoleRenderer }) => {
        if (disposed) return;
        // Framing: on wide screens the hole sits right of the headline; on
        // portrait screens the camera pulls back and the hole rises above it.
        const frameFor = () => {
          const aspect = window.innerWidth / window.innerHeight;
          if (aspect > 1.25) return { shift: [Math.min(0.32, (aspect - 1) * 0.3), 0] as [number, number], distance: 1 };
          if (aspect > 0.9) return { shift: [0, 0.14] as [number, number], distance: 1.15 };
          return { shift: [0, 0.27] as [number, number], distance: 1.55 };
        };
        let r: BlackHoleRenderer;
        try {
          r = new BlackHoleRenderer(canvas, {
            shift: frameFor().shift,
            distance: frameFor().distance,
            still: reducedMotion,
            fixedTime: reducedMotion ? 4 : undefined,
            onReady: () => setLiveReady(true),
            onFail: () => setFailed(true),
          });
        } catch {
          setFailed(true);
          return;
        }
        rendererRef.current = r;

        let inView = true;
        const io = new IntersectionObserver(
          ([entry]) => {
            inView = entry.isIntersecting;
            if (inView && !document.hidden) r.play();
            else r.stop();
          },
          { threshold: 0.01 }
        );
        io.observe(section);

        const onScroll = () => {
          const rect = section.getBoundingClientRect();
          const t = Math.min(1, Math.max(0, -rect.top / Math.max(1, rect.height)));
          r.setScroll(t);
        };
        const onMove = (e: PointerEvent) => {
          r.setPointer((e.clientX / window.innerWidth) * 2 - 1, (e.clientY / window.innerHeight) * 2 - 1);
        };
        const onResize = () => {
          const f = frameFor();
          r.setShift(f.shift[0], f.shift[1]);
          r.setDistance(f.distance);
          if (reducedMotion) r.play();
        };
        const onVis = () => {
          if (document.hidden) r.stop();
          else if (inView) r.play();
        };
        window.addEventListener("scroll", onScroll, { passive: true });
        window.addEventListener("pointermove", onMove, { passive: true });
        window.addEventListener("resize", onResize);
        document.addEventListener("visibilitychange", onVis);
        onScroll();
        r.play();

        cleanup = () => {
          io.disconnect();
          window.removeEventListener("scroll", onScroll);
          window.removeEventListener("pointermove", onMove);
          window.removeEventListener("resize", onResize);
          document.removeEventListener("visibilitychange", onVis);
          r.dispose();
          rendererRef.current = null;
        };
      })
      .catch(() => setFailed(true));

    return () => {
      disposed = true;
      cleanup();
      setLiveReady(false);
    };
  }, [live, reducedMotion]);

  return (
    <section
      ref={sectionRef}
      className={`relative isolate h-[100svh] min-h-[640px] w-full overflow-hidden bg-void ${className}`}
    >
      {/* Still posters (landscape / portrait): instant paint + permanent fallback */}
      <div
        aria-hidden
        className="absolute inset-0 transition-opacity duration-[1400ms]"
        style={{ opacity: showLive ? 0 : 1 }}
      >
        <div
          className="absolute inset-0 bg-cover bg-center bg-no-repeat max-[900px]:hidden"
          style={{ backgroundImage: `url(${asset("/images/blackhole-poster.webp")})` }}
        />
        <div
          className="absolute inset-0 bg-cover bg-top bg-no-repeat min-[901px]:hidden"
          style={{ backgroundImage: `url(${asset("/images/blackhole-poster-portrait.webp")})` }}
        />
      </div>
      {live && (
        <canvas
          ref={canvasRef}
          aria-label="Real-time ray-traced black hole with an accretion disk"
          role="img"
          className="absolute inset-0 h-full w-full transition-opacity duration-[1400ms]"
          style={{ opacity: showLive ? 1 : 0 }}
        />
      )}
      {/* Legibility veil on the text side + fade into the page */}
      <div aria-hidden className="hero-veil pointer-events-none absolute inset-0" />
      <div className="relative z-10 h-full">{children}</div>
    </section>
  );
}
