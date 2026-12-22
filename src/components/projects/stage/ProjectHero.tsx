"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { MissionGlyph } from "@/components/projects/MissionGlyph";
import { FALLBACK_SCENE, SCENES } from "./registry";
import { asset } from "@/lib/asset";

gsap.registerPlugin(ScrollTrigger);

interface Props {
  slug: string;
  mk: string;
  title: string;
  category: string;
  status: string;
  specs: string[];
  /** A film (public/ path, .mp4) filling the screen at 80 % opacity (scaled 1.17× from the left edge so a corner mark falls outside; a visible "AI-generated" note replaces it) in place of the live scene; its poster is the same name with .jpg */
  video?: string;
  children?: React.ReactNode;
}

/**
 * Project opening: a full-screen live scene built from what the hardware
 * does (no stock film here), with the title and key numbers over it.
 * The scene slowly sinks and dims as you scroll on.
 */
export function ProjectHero({
  slug,
  mk,
  title,
  category,
  status,
  specs,
  video,
  children,
}: Props) {
  const { ready, mode, tier, reducedMotion } = useGraphics();
  const live = ready && mode === "high" && tier > 0;
  const Scene = SCENES[slug] ?? FALLBACK_SCENE;
  const ref = useRef<HTMLElement | null>(null);
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(true);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [sound, setSound] = useState(false);
  const ongoing = /ongoing|concept/i.test(status);
  const concept = /concept|idea/i.test(status);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), {
      rootMargin: "100px 0px",
    });
    io.observe(el);
    const st = ScrollTrigger.create({
      trigger: el,
      start: "top top",
      end: "bottom top",
      onUpdate: (self) => {
        const s = sceneRef.current;
        if (!s) return;
        s.style.transform = `translate3d(0, ${self.progress * 18}vh, 0) scale(${1 - self.progress * 0.06})`;
        s.style.opacity = String(1 - self.progress * 0.7);
      },
    });
    return () => {
      io.disconnect();
      st.kill();
    };
  }, []);

  // pause the film while the hero is off screen
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (inView) v.play().catch(() => {});
    else v.pause();
  }, [inView]);

  return (
    <section
      ref={ref}
      className="relative h-[100svh] min-h-[640px] overflow-hidden bg-void"
    >
      <div ref={sceneRef} className="absolute inset-0 will-change-transform">
        {video ? (
          <video
            ref={videoRef}
            className="absolute inset-0 h-full w-full origin-left scale-[1.17] object-cover opacity-80"
            src={asset(video)}
            poster={asset(video.replace(/\.mp4$/i, ".jpg"))}
            autoPlay
            muted={!sound}
            loop
            playsInline
            preload="auto"
          />
        ) : live ? (
          <Scene tier={tier} reducedMotion={reducedMotion} active={inView} />
        ) : (
          <div className="absolute inset-0 grid place-items-center bg-[radial-gradient(circle_at_60%_40%,rgba(143,179,255,0.08),transparent_60%)]">
            <MissionGlyph
              seed={slug}
              className="h-[60vmin] w-[60vmin] opacity-70"
            />
          </div>
        )}
      </div>
      {video ? (
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[46%] bg-[linear-gradient(to_top,rgba(2,2,3,0.85)_0%,rgba(2,2,3,0.45)_45%,transparent_100%)]" />
      ) : (
        <>
          <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(to_top,rgba(2,2,3,0.96)_0%,rgba(2,2,3,0.7)_28%,transparent_55%)]" />
          <div className="pointer-events-none absolute inset-x-0 top-0 h-40 bg-[linear-gradient(to_bottom,rgba(2,2,3,0.7),transparent)]" />
        </>
      )}

      {video && (
        <div data-corner-controls className="absolute bottom-10 right-5 z-10 flex flex-col items-end gap-2 sm:bottom-14 sm:right-8">
          <p className="font-mono-tech text-[10px] uppercase tracking-[0.2em] text-sand [text-shadow:0_1px_8px_rgba(0,0,0,0.9)]">
            This video is AI-generated
          </p>
          <button
            type="button"
            onClick={() => {
              const v = videoRef.current;
              setSound((s) => !s);
              if (v) {
                v.muted = sound;
                v.play().catch(() => {});
              }
            }}
            aria-pressed={sound}
            className="glass-pill flex h-10 items-center gap-2 rounded-full px-4 font-mono-tech text-[10.5px] uppercase tracking-[0.18em] text-sand hover:text-bone"
          >
            <span
              className={`h-1.5 w-1.5 rounded-full ${sound ? "bg-gold" : "bg-dust"}`}
            />
            {sound ? "Sound on" : "Sound off"}
          </button>
        </div>
      )}

      <div className="absolute inset-x-0 top-0 mx-auto max-w-[1440px] px-5 pt-28 sm:px-8 sm:pt-32">
        <Link
          href="/projects"
          className="label link-underline !text-sand hover:!text-bone"
        >
          ← Missions
        </Link>
      </div>

      <div className="absolute inset-x-0 bottom-0 mx-auto max-w-[1440px] px-5 pb-10 sm:px-8 sm:pb-14">
        <p className="flex flex-wrap items-center gap-3 font-mono-tech text-[11px] tracking-[0.2em] uppercase">
          <span className="text-gold">{mk}</span>
          <span className="text-dust">·</span>
          <span className="text-sand">{category}</span>
          <span
            className={`border px-2 py-0.5 ${concept ? "border-dashed " : ""}${ongoing ? "border-blue/50 text-blue" : "border-line-strong text-sand"}`}
          >
            {status}
          </span>
        </p>
        <h1 className="font-display mt-5 max-w-[22ch] text-balance text-[36px] leading-[1.0] text-bone [text-shadow:0_2px_30px_rgba(0,0,0,0.7)] sm:text-[58px] lg:text-[76px]">
          {title}
        </h1>
        {specs.length > 0 && (
          <ul className="mt-6 flex max-w-4xl flex-wrap gap-2">
            {specs.map((s) => (
              <li
                key={s}
                className="hud-tag hud-tag-lg bg-black/40 backdrop-blur-sm"
              >
                {s}
              </li>
            ))}
          </ul>
        )}
        {children && (
          <div className="mt-8 flex flex-wrap gap-3">{children}</div>
        )}
      </div>
    </section>
  );
}
