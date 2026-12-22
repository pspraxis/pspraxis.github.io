"use client";

import React, { useEffect, useRef, useState } from "react";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { asset } from "@/lib/asset";
import { PLATE_IMAGES } from "@/lib/plateImages";

gsap.registerPlugin(ScrollTrigger);

export type Plate =
  | { kind: "list"; title: string; items: string[]; big?: boolean }
  | { kind: "facts"; title: string; facts: { k: string; v: string }[] }
  | { kind: "image"; title: string; src: string };

const WASH = [
  "radial-gradient(120% 90% at 85% 10%, rgba(143,179,255,0.16), transparent 60%)",
  "radial-gradient(120% 90% at 15% 90%, rgba(227,176,98,0.14), transparent 60%)",
  "radial-gradient(120% 90% at 80% 85%, rgba(201,218,254,0.12), transparent 60%)",
];

function shuffled<T>(a: T[]) {
  const b = a.slice();
  for (let i = b.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [b[i], b[j]] = [b[j], b[i]];
  }
  return b;
}

/**
 * The sideways gallery (from Lusion's Synthetic Human page): scrolling down
 * slides a row of large rounded plates to the left, each with its own
 * colour wash.
 */
export function ProjectPlates({ plates }: { plates: Plate[] }) {
  const ref = useRef<HTMLElement | null>(null);
  const trackRef = useRef<HTMLDivElement | null>(null);
  const countRef = useRef<HTMLSpanElement | null>(null);
  // picked after mount so the server and browser render the same markup
  const [bgs, setBgs] = useState<string[] | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setBgs(shuffled(PLATE_IMAGES));
  }, []);

  useEffect(() => {
    const el = ref.current;
    const track = trackRef.current;
    if (!el || !track) return;
    const paint = (p: number) => {
      const dist = Math.max(0, track.scrollWidth - window.innerWidth);
      track.style.transform = `translate3d(${-p * dist}px, 0, 0)`;
      if (countRef.current) countRef.current.textContent = String(Math.min(plates.length, Math.floor(p * plates.length * 0.999) + 1)).padStart(2, "0");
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
  }, [plates.length]);

  if (!plates.length) return null;

  return (
    <section ref={ref} aria-label="Plates" className="relative bg-void" style={{ height: `${plates.length * 65 + 60}vh` }}>
      <div className="sticky top-0 flex h-[100svh] flex-col justify-center overflow-hidden">
        <div className="mx-auto mb-6 flex w-full max-w-[1440px] items-baseline justify-between px-5 sm:px-8">
          <p className="label">Plates</p>
          <p className="font-mono-tech text-[11px] tracking-[0.2em] text-dust">
            <span ref={countRef} className="text-bone">
              01
            </span>{" "}
            / {String(plates.length).padStart(2, "0")}
          </p>
        </div>
        <div ref={trackRef} className="flex gap-[3vw] pr-[10vw] pl-5 will-change-transform sm:pl-8">
          {plates.map((pl, i) => (
            <article
              key={i}
              className="relative h-[66svh] w-[84vw] shrink-0 overflow-hidden rounded-[22px] border border-line bg-[#05060a] sm:w-[70vw] lg:w-[min(64vw,1080px)]"
              style={{ backgroundImage: WASH[i % WASH.length] }}
            >
              {bgs && pl.kind !== "image" && (
                <>
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={asset(bgs[i % bgs.length])}
                    alt=""
                    aria-hidden
                    loading="lazy"
                    decoding="async"
                    onLoad={(e) => (e.currentTarget.style.opacity = "0.30")}
                    className="pointer-events-none absolute inset-0 h-full w-full object-cover opacity-0 transition-opacity duration-1000"
                  />
                  <div
                    aria-hidden
                    className="pointer-events-none absolute inset-0"
                    style={{
                      background:
                        "linear-gradient(to top, rgba(5,6,10,0.88) 0%, rgba(5,6,10,0.55) 45%, rgba(5,6,10,0.35) 75%, rgba(5,6,10,0.6) 100%)",
                    }}
                  />
                  <div aria-hidden className="pointer-events-none absolute inset-0" style={{ backgroundImage: WASH[i % WASH.length] }} />
                </>
              )}
              <div className="absolute inset-0 flex flex-col p-7 sm:p-12">
                <p className="font-mono-tech text-[10.5px] tracking-[0.22em] text-dust uppercase">
                  {String(i + 1).padStart(2, "0")} · {pl.title}
                </p>
                {pl.kind === "list" && (
                  <ul className={`mt-auto grid gap-x-10 ${pl.big ? "gap-y-5 sm:grid-cols-2" : "gap-y-2 sm:grid-cols-3"}`}>
                    {pl.items.map((it) => (
                      <li
                        key={it}
                        className={
                          pl.big
                            ? "font-display border-t border-line pt-4 text-[22px] leading-tight text-bone sm:text-[30px]"
                            : "border-t border-line pt-2 font-mono-tech text-[12px] tracking-[0.08em] text-sand"
                        }
                      >
                        {it}
                      </li>
                    ))}
                  </ul>
                )}
                {pl.kind === "facts" && (
                  <dl className="mt-auto grid gap-x-10 gap-y-6 sm:grid-cols-2">
                    {pl.facts.map((f) => (
                      <div key={f.k} className="border-t border-line pt-4">
                        <dt className="font-mono-tech text-[10px] tracking-[0.22em] text-dust uppercase">{f.k}</dt>
                        <dd className="font-display mt-2 text-[22px] leading-tight text-bone sm:text-[30px]">{f.v}</dd>
                      </div>
                    ))}
                  </dl>
                )}
                {pl.kind === "image" && (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={asset(pl.src)} alt={pl.title} className="mt-6 min-h-0 flex-1 rounded-[12px] object-contain" loading="lazy" />
                )}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
