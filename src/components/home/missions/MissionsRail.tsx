"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import type { ProjectMeta } from "@/lib/content";
import { asset } from "@/lib/asset";
import { mark } from "@/lib/mark";
import { useRatingOrder, type RatingScore } from "@/lib/ratingOrder";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import type { Live } from "./art/kit";
import { STORIES } from "./art/stories";

const MissionCanvas = dynamic(() => import("./art/MissionCanvas"), { ssr: false });
const MissionScene = dynamic(() => import("./art/MissionScene"), { ssr: false });

gsap.registerPlugin(ScrollTrigger);

const TRACK: Record<string, { label: string; color: string }> = {
  "VLSI / ASIC": { label: "Silicon", color: "#E3B062" },
  "FPGA & AI": { label: "FPGA · AI", color: "#8FB3FF" },
  DSP: { label: "Signals", color: "#C9DAFE" },
  "PCB & Edge": { label: "Edge · Boards", color: "#E3B062" },
};
const trackOf = (g: string) => TRACK[g] ?? TRACK["VLSI / ASIC"];

const firstSentence = (s: string) => {
  const m = s.match(/^.+?[.!?](\s|$)/);
  return (m ? m[0] : s).trim();
};

const SHOWN = 7;

/**
 * Home beat 8. The top seven missions as large numbered cards, in rating
 * order once visitors have rated them (the owner's order until then; Mk
 * numbers never change). A copper trace runs down the left edge with a data
 * packet riding it as the scroll progress bar; each card hangs off a via that
 * lights when the packet reaches it. Each card's picture is that mission's
 * own small 3D world, all drawn by one shared canvas. The worlds are made
 * ready several screens early, and a still of each (public/images/missions/
 * <slug>.webp) stands in until then, so a card is never black.
 */
