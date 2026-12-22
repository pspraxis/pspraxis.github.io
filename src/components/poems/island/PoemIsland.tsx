"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft, Maximize, Minimize, Moon, Pause, Play, Snowflake, Sun, Sunrise, Sunset, Volume2, VolumeX } from "lucide-react";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { TITLE_FONT } from "../fonts";
import { Director, TIMES } from "./world/director";
import { PLACES } from "./world/terrain";
import type { Pins } from "./world/Rig";

const IslandScene = dynamic(() => import("./IslandScene"), { ssr: false });

export interface IslandPoemFull {
  slug: string;
  title: string;
  subtitle?: string;
  date: string;
  theme?: string;
  lines: string[];
}

const TIME_ICONS = { dawn: Sunrise, day: Sun, dusk: Sunset, night: Moon };
const SNOW = [0, 0.5, 1];
const SNOW_NAMES = ["No snow", "Light snow", "Heavy snow"];

// Kept while a poem is being read, so coming back returns to the same spot.
const memory: { hour: number | null; snow: number; pose: Director["pose"]; place: string | null } = { hour: null, snow: 0.5, pose: null, place: null };

/**
 * The sound of the place, made in the browser (no audio files): wind, and
 * falling water that grows louder near the falls. Off by default.
 */
function useAmbience(director: Director) {
  const ctxRef = useRef<AudioContext | null>(null);
  const gainRef = useRef<GainNode | null>(null);
  const timer = useRef<number | null>(null);
  const [on, setOn] = useState(false);

  const start = useCallback(() => {
    let ctx = ctxRef.current;
    if (!ctx) {
      const AC = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      ctx = new AC();
      ctxRef.current = ctx;
      const master = ctx.createGain();
      master.gain.value = 0;
      master.connect(ctx.destination);
      gainRef.current = master;

      const len = ctx.sampleRate * 5;
      const noise = (brown: boolean) => {
        const buf = ctx!.createBuffer(1, len, ctx!.sampleRate);
        const d = buf.getChannelData(0);
        let low = 0;
        for (let i = 0; i < len; i++) {
          const w = Math.random() * 2 - 1;
          low = (low + 0.02 * w) / 1.02;
          d[i] = brown ? low * 3.5 : w * 0.35;
        }
        // blend the end into the start, so the loop has no click
        const f = Math.floor(ctx!.sampleRate * 0.25);
        for (let i = 0; i < f; i++) d[i] = d[i] * (i / f) + d[len - f + i] * (1 - i / f);
        const src = ctx!.createBufferSource();
        src.buffer = buf;
        src.loop = true;
        src.loopEnd = (len - f) / ctx!.sampleRate;
        src.start();
        return src;
      };
      const filter = (type: BiquadFilterType, f: number) => {
        const b = ctx!.createBiquadFilter();
        b.type = type;
        b.frequency.value = f;
        return b;
      };

      const wind = filter("lowpass", 480);
      const lfo = ctx.createOscillator();
      lfo.frequency.value = 0.07;
      const lfoGain = ctx.createGain();
      lfoGain.gain.value = 260;
      lfo.connect(lfoGain).connect(wind.frequency);
      lfo.start();
      const windG = ctx.createGain();
      windG.gain.value = 0.42;
      noise(true).connect(wind).connect(windG).connect(master);

      // water: a deep roar and a bright hiss, both by distance
      const roar = ctx.createGain();
      const hiss = ctx.createGain();
      roar.gain.value = hiss.gain.value = 0;
      noise(true).connect(filter("lowpass", 900)).connect(roar).connect(master);
      noise(false).connect(filter("bandpass", 2300)).connect(hiss).connect(master);
      timer.current = window.setInterval(() => {
        const c = ctxRef.current;
        if (!c) return;
        const near = 1 / (1 + Math.pow(director.fallDistance / 14, 1.6));
        roar.gain.setTargetAtTime(1.1 * near + 0.04, c.currentTime, 0.4);
        hiss.gain.setTargetAtTime(0.32 * near * near, c.currentTime, 0.4);
      }, 250);
    }
    ctx.resume();
    const g = gainRef.current!;
    g.gain.cancelScheduledValues(ctx.currentTime);
    g.gain.setTargetAtTime(0.5, ctx.currentTime, 0.8);
    setOn(true);
  }, [director]);

  const stop = useCallback(() => {
    const c = ctxRef.current;
    if (c && gainRef.current) gainRef.current.gain.setTargetAtTime(0, c.currentTime, 0.4);
    setOn(false);
  }, []);

  useEffect(
    () => () => {
      if (timer.current) window.clearInterval(timer.current);
      ctxRef.current?.close();
      ctxRef.current = null;
    },
    [],
  );
  return { on, toggle: () => (on ? stop() : start()) };
}

