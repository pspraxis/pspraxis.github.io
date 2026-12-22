"use client";

import React, { useEffect, useRef } from "react";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { asset } from "@/lib/asset";

export const CUSTOM_POEM_SKIES = ["manas", "breathe-leaves-me", "mujhe-kya-milega"] as const;
export type CustomPoemSlug = (typeof CUSTOM_POEM_SKIES)[number];

/**
 * Dedicated full-viewport background films for individual poems on /poems/[slug].
 * Manas uses crimson gradients + feathered 9:16 lighten blend; Breathe Leaves Me
 * and Mujhe Kya Milega fill the viewport edge-to-edge with a readability scrim.
 */
export function PoemSky({ slug }: { slug: CustomPoemSlug }) {
  const { mode, ready } = useGraphics();
  const live = ready && mode === "high";
  const videoRef = useRef<HTMLVideoElement | null>(null);

  const fileMap: Record<CustomPoemSlug, string> = {
    manas: "manas",
    "breathe-leaves-me": "breathe_leaves_me",
    "mujhe-kya-milega": "mujhe_kya_milega",
  };
  const base = fileMap[slug];
  const mp4 = asset(`/video/${base}.mp4`);
  const poster = asset(`/video/${base}.jpg`);

  useEffect(() => {
    const v = videoRef.current;
    if (!live || !v) return;
    v.play().catch(() => {});
    const onVis = () => (document.hidden ? v.pause() : v.play().catch(() => {}));
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [live, mp4]);

  if (slug === "manas") {
    const edgeMask =
      "linear-gradient(to right, transparent 0%, rgba(0,0,0,0.45) 18%, black 34%, black 66%, rgba(0,0,0,0.45) 82%, transparent 100%)";

    return (
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-[#060103]"
      >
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
                src={mp4}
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

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-void"
    >
      {live ? (
        <video
          ref={videoRef}
          className="h-full w-full object-cover opacity-55"
          src={mp4}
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
          className="h-full w-full object-cover opacity-55"
        />
      )}

      {/* Atmospheric vignette & center readability scrim */}
      <div
        className="absolute inset-0"
        style={{
          background:
            "radial-gradient(ellipse 62% 76% at 50% 48%, rgba(3, 3, 4, 0.58) 0%, rgba(3, 3, 4, 0.34) 65%, rgba(3, 3, 4, 0.85) 100%)",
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
