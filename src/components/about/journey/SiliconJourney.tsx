"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { SiliconStack } from "@/components/about/SiliconStack";
import { stageOf } from "./timeline";

gsap.registerPlugin(ScrollTrigger);

const JourneyScene = dynamic(() => import("./JourneyScene"), { ssr: false });

const STAGES = [{ name: "Signal math" }, { name: "RTL microarchitecture" }, { name: "Layout" }, { name: "Fabrication" }];

const EASE = "cubic-bezier(0.2, 0.8, 0.2, 1)";

/**
 * "Equations to silicon": a pinned, full-screen scroll journey. One point
 * cloud morphs through the four stages (JourneyScene) while the matching
 * title swaps in. Without WebGL it falls back to the SVG stack.
 */
export function SiliconJourney() {
  const { ready, mode, tier, reducedMotion } = useGraphics();
  const live = ready && mode === "high" && tier > 0;
  const ref = useRef<HTMLElement | null>(null);
  const progress = useRef(0);
  const blocks = useRef<(HTMLDivElement | null)[]>([]);
  const ticks = useRef<(HTMLLIElement | null)[]>([]);
  const introRef = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: "200px 0px" });
    io.observe(el);
    let shown = -2;
    const paint = (p: number) => {
      progress.current = p;
      const s = stageOf(p);
      const k = Math.round(s);
      const on = Math.abs(s - k) < 0.3 ? k : -1;
      if (introRef.current) introRef.current.style.opacity = p < 0.04 ? "1" : "0";
      if (on === shown) return;
      shown = on;
      blocks.current.forEach((b, i) => {
        if (!b) return;
        const vis = i === on;
        b.style.opacity = vis ? "1" : "0";
        b.style.pointerEvents = vis ? "auto" : "none";
        b.querySelectorAll<HTMLElement>("[data-rise]").forEach((n, j) => {
          n.style.transitionDelay = vis ? `${j * 70}ms` : "0ms";
          n.style.transform = vis ? "translate3d(0,0,0)" : `translate3d(0,${i < on || on === -1 ? "-105%" : "105%"},0)`;
        });
      });
      ticks.current.forEach((t, i) => t?.setAttribute("data-on", String(i === on)));
    };
    paint(0);
    const st = ScrollTrigger.create({ trigger: el, start: "top top", end: "bottom bottom", onUpdate: (self) => paint(self.progress) });
    return () => {
      io.disconnect();
      st.kill();
    };
  }, []);

  if (ready && !live) {
    return (
      <section aria-label="Equations to silicon" className="mx-auto mt-32 max-w-xl px-5">
        <SiliconStack />
      </section>
    );
  }

  return (
    <section ref={ref} aria-label="Equations to silicon" className="relative mt-24 h-[520vh] bg-void">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {live && <JourneyScene tier={tier} reducedMotion={reducedMotion} active={inView} progress={progress} />}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[40%] bg-[linear-gradient(to_top,rgba(2,2,3,0.85),transparent)]" />

        <div ref={introRef} className="pointer-events-none absolute inset-x-0 top-28 mx-auto max-w-[1440px] px-5 transition-opacity duration-700 sm:px-8">
          <p className="label !text-[10px] !text-bone/60">Equations → silicon</p>
        </div>

        <div className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto max-w-[1440px] px-5 pb-6 sm:px-8 sm:pb-8">
          <div className="relative h-[150px] sm:h-[190px]">
            {STAGES.map((st, i) => (
              <div
                key={st.name}
                ref={(n) => {
                  blocks.current[i] = n;
                }}
                className="absolute inset-x-0 bottom-0 transition-opacity duration-700"
                style={{ opacity: 0 }}
              >
                <div className="overflow-hidden">
                  <p data-rise className="font-mono-tech text-[11px] tracking-[0.24em] text-gold-soft/90" style={{ transition: `transform 900ms ${EASE}` }}>
                    0{i + 1} / 04
                  </p>
                </div>
                <div className="mt-3 overflow-hidden pb-2">
                  <h3
                    data-rise
                    className="font-display text-[9.5vw] leading-[0.92] font-extrabold tracking-[-0.035em] text-bone sm:text-[80px] lg:text-[112px]"
                    style={{ transition: `transform 1000ms ${EASE}` }}
                  >
                    {st.name}
                  </h3>
                </div>
              </div>
            ))}
          </div>
        </div>

        <ol className="pointer-events-none absolute top-1/2 right-5 hidden -translate-y-1/2 flex-col gap-5 sm:flex sm:right-8">
          {STAGES.map((st, i) => (
            <li
              key={st.name}
              ref={(n) => {
                ticks.current[i] = n;
              }}
              data-on="false"
              className="group flex items-center justify-end gap-3 font-mono-tech text-[10px] tracking-[0.2em] text-bone/35 uppercase transition-colors duration-500 data-[on=true]:text-gold-soft"
            >
              <span className="opacity-0 transition-opacity duration-500 group-data-[on=true]:opacity-100">{st.name}</span>
              <span className="block h-px w-6 bg-current transition-[width] duration-500 group-data-[on=true]:w-10" />
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
