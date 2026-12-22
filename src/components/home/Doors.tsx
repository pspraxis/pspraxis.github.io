"use client";

import React, { useEffect, useMemo, useRef } from "react";
import Link from "next/link";
import dynamic from "next/dynamic";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { asset } from "@/lib/asset";
const AboutSea = dynamic(() => import("./doors/AboutSea"), { ssr: false });
const SnowRail = dynamic(() => import("./doors/SnowRail"), { ssr: false });
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

/** Playback speed of the Findings door video (1 = normal speed, 0.8 = 80 %). */
const FINDINGS_SPEED = 0.4;
/** Rotation of the Findings door video, in degrees clockwise (270 = a quarter turn to the left). */
const FINDINGS_ROTATE = 270;
/** The Shape of Time door: height of the tree, and where its top sits, as parts of the screen height. */
const TREE_HEIGHT = 0.88;
const TREE_TOP = 0.1;
/** Packet Run door video: playback speed (1 = normal) and rotation in degrees clockwise. */
const PACKET_RUN_SPEED = 1;
const PACKET_RUN_ROTATE = 270;

interface Door {
  id: string;
  kicker: string;
  title: string;
  line: string;
  href?: string;
  cta: string;
  Art: React.ComponentType;
  /** Dark halo behind the words, for art that is bright where they sit. */
  halo?: boolean;
  /** Keep the foot of the art bright (lighter bottom shade), when the picture matters there. */
  brightFoot?: boolean;
}

const DOORS: Door[] = [
  {
    id: "about",
    kicker: "Door 01 · About",
    title: "Built from parts.",
    line: "Who I am, what I build, and where my curiosity stopped being casual.",
    href: "/about",
    cta: "Enter",
    Art: AboutArt,
  },
  {
    id: "research",
    kicker: "Door 02 · CANVAS Lab",
    title: "Findings.",
    line: "Papers and research tracks.",
    href: "/research",
    cta: "Enter",
    Art: ResearchArt,
  },
  {
    id: "articles",
    kicker: "Door 03 · Thought Nebula",
    title: "The Shape of Time.",
    line: "We are shaped less by what we know than by the questions we refuse to abandon.",
    href: "/articles",
    cta: "Enter",
    Art: ArticlesArt,
    halo: true,
    brightFoot: true,
  },
  {
    id: "poems",
    kicker: "Door 04 · Stardust",
    title: "Who am I?",
    line: "All This I did without You; this was my loss, All This I want to do With You; this will be My Gain..... ",
    href: "/poems",
    cta: "Enter",
    Art: PoemsArt,
  },
  {
    id: "play",
    kicker: "Door 05 · Play",
    title: "Packet Run.",
    line: "Steer a packet through a chip's routing and beat the clock edge.",
    href: "/play",
    cta: "Enter",
    Art: PlayArt,
    halo: true,
  },
];

/**
 * Home beat 7. Five doors. Each starts as a small card and grows to fill the
 * screen as you scroll into it, then the next one slides up over it.
 */
export function Doors() {
  return (
    <section aria-label="Doors" className="relative bg-void">
      <div className="mx-auto max-w-[1440px] px-5 pt-24 sm:px-8 sm:pt-32">
        <p className="label !text-blue-soft">Stage 09 · Doors</p>
        <h2 className="font-display mt-4 max-w-[14ch] text-[40px] leading-[1.0] text-bone sm:text-[64px]">Five more rooms.</h2>
      </div>
      {DOORS.map((d, i) => (
        <DoorPanel key={d.id} door={d} index={i} />
      ))}
    </section>
  );
}

