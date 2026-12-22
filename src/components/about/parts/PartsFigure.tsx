"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGraphics } from "@/components/providers/GraphicsProvider";

gsap.registerPlugin(ScrollTrigger);

const MarkScene = dynamic(() => import("./MarkScene"), { ssr: false });

// keep in step with TL / ORBIT_AT in MarkScene
const BLAST = 0.7;
const WHITE = 0.735;
const REVEAL = 0.79;
const CLEAR = 0.88;
const ORBIT = 0.9;

const LINES = [
  { at: 0.0, until: 0.1, line: "What endures was built from noise" },
  { at: 0.1, until: 0.66, line: "& we all get one chance" },
];

const clamp01 = (x: number) => (x < 0 ? 0 : x > 1 ? 1 : x);
const ease = (x: number) => {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
};

/**
 * About opening: a tall section with a sticky stage. The Mark 85 suit
 * assembles from parts on the floor as you scroll (see MarkScene), the
 * screen blasts white and says "I'M", then the suit stands back-lit against
 * a sun and "& / I WILL." lands. At the end the cursor circles the camera
 * round him. Without WebGL the words still play over a still glow.
 */
export function PartsFigure() {
  const { ready, mode, tier, reducedMotion } = useGraphics();
  const live = ready && mode === "high" && tier > 0;
  const ref = useRef<HTMLElement | null>(null);
  const progress = useRef(0);
  const lineRefs = useRef<(HTMLParagraphElement | null)[]>([]);
  const barRef = useRef<HTMLSpanElement | null>(null);
  const whiteRef = useRef<HTMLDivElement | null>(null);
  const imRef = useRef<HTMLParagraphElement | null>(null);
  const im2Ref = useRef<HTMLParagraphElement | null>(null);
  const nameRef = useRef<HTMLParagraphElement | null>(null);
  const hintRef = useRef<HTMLParagraphElement | null>(null);
  const [inView, setInView] = useState(false);
  const [touch, setTouch] = useState(false);

  useEffect(() => {
    setTouch(window.matchMedia("(hover: none)").matches);
  }, []);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: "200px 0px" });
    io.observe(el);
    const show = (n: HTMLElement | null, o: number, dy = 0, s = 1) => {
      if (!n) return;
      n.style.opacity = String(o);
      n.style.transform = `translate3d(0, ${dy}px, 0) scale(${s})`;
    };
    const paint = (p: number) => {
      progress.current = p;
      let active = -1;
      LINES.forEach((c, i) => {
        if (p >= c.at && p < c.until) active = i;
      });
      lineRefs.current.forEach((n, i) => show(n, i === active ? 1 : 0, i === active ? 0 : active === -1 || i < active ? -24 : 24));

      // blast: the whole stage goes white, then clears to the back-lit suit
      const up = clamp01((p - BLAST) / (WHITE - BLAST));
      const down = ease((p - REVEAL) / (CLEAR - REVEAL));
      if (whiteRef.current) whiteRef.current.style.opacity = String(Math.pow(up, 0.7) * (1 - down));

      // "I'M" fills the white screen...
      const imIn = ease((p - (BLAST + 0.012)) / 0.04);
      const imOut = ease((p - (REVEAL + 0.01)) / 0.05);
      show(imRef.current, imIn * (1 - imOut), 0, 1.18 - imIn * 0.18 + clamp01((p - WHITE) / 0.1) * 0.05);
      // ...then the suit appears, and "& / I WILL." lands
      const im2 = ease((p - 0.83) / 0.03);
      show(im2Ref.current, im2, (1 - im2) * 30);
      const name = ease((p - 0.855) / 0.035);
      show(nameRef.current, name, (1 - name) * 60);
      show(hintRef.current, ease((p - ORBIT - 0.01) / 0.03));

      if (barRef.current) barRef.current.style.transform = `scaleX(${p})`;
    };
    paint(0);
    const st = ScrollTrigger.create({
      trigger: el,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => paint(self.progress),
    });
    return () => {
      io.disconnect();
      st.kill();
    };
  }, []);

  return (
    <section ref={ref} aria-label="Built from parts" className="relative h-[600vh] bg-void">
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {live ? (
          <MarkScene tier={tier} reducedMotion={reducedMotion} active={inView} progress={progress} />
        ) : (
          <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_70%,rgba(143,179,255,0.14),transparent_55%)]" />
        )}
        <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[45%] bg-[linear-gradient(to_top,rgba(2,2,3,0.9),transparent)]" />

        <div className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto max-w-[1440px] px-5 pb-12 sm:px-8 sm:pb-16">
          <div className="relative h-[200px] sm:h-[250px]">
            {LINES.map((c, i) => (
              <p
                key={c.line}
                ref={(n) => {
                  lineRefs.current[i] = n;
                }}
                className="font-display absolute inset-x-0 bottom-0 max-w-[19ch] text-[10vw] leading-[0.95] font-extrabold tracking-[-0.03em] text-bone transition-[opacity,transform] duration-500 ease-out sm:text-[64px] lg:text-[84px]"
                style={{ opacity: i === 0 ? 1 : 0 }}
              >
                {c.line}
              </p>
            ))}
            <div className="absolute inset-x-0 bottom-0">
              <p ref={im2Ref} className="font-display text-[8vw] leading-none font-extrabold tracking-[-0.02em] text-bone/80 sm:text-[48px] lg:text-[60px]" style={{ opacity: 0 }}>
                &amp;
              </p>
              <p ref={nameRef} className="font-display mt-1 text-[17vw] leading-[0.86] font-black tracking-[-0.04em] text-bone sm:text-[128px] lg:text-[168px]" style={{ opacity: 0 }}>
                I WILL.
              </p>
            </div>
          </div>
          <div className="mt-8 flex items-center">
            <span className="relative block h-px flex-1 overflow-hidden bg-white/12">
              <span ref={barRef} className="absolute inset-0 origin-left bg-blue-soft" style={{ transform: "scaleX(0)" }} />
            </span>
          </div>
        </div>

        <div ref={whiteRef} aria-hidden className="pointer-events-none absolute inset-0 z-10 bg-[#fffaf2]" style={{ opacity: 0 }} />
        <div aria-hidden className="pointer-events-none absolute inset-0 z-20 flex items-center justify-center">
          <p ref={imRef} className="font-display text-[34vw] leading-none font-black tracking-[-0.05em] text-[#08080a]" style={{ opacity: 0 }}>
            I&rsquo;M
          </p>
        </div>

        <p ref={hintRef} className="label pointer-events-none absolute top-28 right-5 z-20 !text-[10px] !text-white/60 sm:right-8" style={{ opacity: 0 }}>
          ← {touch ? "Slide your finger to circle him" : "Move your cursor to circle him"} →
        </p>
      </div>
    </section>
  );
}
