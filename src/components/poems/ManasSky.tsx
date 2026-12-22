"use client";

import React, { useEffect, useRef } from "react";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { asset } from "@/lib/asset";

/**
 * Dedicated background for /poems/manas: blends the 9:16 video seamlessly
 * into deep crimson/red gradients using a feathered edge mask directly on the
 * media box + lighten blending so there is zero visible boundary.
 */
export function ManasSky() {
  const { mode, ready } = useGraphics();
  const live = ready && mode === "high";
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const poster = asset("/video/manas.jpg");

  useEffect(() => {
    const v = videoRef.current;
    if (!live || !v) return;
    v.play().catch(() => {});
    const onVis = () => (document.hidden ? v.pause() : v.play().catch(() => {}));
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [live]);

  const edgeMask =
    "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.45) 18%, black 34%, black 66%, rgba(0,0,0,0.45) 82%, transparent 100%)";

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#060103]"
    >
      {/* Seamless crimson & deep-red atmospheric gradients across the entire viewport */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 80% 68% at 50% 42%, rgba(125, 16, 26, 0.62) 0%, rgba(62, 8, 14, 0.84) 44%, rgba(18, 3, 6, 0.96) 78%, #040102 100%)",
        }}
      />
      <div
        className="absolute inset-0"
        style={{
          background:
            "linear-gradient(90deg, rgba(68, 8, 15, 0.55) 0%, transparent 30%, transparent 70%, rgba(68, 8, 15, 0.55) 100%)",
        }}
      />

      {/* Video container sized to the 9:16 video with feathered horizontal mask + lighten blend */}
      <div className="absolute inset-0 flex items-center justify-center mix-blend-lighten">
        <div
          className="relative h-full aspect-[9/16] max-w-full"
          style={{
            maskImage: edgeMask,
            WebkitMaskImage: edgeMask,
          }}
        >
          {live ? (
            <video
              ref={videoRef}
              className="h-full w-full object-cover opacity-90"
              src={asset("/video/manas.mp4")}
              poster={poster}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
            />
          ) : (
            // eslint-disable-next-line @next/next/no-img-element -- static export, plain still
            <img
              src={poster}
              alt=""
              className="h-full w-full object-cover opacity-90"
            />
          )}
        </div>
      </div>

      {/* Soft center scrim so poem typography stays crisp */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 56% 78% at 50% 48%, rgba(5, 2, 4, 0.52) 0%, rgba(5, 2, 4, 0.2) 68%, transparent 100%)",
        }}
      />
      <div
        className="absolute inset-x-0 bottom-0 h-40"
        style={{
          background: "linear-gradient(to bottom, transparent, #030304)",
        }}
      />
    </div>
  );
}