function DoorPanel({ door, index }: { door: Door; index: number }) {
  const sectionRef = useRef<HTMLDivElement | null>(null);
  const frameRef = useRef<HTMLDivElement | null>(null);
  const innerRef = useRef<HTMLDivElement | null>(null);
  const textRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const paint = (p: number) => {
      const e = gsap.parseEase("power2.inOut")(p);
      const narrow = window.innerWidth < 768;
      const insetX = (narrow ? 6 : 26) * (1 - e);
      const insetY = (narrow ? 18 : 16) * (1 - e);
      const radius = 18 * (1 - e);
      if (frameRef.current) frameRef.current.style.clipPath = `inset(${insetY}% ${insetX}% round ${radius}px)`;
      if (innerRef.current) innerRef.current.style.transform = `scale(${1.18 - 0.18 * e})`;
      if (textRef.current) {
        const t = Math.min(1, Math.max(0, (p - 0.55) / 0.35));
        textRef.current.style.opacity = String(0.35 + 0.65 * t);
        textRef.current.style.transform = `translate3d(0, ${(1 - t) * 24}px, 0)`;
      }
    };
    const st = ScrollTrigger.create({
      trigger: section,
      start: "top bottom",
      end: "top top",
      onUpdate: (self) => paint(self.progress),
      onRefresh: (self) => paint(self.progress),
    });
    paint(st.progress);
    return () => st.kill();
  }, []);

  const Inner = (
    <div ref={frameRef} className="door-frame absolute inset-0 overflow-hidden" style={{ clipPath: "inset(16% 26% round 18px)" }}>
      <div ref={innerRef} className="absolute inset-0 will-change-transform">
        <door.Art />
      </div>
      <div className={`pointer-events-none absolute inset-0 ${door.brightFoot ? "bg-[linear-gradient(to_top,rgba(2,2,3,0.35),transparent_55%)]" : "bg-[linear-gradient(to_top,rgba(2,2,3,0.85),transparent_55%)]"}`} />
      {door.halo && !door.brightFoot && <div className="pointer-events-none absolute inset-0 bg-[radial-gradient(110%_78%_at_0%_100%,rgba(2,2,3,0.88)_25%,rgba(2,2,3,0.55)_60%,transparent)]" />}
      <div
        ref={textRef}
        className="absolute inset-x-0 bottom-0 mx-auto max-w-[1440px] px-5 pb-[12vh] sm:px-8"
        style={door.halo ? { filter: "drop-shadow(0 0 5px rgba(0,0,0,0.85)) drop-shadow(0 0 22px rgba(0,0,0,0.8))" } : undefined}
      >
        <p className={`label ${door.halo ? "!text-bone" : "!text-bone/70"}`}>{door.kicker}</p>
        <p className="font-name mt-4 text-[13vw] leading-[0.92] text-bone sm:text-[9vw] lg:text-[128px]">{door.title}</p>
        <div className="mt-6 flex flex-wrap items-center gap-6">
          <p className="max-w-[44ch] text-[15px] leading-relaxed text-bone/80 sm:text-[17px]">{door.line}</p>
          <span className={`btn ${door.href ? "btn-solid" : "opacity-70"}`}>
            {door.cta} {door.href && <span aria-hidden>→</span>}
          </span>
        </div>
      </div>
    </div>
  );

  return (
    <div ref={sectionRef} className="relative h-[150vh]" style={{ zIndex: index + 1 }}>
      <div className="sticky top-0 h-[100svh] overflow-hidden">
        {door.href ? (
          <Link href={door.href} className="absolute inset-0 block" aria-label={`${door.title} ${door.kicker}`}>
            {Inner}
          </Link>
        ) : (
          <div className="absolute inset-0">{Inner}</div>
        )}
      </div>
    </div>
  );
}

/* ── Door art (CSS and SVG only, no images) ──────────────────────────────── */

function seeded(n: number) {
  let s = n >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

/** Door 01: a night sea under one shaft of light, parts rising to build a ring (3D); contour-line still otherwise. */
function AboutArt() {
  const { ready, mode, tier, reducedMotion } = useGraphics();
  if (ready && mode === "high" && tier >= 1 && !reducedMotion) return <AboutSea tier={tier} />;
  return <AboutStill />;
}

/** Dark terrain in contour lines under a single beam of light. */
function AboutStill() {
  const lines = useMemo(() => {
    const out: string[] = [];
    for (let k = 0; k < 26; k++) {
      const y0 = 330 + k * 14;
      let d = `M -20 ${y0}`;
      for (let x = 0; x <= 1220; x += 40) {
        const y = y0 - 40 * Math.sin(x * 0.004 + k * 0.35) * Math.exp(-Math.pow((x - 600) / 380, 2)) - 18 * Math.sin(x * 0.011 + k);
        d += ` L ${x} ${y.toFixed(1)}`;
      }
      out.push(d);
    }
    return out;
  }, []);
  const dots = useMemo(() => {
    const r = seeded(7);
    return Array.from({ length: 160 }, () => ({ x: 600 + (r() - 0.5) * 140 * (0.4 + r()), y: 120 + r() * 300, s: 0.6 + r() * 1.6, o: 0.2 + r() * 0.8 }));
  }, []);
  return (
    <div className="absolute inset-0 bg-[#030406]">
      <div className="absolute inset-0 bg-[conic-gradient(from_180deg_at_50%_-10%,transparent_168deg,rgba(201,218,254,0.32)_180deg,transparent_192deg)]" />
      <svg viewBox="0 0 1200 700" preserveAspectRatio="xMidYMid slice" className="absolute inset-0 h-full w-full" aria-hidden>
        {lines.map((d, i) => (
          <path key={i} d={d} fill="none" stroke={`rgba(201,218,254,${0.1 + (i / lines.length) * 0.35})`} strokeWidth="1" />
        ))}
        {dots.map((p, i) => (
          <rect key={i} x={p.x} y={p.y} width={p.s * 2} height={p.s * 2} fill={i % 9 === 0 ? "#E3B062" : "#C9DAFE"} opacity={p.o} />
        ))}
      </svg>
    </div>
  );
}

/**
 * A stock film behind a door, played as it is (muted, looping, never re-encoded). It only plays
 * while the door is on screen; with reduced motion it shows its poster frame.
 */
function DoorVideo({ src, poster, speed = 1, className, style }: { src: string; poster: string; speed?: number; className: string; style?: React.CSSProperties }) {
  const ref = useRef<HTMLVideoElement | null>(null);
  const { reducedMotion } = useGraphics();
  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    const rate = () => {
      v.defaultPlaybackRate = speed;
      v.playbackRate = speed;
    };
    rate();
    v.addEventListener("loadedmetadata", rate);
    v.addEventListener("play", rate);
    const io = new IntersectionObserver(
      ([e]) => {
        if (e.isIntersecting && !reducedMotion) v.play().catch(() => { });
        else v.pause();
      },
      { rootMargin: "10% 0px" },
    );
    io.observe(v);
    return () => {
      io.disconnect();
      v.removeEventListener("loadedmetadata", rate);
      v.removeEventListener("play", rate);
    };
  }, [speed, reducedMotion]);
  return <video ref={ref} src={asset(src)} poster={asset(poster)} muted loop playsInline preload="metadata" aria-hidden className={className} style={style} />;
}

