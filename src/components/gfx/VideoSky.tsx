"use client";

import React, { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { useReducedMotion } from "framer-motion";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { sectorForPath } from "@/lib/navigation";
import { asset } from "@/lib/asset";

/**
 * The film behind each sector page. Each sector has its own original stock
 * file (see `video` in navigation.ts); only the current one is loaded. It
 * sits at the top of the page at the full width of the window and at the
 * film's own 16:9 shape, so the whole frame is visible edge to edge: nothing
 * cropped, no side bars, no overlay. It scrolls away with the page title.
 * Lite mode shows the poster. The home page has its own hero.
 */
/**
 * Per-film framing, CSS only (the file is never changed). canvas_lab.mp4 is
 * 3D Dalla's clip, used with their permission: the user asked for the corner
 * mark (lower right, ~84 % across, ~86-96 % down) to be framed out, so the film
 * is scaled 1.24x from its top-left corner and the creator is credited in text.
 */
const FRAMING: Record<string, { scale: number; credit: string }> = {
  canvas_lab: { scale: 1.24, credit: "Video · 3D Dalla" },
};

/**
 * Vertical films turned to lie across the 16:9 frame, in degrees clockwise (90 or 270). A 9:16
 * film turned this way fits the frame exactly, so nothing is cut off.
 */
const ROTATE: Record<string, number> = {
  thought_nebula: 90,
};

export function VideoSky() {
  const { mode, ready } = useGraphics();
  const pathname = usePathname();
  const sector = sectorForPath(pathname);
  // Project detail pages and custom poem pages open on their own dedicated scene.
  const isProjectDetail = /^\/(projects|research)\/[^/]+\/?$/.test(pathname ?? "");
  const isCustomPoem = /^\/poems\/(manas|breathe-leaves-me|mujhe-kya-milega)\/?$/.test(pathname ?? "");
  const name = isProjectDetail || isCustomPoem ? null : (sector?.video ?? null);
  const isEventHorizon = sector?.id === "about";
  const live = ready && mode === "high";
  const reducedMotion = useReducedMotion();
  const [parallax, setParallax] = useState({ x: 0, y: 0 });

  useEffect(() => {
    if (!isEventHorizon || reducedMotion) {
      setParallax({ x: 0, y: 0 });
      return;
    }
    let rafId = 0;
    let targetX = 0;
    let targetY = 0;
    let curX = 0;
    let curY = 0;

    const onMove = (e: MouseEvent) => {
      targetX = (e.clientX / window.innerWidth - 0.5) * 20; // +/- 10px
      targetY = (e.clientY / window.innerHeight - 0.5) * 14; // +/- 7px
    };

    const tick = () => {
      curX += (targetX - curX) * 0.06;
      curY += (targetY - curY) * 0.06;
      setParallax({ x: curX, y: curY });
      rafId = requestAnimationFrame(tick);
    };

    window.addEventListener("mousemove", onMove, { passive: true });
    rafId = requestAnimationFrame(tick);
    return () => {
      window.removeEventListener("mousemove", onMove);
      cancelAnimationFrame(rafId);
    };
  }, [isEventHorizon, reducedMotion]);

  if (!name) return null;
  return (
    <div
      aria-hidden
      className="pointer-events-none absolute inset-x-0 top-0 z-0 aspect-video w-full overflow-hidden bg-void"
    >
      <div
        className="absolute inset-0 will-change-transform"
        style={
          isEventHorizon && !reducedMotion
            ? {
                transform: `translate3d(${parallax.x.toFixed(2)}px, ${parallax.y.toFixed(2)}px, 0) scale(1.03)`,
              }
            : undefined
        }
      >
        <Film key={name} name={name} live={live} />
      </div>

      {/* Every sector page: separate the text from the film without touching
          the video itself. A ~18% overall dim, a dark scrim rising from the
          bottom-left where the headline sits (clear at the top-right so the
          black hole stays vivid), and a fade into the page black at the bottom. */}
      <>
          <div className="pointer-events-none absolute inset-0 bg-black/[0.18]" />
          <div
            className="pointer-events-none absolute inset-0"
            style={{
              background:
                "linear-gradient(to top right, rgba(3,3,4,0.85) 0%, rgba(3,3,4,0.62) 30%, rgba(3,3,4,0.22) 55%, transparent 75%)",
            }}
          />
          <div
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[28%]"
            style={{ background: "linear-gradient(to bottom, transparent, #030304)" }}
          />
      </>
    </div>
  );
}

function Film({ name, live }: { name: string; live: boolean }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const poster = asset(`/video/${name}.jpg`);
  const turn = ROTATE[name];
  const fit = turn ? "absolute top-1/2 left-1/2 max-w-none object-contain" : "h-full w-full object-contain";
  const turned: React.CSSProperties | undefined = turn
    ? { width: "100cqh", height: "100cqw", transform: `translate(-50%, -50%) rotate(${turn}deg)` }
    : undefined;

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const onVis = () => (document.hidden ? v.pause() : v.play().catch(() => {}));
    document.addEventListener("visibilitychange", onVis);
    v.play().catch(() => {});
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [live]);

  return (
    <div className="sky-film absolute inset-0" style={FRAMING[name] ? { transform: `scale(${FRAMING[name].scale})`, transformOrigin: "0 0" } : turn ? { containerType: "size" } : undefined}>
      {live ? (
        <video
          ref={ref}
          className={fit}
          style={turned}
          src={asset(`/video/${name}.mp4`)}
          poster={poster}
          autoPlay
          muted
          loop
          playsInline
          preload="auto"
        />
      ) : (
        // eslint-disable-next-line @next/next/no-img-element -- static export, plain still
        <img src={poster} alt="" className={fit} style={turned} />
      )}
    </div>
  );
}