export function MissionsRail({ projects, total }: { projects: ProjectMeta[]; total: number }) {
  const { ranked, scores } = useRatingOrder(projects);
  const [expanded, setExpanded] = useState(false);
  const shown = expanded ? ranked : ranked.slice(0, SHOWN);
  const moreRef = useRef<HTMLButtonElement | null>(null);
  const orderKey = shown.map((p) => p.slug).join("|");
  const { ready, mode, tier, reducedMotion } = useGraphics();
  const use3d = ready && mode === "high" && tier >= 1 && !reducedMotion;
  const sectionRef = useRef<HTMLElement | null>(null);
  const [near, setNear] = useState(false);
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || !use3d) return;
    const io = new IntersectionObserver(([e]) => setNear(e.isIntersecting), { rootMargin: "60% 0px 60% 0px" });
    io.observe(el);
    // start preparing the scenes well before the section arrives
    const early = new IntersectionObserver(
      ([e]) => {
        if (!e.isIntersecting) return;
        setArmed(true);
        early.disconnect();
      },
      { rootMargin: "500% 0px 500% 0px" },
    );
    early.observe(el);
    return () => {
      io.disconnect();
      early.disconnect();
    };
  }, [use3d]);
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const cardRefs = useRef<(HTMLLIElement | null)[]>([]);
  const litRef = useRef<SVGPathElement | null>(null);
  const packetRef = useRef<SVGGElement | null>(null);
  const viaRefs = useRef<(SVGRectElement | null)[]>([]);
  const [geo, setGeo] = useState<{ d: string; h: number; vias: { x: number; y: number }[]; x0: number } | null>(null);
  const lenRef = useRef(0);
  const viaLen = useRef<number[]>([]);

  // Route the trace past every card.
  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const build = () => {
      const narrow = window.innerWidth < 768;
      const x0 = narrow ? 8 : 28;
      const jog = narrow ? 10 : 18;
      const h = wrap.offsetHeight;
      let d = `M ${x0} 0`;
      const vias: { x: number; y: number }[] = [];
      cardRefs.current.forEach((el) => {
        if (!el) return;
        const y = el.offsetTop + (narrow ? 28 : 64);
        d += ` L ${x0} ${y - jog - 30} L ${x0 + jog} ${y - 30} L ${x0 + jog} ${y + 30} L ${x0} ${y + jog + 30}`;
        vias.push({ x: x0 + jog, y });
      });
      d += ` L ${x0} ${h}`;
      setGeo({ d, h, vias, x0 });
    };
    build();
    const ro = new ResizeObserver(build);
    ro.observe(wrap);
    // the page below moved: let every scroll-driven section re-measure
    const id = requestAnimationFrame(() => ScrollTrigger.refresh());
    return () => {
      cancelAnimationFrame(id);
      ro.disconnect();
    };
  }, [orderKey]);

  // Measure the path once it is drawn, then let scroll move the packet.
  useEffect(() => {
    const path = litRef.current;
    const wrap = wrapRef.current;
    if (!path || !wrap || !geo) return;
    const len = path.getTotalLength();
    lenRef.current = len;
    path.style.strokeDasharray = `${len}`;
    // where along the trace each via sits
    viaLen.current = geo.vias.map((v) => {
      let lo = 0;
      let hi = len;
      for (let i = 0; i < 24; i++) {
        const mid = (lo + hi) / 2;
        if (path.getPointAtLength(mid).y < v.y) lo = mid;
        else hi = mid;
      }
      return lo;
    });
    const paint = (p: number) => {
      const at = p * len;
      path.style.strokeDashoffset = `${len - at}`;
      const pt = path.getPointAtLength(at);
      packetRef.current?.setAttribute("transform", `translate(${pt.x} ${pt.y})`);
      viaLen.current.forEach((l, i) => viaRefs.current[i]?.classList.toggle("is-lit", at >= l - 2));
    };
    const st = ScrollTrigger.create({
      trigger: wrap,
      start: "top 55%",
      end: "bottom 55%",
      onUpdate: (self) => paint(self.progress),
      onRefresh: (self) => paint(self.progress),
    });
    paint(st.progress);
    return () => st.kill();
  }, [geo]);

  return (
    <section ref={sectionRef} aria-label="Missions" className="relative isolate bg-void pt-28 pb-16 sm:pt-40">
      {use3d && armed && <MissionCanvas tier={tier} near={near} />}
      <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
        <div className="mb-14 flex items-end justify-between gap-6 sm:mb-20">
          <div>
            <p className="label !text-blue-soft">Stage 08 · Missions</p>
            <h2 className="font-display mt-4 text-[40px] leading-[1.0] text-bone sm:text-[64px]">Built, broken, rebuilt.</h2>
          </div>
          <Link href="/projects" className="label link-underline hidden !text-sand hover:!text-bone sm:inline">
            All {total} missions →
          </Link>
        </div>

        <div ref={wrapRef} className="relative pl-8 md:pl-20">
          {/* copper trace + packet */}
          {geo && (
            <svg className="pointer-events-none absolute top-0 left-0 h-full w-16 overflow-visible md:w-24" aria-hidden>
              <path d={geo.d} fill="none" stroke="rgba(227,176,98,0.16)" strokeWidth="2" strokeLinejoin="round" />
              <path
                ref={litRef}
                d={geo.d}
                fill="none"
                stroke="url(#copper)"
                strokeWidth="2"
                strokeLinejoin="round"
                style={{ filter: "drop-shadow(0 0 6px rgba(227,176,98,0.55))" }}
              />
              <defs>
                <linearGradient id="copper" x1="0" y1="0" x2="0" y2="1" gradientUnits="objectBoundingBox">
                  <stop offset="0" stopColor="#E3B062" />
                  <stop offset="1" stopColor="#F4D9A8" />
                </linearGradient>
                <radialGradient id="packet-glow">
                  <stop offset="0" stopColor="#ffffff" stopOpacity="1" />
                  <stop offset="0.35" stopColor="#C9DAFE" stopOpacity="0.9" />
                  <stop offset="1" stopColor="#8FB3FF" stopOpacity="0" />
                </radialGradient>
              </defs>
              {geo.vias.map((v, i) => (
                <rect
                  key={i}
                  ref={(el) => {
                    viaRefs.current[i] = el;
                  }}
                  className="rail-via"
                  x={v.x - 5}
                  y={v.y - 5}
                  width="10"
                  height="10"
                />
              ))}
              <g ref={packetRef}>
                <circle r="16" fill="url(#packet-glow)" opacity="0.7" />
                <rect x="-3.5" y="-6" width="7" height="12" rx="1" fill="#fff" />
              </g>
            </svg>
          )}

          <ol>
            {shown.map((p, i) => (
              <li
                key={p.slug}
                ref={(el) => {
                  cardRefs.current[i] = el;
                }}
              >
                {i > 0 && <div className="rail-divider" aria-hidden />}
                <MissionCard p={p} n={i + 1} score={scores[p.slug]} use3d={use3d} armed={armed} />
              </li>
            ))}
          </ol>
        </div>

{total > SHOWN && (
          <button
            ref={moreRef}
            type="button"
            aria-expanded={expanded}
            onClick={() => {
              const next = !expanded;
              setExpanded(next);
              // after folding the list back, keep the button under the reader's eye
              if (!next) requestAnimationFrame(() => moreRef.current?.scrollIntoView({ block: "center" }));
            }}
            className="btn mt-12"
          >
            {expanded ? `Show the top ${SHOWN} ↑` : `Show all ${total} missions ↓`}
          </button>
        )}
      </div>
    </section>
  );
}