/**
 * A film turned by `rotate` degrees and filling the frame. For a quarter turn the box is sized
 * frame-height wide and frame-width tall (container units), so after turning it covers the
 * frame exactly: a vertical film ends up lying across the wide screen.
 */
function TurnedVideo({ src, poster, speed, rotate }: { src: string; poster: string; speed: number; rotate: number }) {
  const quarter = rotate % 180 !== 0;
  return (
    <div className="absolute inset-0 overflow-hidden bg-black" style={{ containerType: "size" }}>
      <DoorVideo
        src={src}
        poster={poster}
        speed={speed}
        className="absolute top-1/2 left-1/2 max-w-none object-cover"
        style={{ width: quarter ? "100cqh" : "100cqw", height: quarter ? "100cqw" : "100cqh", transform: `translate(-50%, -50%) rotate(${rotate}deg)` }}
      />
    </div>
  );
}

/** Door 02: the 36degres particle-field film. */
function ResearchArt() {
  return <TurnedVideo src="/video/findings.mp4" poster="/video/findings.jpg" speed={FINDINGS_SPEED} rotate={FINDINGS_ROTATE} />;
}

/**
 * Door 03: the vertical tree film, centred and scaled so the tree itself (not the film) runs from
 * just under the nav to the foot of the frame; the film's empty margins run off the edges. On a
 * narrow screen the width decides instead, so the crown is never cut. The film's own backdrop is a
 * very dark grey: a little contrast takes it to black, and the sides fade so no seam shows.
 */
function ArticlesArt() {
  // once assembled, the tree spans rows 347 to 962 of the film's 1280
  const film = { top: 347 / 1280, height: (962 - 347) / 1280, aspect: 720 / 1280 };
  const vars = {
    containerType: "size",
    "--film": `min(${((TREE_HEIGHT / film.height) * 100).toFixed(2)}cqh, ${(104 / film.aspect).toFixed(2)}cqw)`,
  } as React.CSSProperties;
  const fade = "linear-gradient(to right, transparent, rgba(0,0,0,0.12) 1.5%, rgba(0,0,0,0.5) 3.5%, rgba(0,0,0,0.88) 6%, #000 8%, #000 93%, rgba(0,0,0,0.85) 95%, rgba(0,0,0,0.4) 97.5%, rgba(0,0,0,0.1) 99%, transparent)";
  return (
    <div className="absolute inset-0 overflow-hidden bg-black" style={vars}>
      <DoorVideo
        src="/video/shape_of_time.mp4"
        poster="/video/shape_of_time.jpg"
        className="absolute left-1/2 aspect-[9/16] max-w-none -translate-x-1/2"
        style={{
          height: "var(--film)",
          top: `calc(${TREE_TOP * 100}cqh - var(--film) * ${film.top.toFixed(4)})`,
          filter: "brightness(0.93) contrast(1.22)",
          maskImage: fade,
          WebkitMaskImage: fade,
        }}
      />
    </div>
  );
}

/** Door 04: a painted snowy valley at night, a steam train crossing an arched bridge (still in Lite mode). */
function PoemsArt() {
  const { ready, mode, reducedMotion } = useGraphics();
  return (
    <div className="absolute inset-0 bg-[#0d1530]">
      <SnowRail animate={ready && mode === "high" && !reducedMotion} />
    </div>
  );
}

/** Door 05: the kaitoasai film, white light-lines on black. */
function PlayArt() {
  return <TurnedVideo src="/video/packet_run.mp4" poster="/video/packet_run.jpg" speed={PACKET_RUN_SPEED} rotate={PACKET_RUN_ROTATE} />;
}
