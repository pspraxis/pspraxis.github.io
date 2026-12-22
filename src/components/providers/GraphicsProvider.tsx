"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import { detectGpuTier, type GpuTier } from "@/lib/gpu";

/**
 * "high": looping background films (hero black hole + one per sector)
 * "lite": still posters only. Chosen automatically for reduced-motion users,
 *         data-saver or very low-memory devices, and always switchable from
 *         the header.
 */
export type GraphicsMode = "high" | "lite";

interface GraphicsContextValue {
  mode: GraphicsMode;
  ready: boolean;
  reducedMotion: boolean;
  /** 0 (stills only) to 3 (desktop GPU). See lib/gpu.ts. */
  tier: GpuTier;
  setMode: (m: GraphicsMode) => void;
  toggle: () => void;
}

const GraphicsContext = createContext<GraphicsContextValue>({
  mode: "lite",
  ready: false,
  reducedMotion: false,
  tier: 1,
  setMode: () => {},
  toggle: () => {},
});

const KEY = "ps-graphics";

function detectDefault(): { mode: GraphicsMode; reduced: boolean } {
  const reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const nav = navigator as Navigator & { deviceMemory?: number; connection?: { saveData?: boolean } };
  const lowMem = typeof nav.deviceMemory === "number" && nav.deviceMemory < 3;
  const saveData = !!nav.connection?.saveData;
  return { mode: reduced || lowMem || saveData ? "lite" : "high", reduced };
}

export function GraphicsProvider({ children }: { children: React.ReactNode }) {
  const [mode, setModeState] = useState<GraphicsMode>("lite");
  const [ready, setReady] = useState(false);
  const [reducedMotion, setReduced] = useState(false);
  const [tier, setTier] = useState<GpuTier>(1);

  useEffect(() => {
    const def = detectDefault();
    let saved: string | null = null;
    try {
      saved = window.localStorage.getItem(KEY);
    } catch {
      /* storage blocked */
    }
    const next: GraphicsMode =
      saved === "high" || saved === "lite" ? saved : def.mode;
    // eslint-disable-next-line react-hooks/set-state-in-effect -- one-time client detection
    setModeState(next);
    setReduced(def.reduced);
    setTier(detectGpuTier());
    setReady(true);
    document.documentElement.dataset.graphics = next;
  }, []);

  const setMode = useCallback((m: GraphicsMode) => {
    setModeState(m);
    document.documentElement.dataset.graphics = m;
    try {
      window.localStorage.setItem(KEY, m);
    } catch {
      /* ignore */
    }
  }, []);

  const toggle = useCallback(() => setMode(mode === "high" ? "lite" : "high"), [mode, setMode]);

  return (
    <GraphicsContext.Provider value={{ mode, ready, reducedMotion, tier, setMode, toggle }}>
      {children}
    </GraphicsContext.Provider>
  );
}

export function useGraphics() {
  return useContext(GraphicsContext);
}