function MissionCard({ p, n, score, use3d, armed }: { p: ProjectMeta; n: number; score?: RatingScore; use3d: boolean; armed: boolean }) {
  const t = trackOf(p.group);
  const ref = useRef<HTMLAnchorElement | null>(null);
  const [live] = useState<Live>(() => ({ mx: 0, my: 0, hover: 0 }));
  const [playing, setPlaying] = useState(false);
  const onLive = useCallback(() => setPlaying(true), []);
  const onMove = (e: React.PointerEvent) => {
    const el = ref.current;
    if (!el || e.pointerType !== "mouse") return;
    const r = el.getBoundingClientRect();
    const mx = ((e.clientX - r.left) / r.width) * 2 - 1;
    const my = ((e.clientY - r.top) / r.height) * 2 - 1;
    el.style.setProperty("--mx", mx.toFixed(3));
    el.style.setProperty("--my", my.toFixed(3));
    Object.assign(live, { mx, my, hover: 1 });
  };
  const onLeave = () => {
    ref.current?.style.setProperty("--mx", "0");
    ref.current?.style.setProperty("--my", "0");
    Object.assign(live, { mx: 0, my: 0, hover: 0 });
  };
  const ongoing = /ongoing|in progress/i.test(p.status);
  const concept = /concept|idea/i.test(p.status);
  const story = STORIES[p.slug];
  const mk = mark(p.mk);
  return (
    <Link
      ref={ref}
      href={`/projects/${p.slug}`}
      onPointerMove={onMove}
      onPointerLeave={onLeave}
      className="mission-card group relative grid items-center gap-8 py-10 md:grid-cols-12 md:gap-10 md:py-16"
    >
      <div className="md:col-span-5">
        <div className="flex items-baseline gap-4">
          <span className="font-name text-[56px] leading-none text-bone/90 tabular-nums sm:text-[84px]">{String(n).padStart(2, "0")}</span>
          <span className="font-mono-tech text-[11px] tracking-[0.22em] text-gold uppercase">{mk}</span>
          {score && score.n > 0 && (
            <span className="font-mono-tech text-[11px] tracking-[0.14em] text-sand" title={`${score.n} ${score.n === 1 ? "rating" : "ratings"}`}>
              ★ {score.avg.toFixed(1)} · {score.n}
            </span>
          )}
        </div>
        <h3 className="font-display mt-6 max-w-[20ch] text-[26px] leading-[1.04] text-bone transition-colors duration-500 group-hover:text-blue-soft sm:text-[38px]">
          {p.title}
        </h3>
        <p className="mt-4 max-w-[52ch] text-[15px] leading-relaxed text-sand sm:text-[16px]">{firstSentence(p.summary)}</p>
        <ul className="mt-6 flex flex-wrap gap-x-3 gap-y-2 font-mono-tech text-[10.5px] tracking-[0.14em] uppercase">
          <li style={{ color: t.color }}>[{t.label}]</li>
          <li className={ongoing ? "text-blue" : "text-sand"}>[{p.status}]</li>
          {p.specs
            .filter((s) => !p.status.toLowerCase().includes(s.toLowerCase()) && !s.toLowerCase().includes(p.status.toLowerCase()))
            .slice(0, 2)
            .map((s) => (
            <li key={s} className="text-dust">
              [{s}]
            </li>
          ))}
        </ul>
      </div>
      <div className="md:col-span-7">
        {/* square box: the shared canvas draws a rectangle, the rounded frame on top masks its corners */}
        <div className="relative aspect-[4/3] w-full overflow-hidden">
          {use3d && story ? (
            <>
              {/* under the shared canvas: always there if the 3D is not */}
              <Still slug={p.slug} eager={armed} className="-z-10" />
              {armed && <MissionScene slug={p.slug} live={live} unfinished={ongoing || concept} onLive={onLive} />}
              {/* over it: fades away once the scene is moving */}
              <Still slug={p.slug} eager={armed} className={`transition-opacity duration-700 ${playing ? "opacity-0" : "opacity-100"}`} />
            </>
          ) : (
            <DieArt seed={p.slug} color={t.color} label={mk} />
          )}
          <span
            aria-hidden
            className="pointer-events-none absolute inset-0 rounded-[26px] ring-1 ring-white/10 transition-[box-shadow] duration-500 group-hover:ring-white/25"
            style={{ boxShadow: "0 0 0 80px #030304, inset 0 0 80px rgba(0,0,0,0.55)" }}
          />
          <div className="pointer-events-none absolute inset-x-0 top-0 flex items-start justify-between p-4 sm:p-5">
            <span className="rounded-full border border-white/10 bg-black/35 px-3 py-1 font-mono-tech text-[10px] tracking-[0.22em] text-bone/85 uppercase backdrop-blur-md">
              {mk}
            </span>
            {(ongoing || concept) && (
              <span
                className={`rounded-full border px-3 py-1 font-mono-tech text-[10px] tracking-[0.18em] uppercase backdrop-blur-md ${
                  concept ? "border-dashed border-blue/50 bg-black/35 text-blue" : "border-gold/40 bg-black/35 text-gold"
                }`}
              >
                {concept ? "Concept" : "Still being built"}
              </span>
            )}
          </div>
          {story && (
            <div className="pointer-events-none absolute inset-x-0 bottom-0 rounded-b-[26px] bg-gradient-to-t from-black/85 via-black/45 to-transparent px-5 pt-12 pb-4 sm:px-7 sm:pt-16 sm:pb-6">
              <p className="font-display text-[19px] leading-tight text-bone sm:text-[23px]">{story.title}</p>
              <p className="mt-1.5 hidden max-w-[52ch] text-[13.5px] leading-relaxed text-sand sm:block">{story.line}</p>
            </div>
          )}
        </div>
        {story && <p className="mt-3 text-[13.5px] leading-relaxed text-sand sm:hidden">{story.line}</p>}
      </div>
    </Link>
  );
}

