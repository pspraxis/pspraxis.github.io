"use client";

/**
 * "The toolchain" cards. Clicking a chip opens a small pop-up with a one-line
 * intro and links to the work where it is used. Close with ✕, Esc or a click
 * outside.
 */

import React, { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { AnimatePresence, motion, useReducedMotion } from "framer-motion";
import { Reveal } from "@/components/ui/Reveal";
import { STACK } from "@/lib/stack";
import { TOOL_INFO } from "@/lib/toolinfo";

export function ToolchainGrid() {
  const [open, setOpen] = useState<{ key: string; alignRight: boolean } | null>(null);
  const popRef = useRef<HTMLDivElement>(null);
  const closeTimer = useRef<number | null>(null);
  const cancelClose = () => {
    if (closeTimer.current) window.clearTimeout(closeTimer.current);
    closeTimer.current = null;
  };
  const openFor = (key: string, el: HTMLElement) => {
    cancelClose();
    const r = el.getBoundingClientRect();
    setOpen((cur) => (cur?.key === key ? cur : { key, alignRight: r.left > window.innerWidth / 2 }));
  };
  const still = !!useReducedMotion();

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(null);
    const onDown = (e: PointerEvent) => {
      const t = e.target as HTMLElement;
      if (popRef.current?.contains(t) || t.closest("[data-tool-chip]")) return;
      setOpen(null);
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("pointerdown", onDown);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("pointerdown", onDown);
    };
  }, [open]);

  return (
    <div className="mt-10 grid gap-px bg-line md:grid-cols-2">
      {STACK.map((q, i) => (
        <Reveal
          key={q.title}
          delay={(i % 2) * 0.06}
          className={`relative bg-void p-7 sm:p-10 ${open?.key.startsWith(`${q.title}::`) ? "z-30" : "z-0"}`}
        >
          <p className="font-mono-tech text-[12px] text-dust">0{i + 1}</p>
          <h3 className="font-display mt-3 text-[24px] leading-[1.05] text-bone sm:text-[28px]">{q.title}</h3>
          <ul className="mt-6 flex flex-wrap gap-2">
            {q.items.map((t) => {
              const key = `${q.title}::${t}`;
              const isOpen = open?.key === key;
              const info = TOOL_INFO[t];
              return (
                <li
                  key={t}
                  className="relative"
                  onPointerEnter={(e) => {
                    if (e.pointerType === "mouse") openFor(key, e.currentTarget);
                  }}
                  onPointerLeave={(e) => {
                    if (e.pointerType !== "mouse") return;
                    cancelClose();
                    closeTimer.current = window.setTimeout(() => setOpen((cur) => (cur?.key === key ? null : cur)), 160);
                  }}
                >
                  <button
                    type="button"
                    data-tool-chip
                    aria-expanded={isOpen}
                    onClick={(e) => {
                      // mouse users get hover; taps and keyboard toggle
                      if (isOpen) {
                        if ((e.nativeEvent as PointerEvent).pointerType === "mouse") return;
                        return setOpen(null);
                      }
                      openFor(key, e.currentTarget);
                    }}
                    className={`border px-3 py-1.5 text-left text-[14px] transition ${
                      isOpen ? "border-gold bg-gold/10 text-bone" : "border-line-strong text-sand hover:border-gold/60 hover:text-bone"
                    }`}
                  >
                    {t}
                  </button>
                  {isOpen && <span aria-hidden className="absolute inset-x-0 top-full z-40 h-3" />}
                  <AnimatePresence>
                    {isOpen && (
                      <motion.div
                        ref={popRef}
                        role="dialog"
                        aria-label={t}
                        initial={still ? { opacity: 0 } : { opacity: 0, y: -8, scale: 0.94, clipPath: "inset(0 0 100% 0)" }}
                        animate={still ? { opacity: 1 } : { opacity: 1, y: 0, scale: 1, clipPath: "inset(0 0 0% 0)" }}
                        exit={still ? { opacity: 0 } : { opacity: 0, y: -6, scale: 0.97, transition: { duration: 0.15 } }}
                        transition={{ duration: 0.42, ease: [0.16, 1, 0.3, 1] }}
                        style={{ transformOrigin: open?.alignRight ? "top right" : "top left" }}
                        className={`absolute top-full z-40 mt-2 w-[min(22rem,calc(100vw-2.5rem))] overflow-hidden border border-gold/50 bg-[#0b0b0e]/95 p-5 shadow-[0_20px_60px_rgba(0,0,0,0.7),0_0_40px_rgba(227,176,98,0.08)] backdrop-blur-sm ${
                          open?.alignRight ? "right-0" : "left-0"
                        }`}
                      >
                        {/* HUD corners */}
                        <span aria-hidden className="pointer-events-none absolute top-1 left-1 h-3 w-3 border-t border-l border-gold" />
                        <span aria-hidden className="pointer-events-none absolute top-1 right-1 h-3 w-3 border-t border-r border-gold" />
                        <span aria-hidden className="pointer-events-none absolute bottom-1 left-1 h-3 w-3 border-b border-l border-gold" />
                        <span aria-hidden className="pointer-events-none absolute right-1 bottom-1 h-3 w-3 border-r border-b border-gold" />
                        {/* scan line sweeping down once */}
                        {!still && (
                          <motion.span
                            aria-hidden
                            className="pointer-events-none absolute inset-x-0 h-12 bg-gradient-to-b from-transparent via-gold/20 to-transparent"
                            initial={{ top: "-3rem" }}
                            animate={{ top: "100%" }}
                            transition={{ duration: 0.9, ease: "easeInOut", delay: 0.1 }}
                          />
                        )}
                        <div className="relative flex items-start justify-between gap-4">
                          <div>
                            <p className="font-mono-tech text-[10px] tracking-[0.2em] text-gold uppercase">{q.title}</p>
                            <p className="font-display mt-1 text-[20px] leading-tight text-bone">{t}</p>
                          </div>
                          <button
                            type="button"
                            onClick={() => setOpen(null)}
                            aria-label="Close"
                            className="-mt-1 -mr-1 px-1.5 text-[18px] leading-none text-dust transition hover:rotate-90 hover:text-gold"
                          >
                            ✕
                          </button>
                        </div>
                        <motion.p
                          className="relative mt-2 text-[14px] leading-relaxed text-sand"
                          initial={still ? false : { opacity: 0 }}
                          animate={{ opacity: 1 }}
                          transition={{ delay: 0.15, duration: 0.3 }}
                        >
                          {info?.intro ?? "Part of my everyday toolkit."}
                        </motion.p>
                        <p className="relative mt-4 font-mono-tech text-[10.5px] tracking-[0.18em] text-dust uppercase">Used in</p>
                        {info && info.used.length > 0 ? (
                          <ul className="relative mt-2 space-y-1.5">
                            {info.used.map((u, k) => (
                              <motion.li
                                key={u.label}
                                initial={still ? false : { opacity: 0, x: -10 }}
                                animate={{ opacity: 1, x: 0 }}
                                transition={{ delay: 0.22 + k * 0.06, duration: 0.3, ease: "easeOut" }}
                              >
                                <Link href={u.href} onClick={() => setOpen(null)} className="group/u flex items-baseline gap-2 text-[14px] text-bone transition hover:text-gold">
                                  <span className="text-gold transition-transform group-hover/u:translate-x-1">→</span>
                                  <span className="link-underline">{u.label}</span>
                                </Link>
                              </motion.li>
                            ))}
                          </ul>
                        ) : (
                          <p className="relative mt-2 text-[13.5px] text-dust">Coursework and lab work so far. A project write-up is coming.</p>
                        )}
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              );
            })}
          </ul>
        </Reveal>
      ))}
    </div>
  );
}
