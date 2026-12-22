"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";
import Link from "next/link";

export interface Chapter {
  id: string;
  name: string;
  when: string;
  title: string;
  place: string;
  text: string;
  points: string[];
  link?: { href: string; label: string };
}

/**
 * The story so far as chapters. The sticky index on the left is drawn as a
 * circuit trace: one pad per chapter, a jog wherever the year changes, the
 * travelled part lit in gold and a pulse on the chapter in view. Each
 * chapter has a short text and a card that opens to show the details.
 */
export function Chapters({ chapters }: { chapters: Chapter[] }) {
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const refs = useRef<(HTMLElement | null)[]>([]);

  useEffect(() => {
    const io = new IntersectionObserver(
      (entries) => {
        entries.forEach((e) => {
          if (e.isIntersecting) {
            const i = Number((e.target as HTMLElement).dataset.i);
            setActive(i);
          }
        });
      },
      { rootMargin: "-45% 0px -50% 0px" },
    );
    refs.current.forEach((r) => r && io.observe(r));
    return () => io.disconnect();
  }, []);

  const jump = (i: number) => refs.current[i]?.scrollIntoView({ behavior: "smooth", block: "center" });

  return (
    <section aria-label="Chapters" className="relative mt-40 grid gap-10 lg:grid-cols-12">
      <nav className="lg:col-span-3" aria-label="Chapter list">
        <div className="lg:sticky lg:top-24">
          <p className="label">The story so far</p>
          <StoryTrace chapters={chapters} active={active} onJump={jump} />
        </div>
      </nav>

      <div className="lg:col-span-9">
        {chapters.map((c, i) => {
          const isOpen = !!open[c.id];
          return (
            <article
              key={c.id}
              data-i={i}
              ref={(n) => {
                refs.current[i] = n;
              }}
              className={`border-t border-line py-14 transition-opacity duration-500 sm:py-20 ${i === active ? "opacity-100" : "lg:opacity-45"}`}
            >
              <div className="flex flex-wrap items-baseline gap-x-6 gap-y-2">
                <span className="font-display text-[64px] leading-none font-extrabold tracking-[-0.04em] text-bone/15 sm:text-[96px]">
                  {String(i + 1).padStart(2, "0")}
                </span>
                <span className="font-mono-tech text-[11px] tracking-[0.2em] text-blue-soft uppercase">
                  {c.name} · {c.when}
                </span>
              </div>
              <h3 className="font-display mt-4 max-w-3xl text-[32px] leading-[1.02] font-bold text-bone sm:text-[48px]">{c.title}</h3>
              <p className="mt-2 font-mono-tech text-[12px] text-dust">{c.place}</p>
              <p className="mt-6 max-w-2xl text-[17px] leading-[1.75] text-sand">{c.text}</p>

              <div className="mt-8 max-w-2xl border border-line">
                <button
                  type="button"
                  aria-expanded={isOpen}
                  onClick={() => setOpen((o) => ({ ...o, [c.id]: !o[c.id] }))}
                  className="flex w-full items-center justify-between px-5 py-4 text-left font-mono-tech text-[11px] tracking-[0.2em] text-sand uppercase transition-colors hover:bg-white/[0.03] hover:text-bone"
                >
                  <span>{isOpen ? "Close file" : "Open file"}</span>
                  <span className={`text-[16px] transition-transform duration-300 ${isOpen ? "rotate-45" : ""}`}>+</span>
                </button>
                <div className="grid transition-[grid-template-rows] duration-500 ease-out" style={{ gridTemplateRows: isOpen ? "1fr" : "0fr" }}>
                  <div className="overflow-hidden">
                    <ul className="space-y-3 border-t border-line px-5 py-5">
                      {c.points.map((p) => (
                        <li key={p} className="flex gap-3 text-[15px] leading-relaxed text-sand">
                          <span className="mt-[9px] block h-1 w-1 shrink-0 bg-blue-soft" />
                          <span>{p}</span>
                        </li>
                      ))}
                    </ul>
                    {c.link && (
                      <div className="px-5 pb-5">
                        <Link href={c.link.href} className="label link-underline !text-bone">
                          {c.link.label} →
                        </Link>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
}

/* ------------------------------------------------------------------ */
/* The index: a trace on a board                                       */
/* ------------------------------------------------------------------ */

const LANE = [6, 20]; // x of the trace in its two lanes; it jogs when the year changes
const ROW = 26;

function StoryTrace({ chapters, active, onJump }: { chapters: Chapter[]; active: number; onJump: (i: number) => void }) {
  const lit = useRef<SVGPathElement | null>(null);
  const [len, setLen] = useState<number[]>([]);
  const [hover, setHover] = useState(-1);

  // one lane per run of the same year; years are checkpoints
  const lane: number[] = [];
  const firstOfYear: boolean[] = [];
  chapters.forEach((c, i) => {
    const change = i === 0 || c.when !== chapters[i - 1].when;
    firstOfYear.push(change);
    lane.push(i === 0 ? 0 : change ? 1 - lane[i - 1] : lane[i - 1]);
  });
  const pts = chapters.map((_, i) => [LANE[lane[i]], i * ROW + ROW / 2] as const);
  let d = `M ${pts[0][0]} 0 L ${pts[0][0]} ${pts[0][1]}`;
  const segs: string[] = [];
  for (let i = 1; i < pts.length; i++) {
    const [x0, y0] = pts[i - 1];
    const [x1, y1] = pts[i];
    const dx = Math.abs(x1 - x0);
    const seg = dx ? `L ${x0} ${y1 - dx - 4} L ${x1} ${y1 - 4} L ${x1} ${y1}` : `L ${x1} ${y1}`;
    segs.push(seg);
    d += ` ${seg}`;
  }
  const H = chapters.length * ROW;
  d += ` L ${pts[pts.length - 1][0]} ${H}`;

  // length of the trace up to each pad, for the gold "travelled" part
  useLayoutEffect(() => {
    const ns = "http://www.w3.org/2000/svg";
    const tmp = document.createElementNS(ns, "path");
    const out: number[] = [];
    let part = `M ${pts[0][0]} 0 L ${pts[0][0]} ${pts[0][1]}`;
    tmp.setAttribute("d", part);
    out.push(tmp.getTotalLength());
    for (let i = 1; i < pts.length; i++) {
      part += ` ${segs[i - 1]}`;
      tmp.setAttribute("d", part);
      out.push(tmp.getTotalLength());
    }
    tmp.setAttribute("d", d);
    out.push(tmp.getTotalLength());
    setLen(out);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [d]);

  const total = len[len.length - 1] ?? 1;
  const done = len[active] ?? 0;
  const ap = pts[active] ?? pts[0];
  const cur = chapters[active];

  return (
    <div className="mt-6 hidden lg:block">
      {/* live readout */}
      <div className="flex items-end gap-3">
        <span className="font-display text-[56px] leading-[0.8] font-extrabold tracking-[-0.04em] text-bone tabular-nums">{String(active + 1).padStart(2, "0")}</span>
        <span className="pb-1 font-mono-tech text-[10px] tracking-[0.2em] text-dust">/ {String(chapters.length).padStart(2, "0")}</span>
        <span className="ml-auto pb-1 font-mono-tech text-[10px] tracking-[0.2em] text-gold-soft uppercase">{cur?.when}</span>
      </div>
      <div className="relative mt-3 h-px w-full bg-line">
        <span className="absolute inset-y-0 left-0 bg-gold-soft transition-[width] duration-700 ease-out" style={{ width: `${((active + 1) / chapters.length) * 100}%` }} />
      </div>

      <div className="relative mt-6" style={{ height: H }}>
        <svg className="absolute top-0 left-[44px] overflow-visible" width={28} height={H} aria-hidden>
          <defs>
            <filter id="trace-glow" x="-200%" y="-20%" width="500%" height="140%">
              <feGaussianBlur stdDeviation="2.2" />
            </filter>
          </defs>
          {/* the whole route, unlit */}
          <path d={d} fill="none" stroke="rgba(255,255,255,0.12)" strokeWidth={1.25} strokeLinejoin="round" />
          {/* travelled: glow + core */}
          <path d={d} fill="none" stroke="#E3B062" strokeWidth={3} strokeOpacity={0.45} filter="url(#trace-glow)" strokeDasharray={`${total} ${total}`} strokeDashoffset={total - done} style={{ transition: "stroke-dashoffset 700ms cubic-bezier(.2,.8,.2,1)" }} />
          <path ref={lit} d={d} fill="none" stroke="#F1D6A6" strokeWidth={1.4} strokeLinejoin="round" strokeDasharray={`${total} ${total}`} strokeDashoffset={total - done} style={{ transition: "stroke-dashoffset 700ms cubic-bezier(.2,.8,.2,1)" }} />
          {/* pads */}
          {pts.map(([x, y], i) => {
            const past = i < active;
            const now = i === active;
            const big = firstOfYear[i];
            const r = big ? 4.2 : 3;
            return (
              <g key={i} transform={`translate(${x} ${y})`}>
                {now && (
                  <circle r={9} fill="none" stroke="#E3B062" strokeWidth={1}>
                    <animate attributeName="r" values="5;13" dur="1.8s" repeatCount="indefinite" />
                    <animate attributeName="opacity" values="0.9;0" dur="1.8s" repeatCount="indefinite" />
                  </circle>
                )}
                <rect
                  x={-r}
                  y={-r}
                  width={r * 2}
                  height={r * 2}
                  transform={big ? "rotate(45)" : undefined}
                  fill={now ? "#F1D6A6" : past ? "#E3B062" : "#020203"}
                  stroke={now || past ? "#E3B062" : i === hover ? "rgba(241,214,166,0.8)" : "rgba(255,255,255,0.28)"}
                  strokeWidth={1}
                  style={{ transition: "fill 400ms, stroke 400ms" }}
                />
              </g>
            );
          })}
          {/* signal head */}
          <circle cx={ap[0]} cy={ap[1]} r={2} fill="#fff" style={{ transition: "cx 700ms, cy 700ms cubic-bezier(.2,.8,.2,1)" }} />
        </svg>

        <ol className="relative">
          {chapters.map((c, i) => {
            const now = i === active;
            return (
              <li key={c.id} style={{ height: ROW }} className="relative">
                {firstOfYear[i] && (
                  <span className={`absolute top-1/2 left-0 -translate-y-1/2 font-mono-tech text-[9px] tracking-[0.14em] transition-colors duration-500 ${i <= active ? "text-gold-soft" : "text-dust/70"}`}>
                    {c.when === "now" ? "NOW" : c.when}
                  </span>
                )}
                <button
                  type="button"
                  onClick={() => onJump(i)}
                  onMouseEnter={() => setHover(i)}
                  onMouseLeave={() => setHover(-1)}
                  aria-current={now ? "step" : undefined}
                  className="group absolute inset-y-0 right-0 left-[84px] flex items-center gap-3 text-left"
                >
                  <span className={`font-mono-tech text-[10px] tabular-nums transition-colors duration-300 ${now ? "text-gold-soft" : i < active ? "text-sand/70" : "text-dust/60"}`}>
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <span
                    className={`truncate font-mono-tech text-[11px] tracking-[0.18em] uppercase transition-[color,transform] duration-300 ${
                      now ? "translate-x-1 text-bone" : i < active ? "text-sand group-hover:text-bone" : "text-dust group-hover:translate-x-1 group-hover:text-sand"
                    }`}
                  >
                    {c.name}
                  </span>
                </button>
              </li>
            );
          })}
        </ol>
      </div>

      {/* the chapter in view, written out */}
      <div className="mt-6 border-t border-line pt-4">
        <p key={active} className="story-now font-display text-[17px] leading-snug text-bone">
          {cur?.title}
        </p>
        <p className="mt-1 truncate font-mono-tech text-[10px] text-dust">{cur?.place}</p>
      </div>
    </div>
  );
}
