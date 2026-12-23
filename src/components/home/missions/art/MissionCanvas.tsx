"use client";

import React from "react";
import { Canvas, useFrame } from "@react-three/fiber";
import { View } from "@react-three/drei";
import { AutoDpr, dprFor } from "@/components/gfx/AutoDpr";
import type { GpuTier } from "@/lib/gpu";
import { useWarming } from "./warm";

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
 * stacking layer, over the cards' still pictures and under their text.
 *
 * It stays mounted once created, so scrolling away and back never rebuilds
 * anything; it only runs while the section is near or scenes are warming up.
 */
export default function MissionCanvas({ tier, near }: { tier: GpuTier; near: boolean }) {
  const warming = useWarming();
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-0" style={{ visibility: near ? "visible" : "hidden" }}>
      <Canvas
        frameloop={near || warming ? "always" : "never"}
        dpr={dprFor(tier)}
        gl={{ alpha: true, antialias: true, powerPreference: "high-performance" }}
        style={{ position: "absolute", inset: 0, pointerEvents: "none" }}
      >
        <ClearPass />
        <View.Port />
        {near && !warming && <AutoDpr tier={tier} />}
      </Canvas>
    </div>
  );
}
