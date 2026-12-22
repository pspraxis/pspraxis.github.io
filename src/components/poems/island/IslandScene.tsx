"use client";

/**
 * Stardust: a floating island among snow mountains. A waterfall drops into a
 * pool, a stream crosses the meadow and spills over the rim, and three
 * lanterns hold the poems. The day turns into a night with the Milky Way
 * overhead. Visitors circle the island, travel to points on it, or walk.
 *
 * Everything is made in code; no models or image files are loaded.
 *   world/terrain.ts     shape of the island, places, planting
 *   world/atmosphere.ts  clock, light, shared shader code
 *   world/Rig.tsx        camera, travel, walking, pins
 */

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette, ToneMapping } from "@react-three/postprocessing";
import { ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { AutoDpr, dprFor } from "@/components/gfx/AutoDpr";
import type { GpuTier } from "@/lib/gpu";
import { makeAir, makeNoise, setHour } from "./world/atmosphere";
import type { Director } from "./world/director";
import { Grass, Ground } from "./world/Ground";
import { Mountains } from "./world/Mountains";
import { Pines } from "./world/Pines";
import { LAMP_HEIGHT, Props } from "./world/Props";
import { Rig, type Pins } from "./world/Rig";
import { Sky } from "./world/Sky";
import { Snow } from "./world/Snow";
import { lanternSpots, smooth } from "./world/terrain";
import { Water } from "./world/Water";

export interface SceneProps {
  tier: GpuTier;
  poems: number;
  director: Director;
  pins: React.MutableRefObject<Pins>;
  onReady: () => void;
}

export default function IslandScene({ active, ...p }: SceneProps & { active: boolean }) {
  const { tier, onReady } = p;
  // The first seconds build shaders and run slow on any machine, so the
  // resolution watcher only starts after them.
  const [settled, setSettled] = useState(false);
  const timer = useRef<number | null>(null);
  useEffect(
    () => () => {
      if (timer.current) window.clearTimeout(timer.current);
    },
    [],
  );
  const ready = useCallback(() => {
    onReady();
    timer.current = window.setTimeout(() => setSettled(true), 3000);
  }, [onReady]);
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={dprFor(tier)}
      shadows={tier >= 2 ? "percentage" : false}
      gl={{ antialias: tier < 2, alpha: false, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: 45, near: 0.12, far: 3200, position: [0, 60, 190] }}
      style={{ position: "absolute", inset: 0 }}
    >
      {settled && <AutoDpr tier={tier} />}
      <IslandWorld {...p} onReady={ready} />
      {tier >= 2 && (
        <EffectComposer multisampling={4}>
          <Bloom intensity={0.75} luminanceThreshold={0.95} luminanceSmoothing={0.35} mipmapBlur />
          <Vignette eskil={false} offset={0.22} darkness={0.62} />
          <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
        </EffectComposer>
      )}
    </Canvas>
  );
}

export function IslandWorld({ tier, poems, director, pins, onReady }: SceneProps) {
  const gl = useThree((s) => s.gl);
  const sun = useRef<THREE.DirectionalLight>(null);
  const hemi = useRef<THREE.HemisphereLight>(null);
  const last = useRef(new THREE.Vector3());
  const frames = useRef(0);

  const made = useMemo(() => {
    const noise = makeNoise();
    const spots = lanternSpots(poems);
    // the three nearest-to-water lanterns also light the grass and the ripples
    const lamps = Array.from({ length: 3 }, (_, i) => {
      const s = spots[i];
      return s ? new THREE.Vector4(s.x + (s.x > 0 ? 0.9 : -0.9), s.y + LAMP_HEIGHT, s.z, 1) : new THREE.Vector4(0, -500, 0, 0);
    });
    return { noise, air: makeAir(noise), spots, lamps, snow: { value: director.snow }, lampOn: { value: 1 } };
  }, [poems, director]);
  useEffect(() => () => made.noise.dispose(), [made]);

  useEffect(() => {
    if (tier < 2) return;
    // the light creeps, so shadows are redrawn only when it has moved
    gl.shadowMap.autoUpdate = false;
    gl.shadowMap.needsUpdate = true;
  }, [gl, tier]);

  useFrame((_, raw) => {
    const dt = Math.min(raw, 0.05);
    const { air, snow, lampOn } = made;
    director.tick(dt);
    if (!director.still) air.uTime.value += dt;
    snow.value = THREE.MathUtils.damp(snow.value, director.snow, 0.8, dt);
    setHour(air, director.hour, snow.value);
    director.night = air.uNight.value;
    lampOn.value = 0.1 + 0.9 * smooth(0.22, -0.06, air.uSun.value.y);

    const s = sun.current;
    const h = hemi.current;
    if (s && h) {
      const k = air.uKey.value;
      s.color.setRGB(k.x, k.y, k.z);
      s.position.copy(air.uKeyDir.value).multiplyScalar(150);
      const a = air.uAmb.value;
      h.color.setRGB(a.x, a.y, a.z);
      h.groundColor.setRGB(a.x * 0.42, a.y * 0.4, a.z * 0.4);
      if (last.current.angleTo(air.uKeyDir.value) > 0.0035) {
        last.current.copy(air.uKeyDir.value);
        gl.shadowMap.needsUpdate = true;
      }
    }
    frames.current++;
    if (frames.current === 3) {
      gl.shadowMap.needsUpdate = true;
      onReady();
    }
  });

  return (
    <>
      <hemisphereLight ref={hemi} intensity={Math.PI} />
      <directionalLight
        ref={sun}
        intensity={1}
        castShadow={tier >= 2}
        shadow-mapSize={tier >= 3 ? [3072, 3072] : [2048, 2048]}
        shadow-bias={-0.0004}
        shadow-normalBias={0.09}
        shadow-camera-left={-66}
        shadow-camera-right={66}
        shadow-camera-top={66}
        shadow-camera-bottom={-66}
        shadow-camera-near={40}
        shadow-camera-far={270}
      />
      <Rig director={director} pins={pins} lamps={made.spots} />
      <Sky air={made.air} snow={made.snow} stars={tier >= 2 ? 26000 : 9000} galaxy={tier >= 3 ? 4096 : tier === 2 ? 3072 : 2048} />
      <Mountains air={made.air} tier={tier} />
      <Ground air={made.air} tier={tier} />
      <Grass air={made.air} count={tier >= 3 ? 90000 : tier === 2 ? 52000 : 16000} lamps={made.lamps} lampOn={made.lampOn} />
      <Pines air={made.air} tier={tier} />
      <Props air={made.air} spots={made.spots} hot={director.hot} lampOn={made.lampOn} tier={tier} />
      <Water air={made.air} tier={tier} lamps={made.lamps} lampOn={made.lampOn} />
      <Snow air={made.air} amount={made.snow} count={tier >= 3 ? 16000 : tier === 2 ? 10000 : 4000} />
    </>
  );
}