/** A still frame of a mission's 3D scene. */
function Still({ slug, eager, className }: { slug: string; eager: boolean; className: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- static export, already sized
    <img
      src={asset(`/images/missions/${slug}.webp`)}
      alt=""
      aria-hidden
      loading={eager ? "eager" : "lazy"}
      decoding="async"
      onError={(e) => (e.currentTarget.style.display = "none")}
      className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${className}`}
    />
  );
}

/* ── Procedural die picture ──────────────────────────────────────────────── */

function rng(str: string) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  let s = h >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function DieArt({ seed, color, label }: { seed: string; color: string; label: string }) {
  const art = useMemo(() => {
    const r = rng(seed);
    const W = 400;
    const H = 300;
    // back layer: routing tracks
    const tracks: string[] = [];
    for (let i = 0; i < 46; i++) {
      const horiz = r() > 0.45;
      const a = Math.round(r() * (horiz ? H : W) / 6) * 6;
      const s0 = r() * (horiz ? W : H);
      const len = 30 + r() * 170;
      tracks.push(horiz ? `M${s0} ${a}h${len}` : `M${a} ${s0}v${len}`);
    }
    // middle layer: blocks
    const blocks: { x: number; y: number; w: number; h: number; stripes: boolean }[] = [];
    for (let i = 0; i < 7; i++) {
      const w = 40 + r() * 90;
      const h = 30 + r() * 70;
      blocks.push({ x: 20 + r() * (W - w - 40), y: 20 + r() * (H - h - 40), w, h, stripes: r() > 0.5 });
    }
    // front layer: a few lit nets
    const lit: string[] = [];
    for (let i = 0; i < 6; i++) {
      let x = Math.round((40 + r() * (W - 80)) / 6) * 6;
      let y = Math.round((30 + r() * (H - 60)) / 6) * 6;
      let d = `M${x} ${y}`;
      for (let k = 0; k < 4; k++) {
        if (k % 2 === 0) x = Math.max(16, Math.min(W - 16, x + (r() - 0.5) * 220));
        else y = Math.max(16, Math.min(H - 16, y + (r() - 0.5) * 160));
        d += ` L${Math.round(x)} ${Math.round(y)}`;
      }
      lit.push(d);
    }
    const core = { w: 70 + r() * 40, h: 50 + r() * 30 };
    return { W, H, tracks, blocks, lit, core };
  }, [seed]);

  const { W, H } = art;
  return (
    <div className="die-art absolute inset-0 overflow-hidden bg-[#050608]">
      <svg viewBox={`0 0 ${W} ${H}`} className="die-layer absolute inset-[-6%] h-[112%] w-[112%]" style={{ ["--d" as string]: "6px" }} aria-hidden>
        <path d={art.tracks.join(" ")} stroke="rgba(201,218,254,0.11)" strokeWidth="1" fill="none" />
      </svg>
      <svg viewBox={`0 0 ${W} ${H}`} className="die-layer absolute inset-[-6%] h-[112%] w-[112%]" style={{ ["--d" as string]: "14px" }} aria-hidden>
        <defs>
          <pattern id={`st-${seed}`} width="4" height="4" patternUnits="userSpaceOnUse">
            <rect width="4" height="1" fill="rgba(201,218,254,0.14)" />
          </pattern>
        </defs>
        {art.blocks.map((b, i) => (
          <rect
            key={i}
            x={b.x}
            y={b.y}
            width={b.w}
            height={b.h}
            fill={b.stripes ? `url(#st-${seed})` : "rgba(255,255,255,0.02)"}
            stroke="rgba(201,218,254,0.22)"
            strokeWidth="1"
          />
        ))}
      </svg>
      <svg viewBox={`0 0 ${W} ${H}`} className="die-layer absolute inset-[-6%] h-[112%] w-[112%]" style={{ ["--d" as string]: "26px" }} aria-hidden>
        <path d={art.lit.join(" ")} stroke={color} strokeWidth="1.6" fill="none" className="die-lit" />
        <rect
          x={W / 2 - art.core.w / 2}
          y={H / 2 - art.core.h / 2}
          width={art.core.w}
          height={art.core.h}
          fill="rgba(5,6,8,0.85)"
          stroke={color}
          strokeWidth="1.2"
        />
        <text x={W / 2} y={H / 2 + 4} textAnchor="middle" fill={color} fontSize="11" letterSpacing="2.5" fontFamily="var(--font-plex-mono), monospace">
          {label.toUpperCase()}
        </text>
      </svg>
      <span className="pointer-events-none absolute inset-0 bg-[radial-gradient(ellipse_at_center,transparent_40%,rgba(2,2,3,0.85))]" />
    </div>
  );
}
