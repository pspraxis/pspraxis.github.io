"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Pause, Play, X } from "lucide-react";
import { asset } from "@/lib/asset";

/* The scripted conversation. Change the words or the clip here. */
const GREETING = "Hii";
const CLIP = "/audio/jarvis_announcment.mp3";
const NOTICE = "Project A is under maintenance";

/** Beats after the click, in ms: the greeting goes out, he "types", he answers. */
const SEND_AT = 350;
const TYPING_AT = 900;
const REPLY_AT = 1700;

const BARS = 26;
const FLAT = Array.from({ length: BARS }, () => 0.25);
/** Gap to the window's bottom edge, and the button's own height. */
const EDGE = 20;
const SIZE = 48;

type Step = "idle" | "sent" | "typing" | "replied";

/** The clip's real loudness, one bar per slice, scaled to its peak. */
function peaksOf(buffer: AudioBuffer): number[] {
  const data = buffer.getChannelData(0);
  const slice = Math.floor(data.length / BARS);
  const rms = Array.from({ length: BARS }, (_, i) => {
    let sum = 0;
    for (let j = i * slice; j < (i + 1) * slice; j++) sum += data[j] * data[j];
    return Math.sqrt(sum / Math.max(1, slice));
  });
  const max = Math.max(...rms, 1e-4);
  return rms.map((v) => Math.max(0.14, v / max));
}

/**
 * The announcement. Web Audio is used because the context is unlocked inside
 * the visitor's click, so the clip may start by itself a moment later.
 */
function useClip() {
  const ctx = useRef<AudioContext | null>(null);
  const bytes = useRef<Promise<ArrayBuffer> | null>(null);
  const buffer = useRef<AudioBuffer | null>(null);
  const source = useRef<AudioBufferSourceNode | null>(null);
  const raf = useRef(0);
  const run = useRef(0);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const [peaks, setPeaks] = useState<number[]>(FLAT);
  const [seconds, setSeconds] = useState<number | null>(null);

  const preload = useCallback(() => {
    if (bytes.current) return;
    const load = fetch(asset(CLIP)).then((r) => {
      if (!r.ok) throw new Error(`clip ${r.status}`);
      return r.arrayBuffer();
    });
    load.catch(() => {
      bytes.current = null; // let the next try fetch it again
    });
    bytes.current = load;
  }, []);

  /** Must be called from a click. */
  const unlock = useCallback(() => {
    preload();
    if (!ctx.current && typeof AudioContext !== "undefined") ctx.current = new AudioContext();
    ctx.current?.resume().catch(() => {});
  }, [preload]);

  const stop = useCallback(() => {
    run.current++;
    cancelAnimationFrame(raf.current);
    source.current?.stop();
    source.current = null;
    setPlaying(false);
    setProgress(0);
  }, []);

  const play = useCallback(async () => {
    stop();
    const id = run.current;
    preload();
    const c = ctx.current;
    if (!c || !bytes.current) return;
    try {
      if (!buffer.current) {
        const raw = await bytes.current;
        buffer.current = await c.decodeAudioData(raw.slice(0));
      }
      const b = buffer.current;
      setPeaks(peaksOf(b));
      setSeconds(b.duration);
      if (id !== run.current || c.state !== "running") return;
      const node = c.createBufferSource();
      node.buffer = b;
      node.connect(c.destination);
      node.start();
      source.current = node;
      const t0 = c.currentTime;
      setPlaying(true);
      const tick = () => {
        const p = (c.currentTime - t0) / b.duration;
        if (p >= 1) {
          source.current = null;
          setPlaying(false);
          setProgress(0);
          return;
        }
        setProgress(p);
        raf.current = requestAnimationFrame(tick);
      };
      raf.current = requestAnimationFrame(tick);
    } catch {
      /* the play button stays there for another try */
    }
  }, [preload, stop]);

  useEffect(
    () => () => {
      run.current++;
      cancelAnimationFrame(raf.current);
      void ctx.current?.close();
      ctx.current = null;
    },
    [],
  );

  return { playing, progress, peaks, seconds, preload, unlock, play, stop };
}

