"use client";

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { SECTORS, type SectorItem } from "@/lib/navigation";

const RING = { 1: 0.23, 2: 0.36, 3: 0.49 } as const;       // × container width
const SPEED = { 1: 5.2, 2: 3.1, 3: 1.8 } as const;          // deg / s
const TILT = 0.3;                                            // ellipse squash

/**
 * Orbit navigation: every sector is a body on a tilted orbit around the hole.
 * Positions are driven by a single rAF writing transforms directly (no React
 * re-render per frame). Bodies pass in front of and behind the hole, and
 * clicking one "falls in": a horizon expands from the body before routing.
 */
export function OrbitalIndex() {
  const router = useRouter();
  const reduced = useReducedMotion();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const bodyRefs = useRef<Record<string, HTMLAnchorElement | null>>({});
  const [hover, setHover] = useState<SectorItem | null>(null);
  const [warp, setWarp] = useState<{ s: SectorItem; x: number; y: number } | null>(null);
  const hoverRef = useRef<SectorItem | null>(null);
  const timeRef = useRef(0);

  useEffect(() => {
    hoverRef.current = hover;
  }, [hover]);

  useEffect(() => {
    let raf = 0;
    let last = performance.now();
    let visible = true;
    const el = wrapRef.current;
    const io = new IntersectionObserver(([e]) => (visible = e.isIntersecting));
    if (el) io.observe(el);

    const place = () => {
      const w = el?.clientWidth ?? 800;
      const cx = w / 2;
      const cy = (el?.clientHeight ?? 450) / 2;
      for (const s of SECTORS) {
        const node = bodyRefs.current[s.id];
        if (!node) continue;
        const a = ((s.angleDeg + timeRef.current * SPEED[s.ring]) * Math.PI) / 180;
        const R = RING[s.ring] * w;
        const x = cx + Math.cos(a) * R;
        const y = cy + Math.sin(a) * R * TILT;
        const depth = Math.sin(a); // +1 front, -1 back
        const scale = 0.78 + 0.3 * (depth + 1) * 0.5;
        // hide bodies that pass directly behind the shadow
        const behind = depth < 0 && Math.abs(x - cx) < w * 0.085;
        node.style.transform = `translate3d(${x}px, ${y}px, 0) translate(-50%, -50%) scale(${scale})`;
        node.style.zIndex = depth > 0 ? "30" : "5";
        node.style.opacity = behind ? "0.08" : String(0.55 + 0.45 * (depth + 1) * 0.5);
      }
    };

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (visible && !hoverRef.current && !reduced) timeRef.current += dt;
      if (visible) place();
      raf = requestAnimationFrame(tick);
    };
    place();
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      io.disconnect();
    };
  }, [reduced]);

  const fall = (e: React.MouseEvent, s: SectorItem) => {
    if (reduced || e.metaKey || e.ctrlKey) return;
    e.preventDefault();
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect();
    setWarp({ s, x: r.left + r.width / 2, y: r.top + r.height / 2 });
    setTimeout(() => router.push(s.href), 650);
  };

  return (
    <>
      {/* Desktop orrery */}
      <div
        ref={wrapRef}
        className="relative mx-auto hidden aspect-[16/8] w-full max-w-[1100px] md:block"
        onMouseLeave={() => setHover(null)}
      >
        {/* Orbit rings */}
        <svg className="absolute inset-0 h-full w-full" aria-hidden>
          {([1, 2, 3] as const).map((ring) => (
            <ellipse
              key={ring}
              cx="50%"
              cy="50%"
              rx={`${RING[ring] * 100}%`}
              ry={`${RING[ring] * TILT * 100 * 2}%`}
              fill="none"
              stroke="rgba(236,224,202,0.12)"
              strokeDasharray={ring === 2 ? "2 6" : undefined}
            />
          ))}
        </svg>

        {/* The hole itself: shadow, photon ring and a thin disk */}
        <div className="pointer-events-none absolute top-1/2 left-1/2 z-10 -translate-x-1/2 -translate-y-1/2" aria-hidden>
          <div
            className="absolute top-1/2 left-1/2 h-[16px] w-[300px] -translate-x-1/2 -translate-y-1/2 rounded-[50%]"
            style={{
              background:
                "radial-gradient(closest-side, rgba(255,226,170,0.9), rgba(227,150,70,0.55) 45%, rgba(176,74,43,0.15) 80%, transparent)",
              filter: "blur(1.5px)",
            }}
          />
          <div
            className="relative h-[92px] w-[92px] rounded-full"
            style={{
              background: "radial-gradient(circle, #000 58%, #000 62%, rgba(255,220,160,0.95) 64%, rgba(227,150,70,0.5) 68%, transparent 76%)",
              boxShadow: "0 0 60px 8px rgba(227,140,60,0.22)",
            }}
          />
          <div
            className="absolute top-1/2 left-1/2 h-[16px] w-[300px] -translate-x-1/2 rounded-b-[50%]"
            style={{
              background:
                "radial-gradient(closest-side at 50% 0%, rgba(255,226,170,0.95), rgba(227,150,70,0.55) 45%, rgba(176,74,43,0.1) 80%, transparent)",
              filter: "blur(1px)",
              height: "8px",
            }}
          />
        </div>

        {SECTORS.map((s) => (
          <Link
            key={s.id}
            href={s.href}
            ref={(n) => {
              bodyRefs.current[s.id] = n;
            }}
            onMouseEnter={() => setHover(s)}
            onFocus={() => setHover(s)}
            onBlur={() => setHover(null)}
            onClick={(e) => fall(e, s)}
            className="group absolute top-0 left-0 flex flex-col items-center will-change-transform"
            aria-label={`${s.spaceName}: ${s.description}`}
          >
            <span
              className="block rounded-full transition-transform duration-300 group-hover:scale-125"
              style={{
                width: s.sizePx * 1.6,
                height: s.sizePx * 1.6,
                background: `radial-gradient(circle at 32% 30%, #fff6e6 0%, ${s.color} 32%, #2a1a10 78%, #0b0806 100%)`,
                boxShadow: `0 0 18px -2px ${s.color}66`,
              }}
            />
            <span
              className={`label mt-2 whitespace-nowrap !text-[10px] transition-colors ${
                hover?.id === s.id ? "!text-bone" : ""
              }`}
            >
              {s.spaceName}
            </span>
          </Link>
        ))}

        {/* Readout */}
        <div className="pointer-events-none absolute right-0 bottom-0 max-w-[280px] text-right">
          <AnimatePresence mode="wait">
            <motion.div
              key={hover?.id ?? "none"}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.25 }}
            >
              <p className="label" style={{ color: hover?.color }}>
                {hover ? `Epoch ${hover.index} · ${hover.label}` : "Hover a body · click to fall in"}
              </p>
              {hover && <p className="font-verse mt-2 text-xl text-bone">{hover.description}</p>}
            </motion.div>
          </AnimatePresence>
        </div>
      </div>

      {/* Phone: a straight index is kinder than a tiny orrery */}
      <ol className="border-t border-line md:hidden">
        {SECTORS.map((s) => (
          <li key={s.id} className="border-b border-line">
            <Link href={s.href} className="flex items-center gap-4 py-4">
              <span
                className="h-3 w-3 shrink-0 rounded-full"
                style={{ background: `radial-gradient(circle at 32% 30%, #fff6e6, ${s.color} 40%, #1a120c)` }}
              />
              <span className="font-display text-2xl text-bone">{s.spaceName}</span>
              <span className="label ml-auto">{s.index}</span>
            </Link>
          </li>
        ))}
      </ol>

      {/* Falling-in transition */}
      <AnimatePresence>
        {warp && (
          <motion.div
            className="pointer-events-none fixed inset-0 z-[70]"
            initial={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div
              className="absolute rounded-full bg-void"
              style={{
                left: warp.x,
                top: warp.y,
                width: 40,
                height: 40,
                marginLeft: -20,
                marginTop: -20,
                boxShadow: `0 0 0 2px ${warp.s.color}, 0 0 60px 20px ${warp.s.color}55`,
              }}
              initial={{ scale: 0 }}
              animate={{ scale: 120 }}
              transition={{ duration: 0.8, ease: [0.7, 0, 0.84, 0] }}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
