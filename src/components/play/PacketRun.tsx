"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useGraphics } from "@/components/providers/GraphicsProvider";
import { draw, move, newGame, step, type GameState } from "./engine";
import { cleanName, loadBoard, localBest, savedName, submitScore, type ScoreRow } from "./leaderboard";

type UiPhase = "ready" | "playing" | "over";

const KEY_LEFT = ["ArrowLeft", "a", "A"];
const KEY_RIGHT = ["ArrowRight", "d", "D"];
const KEY_BOOST = ["ArrowUp", "w", "W"];

/**
 * Packet Run: steer a packet up a routing channel and latch it into the
 * flip-flop before the clock edge. Canvas game with a DOM HUD, a tilted
 * "monitor" and CRT scanlines. Scores go to a shared Supabase board when
 * it is set up, and to this browser otherwise.
 */
export function PacketRun() {
  const { reducedMotion } = useGraphics();
  const wrapRef = useRef<HTMLDivElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const game = useRef<GameState>(newGame(1));
  const boost = useRef(false);
  const seed = useRef(1);
  const inView = useRef(true);
  const [ui, setUi] = useState<UiPhase>("ready");
  const [final, setFinal] = useState<{ score: number; stage: number; reason: string } | null>(null);
  const [board, setBoard] = useState<{ rows: ScoreRow[]; shared: boolean }>({ rows: [], shared: false });
  const [best, setBest] = useState(0);
  const [name, setName] = useState("");
  const [sent, setSent] = useState<"idle" | "sending" | "shared" | "local">("idle");

  // HUD refs (updated every frame, no re-render)
  const hud = {
    stage: useRef<HTMLSpanElement | null>(null),
    score: useRef<HTMLSpanElement | null>(null),
    clock: useRef<HTMLSpanElement | null>(null),
    clockBar: useRef<HTMLSpanElement | null>(null),
    drive: useRef<HTMLSpanElement | null>(null),
    bits: useRef<(HTMLSpanElement | null)[]>([]),
    banner: useRef<HTMLDivElement | null>(null),
    bannerText: useRef<HTMLParagraphElement | null>(null),
    bannerSub: useRef<HTMLParagraphElement | null>(null),
  };

  useEffect(() => {
    setBest(localBest());
    setName(savedName());
    loadBoard().then(setBoard);
  }, []);

  const start = useCallback(() => {
    seed.current = (Date.now() & 0xffffff) | 1;
    const g = newGame(seed.current);
    g.phase = "playing";
    game.current = g;
    setFinal(null);
    setSent("idle");
    setUi("playing");
  }, []);

  // main loop
  useEffect(() => {
    const canvas = canvasRef.current;
    const wrap = wrapRef.current;
    if (!canvas || !wrap) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    let w = 0;
    let h = 0;
    const size = () => {
      const r = wrap.getBoundingClientRect();
      const dpr = Math.min(2, window.devicePixelRatio || 1);
      w = r.width;
      h = r.height;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    size();
    const ro = new ResizeObserver(size);
    ro.observe(wrap);
    const io = new IntersectionObserver(([e]) => (inView.current = e.isIntersecting));
    io.observe(wrap);

    let raf = 0;
    let last = performance.now();
    const tick = (now: number) => {
      raf = requestAnimationFrame(tick);
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      if (!inView.current) return;
      const g = game.current;
      if (g.phase === "ready") {
        // attract mode: the channel drifts by under the title
        g.y += dt * 120;
        g.t += dt;
      } else {
        const before = g.phase;
        step(g, dt, { boost: boost.current }, seed.current + g.stage * 7919);
        if (before === "playing" && g.phase === "over") {
          const sc = Math.round(g.score);
          setFinal({ score: sc, stage: g.stage, reason: g.reason });
          setBest((b) => Math.max(b, sc));
          setUi("over");
        }
      }
      draw(ctx, g, w, h, reducedMotion);
      // HUD
      if (hud.stage.current) hud.stage.current.textContent = String(g.stage).padStart(2, "0");
      if (hud.score.current) hud.score.current.textContent = String(Math.round(g.score)).padStart(6, "0");
      if (hud.clock.current) hud.clock.current.textContent = `${Math.max(0, g.clock).toFixed(2)} s`;
      if (hud.clockBar.current) {
        const f = g.clockTotal ? Math.max(0, g.clock) / g.clockTotal : 1;
        hud.clockBar.current.style.transform = `scaleX(${f})`;
        hud.clockBar.current.style.background = f < 0.22 ? "#E3B062" : "#8FB3FF";
      }
      if (hud.drive.current) hud.drive.current.style.transform = `scaleX(${g.drive / 100})`;
      hud.bits.current.forEach((b, i) => {
        if (b) b.style.opacity = i < g.lives ? "1" : "0.18";
      });
      if (hud.banner.current) {
        const on = !!g.banner && g.phase === "playing";
        hud.banner.current.style.opacity = on ? String(Math.min(1, (g.banner?.t ?? 0) * 2)) : "0";
        if (on && g.banner) {
          if (hud.bannerText.current) hud.bannerText.current.textContent = g.banner.text;
          if (hud.bannerSub.current) hud.bannerSub.current.textContent = g.banner.sub;
        }
      }
    };
    raf = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
    };
    // hud refs are stable
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [reducedMotion]);

  // keyboard
  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      const g = game.current;
      if (g.phase === "playing") {
        if (KEY_LEFT.includes(e.key)) {
          e.preventDefault();
          if (!e.repeat) move(g, -1);
        } else if (KEY_RIGHT.includes(e.key)) {
          e.preventDefault();
          if (!e.repeat) move(g, 1);
        } else if (KEY_BOOST.includes(e.key) || e.key === " ") {
          e.preventDefault();
          boost.current = true;
        } else if (e.key === "ArrowDown") {
          e.preventDefault();
        }
      } else if ((e.key === "Enter" || e.key === " ") && inView.current) {
        e.preventDefault();
        start();
      }
    };
    const up = (e: KeyboardEvent) => {
      if (KEY_BOOST.includes(e.key) || e.key === " ") boost.current = false;
    };
    window.addEventListener("keydown", down);
    window.addEventListener("keyup", up);
    return () => {
      window.removeEventListener("keydown", down);
      window.removeEventListener("keyup", up);
    };
  }, [start]);

  // touch: swipe left/right to change track, hold to boost
  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    let sx = 0;
    let sy = 0;
    let moved = false;
    const ts = (e: TouchEvent) => {
      if (game.current.phase !== "playing") return;
      sx = e.touches[0].clientX;
      sy = e.touches[0].clientY;
      moved = false;
      boost.current = true;
    };
    const tm = (e: TouchEvent) => {
      if (game.current.phase !== "playing") return;
      e.preventDefault();
      const dx = e.touches[0].clientX - sx;
      if (!moved && Math.abs(dx) > 28 && Math.abs(dx) > Math.abs(e.touches[0].clientY - sy)) {
        move(game.current, dx < 0 ? -1 : 1);
        moved = true;
        sx = e.touches[0].clientX;
        moved = false;
      }
    };
    const te = () => {
      boost.current = false;
    };
    el.addEventListener("touchstart", ts, { passive: true });
    el.addEventListener("touchmove", tm, { passive: false });
    el.addEventListener("touchend", te);
    return () => {
      el.removeEventListener("touchstart", ts);
      el.removeEventListener("touchmove", tm);
      el.removeEventListener("touchend", te);
    };
  }, []);

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!final || sent === "sending") return;
    setSent("sending");
    const ok = await submitScore({ name: name || "anon", score: final.score, stage: final.stage });
    setSent(ok ? "shared" : "local");
    setBoard(await loadBoard());
  };

  const pad = (dir: -1 | 1) => () => move(game.current, dir);

  return (
    <>
      <section aria-label="Packet Run" className="relative h-[100svh] min-h-[640px] overflow-hidden bg-[#020203]">
        <div className="crt-monitor absolute inset-0">
          <div ref={wrapRef} className="absolute inset-0 touch-none">
            <canvas ref={canvasRef} className="block" />
          </div>
        </div>
        <div className={`crt-lines pointer-events-none absolute inset-0 ${reducedMotion ? "" : "crt-flicker"}`} />

        {/* HUD */}
        <div className={`pointer-events-none absolute inset-x-0 top-0 mx-auto max-w-[1440px] px-5 pt-28 transition-opacity duration-500 sm:px-8 ${ui === "ready" ? "opacity-0" : "opacity-100"}`}>
          <div className="flex flex-wrap items-start justify-between gap-6 font-mono-tech text-[11px] tracking-[0.18em] text-sand uppercase">
            <div className="space-y-1.5">
              <p>
                Net <span ref={hud.stage} className="text-bone">01</span>
              </p>
              <p>
                Score <span ref={hud.score} className="text-bone tabular-nums">000000</span>
              </p>
              <p className="text-dust">Best {String(best).padStart(6, "0")}</p>
            </div>
            <div className="w-[min(46vw,360px)]">
              <p className="flex justify-between">
                <span>Clock edge in</span>
                <span ref={hud.clock} className="text-bone tabular-nums">
                  0.00 s
                </span>
              </p>
              <span className="mt-2 block h-[3px] w-full bg-white/10">
                <span ref={hud.clockBar} className="block h-full origin-left bg-blue" />
              </span>
              <p className="mt-3 flex justify-between">
                <span>Drive</span>
              </p>
              <span className="mt-2 block h-[3px] w-full bg-white/10">
                <span ref={hud.drive} className="block h-full origin-left bg-blue-soft" style={{ transform: "scaleX(0.6)" }} />
              </span>
            </div>
            <div className="text-right">
              <p>Parity</p>
              <p className="mt-2 flex justify-end gap-1.5">
                {[0, 1, 2].map((i) => (
                  <span
                    key={i}
                    ref={(n) => {
                      hud.bits.current[i] = n;
                    }}
                    className="block h-3 w-3 border border-blue-soft bg-blue-soft/70 transition-opacity"
                  />
                ))}
              </p>
            </div>
          </div>
        </div>

        <div ref={hud.banner} className="pointer-events-none absolute inset-x-0 top-[38%] text-center transition-opacity" style={{ opacity: 0 }}>
          <p ref={hud.bannerText} className="font-display text-[34px] font-extrabold tracking-[-0.02em] text-bone sm:text-[52px]" />
          <p ref={hud.bannerSub} className="mt-2 font-mono-tech text-[11px] tracking-[0.2em] text-blue-soft uppercase" />
        </div>

        {ui === "ready" && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[rgba(2,2,3,0.55)] px-5">
            <div className="max-w-[640px] text-center">
              <p className="hud-tag inline-block">Play · arcade</p>
              <h1 className="font-display mt-6 text-[17vw] leading-[0.86] font-extrabold tracking-[-0.04em] text-bone sm:text-[120px]">Packet Run</h1>
              <p className="mx-auto mt-6 max-w-md text-[16px] leading-relaxed text-sand">
                Ride a data packet up the routing channel and latch it into the flip-flop before the clock edge. Dodge timing
                violations and crosstalk. Buffers give you drive for a boost.
              </p>
              <div className="mt-8 grid grid-cols-3 gap-px border border-line bg-line text-left font-mono-tech text-[11px] tracking-[0.14em] uppercase">
                <div className="bg-void p-4">
                  <p className="text-bone">← →  /  A D</p>
                  <p className="mt-1 text-dust">Change track</p>
                </div>
                <div className="bg-void p-4">
                  <p className="text-bone">↑  /  Space</p>
                  <p className="mt-1 text-dust">Boost (hold)</p>
                </div>
                <div className="bg-void p-4">
                  <p className="text-bone">Swipe · hold</p>
                  <p className="mt-1 text-dust">On a phone</p>
                </div>
              </div>
              <button type="button" onClick={start} className="btn btn-solid mt-10">
                Start · Enter ↵
              </button>
            </div>
          </div>
        )}

        {ui === "over" && final && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-[rgba(2,2,3,0.72)] px-5">
            <div className="w-full max-w-[520px] border border-line bg-[rgba(2,2,3,0.9)] p-8 sm:p-10">
              <p className="font-mono-tech text-[11px] tracking-[0.2em] text-gold uppercase">Run ended · net {String(final.stage).padStart(2, "0")}</p>
              <p className="mt-3 text-[15px] leading-relaxed text-sand">{final.reason}</p>
              <p className="font-display mt-6 text-[64px] leading-none font-extrabold tracking-[-0.03em] text-bone tabular-nums">{final.score}</p>
              <form onSubmit={send} className="mt-8 flex gap-2">
                <label className="sr-only" htmlFor="pr-name">
                  Name for the board
                </label>
                <input
                  id="pr-name"
                  value={name}
                  onChange={(e) => setName(cleanName(e.target.value))}
                  maxLength={16}
                  placeholder="Your name"
                  disabled={sent !== "idle"}
                  className="min-w-0 flex-1 border border-line bg-transparent px-4 py-3 font-mono-tech text-[13px] text-bone placeholder:text-dust focus:border-blue-soft focus:outline-none"
                />
                <button type="submit" disabled={sent !== "idle"} className="btn btn-solid shrink-0">
                  {sent === "idle" ? "Save score" : sent === "sending" ? "Saving…" : "Saved"}
                </button>
              </form>
              {sent === "local" && <p className="mt-3 text-[12.5px] text-dust">Saved in this browser. The shared board isn&apos;t connected yet.</p>}
              <button type="button" onClick={start} className="btn mt-6">
                Run again · Enter ↵
              </button>
            </div>
          </div>
        )}

        {/* phone controls */}
        {ui === "playing" && (
          <div className="absolute inset-x-0 bottom-6 z-10 flex justify-center gap-3 md:hidden">
            <button type="button" aria-label="Left track" onClick={pad(-1)} className="btn !px-6">
              ←
            </button>
            <button
              type="button"
              aria-label="Boost"
              onPointerDown={() => (boost.current = true)}
              onPointerUp={() => (boost.current = false)}
              onPointerLeave={() => (boost.current = false)}
              className="btn !px-6"
            >
              ↑
            </button>
            <button type="button" aria-label="Right track" onClick={pad(1)} className="btn !px-6">
              →
            </button>
          </div>
        )}
      </section>

      <div className="mx-auto max-w-[1440px] px-5 sm:px-8">
        <section aria-label="Leaderboard" className="mt-24 grid gap-14 lg:grid-cols-12">
          <div className="lg:col-span-5">
            <p className="label">{board.shared ? "Leaderboard" : "Your best runs"}</p>
            <ol className="mt-6 border-t border-line">
              {board.rows.length === 0 && <li className="border-b border-line py-4 text-[14px] text-dust">No runs yet. Be the first on the board.</li>}
              {board.rows.map((r, i) => (
                <li key={`${r.name}-${r.score}-${i}`} className="flex items-baseline gap-4 border-b border-line py-3.5 font-mono-tech text-[13px]">
                  <span className="w-6 text-dust tabular-nums">{String(i + 1).padStart(2, "0")}</span>
                  <span className="flex-1 truncate text-bone">{r.name}</span>
                  <span className="text-dust">net {String(r.stage).padStart(2, "0")}</span>
                  <span className="w-20 text-right text-bone tabular-nums">{r.score}</span>
                </li>
              ))}
            </ol>
            {!board.shared && <p className="mt-4 text-[12.5px] text-dust">Scores are kept in this browser until the shared board is switched on.</p>}
          </div>
          <div className="lg:col-span-6 lg:col-start-7">
            <p className="label">What you are dodging</p>
            <dl className="mt-6 space-y-6 text-[15px] leading-relaxed text-sand">
              <div>
                <dt className="font-display text-[22px] font-bold text-bone">Setup time</dt>
                <dd className="mt-1">Data has to arrive at a flip-flop before the clock edge, or it latches the wrong value. Here the clock bar is your setup window.</dd>
              </div>
              <div>
                <dt className="font-display text-[22px] font-bold text-bone">Timing violations</dt>
                <dd className="mt-1">Paths that miss their timing. Hit one and the packet stalls and loses a parity bit.</dd>
              </div>
              <div>
                <dt className="font-display text-[22px] font-bold text-bone">Crosstalk</dt>
                <dd className="mt-1">A neighbouring wire switching hard couples noise into yours. Cross it only while it is quiet.</dd>
              </div>
              <div>
                <dt className="font-display text-[22px] font-bold text-bone">Buffers</dt>
                <dd className="mt-1">Real routers insert buffers to speed up long wires. Here they refill drive for the boost.</dd>
              </div>
            </dl>
          </div>
        </section>
      </div>
    </>
  );
}