const KEYS: Record<string, string> = {
  w: "up", arrowup: "up",
  s: "down", arrowdown: "down",
  a: "left", arrowleft: "left",
  d: "right", arrowright: "right",
  shift: "run",
};

/** Drag, click and keys on the stage, handed to the scene as plain numbers. */
function useStageInput(stage: React.RefObject<HTMLDivElement | null>, d: Director, live: boolean) {
  useEffect(() => {
    const el = stage.current;
    if (!el || !live) return;
    let id: number | null = null;
    let x = 0;
    let y = 0;
    let moved = 0;
    const local = (e: PointerEvent) => {
      const r = el.getBoundingClientRect();
      return { x: e.clientX - r.left, y: e.clientY - r.top };
    };
    const down = (e: PointerEvent) => {
      if (id !== null || e.button !== 0) return;
      id = e.pointerId;
      x = e.clientX;
      y = e.clientY;
      moved = 0;
      d.pointer = local(e);
    };
    const move = (e: PointerEvent) => {
      if (id === e.pointerId) {
        moved += Math.abs(e.clientX - x) + Math.abs(e.clientY - y);
        if (moved > 6) {
          if (!d.dragging) el.setPointerCapture(e.pointerId);
          d.dragging = true;
          d.dragX += e.clientX - x;
          d.dragY += e.clientY - y;
        }
        x = e.clientX;
        y = e.clientY;
      }
      d.pointer = local(e);
    };
    const up = (e: PointerEvent) => {
      if (id !== e.pointerId) return;
      id = null;
      const tap = !d.dragging && moved <= 6;
      d.dragging = false;
      if (tap) {
        d.pointer = local(e);
        d.click = d.pointer;
      }
      // a finger leaves nothing behind to hover with
      if (e.pointerType !== "mouse") window.setTimeout(() => (d.pointer = null), 120);
    };
    const cancel = () => {
      id = null;
      d.dragging = false;
      d.pointer = null;
    };
    const leave = () => {
      if (id === null) d.pointer = null;
    };
    const key = (e: KeyboardEvent) => {
      const k = KEYS[e.key.toLowerCase()];
      if (!k || e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.type === "keydown") d.keys.add(k);
      else d.keys.delete(k);
      if (k !== "run") e.preventDefault();
    };
    const blur = () => d.keys.clear();
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", move);
    el.addEventListener("pointerup", up);
    el.addEventListener("pointercancel", cancel);
    el.addEventListener("pointerleave", leave);
    el.addEventListener("keydown", key);
    el.addEventListener("keyup", key);
    el.addEventListener("blur", blur);
    return () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("pointerup", up);
      el.removeEventListener("pointercancel", cancel);
      el.removeEventListener("pointerleave", leave);
      el.removeEventListener("keydown", key);
      el.removeEventListener("keyup", key);
      el.removeEventListener("blur", blur);
    };
  }, [stage, d, live]);
}

function RoundButton({ label, on, onClick, children }: { label: string; on?: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      aria-pressed={on}
      title={label}
      className={`grid h-10 w-10 shrink-0 place-items-center rounded-full transition-colors duration-300 ${on ? "bg-bone text-void" : "text-sand hover:bg-white/10 hover:text-bone"}`}
    >
      {children}
    </button>
  );
}

/**
 * The island under the Stardust header. Drag to look, click a ring to travel
 * there, click the ground to walk, click a lantern to open its poem.
 */
