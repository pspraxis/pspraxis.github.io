"use client";

import React, { useEffect, useRef, useState } from "react";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { asset } from "@/lib/asset";

interface Props {
  /** File name in /public/video, without extension */
  name: string;
  className?: string;
  children?: React.ReactNode;
}

/**
 * A contained looping film (e.g. the silicon fly-through on the home page),
 * shown whole at its own 16:9 shape: no crop, no re-encode, no overlay.
 * It only starts loading when it scrolls near the viewport, pauses off screen,
 * and shows its still frame in Lite mode.
 */
export function FilmBand({ name, className = "", children }: Props) {
  const { mode, ready } = useGraphics();
  const live = ready && mode === "high";
  const box = useRef<HTMLDivElement | null>(null);
  const vid = useRef<HTMLVideoElement | null>(null);
  const [near, setNear] = useState(false);
  const poster = asset(`/video/${name}.jpg`);

  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting) setNear(true);
        const v = vid.current;
        if (!v) return;
        if (e.isIntersecting) v.play().catch(() => {});
        else v.pause();
      },
      { rootMargin: "300px 0px" }
    );
    io.observe(el);
    return () => io.disconnect();
  }, [live]);

  return (
    <div ref={box} className={`relative aspect-video w-full overflow-hidden bg-void ${className}`}>
      {/* eslint-disable-next-line @next/next/no-img-element -- static export, plain still */}
      <img src={poster} alt="" aria-hidden className="absolute inset-0 h-full w-full object-contain" />
      {live && near && (
        <video
          ref={vid}
          className="absolute inset-0 h-full w-full object-contain"
          src={asset(`/video/${name}.mp4`)}
          muted
          loop
          playsInline
          autoPlay
          preload="auto"
          aria-hidden
        />
      )}
      <div className="relative z-10 h-full">{children}</div>
    </div>
  );
}