/**
 * How far to lift the dock so it clears a page's own bottom-right controls
 * (anything marked data-corner-controls: the island's bar, Sajag's sound).
 */
function useLift(): number {
  const [lift, setLift] = useState(0);
  useEffect(() => {
    let raf = 0;
    const measure = () => {
      raf = 0;
      const w = document.documentElement.clientWidth;
      const h = window.innerHeight;
      let next = 0;
      document.querySelectorAll("[data-corner-controls]").forEach((el) => {
        const b = el.getBoundingClientRect();
        const inCorner = b.width > 0 && b.right > w - EDGE - SIZE - 12 && b.top < h && b.bottom > h - EDGE - SIZE - 12;
        if (inCorner) next = Math.max(next, Math.round(h - b.top + 12 - EDGE));
      });
      setLift(next);
    };
    const queue = () => {
      if (!raf) raf = requestAnimationFrame(measure);
    };
    queue();
    // Controls can appear late (the island loads first) or with a new page.
    const watch = new MutationObserver(queue);
    watch.observe(document.querySelector("main") ?? document.body, { childList: true, subtree: true });
    window.addEventListener("scroll", queue, { passive: true });
    window.addEventListener("resize", queue);
    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      window.removeEventListener("scroll", queue);
      window.removeEventListener("resize", queue);
    };
  }, []);
  return lift;
}

function BotIcon({ size = 24 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.5} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d="M12 3.2v2.6" />
      <circle cx="12" cy="2.6" r="0.9" fill="currentColor" stroke="none" />
      <rect x="4" y="5.8" width="16" height="12.4" rx="4.4" />
      <path d="M2 10.6v3M22 10.6v3M9.6 21h4.8" />
      <g className="text-blue" fill="currentColor" stroke="none">
        <circle cx="9" cy="11.4" r="1.45" />
        <circle cx="15" cy="11.4" r="1.45" />
      </g>
      <path d="M9.8 15h4.4" />
    </svg>
  );
}

const rise = {
  initial: { opacity: 0, y: 10 },
  animate: { opacity: 1, y: 0 },
  transition: { duration: 0.35, ease: [0.16, 1, 0.3, 1] as const },
};

