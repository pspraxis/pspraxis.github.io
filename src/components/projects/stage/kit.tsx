"use client";

/**
 * Shared kit for the per-project opening scenes: one Canvas setup with the
 * same light, bloom and camera drift on every project, plus small helpers
 * (seeded random, text labels drawn to a canvas so no font files are
 * fetched, colours). Each scene file only builds its own objects.
 */

import React, { useEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import { AutoDpr } from "@/components/gfx/AutoDpr";
import type { GpuTier } from "@/lib/gpu";

export interface SceneProps {
  tier: GpuTier;
  reducedMotion: boolean;
  active: boolean;
}

export const C = {
  void: "#020203",
  bone: "#F4F3EF",
  ice: "#8FB3FF",
  iceSoft: "#C9DAFE",
  gold: "#E3B062",
  dim: "#1a1d24",
};

export function rng(seed: number | string) {
  let h = 2166136261;
  const str = String(seed);
  for (let i = 0; i < str.length; i++) h = Math.imul(h ^ str.charCodeAt(i), 16777619);
  let s = h >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

interface StageProps extends SceneProps {
  children: React.ReactNode;
  /** camera start position */
  camera?: [number, number, number];
  fov?: number;
  /** where the camera looks */
  target?: [number, number, number];
  /** how far the pointer moves the camera */
  parallax?: number;
  bloom?: number;
}

export function Stage({ tier, reducedMotion, active, children, camera = [0, 0, 10], fov = 40, target = [0, 0, 0], parallax = 0.6, bloom = 0.7 }: StageProps) {
  const fx = tier >= 2;
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={tier >= 3 ? [1, 1.75] : tier === 2 ? [1, 1.4] : 1}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance", stencil: false }}
      camera={{ fov, near: 0.1, far: 200, position: camera }}
      style={{ position: "absolute", inset: 0 }}
    >
      <AutoDpr tier={tier} />
      <color attach="background" args={[C.void]} />
      <fog attach="fog" args={[C.void, 18, 60]} />
      <ambientLight intensity={0.25} />
      <directionalLight position={[4, 8, 6]} intensity={1.1} />
      <pointLight position={[-6, 2, 4]} intensity={18} color={C.ice} />
      <Drift base={camera} target={target} parallax={reducedMotion ? 0 : parallax} still={reducedMotion} />
      {children}
      {fx && (
        <EffectComposer multisampling={4}>
          <Bloom intensity={bloom} luminanceThreshold={0.22} luminanceSmoothing={0.25} mipmapBlur />
          <Vignette eskil={false} offset={0.22} darkness={0.85} />
        </EffectComposer>
      )}
    </Canvas>
  );
}

/** Camera follows the pointer a little and breathes slowly. */
function Drift({ base, target, parallax, still }: { base: [number, number, number]; target: [number, number, number]; parallax: number; still: boolean }) {
  const { camera, pointer, size } = useThree();
  const look = useMemo(() => new THREE.Vector3(...target), [target]);
  const cur = useRef(new THREE.Vector2());
  // The title sits over the bottom of the screen, so frame the scene a
  // little higher than centre.
  useEffect(() => {
    const cam = camera as THREE.PerspectiveCamera;
    cam.setViewOffset(size.width, size.height, 0, size.height * 0.08, size.width, size.height);
    return () => cam.clearViewOffset();
  }, [camera, size.width, size.height]);
  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    cur.current.x = THREE.MathUtils.damp(cur.current.x, pointer.x * parallax, 2.2, dt);
    cur.current.y = THREE.MathUtils.damp(cur.current.y, pointer.y * parallax * 0.6, 2.2, dt);
    const breathe = still ? 0 : Math.sin(t * 0.25) * 0.25;
    camera.position.set(base[0] + cur.current.x + breathe, base[1] + cur.current.y, base[2]);
    camera.lookAt(look);
  });
  return null;
}

/** A crisp text label as a texture: mono caps, drawn once. */
export function useLabel(text: string, color = C.iceSoft, opts: { size?: number; box?: boolean; bg?: string } = {}) {
  const { size = 44, box = false, bg } = opts;
  const tex = useMemo(() => {
    const c = document.createElement("canvas");
    const ctx = c.getContext("2d")!;
    const font = `500 ${size}px "IBM Plex Mono", ui-monospace, monospace`;
    ctx.font = font;
    const w = Math.ceil(ctx.measureText(text).width + size * 0.9);
    const h = Math.ceil(size * 1.6);
    c.width = w;
    c.height = h;
    ctx.font = font;
    if (bg) {
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);
    }
    if (box) {
      ctx.strokeStyle = color;
      ctx.lineWidth = 3;
      ctx.strokeRect(1.5, 1.5, w - 3, h - 3);
    }
    ctx.fillStyle = color;
    ctx.textBaseline = "middle";
    ctx.fillText(text, size * 0.45, h / 2 + 2);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = 4;
    t.userData.aspect = w / h;
    return t;
  }, [text, color, size, box, bg]);
  useEffect(() => () => tex.dispose(), [tex]);
  return tex;
}

/** A flat text label in the scene, `height` world units tall. */
export function Label({
  text,
  color,
  height = 0.28,
  box,
  bg,
  align = "center",
  ...rest
}: { text: string; color?: string; height?: number; box?: boolean; bg?: string; align?: "center" | "left" | "right" } & React.ComponentProps<"mesh">) {
  const tex = useLabel(text, color, { box, bg });
  const aspect = (tex.userData.aspect as number) ?? 4;
  const geo = useMemo(() => {
    const w = height * aspect;
    const g = new THREE.PlaneGeometry(w, height);
    if (align === "left") g.translate(w / 2, 0, 0);
    if (align === "right") g.translate(-w / 2, 0, 0);
    return g;
  }, [height, aspect, align]);
  useEffect(() => () => geo.dispose(), [geo]);
  return (
    <mesh geometry={geo} {...rest}>
      <meshBasicMaterial map={tex} transparent depthWrite={false} toneMapped={false} />
    </mesh>
  );
}

/** Additive glowing line strip, for traces, waves and curves. */
export function GlowLine({ points, color = C.ice, opacity = 1 }: { points: THREE.Vector3[]; color?: string; opacity?: number }) {
  const line = useMemo(() => {
    const geo = new THREE.BufferGeometry().setFromPoints(points);
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    return new THREE.Line(geo, mat);
  }, [points, color, opacity]);
  useEffect(
    () => () => {
      line.geometry.dispose();
      (line.material as THREE.Material).dispose();
    },
    [line],
  );
  return <primitive object={line} />;
}

/** A line whose points are rewritten every frame (waves, traces). */
export function useLiveLine(count: number, color = C.ice, opacity = 1) {
  return useMemo(() => {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    const mat = new THREE.LineBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    const line = new THREE.Line(geo, mat);
    line.frustumCulled = false;
    return line;
  }, [count, color, opacity]);
}

/** Reusable dark glossy material for boards, dies and blocks. */
export function useDarkGloss(color = "#07080b") {
  return useMemo(
    () => new THREE.MeshPhysicalMaterial({ color, metalness: 0.5, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.15 }),
    [color],
  );
}

/** Small helper: smoothstep. */
export const ss = (a: number, b: number, x: number) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};
