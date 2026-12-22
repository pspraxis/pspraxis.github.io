"use client";

import React, { useEffect, useRef, type CSSProperties } from "react";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { asset } from "@/lib/asset";

const TITLING: CSSProperties = { fontFamily: "var(--font-titling), Georgia, serif", fontWeight: 500 };

/** One white for the whole title; the soft shadow only lifts it off the film. */
const WHITE = "#F4F3EF";
const LIFT = "0 2px 30px rgba(0,0,0,0.6)";

/**
 * First look: the original black_hole4 film with the name in the middle. On
 * wide screens the hero takes the full window width at the film's own 16:9
 * shape, so the whole frame fills it edge to edge (no crop, no side bars,
 * no re-encode). Phones keep a full-height screen with the film across it.
 * Lite mode shows the film's first frame.
 */
export function HomeHero() {
  const { mode, ready } = useGraphics();
  const live = ready && mode === "high";
  const videoRef = useRef<HTMLVideoElement | null>(null);

  useEffect(() => {
    const v = videoRef.current;
    if (!live || !v) return;
    v.play().catch(() => { });
    const onVis = () => (document.hidden ? v.pause() : v.play().catch(() => { }));
    document.addEventListener("visibilitychange", onVis);
    return () => document.removeEventListener("visibilitychange", onVis);
  }, [live]);

  const poster = asset("/video/black_hole4.jpg");

  return (
    <section className="relative isolate h-[100svh] min-h-[560px] w-full overflow-hidden bg-void md:aspect-video md:h-auto md:min-h-0">
      {/* The film's bottom rows fade into black so it meets the dive below
          without a hard line (CSS mask only; the video file is untouched). */}
      <div
        className="absolute inset-0"
        style={{
          maskImage: "linear-gradient(to bottom, #000 84%, transparent 100%)",
          WebkitMaskImage: "linear-gradient(to bottom, #000 84%, transparent 100%)",
        }}
      >
        {live ? (
          <video
            ref={videoRef}
            className="h-full w-full object-contain"
            src={asset("/video/black_hole4.mp4")}
            poster={poster}
            muted
            loop
            playsInline
            autoPlay
            preload="auto"
            aria-label="A black hole with its glowing accretion disk"
          />
        ) : (
          // eslint-disable-next-line @next/next/no-img-element -- static export, plain still
          <img src={poster} alt="A black hole with its glowing accretion disk" className="h-full w-full object-contain" />
        )}
      </div>

      <div className="relative z-10 flex h-full flex-col items-center justify-center px-4 text-center" style={{ color: WHITE, textShadow: LIFT }}>
        <p
          className="hero-in relative -top-7 flex items-center justify-center text-[10.5px] sm:text-[12px] md:top-0"
          style={{ ...TITLING, fontWeight: 700, animationDelay: "0.15s", letterSpacing: "0.5em" }}
        >
          {/* the tracking adds a gap after the last letter; pull it back so the words sit centred */}
          <span className="-mr-[0.5em]">THIS IS</span>
        </p>
        <h1
          className="font-name hero-in mt-4 text-[17.5vw] sm:mt-5 md:text-[9.6vw] min-[1700px]:text-[164px]"
          style={{ animationDelay: "0.3s" }}
        >
          <span className="block md:inline">Piyush</span> <span className="block md:inline">Singh</span>
        </h1>
        <p
          className="hero-in mt-1 text-[22px] leading-[1.3] sm:text-[26px] md:mt-2 md:text-[clamp(30px,2.4vw,42px)]"
          style={{ animationDelay: "0.55s", fontFamily: "var(--font-praxis-calligraphy), var(--font-script), cursive", fontWeight: 400, fontSynthesisWeight: "none", textShadow: `0 0 10px rgba(0,0,0,0.7), ${LIFT}` }}
        >
          praxis
        </p>
      </div>

      <div className="absolute inset-x-0 bottom-0 z-10 flex flex-col items-center pb-6 sm:pb-8" style={{ color: WHITE }}>
        <span
          className="text-[10.5px] opacity-75"
          style={{ ...TITLING, letterSpacing: "0.32em", marginRight: "-0.32em", textShadow: "0 1px 10px rgba(0,0,0,0.9)" }}
        >
          SCROLL
        </span>
        <span className="relative mt-3 block h-10 w-px overflow-hidden bg-line">
          <span className="cue-line absolute inset-x-0 top-0 block h-1/2 bg-bone" />
        </span>
      </div>
    </section>
  );
}