/** The bot at the bottom right of every page, and its small pop-up. */
export function JarvisDock() {
  const [open, setOpen] = useState(false);
  const [step, setStep] = useState<Step>("idle");
  const timers = useRef<number[]>([]);
  const button = useRef<HTMLButtonElement>(null);
  const clip = useClip();
  const { preload, unlock, play, stop } = clip;
  const lift = useLift();

  const clear = () => {
    timers.current.forEach((t) => window.clearTimeout(t));
    timers.current = [];
  };

  const call = () => {
    clear();
    unlock();
    setStep("idle");
    setOpen(true);
    timers.current = [
      window.setTimeout(() => setStep("sent"), SEND_AT),
      window.setTimeout(() => setStep("typing"), TYPING_AT),
      window.setTimeout(() => {
        setStep("replied");
        void play();
      }, REPLY_AT),
    ];
  };

  const hangUp = useCallback(() => {
    clear();
    stop();
    setOpen(false);
  }, [stop]);

  useEffect(() => clear, []);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      hangUp();
      button.current?.focus();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, hangUp]);

  return (
    <div
      className="pointer-events-none fixed right-4 z-[55] flex flex-col items-end gap-3 transition-[bottom] duration-300 sm:right-6 print:hidden"
      style={{ bottom: EDGE + lift }}
    >
      <AnimatePresence>
        {open && (
          <motion.div
            key="jarvis"
            id="jarvis-popup"
            role="dialog"
            aria-label="J.A.R.V.I.S."
            className="pointer-events-auto w-[min(300px,calc(100vw-32px))] origin-bottom-right overflow-hidden rounded-[22px] border border-white/15 bg-[#0a0b0f]/95 text-bone shadow-[0_24px_60px_rgba(0,0,0,0.6)] backdrop-blur-xl"
            initial={{ opacity: 0, scale: 0.9, y: 12 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.94, y: 8 }}
            transition={{ duration: 0.28, ease: [0.16, 1, 0.3, 1] }}
          >
            <div className="flex items-center gap-2.5 border-b border-white/10 py-2.5 pr-2 pl-4">
              <BotIcon size={20} />
              <span className="text-[13px] font-semibold tracking-[0.1em]">J.A.R.V.I.S.</span>
              <button
                type="button"
                onClick={hangUp}
                aria-label="Close"
                className="ml-auto grid h-9 w-9 place-items-center rounded-full text-sand transition-colors hover:bg-white/10 hover:text-bone"
              >
                <X size={16} aria-hidden />
              </button>
            </div>

            <div aria-live="polite" className="flex min-h-[176px] flex-col gap-3 p-4">
              {step !== "idle" && (
                <motion.p {...rise} className="self-end rounded-2xl rounded-br-md bg-bone px-3.5 py-2 text-[14px] leading-snug font-medium text-void">
                  {GREETING}
                </motion.p>
              )}

              {step === "typing" && (
                <motion.div {...rise} role="status" aria-label="J.A.R.V.I.S. is replying" className="flex h-9 w-fit items-center gap-1.5 rounded-2xl rounded-bl-md bg-white/10 px-4">
                  {[0, 1, 2].map((i) => (
                    <span key={i} className="h-1.5 w-1.5 animate-pulse rounded-full bg-sand motion-reduce:animate-none" style={{ animationDelay: `${i * 180}ms` }} />
                  ))}
                </motion.div>
              )}

              {step === "replied" && (
                <motion.div {...rise} className="flex flex-col gap-3">
                  <div className="flex w-full items-center gap-3 rounded-2xl rounded-bl-md bg-white/10 py-2 pr-3.5 pl-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (clip.playing) stop();
                        else {
                          unlock();
                          void play();
                        }
                      }}
                      aria-label={clip.playing ? "Stop the message" : "Play the message"}
                      className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-blue text-void transition-colors hover:bg-blue-soft"
                    >
                      {clip.playing ? <Pause size={15} fill="currentColor" aria-hidden /> : <Play size={15} fill="currentColor" className="translate-x-px" aria-hidden />}
                    </button>
                    <span aria-hidden className="flex h-7 min-w-0 flex-1 items-center gap-[2px]">
                      {clip.peaks.map((p, i) => (
                        <span
                          key={i}
                          className={`min-w-0 flex-1 rounded-full ${clip.playing && i / BARS <= clip.progress ? "bg-blue" : "bg-white/35"}`}
                          style={{ height: `${Math.round(p * 100)}%` }}
                        />
                      ))}
                    </span>
                    {clip.seconds !== null && (
                      <span className="font-mono-tech text-[11px] text-sand tabular-nums">0:{String(Math.round(clip.seconds)).padStart(2, "0")}</span>
                    )}
                  </div>
                  <p className="px-1 text-[14px] leading-snug font-medium text-bone">{NOTICE}</p>
                </motion.div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      <button
        ref={button}
        type="button"
        onClick={open ? hangUp : call}
        onPointerEnter={preload}
        onFocus={preload}
        aria-label={open ? "Close J.A.R.V.I.S." : "Call J.A.R.V.I.S."}
        aria-expanded={open}
        aria-controls={open ? "jarvis-popup" : undefined}
        className="group pointer-events-auto flex h-12 items-center rounded-full border border-white/20 bg-[#0a0b0f]/90 text-bone shadow-[0_8px_28px_rgba(0,0,0,0.5)] backdrop-blur-md transition-colors duration-300 hover:border-blue focus-visible:border-blue"
      >
        <span
          className={`grid transition-[grid-template-columns] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] motion-reduce:transition-none ${
            open ? "grid-cols-[0fr]" : "grid-cols-[0fr] group-hover:grid-cols-[1fr] group-focus-visible:grid-cols-[1fr]"
          }`}
        >
          <span className="min-w-0 overflow-hidden">
            <span className="block pl-5 text-[13px] font-semibold whitespace-nowrap">call J.A.R.V.I.S.</span>
          </span>
        </span>
        <span className="grid h-[46px] w-[46px] shrink-0 place-items-center">
          <BotIcon />
        </span>
      </button>
    </div>
  );
}
