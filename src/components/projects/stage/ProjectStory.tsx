"use client";

import React, { useEffect, useRef } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

export interface StoryLine {
  kicker: string;
  text: string;
}

/**
 * The pinned story (from Seasats): the screen holds still while the lines
 * light up one at a time, and the project's numbers fly past in depth on
 * the right.
 */
export function ProjectStory({ lines, cards, accent = "#8FB3FF" }: { lines: StoryLine[]; cards: string[]; accent?: string }) {
  const ref = useRef<HTMLElement | null>(null);
  const lineRefs = useRef<(HTMLLIElement | null)[]>([]);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const barRef = useRef<HTMLSpanElement | null>(null);
  const listRef = useRef<HTMLOListElement | null>(null);
  const boxRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const n = lines.length;
    const paint = (p: number) => {
      const at = p * n;
      lineRefs.current.forEach((li, i) => {
        if (!li) return;
        const d = at - i;
        const on = d >= 0 && d < 1 ? 1 : d >= 1 ? 0.32 : 0.12;
        li.style.opacity = String(on);
        li.style.transform = `translate3d(${d >= 0 && d < 1 ? 0 : 0}px, 0, 0)`;
        li.dataset.on = d >= 0 && d < 1 ? "1" : "0";
      });
      if (barRef.current) barRef.current.style.transform = `scaleY(${p})`;
      // keep the lit line in the middle of the screen when the list is long
      const list = listRef.current;
      const box = boxRef.current;
      const cur = lineRefs.current[Math.min(n - 1, Math.max(0, Math.floor(at)))];
      if (list && box && cur) {
        const overflow = list.scrollHeight > box.clientHeight;
        const y = overflow ? box.clientHeight / 2 - (cur.offsetTop + cur.offsetHeight / 2) : 0;
        const min = box.clientHeight - list.scrollHeight;
        list.style.transform = `translate3d(0, ${Math.max(min, Math.min(0, y))}px, 0)`;
      }
      const m = cards.length;
      cardRefs.current.forEach((c, i) => {
        if (!c) return;
        // each card starts far away and flies past the viewer
        const local = p * (m + 1.5) - i * 0.9;
        const z = -1400 + local * 900;
        const op = local < 0 ? 0 : z > 250 ? Math.max(0, 1 - (z - 250) / 250) : Math.min(1, local * 1.5);
        const x = ((i % 3) - 1) * 180 + (i % 2 ? 40 : -40);
        const y = (((i * 7) % 5) - 2) * 70;
        c.style.transform = `translate3d(${x}px, ${y}px, ${z}px)`;
        c.style.opacity = String(op);
      });
    };
    const st = ScrollTrigger.create({
      trigger: el,
      start: "top top",
      end: "bottom bottom",
      onUpdate: (s) => paint(s.progress),
      onRefresh: (s) => paint(s.progress),
    });
    paint(st.progress);
    return () => st.kill();
  }, [lines.length, cards.length]);

  return (
    <section ref={ref} aria-label="Story" className="relative bg-void" style={{ height: `${(lines.length + 1) * 70}vh` }}>
      <div className="sticky top-0 flex h-[100svh] items-center overflow-hidden">
        <div className="mx-auto grid w-full max-w-[1440px] gap-10 px-5 sm:px-8 lg:grid-cols-12">
          <div ref={boxRef} className="relative max-h-[72svh] overflow-hidden lg:col-span-7">
            <span className="absolute top-0 left-0 hidden h-full w-px bg-line sm:block">
              <span ref={barRef} className="block h-full w-full origin-top" style={{ background: accent, transform: "scaleY(0)" }} />
            </span>
            <ol ref={listRef} className="relative space-y-7 sm:pl-6 transition-transform duration-700 ease-out sm:space-y-9">
              {lines.map((l, i) => (
                <li
                  key={i}
                  ref={(el) => {
                    lineRefs.current[i] = el;
                  }}
                  className="story-line transition-opacity duration-500"
                  style={{ opacity: 0.12 }}
                >
                  <p className="font-mono-tech text-[10.5px] tracking-[0.22em] uppercase" style={{ color: accent }}>
                    {String(i + 1).padStart(2, "0")} · {l.kicker}
                  </p>
                  <p className="font-display mt-2 text-[19px] leading-[1.22] text-bone sm:text-[24px] lg:text-[27px]">{l.text}</p>
                </li>
              ))}
            </ol>
          </div>
          <div className="relative hidden h-[70vh] lg:col-span-5 lg:block" style={{ perspective: "900px" }}>
            <div className="absolute inset-0 grid place-items-center" style={{ transformStyle: "preserve-3d" }}>
              {cards.map((c, i) => (
                <div
                  key={c}
                  ref={(el) => {
                    cardRefs.current[i] = el;
                  }}
                  className="absolute border border-line-strong bg-[#06070a]/85 px-6 py-5 font-display text-[22px] leading-tight text-bone shadow-[0_30px_80px_rgba(0,0,0,0.6)] backdrop-blur-sm"
                  style={{ opacity: 0 }}
                >
                  <span className="mb-2 block font-mono-tech text-[10px] tracking-[0.22em] uppercase" style={{ color: accent }}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  {c}
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
