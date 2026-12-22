"use client";

import React, { useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { ACCENT, BASE_TUNE, SKILLS, WORDS, smooth, type CoreState } from "./core";

gsap.registerPlugin(ScrollTrigger);

const CoreScene = dynamic(() => import("./CoreScene"), { ssr: false });

const RING_LEN = 2 * Math.PI * 26;

/**
 * Home beats 3 and 4. We land facing one black die. Hold (or tap on a phone,
 * or press Space on the button) to power it on: the die lights up from the
 * centre while three words light in turn. Scrolling on centres the die, turns
 * it face up and lets interference rings flow out of it, with six skills
 * orbiting. Hovering a skill retunes the rings.
 *
 * Scrolling past without holding powers the chip anyway, so nobody misses the
 * second half.
 */
export function ChipCore() {
  const { ready, mode, tier, reducedMotion } = useGraphics();
  const live3d = ready && mode === "high" && tier > 0;

  const sectionRef = useRef<HTMLElement | null>(null);
  const stageRef = useRef<HTMLDivElement | null>(null);
  const state = useRef<CoreState>({
    p: 0,
    power: 0,
    rings: 0,
    shift: 1,
    target: BASE_TUNE,
    grab: { dx: 0, dy: 0, down: false, last: 0 },
  });
  const drag = useRef({ x: 0, y: 0, id: -1, touch: false });
  const sceneRef = useRef<HTMLDivElement | null>(null);
  const enter = useRef(0);
  const hold = useRef({ value: 0, holding: false, latched: false, fill: false });
  const wordsRef = useRef<HTMLDivElement | null>(null);
  const wordRefs = useRef<(HTMLSpanElement | null)[]>([]);
  const btnRef = useRef<HTMLButtonElement | null>(null);
  const holdRef = useRef<HTMLDivElement | null>(null);
  const ringRef = useRef<SVGCircleElement | null>(null);
  const btnLabelRef = useRef<HTMLSpanElement | null>(null);
  const skillsRef = useRef<HTMLDivElement | null>(null);
  const tileRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const readoutRef = useRef<HTMLParagraphElement | null>(null);
  const hovered = useRef<number>(-1);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const el = sectionRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: "200px 0px" });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  // Scroll → progress.
  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const st = ScrollTrigger.create({
      trigger: section,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (self) => (state.current.p = self.progress),
      onRefresh: (self) => (state.current.p = self.progress),
    });
    state.current.p = st.progress;
    // Coming up out of the dive: the stage fades in from black as it arrives.
    const inTrig = ScrollTrigger.create({
      trigger: section,
      start: "top bottom",
      end: "top top",
      onUpdate: (self) => (enter.current = self.progress),
      onRefresh: (self) => (enter.current = self.progress),
    });
    enter.current = inTrig.progress;
    return () => {
      st.kill();
      inTrig.kill();
    };
  }, []);

  // One loop for the hold gesture, the words and the orbiting tiles.
  useEffect(() => {
    if (!inView) return;
    let raf = 0;
    let last = performance.now();
    let angle = 0;
    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const s = state.current;
      const h = hold.current;
      const p = s.p;

      // hold to power on
      if (h.holding || h.fill) h.value = Math.min(1, h.value + dt * (reducedMotion ? 3 : 0.75));
      else if (!h.latched) h.value = Math.max(0, h.value - dt * 0.9);
      if (h.value >= 1 && !h.latched) {
        h.latched = true;
        h.fill = false;
        if (btnLabelRef.current) btnLabelRef.current.textContent = "Core online";
      }
      const auto = smooth(0.34, 0.5, p);
      s.power = Math.max(h.value, auto);
      s.shift = 1 - smooth(0.42, 0.56, p);
      s.rings = smooth(0.46, 0.62, p);

      // In from black, out to black.
      const fadeIn = smooth(0.35, 1, enter.current);
      const fadeOut = 1 - smooth(0.9, 0.99, p);
      if (sceneRef.current) sceneRef.current.style.opacity = String(fadeIn * fadeOut);

      // words light one by one as power rises
      const wordsOn = 1 - smooth(0.42, 0.5, p);
      if (wordsRef.current) {
        wordsRef.current.style.opacity = String(wordsOn);
        wordsRef.current.style.transform = `translate3d(0, ${(1 - wordsOn) * -30}px, 0)`;
        wordsRef.current.style.pointerEvents = wordsOn > 0.5 ? "auto" : "none";
      }
      if (holdRef.current) {
        holdRef.current.style.opacity = String(wordsOn);
        holdRef.current.style.pointerEvents = wordsOn > 0.5 ? "auto" : "none";
      }
      wordRefs.current.forEach((el, i) => {
        if (!el) return;
        const lit = smooth(i / 3, (i + 1) / 3, s.power);
        el.style.opacity = String(0.14 + lit * 0.86);
        el.style.color = lit > 0.98 && i === 2 && s.power >= 1 ? ACCENT : "";
      });
      if (ringRef.current) ringRef.current.style.strokeDashoffset = String(RING_LEN * (1 - s.power));

      // skills orbit
      const skillsOn = smooth(0.56, 0.66, p) * fadeOut;
      if (skillsRef.current) {
        skillsRef.current.style.opacity = String(skillsOn);
        skillsRef.current.style.pointerEvents = skillsOn > 0.6 ? "auto" : "none";
      }
      const stage = stageRef.current;
      if (stage && window.innerWidth >= 768) {
        if (hovered.current < 0 && !reducedMotion) angle += dt * 0.07;
        const rx = Math.min(stage.clientWidth * 0.36, 560);
        const ry = Math.min(stage.clientHeight * 0.26, 240);
        const cy = stage.clientHeight * 0.03;
        const grow = 0.75 + 0.25 * skillsOn;
        tileRefs.current.forEach((el, i) => {
          if (!el) return;
          const a = angle + (i / SKILLS.length) * Math.PI * 2 - Math.PI / 2;
          el.style.transform = `translate3d(calc(-50% + ${Math.cos(a) * rx * grow}px), calc(-50% + ${Math.sin(a) * ry * grow + cy}px), 0)`;
        });
      } else {
        tileRefs.current.forEach((el) => el && (el.style.transform = ""));
      }
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [inView, reducedMotion]);

  const start = (fill = false) => {
    const h = hold.current;
    if (h.latched) return;
    h.holding = true;
    if (fill) h.fill = true;
  };
  const stop = () => {
    hold.current.holding = false;
  };

  // Press anywhere: a mouse hold powers the chip, and any drag turns it.
  const onStagePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    if ((e.target as HTMLElement).closest("a, button")) return;
    const d = drag.current;
    d.x = e.clientX;
    d.y = e.clientY;
    d.id = e.pointerId;
    d.touch = e.pointerType === "touch";
    const g = state.current.grab;
    g.down = true;
    g.last = performance.now();
    e.currentTarget.dataset.grabbing = "true";
    if (!d.touch) e.currentTarget.setPointerCapture(e.pointerId);
    if (e.pointerType === "mouse" && state.current.p <= 0.44) start();
  };
  const onStagePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const d = drag.current;
    const g = state.current.grab;
    if (!g.down || e.pointerId !== d.id) return;
    // On touch only sideways swipes turn it, so the page still scrolls.
    g.dx += e.clientX - d.x;
    if (!d.touch) g.dy += e.clientY - d.y;
    d.x = e.clientX;
    d.y = e.clientY;
    g.last = performance.now();
  };
  const onStagePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    const g = state.current.grab;
    g.down = false;
    g.last = performance.now();
    drag.current.id = -1;
    delete e.currentTarget.dataset.grabbing;
    stop();
  };

  const tune = (i: number) => {
    hovered.current = i;
    state.current.target = i < 0 ? BASE_TUNE : SKILLS[i].tune;
    if (readoutRef.current) readoutRef.current.textContent = i < 0 ? "Hover a skill to retune the rings." : SKILLS[i].line;
  };

  return (
    <section ref={sectionRef} aria-label="The chip, powered on" className="relative h-[360vh] bg-void">
      <div
        ref={stageRef}
        className="sticky top-0 h-[100svh] w-full touch-pan-y overflow-hidden select-none md:cursor-grab md:data-[grabbing=true]:cursor-grabbing"
        onPointerDown={onStagePointerDown}
        onPointerMove={onStagePointerMove}
        onPointerUp={onStagePointerUp}
        onPointerCancel={onStagePointerUp}
        onContextMenu={(e) => hold.current.holding && e.preventDefault()}
      >
        <div ref={sceneRef} className="absolute inset-0" style={{ opacity: 0 }}>
          {live3d ? (
            <CoreScene state={state} tier={tier} reducedMotion={reducedMotion} active={inView} />
          ) : (
            <CoreFallback state={state} active={inView} />
          )}
        </div>

        {/* Beat 3: three words and the hold button */}
        <div
          ref={wordsRef}
          className="absolute inset-x-0 top-[14vh] mx-auto max-w-[1440px] px-5 sm:px-8 md:top-1/2 md:-translate-y-1/2"
        >
          <p className="label" style={{ color: ACCENT }}>Stage 05 · Power</p>
          <h2 className="mt-4 flex flex-col" aria-label="RTL. Silicon. Systems.">
            {WORDS.map((w, i) => (
              <span
                key={w}
                ref={(el) => {
                  wordRefs.current[i] = el;
                }}
                className="font-name block text-[12vw] leading-[0.95] text-bone transition-colors duration-500 md:text-[7.2vw] lg:text-[104px]"
                style={{ opacity: 0.14 }}
              >
                {w}
              </span>
            ))}
          </h2>
        </div>

        <div
          ref={holdRef}
          className="absolute bottom-[9vh] left-0 right-0 mx-auto max-w-[1440px] px-5 sm:px-8 md:bottom-auto md:top-[calc(50%+min(25vw,190px))]"
        >
            <button
              ref={btnRef}
              type="button"
              className="group inline-flex touch-none items-center gap-4"
              onPointerDown={(e) => {
                e.stopPropagation();
                start(e.pointerType !== "mouse");
              }}
              onPointerUp={stop}
              onPointerLeave={stop}
              onPointerCancel={stop}
              onKeyDown={(e) => {
                if ((e.key === " " || e.key === "Enter") && !e.repeat) {
                  e.preventDefault();
                  start();
                }
              }}
              onKeyUp={stop}
              onBlur={stop}
            >
              <span className="relative grid h-[60px] w-[60px] place-items-center">
                <svg viewBox="0 0 60 60" className="absolute inset-0 -rotate-90" aria-hidden>
                  <circle cx="30" cy="30" r="26" fill="none" stroke="var(--line-strong)" strokeWidth="1" />
                  <circle
                    ref={ringRef}
                    cx="30"
                    cy="30"
                    r="26"
                    fill="none"
                    stroke={ACCENT}
                    strokeWidth="2"
                    strokeDasharray={RING_LEN}
                    strokeDashoffset={RING_LEN}
                    strokeLinecap="round"
                  />
                </svg>
                <span
                  className="h-2 w-2 rounded-full transition-transform duration-300 group-active:scale-150"
                  style={{ background: ACCENT, boxShadow: `0 0 14px ${ACCENT}` }}
                />
              </span>
              <span className="text-left">
                <span ref={btnLabelRef} className="block font-mono-tech text-[12px] tracking-[0.2em] text-bone uppercase">
                  Hold to power on
                </span>
                <span className="mt-1 block font-mono-tech text-[10px] tracking-[0.18em] text-dust uppercase">
                  <span className="hidden md:inline">Hold anywhere · drag to turn it</span>
                  <span className="md:hidden">Tap to power on · swipe to turn it</span>
                </span>
              </span>
            </button>
        </div>

        {/* Beat 4: skills orbiting the rings */}
        <div ref={skillsRef} className="absolute inset-0" style={{ opacity: 0 }}>
          {/* soft shadows so the rings never run through the words */}
          <div
            aria-hidden
            className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_42%_34%_at_14%_14%,rgba(2,2,3,0.92),rgba(2,2,3,0.5)_55%,transparent_80%),radial-gradient(ellipse_40%_16%_at_50%_96%,rgba(2,2,3,0.9),transparent_80%)]"
          />
          <div className="absolute inset-x-0 top-24 mx-auto max-w-[1440px] px-5 sm:top-28 sm:px-8">
            <p className="label" style={{ color: ACCENT }}>Stage 06 · Signals</p>
            <h2 className="font-display mt-3 max-w-[12ch] text-[30px] leading-[1.02] text-bone sm:text-[44px]">
              Six signals, one core.
            </h2>
          </div>
          <p
            ref={readoutRef}
            aria-live="polite"
            className="absolute inset-x-0 bottom-[8vh] mx-auto hidden max-w-[46ch] px-6 text-center font-mono-tech text-[12px] leading-relaxed tracking-[0.06em] text-sand md:block"
          >
            Hover a skill to retune the rings.
          </p>
          <ul className="absolute inset-x-0 bottom-6 grid grid-cols-2 gap-2 px-5 md:static md:block md:p-0">
            {SKILLS.map((sk, i) => (
              <li key={sk.id}>
                <Link
                  href={sk.href}
                  ref={(el) => {
                    tileRefs.current[i] = el;
                  }}
                  onPointerEnter={() => tune(i)}
                  onPointerLeave={() => tune(-1)}
                  onFocus={() => tune(i)}
                  onBlur={() => tune(-1)}
                  className="core-tile group relative block overflow-hidden rounded-2xl border border-white/[0.09] bg-[linear-gradient(160deg,rgba(255,255,255,0.07),rgba(255,255,255,0.015)_45%,rgba(2,2,3,0.55))] px-3.5 py-3 shadow-[inset_0_1px_0_rgba(255,255,255,0.08),0_18px_40px_-18px_rgba(0,0,0,0.9)] backdrop-blur-xl transition-[border-color,box-shadow] duration-500 hover:border-[#9EE6DA]/45 hover:shadow-[inset_0_1px_0_rgba(255,255,255,0.14),0_0_34px_-8px_rgba(158,230,218,0.35)] md:absolute md:top-1/2 md:left-1/2 md:min-w-[180px] md:px-5 md:py-3.5"
                >
                  <span className="flex items-center gap-2 font-mono-tech text-[10px] tracking-[0.22em] text-dust">
                    <span className="h-1 w-1 rounded-full transition-transform duration-500 group-hover:scale-150" style={{ background: ACCENT }} />
                    0{i + 1}
                  </span>
                  <span className="mt-1.5 block font-display text-[15px] leading-tight text-bone md:text-[17px]">{sk.name}</span>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

/** Weak GPU or still mode: a flat CSS die and rings that follow the same state. */
function CoreFallback({ state, active }: { state: React.MutableRefObject<CoreState>; active: boolean }) {
  const ref = useRef<HTMLDivElement | null>(null);
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    const tick = () => {
      const s = state.current;
      ref.current?.style.setProperty("--power", s.power.toFixed(3));
      ref.current?.style.setProperty("--rings", s.rings.toFixed(3));
      ref.current?.style.setProperty("--shift", s.shift.toFixed(3));
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [active, state]);
  return (
    <div ref={ref} className="core-fallback absolute inset-0 bg-void" aria-hidden>
      <div className="core-fallback-rings" />
      <div className="core-fallback-die" />
    </div>
  );
}