export function PoemIsland({ poems }: { poems: IslandPoemFull[] }) {
  const { ready, mode, tier, reducedMotion } = useGraphics();
  const live = ready && mode === "high" && tier > 0;
  const section = useRef<HTMLElement | null>(null);
  const stage = useRef<HTMLDivElement | null>(null);
  const [inView, setInView] = useState(false);
  const [shown, setShown] = useState(false);
  const [full, setFull] = useState(false);
  const pins = useRef<Pins>({ places: [], poems: [] });
  const router = useRouter();

  const [director] = useState(() => {
    const d = new Director();
    if (memory.hour !== null) {
      d.hour = memory.hour;
      d.auto = false;
    }
    d.snow = memory.snow;
    d.pose = memory.pose;
    d.place = memory.place;
    return d;
  });
  // the parts of the scene's state that the page shows
  const [ui, setUi] = useState({ standing: director.pose !== null, place: director.place, time: director.auto ? null : ("" as string | null), auto: director.auto, snow: director.snow });
  const ambience = useAmbience(director);
  useStageInput(stage, director, live);

  const open = useCallback(
    (i: number) => {
      Object.assign(memory, { hour: director.hour, snow: director.snow, pose: director.pose, place: director.place });
      router.push(`/poems/${poems[i].slug}`);
    },
    [director, poems, router],
  );

  useEffect(() => {
    director.still = reducedMotion;
    director.onOpen = open;
    director.onChange = () => setUi((u) => ({ ...u, standing: director.mode === "stand" || (director.mode === "fly" && (director.place !== null || (u.standing && director.pose !== null && director.command === null))), place: director.place }));
    return () => {
      director.onChange = director.onOpen = null;
    };
  }, [director, open, reducedMotion]);

  useEffect(() => {
    const el = section.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => setInView(e.isIntersecting), { rootMargin: "100px 0px" });
    io.observe(el);
    const fs = () => setFull(document.fullscreenElement === el);
    document.addEventListener("fullscreenchange", fs);
    return () => {
      io.disconnect();
      document.removeEventListener("fullscreenchange", fs);
    };
  }, []);

  const travel = (id: string) => {
    director.command = { to: "place", id };
    stage.current?.focus({ preventScroll: true });
  };
  const whole = () => {
    director.pose = null;
    director.command = { to: "whole" };
    setUi((u) => ({ ...u, standing: false, place: null }));
  };
  const setTime = (id: string, hour: number) => {
    director.setTime(hour);
    setUi((u) => ({ ...u, time: id, auto: false }));
  };
  const toggleClock = () => {
    director.auto = !director.auto;
    director.goal = null;
    setUi((u) => ({ ...u, auto: director.auto, time: null }));
  };
  const nextSnow = () => {
    director.snow = SNOW[(SNOW.indexOf(director.snow) + 1) % SNOW.length];
    setUi((u) => ({ ...u, snow: director.snow }));
  };
  const toggleFull = () => {
    if (document.fullscreenElement) document.exitFullscreen();
    else section.current?.requestFullscreen?.();
  };

  const here = PLACES.find((p) => p.id === ui.place);

  return (
    <section ref={section} aria-label="The island" className="relative h-[100svh] min-h-[620px] overflow-hidden bg-[#04070d] select-none">
      {live ? (
        <>
          <div
            ref={stage}
            tabIndex={0}
            role="application"
            aria-label="3D island. Drag to look around. At a point, use the arrow keys or W A S D to walk."
            className="absolute inset-0 outline-none"
            style={{ touchAction: full ? "none" : "pan-y" }}
          >
            <IslandScene tier={tier} active={inView} poems={poems.length} director={director} pins={pins} onReady={() => setShown(true)} />
          </div>

          {PLACES.map((p, i) => (
            <button
              key={p.id}
              type="button"
              ref={(n) => {
                pins.current.places[i] = n;
              }}
              onClick={() => travel(p.id)}
              aria-label={`Go to: ${p.name}`}
              className="group absolute -top-[22px] -left-[22px] grid h-11 w-11 place-items-center"
              style={{ opacity: 0, visibility: "hidden" }}
            >
              <span className="absolute grid h-11 w-11 place-items-center">
                <span className="absolute h-[26px] w-[26px] rounded-full border-[1.5px] border-white/90 bg-black/15 shadow-[0_0_14px_rgba(0,0,0,0.45)] transition-transform duration-300 group-hover:scale-[1.35] group-focus-visible:scale-[1.35]" />
                <span className="h-[9px] w-[9px] rounded-full bg-white transition-transform duration-300 group-hover:scale-75" />
              </span>
              <span className="glass-pill pointer-events-none absolute top-[42px] left-1/2 -translate-x-1/2 translate-y-1 rounded-full px-3 py-1.5 text-[12px] font-medium whitespace-nowrap text-bone opacity-0 transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-visible:translate-y-0 group-focus-visible:opacity-100">
                {p.name}
              </span>
            </button>
          ))}

          {poems.map((p, i) => (
            <div
              key={p.slug}
              ref={(n) => {
                pins.current.poems[i] = n;
              }}
              className="absolute top-0 left-0 h-0 w-0"
              style={{ opacity: 0, visibility: "hidden" }}
            >
              <Link
                href={`/poems/${p.slug}`}
                onClick={(e) => {
                  if (e.ctrlKey || e.metaKey || e.shiftKey) return;
                  e.preventDefault();
                  open(i);
                }}
                onPointerEnter={() => (director.hotLabel = i)}
                onPointerLeave={() => (director.hotLabel = null)}
                onFocus={() => (director.hotLabel = i)}
                onBlur={() => (director.hotLabel = null)}
                className="absolute bottom-0 left-0 -translate-x-1/2 px-2 py-1 text-[14px] whitespace-nowrap text-bone transition-colors [text-shadow:0_1px_10px_rgba(0,0,0,0.85),0_0_3px_rgba(0,0,0,0.7)] hover:text-[#ffd59a] sm:text-[16px]"
                style={TITLE_FONT}
              >
                {p.title}
              </Link>
            </div>
          ))}

          <div aria-hidden className={`pointer-events-none absolute inset-0 bg-[#04070d] transition-opacity duration-[1800ms] ${shown ? "opacity-0" : "opacity-100"}`} />
        </>
      ) : (
        <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_50%_60%,rgba(143,179,255,0.12),transparent_55%)]" />
      )}

      <div className="pointer-events-none absolute inset-x-0 bottom-0 h-1/3 bg-[linear-gradient(to_top,rgba(2,4,8,0.72),transparent)]" />
      <div className="pointer-events-none absolute inset-x-0 bottom-0 mx-auto flex max-w-[1440px] flex-wrap items-end justify-between gap-x-6 gap-y-5 px-5 pb-8 sm:px-8 sm:pb-12">
        <div>
          {live && ui.standing && (
            <button type="button" onClick={whole} className="glass-pill pointer-events-auto mb-4 flex items-center gap-2 rounded-full py-2 pr-4 pl-3 text-[13px] text-bone transition-colors hover:bg-white/10">
              <ArrowLeft size={15} aria-hidden /> Whole island
            </button>
          )}
          <p className="font-display max-w-xl text-[28px] leading-[1.05] font-bold text-bone [text-shadow:0_2px_24px_rgba(0,0,0,0.6)] sm:text-[40px]">
            {!live ? "Pick a poem to read." : ui.standing && here ? here.name : "Click a lantern to read."}
          </p>
          {live && (
            <p className="mt-3 max-w-md text-[14px] leading-relaxed text-sand [text-shadow:0_1px_10px_rgba(0,0,0,0.8)]">
              {ui.standing ? (
                <>
                  <span className="pointer-coarse:hidden">Drag to look around. Click the ground or use W A S D to walk.</span>
                  <span className="hidden pointer-coarse:inline">Drag to look around. Tap the ground to walk.</span>
                </>
              ) : (
                <>
                  <span className="pointer-coarse:hidden">Drag to turn the island. Click a ring to go there.</span>
                  <span className="hidden pointer-coarse:inline">Drag to turn the island. Tap a ring to go there.</span>
                </>
              )}
            </p>
          )}
          {!live && (
            <div className="pointer-events-auto mt-5 flex flex-wrap gap-3">
              {poems.map((p) => (
                <Link key={p.slug} href={`/poems/${p.slug}`} className="btn" style={TITLE_FONT}>
                  {p.title}
                </Link>
              ))}
            </div>
          )}
        </div>
        {live && (
          <div data-corner-controls className="glass-pill pointer-events-auto flex items-center gap-0.5 rounded-full p-1">
            {TIMES.map((t) => {
              const Icon = TIME_ICONS[t.id];
              return (
                <RoundButton key={t.id} label={t.name} on={ui.time === t.id} onClick={() => setTime(t.id, t.hour)}>
                  <Icon size={17} aria-hidden />
                </RoundButton>
              );
            })}
            {!reducedMotion && (
              <RoundButton label={ui.auto ? "Stop time" : "Let time pass"} onClick={toggleClock}>
                {ui.auto ? <Pause size={16} aria-hidden /> : <Play size={16} aria-hidden />}
              </RoundButton>
            )}
            <span aria-hidden className="mx-1 h-5 w-px shrink-0 bg-white/15" />
            <RoundButton label={`${SNOW_NAMES[SNOW.indexOf(ui.snow)]}: change`} onClick={nextSnow}>
              <Snowflake size={17} aria-hidden className={ui.snow === 0 ? "opacity-35" : ui.snow === 1 ? "text-bone" : ""} strokeWidth={ui.snow === 1 ? 2.6 : 1.8} />
            </RoundButton>
            <RoundButton label={ambience.on ? "Sound off" : "Sound on"} onClick={ambience.toggle}>
              {ambience.on ? <Volume2 size={17} aria-hidden /> : <VolumeX size={17} aria-hidden />}
            </RoundButton>
            <span className="hidden sm:block">
              <RoundButton label={full ? "Leave full screen" : "Full screen"} onClick={toggleFull}>
                {full ? <Minimize size={16} aria-hidden /> : <Maximize size={16} aria-hidden />}
              </RoundButton>
            </span>
          </div>
        )}
      </div>
    </section>
  );
}
