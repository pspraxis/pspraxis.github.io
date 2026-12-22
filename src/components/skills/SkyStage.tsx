"use client";

/**
 * /skills: the hero, then the star map as a pop-up window.
 * Scrolling down, a window rises from the bottom over the hero and opens to
 * cover the whole screen (header included). Inside, the space image floats as
 * particles with glass crystals over it (SkyParticles) and the skill map sits
 * on top. Scrolling on, the window shrinks and lifts away, and the toolchain
 * carries on underneath. Narrow screens keep the plain map in the page.
 */

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { createPortal } from "react-dom";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { ConstellationMap } from "./ConstellationMap";

const SkyParticles = dynamic(() => import("./SkyParticles"), { ssr: false });

const clamp01 = (v: number) => Math.min(1, Math.max(0, v));
const smooth = (a: number, b: number, v: number) => {
  const t = clamp01((v - a) / (b - a));
  return t * t * (3 - 2 * t);
};
const lerp = (a: number, b: number, t: number) => a + (b - a) * t;

export function SkyStage() {
  const { ready, mode, tier, reducedMotion } = useGraphics();
  const [wide, setWide] = useState(false);
  const [near, setNear] = useState(false);
  const [armed, setArmed] = useState(false);
  const particles = ready && mode === "high" && tier > 0 && wide;

  const section = useRef<HTMLElement | null>(null);
  const stage = useRef<HTMLDivElement | null>(null);
  const inner = useRef<HTMLDivElement | null>(null);
  const ui = useRef<HTMLDivElement | null>(null);
  const open = useRef(0);
  const refs = useRef({ stage, open }).current;

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 1024px) and (min-height: 620px)");
    const on = () => setWide(mq.matches);
    on();
    mq.addEventListener("change", on);
    return () => mq.removeEventListener("change", on);
  }, []);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), {
      rootMargin: "150% 0px",
    });
    io.observe(el);
    return () => io.disconnect();
  }, [wide]);

  useEffect(() => {
    if (!wide) return;
    const root = document.documentElement;
    const hero = document.querySelector<HTMLElement>("[data-skills-hero]");
    let raf = 0;
    let armedOnce = false;
    let last = "";
    const tick = () => {
      raf = requestAnimationFrame(tick);
      const el = section.current;
      const st = stage.current;
      if (!el || !st) return;
      const r = el.getBoundingClientRect();
      const vh = window.innerHeight;
      const vw = window.innerWidth;

      // opening: the section's top rises from the bottom of the screen to the top
      const o = reducedMotion
        ? r.top < vh * 0.5
          ? 1
          : 0
        : 1 - smooth(0, 0.92, r.top / vh);
      // closing: the section's end rises from the bottom of the screen to 30% of it
      const c = reducedMotion
        ? r.bottom < vh * 0.6
          ? 1
          : 0
        : 1 - smooth(0.3, 1, r.bottom / vh);
      const k = o * (1 - c);
      open.current = k;

      const hidden = o <= 0.001 || c >= 0.999;
      let w: number, h: number, cy: number, round: number, scale: number;
      if (c > 0) {
        const shrink = smooth(0, 0.6, c);
        const away = smooth(0.35, 1, c);
        w = lerp(1, 0.44, shrink);
        h = lerp(1, 0.46, shrink);
        cy = lerp(0.5, -0.35, away);
        round = lerp(0, 28, shrink);
        scale = lerp(1, 1.06, shrink);
      } else {
        const rise = smooth(0, 0.45, o);
        const grow = smooth(0.35, 1, o);
        w = lerp(0.44, 1, grow);
        h = lerp(0.46, 1, grow);
        cy = lerp(1.3, 0.5, rise);
        round = lerp(28, 0, grow);
        scale = lerp(1.08, 1, grow);
      }
      const top = (cy - h / 2) * vh;
      const bottom = vh - (cy + h / 2) * vh;
      const side = ((1 - w) / 2) * vw;
      const clip = `inset(${top.toFixed(1)}px ${side.toFixed(1)}px ${bottom.toFixed(1)}px ${side.toFixed(1)}px round ${round.toFixed(1)}px)`;
      const key = `${hidden}|${clip}`;
      if (key !== last) {
        last = key;
        st.style.visibility = hidden ? "hidden" : "visible";
        st.style.clipPath = clip;
        st.style.pointerEvents = k > 0.97 ? "auto" : "none";
        if (inner.current)
          inner.current.style.transform = `scale(${scale.toFixed(4)})`;
        if (ui.current)
          ui.current.style.opacity = smooth(0.72, 1, k).toFixed(3);
      }
      if (!armedOnce && o > 0.55) {
        armedOnce = true;
        setArmed(true);
      }
      if (hero && !reducedMotion) {
        const d = smooth(0.2, 1, o) * (1 - c);
        hero.style.opacity = (1 - d * 0.6).toFixed(3);
        hero.style.transform = `scale(${(1 - d * 0.04).toFixed(4)})`;
      }
      root.classList.toggle("sky-immersive", k > 0.97);
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      root.classList.remove("sky-immersive");
      if (hero) {
        hero.style.opacity = "";
        hero.style.transform = "";
      }
    };
  }, [wide, reducedMotion]);

  if (!wide) {
    return (
      <section className="mx-auto max-w-[1440px] px-5 sm:px-8">
        <ConstellationMap />
      </section>
    );
  }

  return (
    <section
      ref={section}
      className="relative h-[240vh]"
      aria-label="Skill constellations"
    >
      {/* the window lives on <body> so it can cover the site header too */}
      {createPortal(
        <div
          ref={stage}
          data-sky-window
          className="fixed inset-0 z-[60] overflow-hidden bg-void"
          style={{
            visibility: "hidden",
            clipPath: "inset(100% 0 0 0)",
            pointerEvents: "none",
          }}
        >
          <div ref={inner} className="absolute inset-0 will-change-transform">
            {particles && near && (
              <SkyParticles refs={refs} tier={tier} still={reducedMotion} />
            )}
            {/* keep the labels readable over the brightest parts of the image */}
            <div
              aria-hidden
              className="pointer-events-none absolute inset-0"
              style={{
                background:
                  "radial-gradient(ellipse at 45% 50%, rgba(3,3,4,0.22) 0%, rgba(3,3,4,0.08) 55%, rgba(3,3,4,0.3) 100%)",
              }}
            />
          </div>
          <div
            ref={ui}
            className="relative z-10 h-full px-8 pt-6 pb-6 opacity-0 xl:px-10"
          >
            <ConstellationMap
              key={armed ? "on" : "off"}
              immersive
              hideField={particles}
            />
            <p className="pointer-events-none absolute inset-x-0 bottom-2 text-center font-mono-tech text-[10px] tracking-[0.3em] text-sand/70 uppercase">
              Scroll to close
            </p>
          </div>
        </div>,
        document.body,
      )}
    </section>
  );
}
