"use client";

import React from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { View } from "@react-three/drei";
import { AutoDpr, dprFor } from "@/components/gfx/AutoDpr";
import type { GpuTier } from "@/lib/gpu";

/**
 * Clears the whole canvas before the views draw. drei's <View> only clears
 * its own box, so without this a card that scrolls leaves a smear behind.
 */
function ClearPass() {
  useFrame(({ gl }) => {
    gl.setScissorTest(false);
    gl.setClearColor(0x000000, 0);
    gl.clear(true, true, false);
  }, 0.5);
  return null;
}

/**
 * One fixed, transparent canvas for all of Stage 08. Each card's scene is a
 * <View> that draws only inside that card's picture box, so every mission
 * gets its own world from a single WebGL context. It sits in the section's
 * stacking layer, under the cards' text.
 */
export default function MissionCanvas({ tier }: { tier: GpuTier }) {
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0">
      <Canvas
        dpr={dprFor(tier)}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <ClearPass />
        <View.Port />
        <AutoDpr tier={tier} />
      </Canvas>
    </div>
  );
}
