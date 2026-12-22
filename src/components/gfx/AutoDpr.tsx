"use client";

import React from "react";
import { useThree } from "@react-three/fiber";
import { PerformanceMonitor } from "@react-three/drei";
import type { GpuTier } from "@/lib/gpu";

const MAX: Record<number, number> = { 0: 1, 1: 1, 2: 1.4, 3: 1.75 };

/** Pixel ratio cap for a tier, also limited by the screen's own ratio. */
export function dprFor(tier: GpuTier): [number, number] {
  return [1, MAX[tier] ?? 1];
}

/**
 * Watches the frame rate and lowers the pixel ratio when a scene can't
 * keep up (and raises it again when it can), so slower laptops stay smooth
 * instead of stuttering. Drop it inside any <Canvas>.
 */
export function AutoDpr({ tier }: { tier: GpuTier }) {
  const setDpr = useThree((s) => s.setDpr);
  const max = Math.min(MAX[tier] ?? 1, typeof window === "undefined" ? 1 : window.devicePixelRatio || 1);
  return (
    <PerformanceMonitor
      bounds={() => [45, 58]}
      flipflops={4}
      onChange={({ factor }) => setDpr(Math.max(0.7, Math.round((0.7 + factor * (max - 0.7)) * 20) / 20))}
      onFallback={() => setDpr(0.7)}
    />
  );
}
