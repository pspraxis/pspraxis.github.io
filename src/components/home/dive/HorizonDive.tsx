"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { lastScrollInput, setScrollFriction, useLenis } from "@/components/providers/SmoothScroll";
import { LAYERS, P, STAGES, layerAt, type DiveProgress } from "./dive";

gsap.registerPlugin(ScrollTrigger);

const DiveScene = dynamic(() => import("./DiveScene"), { ssr: false });

/**
 * Home, right under the black hole film: one long scroll that crosses the
 * event horizon and falls through a chip, from the package down nine copper
 * layers to the transistor rows. The film above is left exactly as it is; the
 * 3D begins in this section, which scrolls up from under it.
 *
 * The section is tall and its first screen sticks to the top, so scroll
 * position becomes a 0→1 progress that drives the camera, the words and the
 * depth gauge together.
 */
export function HorizonDive() {
  const { ready, mode, tier, reducedMotion } = useGraphics();
  const sectionRef = useRef<HTMLElement | null>(null);
  const stickyRef = useRef<HTMLDivElement | null>(null);
  const progress = useRef<DiveProgress>({ value: 0 });
  const topFadeRef = useRef<HTMLDivElement | null>(null);
  const stageRefs = useRef<(HTMLDivElement | null)[]>([]);
  const layerRef = useRef<HTMLSpanElement | null>(null);
  const dirRef = useRef<HTMLSpanElement | null>(null);
  const depthRef = useRef<HTMLSpanElement | null>(null);
  const markerRef = useRef<HTMLSpanElement | null>(null);
  const hudRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const lenis = useLenis();

  const live3d = ready && mode === "high" && tier > 0;

  // Run the canvas only while the section is on screen.
  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: "200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;

    const paint = (p: number) => {
      progress.current.value = p;
      stickyRef.current?.style.setProperty("--p", p.toFixed(4));

      // Soft black band under the hero film, gone once the dive is pinned.
      if (topFadeRef.current) topFadeRef.current.style.opacity = String(1 - gsap.utils.clamp(0, 1, (p - 0.125) / 0.03));

      // Stage captions fade in and out across their ranges.
      STAGES.forEach((s, i) => {
        const el = stageRefs.current[i];
        if (!el) return;
        const fadeIn = gsap.utils.clamp(0, 1, (p - s.from) / 0.03);
        const fadeOut = gsap.utils.clamp(0, 1, (s.to - p) / 0.03);
        const o = Math.min(fadeIn, fadeOut);
        el.style.opacity = String(o);
        el.style.transform = `translate3d(0, ${(1 - o) * 18}px, 0)`;
      });

      // Depth gauge and readout.
      const { index, local } = layerAt(p);
      const hudOn = gsap.utils.clamp(0, 1, (p - 0.215) / 0.04) * (1 - gsap.utils.clamp(0, 1, (p - P.exit) / 0.03));
      if (hudRef.current) hudRef.current.style.opacity = String(hudOn);
      const label = index < 0 ? (p < P.die ? "HORIZON" : "PACKAGE") : index >= LAYERS.length ? "CELLS" : LAYERS[index].name;
      if (layerRef.current && layerRef.current.textContent !== label) layerRef.current.textContent = label;
      const dir = index >= 0 && index < LAYERS.length ? (LAYERS[index].horizontal ? "HORIZONTAL" : "VERTICAL") : "—";
      if (dirRef.current && dirRef.current.textContent !== dir) dirRef.current.textContent = dir;
      if (depthRef.current) depthRef.current.textContent = String(Math.round(gsap.utils.clamp(0, 1, (p - 0.215) / 0.785) * 1000)).padStart(4, "0");
      if (markerRef.current) {
        const slot = gsap.utils.clamp(0, LAYERS.length, index + local);
        markerRef.current.style.transform = `translate3d(0, ${(slot / LAYERS.length) * 100}%, 0)`;
      }
    };

    // The scroll sets a target; the picture follows it with some weight, so a
    // hard flick can't throw the whole dive past in a blink.
    let target = 0;
    let shown = 0;
    let pinStart = 0.15;
    const st = ScrollTrigger.create({
      trigger: section,
      start: "top bottom",
      end: "bottom bottom",
      onUpdate: (self) => {
        target = self.progress;
      },
      onRefresh: (self) => {
        target = self.progress;
        pinStart = window.innerHeight / Math.max(1, section.offsetHeight);
      },
    });
    target = shown = st.progress;
    pinStart = window.innerHeight / Math.max(1, section.offsetHeight);
    paint(shown);

    // Idle visitors inside the dive are carried through it at an easy pace.
    // Any wheel, swipe, key or click hands control straight back.
    let lastInput = 0;
    const touched = () => {
      lastInput = performance.now();
    };
    window.addEventListener("keydown", touched);
    window.addEventListener("pointerdown", touched);
    window.addEventListener("touchstart", touched, { passive: true });

    const AUTO_RATE = 0.026; // progress per second: the whole dive in about half a minute
    const tick = (_t: number, dtMs: number) => {
      const dt = Math.min(0.1, dtMs / 1000);
      const inDive = target > pinStart - 0.002 && target < 0.995;
      setScrollFriction(inDive && !reducedMotion ? 0.5 : 1);

      const now = performance.now();
      const idle = now - Math.max(lastInput, lastScrollInput()) > 1100;
      if (lenis && !reducedMotion && inDive && idle && lenis.isScrolling !== "smooth" && !document.hidden && target < 0.985) {
        lenis.scrollTo(lenis.scroll + AUTO_RATE * dt * section.offsetHeight, { immediate: true, force: true });
      }

      const gap = target - shown;
      if (Math.abs(gap) > 0.00005) {
        const outside = target <= pinStart || target >= 0.995;
        const cap = (outside ? 1.2 : 0.16) * dt;
        const step = gap * (1 - Math.exp(-dt * 5));
        shown += Math.sign(step) * Math.min(Math.abs(step), cap);
        paint(shown);
      }
    };
    gsap.ticker.add(tick);
    return () => {
      st.kill();
      gsap.ticker.remove(tick);
      setScrollFriction(1);
      window.removeEventListener("keydown", touched);
      window.removeEventListener("pointerdown", touched);
      window.removeEventListener("touchstart", touched);
    };
  }, [lenis, reducedMotion]);

  return (
    <section
      ref={sectionRef}
      aria-label="Into the chip"
      className="relative h-[560vh] bg-void sm:h-[680vh]"
    >
      <div ref={stickyRef} className="dive-stage sticky top-0 h-[100svh] w-full overflow-hidden" style={{ ["--p" as string]: 0 }}>
        {/* 3D, or a light CSS version on weak devices and in still mode */}
        <div className="absolute inset-0">
          {live3d ? (
            <DiveScene progress={progress} tier={tier} reducedMotion={reducedMotion} active={inView} />
          ) : (
            <DiveFallback />
          )}
        </div>

        {/* Soft black band under the hero film */}
        <div
          ref={topFadeRef}
          aria-hidden
          className="pointer-events-none absolute inset-x-0 top-0 h-[45vh] bg-[linear-gradient(to_bottom,#030304_0%,#030304_12%,rgba(3,3,4,0.75)_40%,transparent_100%)]"
        />

        {/* A soft shadow behind the captions so the words stay readable over the scene */}
        <div
          aria-hidden
          className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_70%_55%_at_12%_88%,rgba(3,3,4,0.78),rgba(3,3,4,0.35)_45%,transparent_75%)]"
        />

        {/* Stage captions */}
        <div className="pointer-events-none absolute inset-x-0 bottom-[16vh] mx-auto max-w-[1440px] px-5 sm:bottom-[14vh] sm:px-8">
          {STAGES.map((s, i) => (
            <div
              key={s.title}
              ref={(el) => {
                stageRefs.current[i] = el;
              }}
              className="absolute bottom-0 left-5 w-[min(88vw,640px)] sm:left-8"
              style={{ opacity: 0 }}
            >
              <p className="label !text-blue-soft">{s.kicker}</p>
              <p className="font-display mt-3 max-w-[14ch] text-[34px] leading-[1.02] text-bone [text-shadow:0_2px_24px_rgba(0,0,0,0.8)] sm:text-[56px]">
                {s.title}
              </p>
              {s.sub && <p className="mt-3 max-w-[38ch] text-[15px] leading-relaxed text-sand sm:text-[16px]">{s.sub}</p>}
            </div>
          ))}
        </div>

        {/* Depth gauge and readout */}
        <div ref={hudRef} className="pointer-events-none absolute inset-0" style={{ opacity: 0 }} aria-hidden>
          <div className="absolute top-1/2 right-5 hidden -translate-y-1/2 sm:right-8 md:block">
            <div className="relative flex h-[46vh] flex-col justify-between border-r border-line pr-4">
              {[...LAYERS.map((l) => l.name), "CELLS"].map((n) => (
                <span key={n} className="font-mono-tech text-right text-[10px] leading-none tracking-[0.2em] text-dust">
                  {n}
                </span>
              ))}
              <span className="absolute -right-[5px] top-0 h-full w-[9px]">
                <span ref={markerRef} className="absolute top-0 left-0 block h-full w-full will-change-transform">
                  <span className="absolute -top-[4px] left-0 block h-[9px] w-[9px] rotate-45 bg-gold shadow-[0_0_14px_var(--gold)]" />
                </span>
              </span>
            </div>
          </div>
          <div className="absolute top-24 left-5 font-mono-tech text-[10px] leading-[1.9] tracking-[0.2em] text-sand uppercase sm:top-28 sm:left-8 sm:text-[11px]">
            <p>
              <span className="text-dust">Layer&nbsp;&nbsp;</span>
              <span ref={layerRef} className="text-bone">
                PACKAGE
              </span>
            </p>
            <p>
              <span className="text-dust">Routing&nbsp;</span>
              <span ref={dirRef}>—</span>
            </p>
            <p>
              <span className="text-dust">Depth&nbsp;&nbsp;&nbsp;</span>
              <span ref={depthRef}>0000</span>
              <span className="text-dust"> / 1000</span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
}

/** Still-mode and weak-GPU version: a CSS ring and grid that react to scroll. */
function DiveFallback() {
  return (
    <div className="dive-fallback absolute inset-0 overflow-hidden bg-void" aria-hidden>
      <div className="dive-fallback-ring" />
      <div className="dive-fallback-grid" />
    </div>
  );
}
