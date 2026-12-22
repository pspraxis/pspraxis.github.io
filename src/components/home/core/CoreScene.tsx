"use client";
/* eslint-disable react-hooks/immutability -- three.js objects are mutated every frame by design */

import React, { useLayoutEffect, useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import { EffectComposer, Bloom, Vignette, ToneMapping, Noise } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode } from "postprocessing";
import * as THREE from "three";
import { AutoDpr } from "@/components/gfx/AutoDpr";
import type { GpuTier } from "@/lib/gpu";
import { BASE_TUNE, type CoreState } from "./core";

interface Props {
  state: React.MutableRefObject<CoreState>;
  tier: GpuTier;
  reducedMotion: boolean;
  active: boolean;
}

/**
 * The chip, powered on. A real package on a black stage: a glass-black
 * substrate with a solder-ball grid underneath and a ring of capacitors, an
 * underfilled silicon die on top whose face is a full physical material
 * (reflections, clear coat, thin-film colour) with the die shot drawn into it
 * and lighting up from the centre as it powers on. The visitor can turn it
 * any way with a drag; it carries on with a little inertia.
 *
 * Palette: obsidian, pearl white light, and one pale aqua accent.
 */
export default function CoreScene({ state, tier, reducedMotion, active }: Props) {
  const fx = tier >= 2;
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={tier >= 3 ? [1, 1.75] : tier === 2 ? [1, 1.4] : 1}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: 34, near: 0.1, far: 80, position: [0, 0, 11] }}
      style={{ position: "absolute", inset: 0 }}
    >
      <AutoDpr tier={tier} />
      <color attach="background" args={["#020203"]} />
      <Studio />
      <Lights state={state} />
      <Rig state={state} reducedMotion={reducedMotion} />
      <RingField state={state} />
      <Halo state={state} />
      <Chip state={state} reducedMotion={reducedMotion} interactive />
      {fx && <Post state={state} />}
    </Canvas>
  );
}

/** Soft studio panels for reflections: pearl white, one aqua strip, a warm rim. */
function Studio({ resolution = 256 }: { resolution?: number }) {
  return (
    <Environment resolution={resolution} frames={1}>
      <Lightformer form="rect" intensity={1.9} position={[0, 6, 1]} rotation-x={Math.PI / 2} scale={[9, 4, 1]} />
      <Lightformer form="rect" intensity={1.3} position={[-7, 1.5, 2]} rotation-y={Math.PI / 2} scale={[2, 7, 1]} />
      <Lightformer form="rect" intensity={0.9} color="#9EE6DA" position={[7, 0, 1]} rotation-y={-Math.PI / 2} scale={[1.4, 6, 1]} />
      <Lightformer form="rect" intensity={0.5} color="#F2E6D2" position={[0, -2, -6]} scale={[10, 2, 1]} />
      <Lightformer form="ring" intensity={0.35} position={[0, 0, 9]} scale={5} />
    </Environment>
  );
}

function Lights({ state }: { state: React.MutableRefObject<CoreState> }) {
  const rim = useRef<THREE.PointLight>(null);
  useFrame(() => {
    if (rim.current) rim.current.intensity = 4 + state.current.power * 9;
  });
  return (
    <>
      <directionalLight position={[-4, 6, 5]} intensity={1.1} color="#f6f4ef" />
      <pointLight ref={rim} position={[3, -1.5, -3]} distance={14} decay={1.6} color="#9EE6DA" />
      <ambientLight intensity={0.05} />
    </>
  );
}

/* ── Camera ──────────────────────────────────────────────────────────────── */

function Rig({ state, reducedMotion }: { state: React.MutableRefObject<CoreState>; reducedMotion: boolean }) {
  const { camera, pointer, size } = useThree();
  const look = useRef(new THREE.Vector2());
  useFrame((_, dt) => {
    const s = state.current;
    const narrow = size.width < size.height;
    // Pull back for the rings; lean in a little while it is powering up.
    const surge = s.power > 0 && s.power < 1 ? 0.6 : 0;
    const zTarget = (narrow ? 17 : 11) + s.rings * 2.4 - surge;
    camera.position.z = THREE.MathUtils.damp(camera.position.z, zTarget, 2.4, dt);
    const lx = reducedMotion || s.grab.down ? look.current.x : pointer.x * 0.3;
    const ly = reducedMotion || s.grab.down ? look.current.y : pointer.y * 0.2;
    look.current.x = THREE.MathUtils.damp(look.current.x, lx, 2, dt);
    look.current.y = THREE.MathUtils.damp(look.current.y, ly, 2, dt);
    camera.position.x = look.current.x;
    camera.position.y = look.current.y;
    camera.lookAt(0, 0, 0);
  });
  return null;
}

/* ── The chip ────────────────────────────────────────────────────────────── */

const PKG = 3.8;
const PKG_T = 0.2;
const DIE = 2.2;
const DIE_T = 0.1;
const UNDER = 0.05;
const TOP = PKG_T / 2 + UNDER + DIE_T;

/**
 * The die shot, written so it can be dropped into a physical material:
 * `dieShot` returns the etched look (as the surface colour) and the light it
 * gives off when powered (added as emission).
 */
const DIE_SHOT = /* glsl */ `
uniform float uPower;
uniform float uTime;
float dsHash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float dsTrack(float coord, float along, float rows, float seed, float width, out float rowId) {
  float g = coord * rows;
  rowId = floor(g);
  float f = fract(g);
  float seg = floor(along * (4.0 + floor(dsHash(vec2(rowId, seed)) * 6.0)) + dsHash(vec2(seed, rowId)) * 7.0);
  float on = step(0.42, dsHash(vec2(seg, rowId + seed)));
  return on * smoothstep(width, 0.0, abs(f - 0.5));
}
void dieShot(vec2 uv, out vec3 base, out vec3 glow) {
  vec2 c = uv - 0.5;
  float r = length(c) * 2.0;
  float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
  float seal = smoothstep(0.004, 0.0, abs(edge - 0.018));
  float inside = step(0.05, edge);
  float rowH, rowV, rowF;
  float h = dsTrack(uv.y, uv.x, 54.0, 1.7, 0.16, rowH) * inside;
  float v = dsTrack(uv.x, uv.y, 54.0, 9.3, 0.12, rowV) * inside;
  float fine = dsTrack(uv.y, uv.x, 160.0, 4.2, 0.22, rowF) * inside * 0.45;
  vec2 mg = uv * 5.0;
  vec2 mid = floor(mg);
  vec2 mf = fract(mg);
  float isMacro = step(0.72, dsHash(mid + 3.0)) * inside;
  float inBlock = step(0.12, mf.x) * step(mf.x, 0.88) * step(0.12, mf.y) * step(mf.y, 0.88);
  float stripes = 0.5 + 0.5 * sin(uv.y * 900.0);
  float macro = isMacro * inBlock;
  float core = step(abs(c.x), 0.17) * step(abs(c.y), 0.17);
  vec2 cg = uv * 120.0;
  float cell = step(0.35, dsHash(floor(cg))) * step(0.1, fract(cg.x)) * step(0.15, fract(cg.y));
  float wires = max(max(h, v), fine) * (1.0 - macro) * (1.0 - core);

  // Unpowered: polished silicon, the metal tracks a shade lighter.
  base = vec3(0.035, 0.038, 0.045);
  base += vec3(0.1, 0.11, 0.12) * wires;
  base += vec3(0.06) * macro * stripes;
  base += vec3(0.07) * core * cell;
  base += vec3(0.35, 0.3, 0.22) * seal;

  // Powered: light spreads from the centre, then a clock pulse ripples out
  // and data dashes run along the tracks.
  float front = uPower * 1.65;
  float lit = smoothstep(front, front - 0.25, r) * step(0.001, uPower);
  float rim = smoothstep(0.06, 0.0, abs(r - front)) * (1.0 - step(0.999, uPower));
  float pulse = exp(-pow((r - fract(uTime * 0.42) * 1.7) * 9.0, 2.0)) * uPower;
  float dashH = step(0.86, fract(uv.x * 7.0 - uTime * (0.6 + dsHash(vec2(rowH, 2.0))) + dsHash(vec2(rowH, 5.0)) * 9.0));
  float dashV = step(0.9, fract(uv.y * 6.0 + uTime * (0.5 + dsHash(vec2(rowV, 8.0))) + dsHash(vec2(rowV, 1.0)) * 9.0));
  vec3 aqua = vec3(0.5, 0.95, 0.86);
  vec3 pearl = vec3(0.92, 0.96, 0.95);
  vec3 champ = vec3(0.95, 0.83, 0.6);
  vec3 wireCol = mix(aqua, pearl, step(0.65, dsHash(vec2(rowH, rowV))));
  glow = vec3(0.0);
  glow += wireCol * wires * (0.22 + 0.8 * pulse);
  glow += aqua * (h * dashH + v * dashV) * 1.1;
  glow += pearl * macro * stripes * (0.06 + 0.25 * pulse);
  glow += pearl * core * cell * (0.2 + 0.6 * pulse + 0.4 * step(0.93, dsHash(floor(cg) + floor(uTime * 6.0))));
  glow += champ * seal * 0.6;
  glow *= lit;
  glow += aqua * rim * inside * 1.2;
}
`;

function makeDieMaterial(U: { uPower: { value: number }; uTime: { value: number } }) {
  const m = new THREE.MeshPhysicalMaterial({
    color: "#ffffff",
    metalness: 0.45,
    roughness: 0.2,
    clearcoat: 1,
    clearcoatRoughness: 0.04,
    iridescence: 0.55,
    iridescenceIOR: 1.7,
    iridescenceThicknessRange: [220, 620],
    envMapIntensity: 1.25,
  });
  m.defines = { ...(m.defines ?? {}), USE_UV: "" };
  m.onBeforeCompile = (shader) => {
    shader.uniforms.uPower = U.uPower;
    shader.uniforms.uTime = U.uTime;
    shader.fragmentShader = shader.fragmentShader
      .replace("#include <common>", `#include <common>\n${DIE_SHOT}`)
      .replace(
        "#include <map_fragment>",
        "#include <map_fragment>\nvec3 dsBase; vec3 dsGlow;\ndieShot(vUv, dsBase, dsGlow);\ndiffuseColor.rgb = dsBase * 2.5;",
      )
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance += dsGlow;");
  };
  return m;
}

/** Printed top of the substrate: fine traces, fiducials, pin-1 mark. */
function makeSubstrateTexture(size: number) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const g = c.getContext("2d");
  if (!g) return new THREE.CanvasTexture(c);
  let seed = 7;
  const r = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  g.clearRect(0, 0, size, size);
  const s = size / PKG;
  const mid = size / 2;
  const dieHalf = (DIE / 2 + 0.12) * s;
  // traces fanning from the die out to the edge
  g.lineCap = "round";
  for (let side = 0; side < 4; side++) {
    for (let i = 0; i < 46; i++) {
      const t = (i / 45 - 0.5) * 2 * dieHalf * 0.92;
      const out = (PKG / 2 - 0.12) * s * (0.7 + r() * 0.3);
      const fan = t * (1.25 + r() * 0.2);
      const pts: [number, number][] = [
        [t, dieHalf + 4],
        [t, dieHalf + 14 + r() * 18],
        [fan, out * 0.8],
        [fan, out],
      ];
      g.strokeStyle = `rgba(150, 170, 172, ${0.09 + r() * 0.08})`;
      g.lineWidth = size / 900;
      g.beginPath();
      pts.forEach(([x, y], k) => {
        const [X, Y] =
          side === 0 ? [mid + x, mid + y] : side === 1 ? [mid - x, mid - y] : side === 2 ? [mid + y, mid - x] : [mid - y, mid + x];
        if (k === 0) g.moveTo(X, Y);
        else g.lineTo(X, Y);
      });
      g.stroke();
      const [ex, ey] = pts[3];
      const [X, Y] = side === 0 ? [mid + ex, mid + ey] : side === 1 ? [mid - ex, mid - ey] : side === 2 ? [mid + ey, mid - ex] : [mid - ey, mid + ex];
      g.fillStyle = "rgba(190, 196, 198, 0.16)";
      g.beginPath();
      g.arc(X, Y, size / 330, 0, Math.PI * 2);
      g.fill();
    }
  }
  // fiducials
  g.strokeStyle = "rgba(220, 226, 228, 0.32)";
  g.lineWidth = size / 500;
  for (const [fx, fy] of [
    [0.06, 0.06],
    [0.94, 0.94],
    [0.94, 0.06],
  ]) {
    g.beginPath();
    g.arc(fx * size, fy * size, size / 90, 0, Math.PI * 2);
    g.stroke();
  }
  // pin-1 mark
  g.fillStyle = "rgba(158, 230, 218, 0.55)";
  g.beginPath();
  g.moveTo(size * 0.035, size * 0.965);
  g.lineTo(size * 0.085, size * 0.965);
  g.lineTo(size * 0.035, size * 0.915);
  g.closePath();
  g.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

const IDENT = new THREE.Quaternion();
const qd = new THREE.Quaternion();
const eul = new THREE.Euler();

export function Chip({
  state,
  reducedMotion,
  interactive = false,
  fixedPose = false,
}: {
  state: React.MutableRefObject<CoreState>;
  reducedMotion: boolean;
  interactive?: boolean;
  fixedPose?: boolean;
}) {
  const place = useRef<THREE.Group>(null);
  const user = useRef<THREE.Group>(null);
  const pose = useRef<THREE.Group>(null);
  const { size } = useThree();

  const U = useMemo(() => ({ uPower: { value: 0 }, uTime: { value: 0 } }), []);
  const mats = useMemo(
    () => ({
      die: makeDieMaterial(U),
      dieSide: new THREE.MeshPhysicalMaterial({ color: "#14161b", metalness: 0.75, roughness: 0.22, clearcoat: 0.6 }),
      under: new THREE.MeshPhysicalMaterial({ color: "#0b0c0e", metalness: 0.1, roughness: 0.35, clearcoat: 0.8, clearcoatRoughness: 0.2 }),
      substrate: new THREE.MeshPhysicalMaterial({
        color: "#0c0f11",
        metalness: 0.2,
        roughness: 0.5,
        clearcoat: 0.9,
        clearcoatRoughness: 0.18,
        envMapIntensity: 0.9,
      }),
      print: new THREE.MeshStandardMaterial({ map: makeSubstrateTexture(1024), transparent: true, roughness: 0.4, metalness: 0.4, depthWrite: false }),
      ball: new THREE.MeshStandardMaterial({ color: "#c7cacd", metalness: 1, roughness: 0.22 }),
      capBody: new THREE.MeshStandardMaterial({ color: "#2a2119", metalness: 0.1, roughness: 0.6, envMapIntensity: 0.5 }),
      capEnd: new THREE.MeshStandardMaterial({ color: "#8e9194", metalness: 1, roughness: 0.38, envMapIntensity: 0.6 }),
    }),
    [U],
  );

  // Solder balls under the package, and capacitors in a ring round the die.
  const layout = useMemo(() => {
    const balls: THREE.Matrix4[] = [];
    const m = new THREE.Matrix4();
    const n = 20;
    const pitch = (PKG - 0.4) / (n - 1);
    for (let i = 0; i < n; i++)
      for (let j = 0; j < n; j++) {
        const x = -PKG / 2 + 0.2 + i * pitch;
        const z = -PKG / 2 + 0.2 + j * pitch;
        if (Math.abs(x) < 0.5 && Math.abs(z) < 0.5) continue;
        balls.push(m.makeTranslation(x, -PKG_T / 2 - 0.04, z).clone());
      }
    const bodies: THREE.Matrix4[] = [];
    const ends: THREE.Matrix4[] = [];
    const q = new THREE.Quaternion();
    for (let side = 0; side < 4; side++) {
      for (const d of [DIE / 2 + 0.32, DIE / 2 + 0.55]) {
        for (let i = 0; i < 9; i++) {
          const t = (i / 8 - 0.5) * (DIE + 0.2);
          const rot = side % 2 === 0 ? 0 : Math.PI / 2;
          q.setFromAxisAngle(new THREE.Vector3(0, 1, 0), rot);
          const pos = new THREE.Vector3();
          if (side === 0) pos.set(t, 0, d);
          if (side === 1) pos.set(t, 0, -d);
          if (side === 2) pos.set(d, 0, t);
          if (side === 3) pos.set(-d, 0, t);
          pos.y = PKG_T / 2 + 0.035;
          bodies.push(new THREE.Matrix4().compose(pos, q, new THREE.Vector3(1, 1, 1)));
          for (const e of [-1, 1]) {
            const off = new THREE.Vector3(e * 0.085, 0, 0).applyQuaternion(q);
            ends.push(new THREE.Matrix4().compose(pos.clone().add(off), q, new THREE.Vector3(1, 1, 1)));
          }
        }
      }
    }
    return { balls, bodies, ends };
  }, []);

  const ballRef = useRef<THREE.InstancedMesh>(null);
  const bodyRef = useRef<THREE.InstancedMesh>(null);
  const endRef = useRef<THREE.InstancedMesh>(null);
  useLayoutEffect(() => {
    const fill = (mesh: THREE.InstancedMesh | null, list: THREE.Matrix4[]) => {
      if (!mesh) return;
      list.forEach((mm, i) => mesh.setMatrixAt(i, mm));
      mesh.instanceMatrix.needsUpdate = true;
    };
    fill(ballRef.current, layout.balls);
    fill(bodyRef.current, layout.bodies);
    fill(endRef.current, layout.ends);
  }, [layout]);

  const sway = useRef(0);
  const vel = useRef(new THREE.Vector2());
  useFrame((st, dt) => {
    const s = state.current;
    const t = st.clock.elapsedTime;
    U.uPower.value = s.power;
    U.uTime.value = t;
    if (fixedPose) return;
    const P = place.current;
    const Q = user.current;
    const R = pose.current;
    if (!P || !Q || !R) return;

    const narrow = size.width < size.height;
    // Stage 05: three-quarter view beside the words. Stage 06: face up, centred.
    const tilt = THREE.MathUtils.lerp(0.62, Math.PI / 2, s.rings);
    const idle = performance.now() - s.grab.last > 2500;
    if (!reducedMotion && idle) sway.current += dt * (0.12 + s.power * 0.08) * (1 - s.rings);
    const yaw = Math.sin(sway.current) * 0.45 * (1 - s.rings) + (1 - s.rings) * -0.35;
    R.rotation.x = THREE.MathUtils.damp(R.rotation.x, tilt, 3, dt);
    R.rotation.y = THREE.MathUtils.damp(R.rotation.y, yaw, 3, dt);
    const x = narrow ? 0 : s.shift * 2.4;
    const y = narrow ? -0.7 * (1 - s.rings) : 0;
    P.position.x = THREE.MathUtils.damp(P.position.x, x, 3, dt);
    P.position.y = THREE.MathUtils.damp(P.position.y, y + (reducedMotion ? 0 : Math.sin(t * 0.8) * 0.05), 3, dt);
    const sc = THREE.MathUtils.lerp(1, 0.66, s.rings);
    P.scale.setScalar(THREE.MathUtils.damp(P.scale.x, sc, 3, dt));

    if (!interactive) return;
    // The visitor's own turn: drag rotates about the screen axes, release
    // keeps a little spin, and in the rings beat it settles back face up.
    const g = s.grab;
    if (g.dx !== 0 || g.dy !== 0) {
      const k = 0.0068;
      const ax = g.dy * k;
      const ay = g.dx * k;
      Q.quaternion.premultiply(qd.setFromEuler(eul.set(ax, ay, 0)));
      const inv = 1 / Math.max(dt, 1 / 240);
      vel.current.set(THREE.MathUtils.lerp(vel.current.x, ax * inv, 0.5), THREE.MathUtils.lerp(vel.current.y, ay * inv, 0.5));
      g.dx = g.dy = 0;
    } else if (g.down) {
      vel.current.multiplyScalar(Math.exp(-dt * 12));
    } else {
      if (vel.current.lengthSq() > 1e-6) {
        Q.quaternion.premultiply(qd.setFromEuler(eul.set(vel.current.x * dt, vel.current.y * dt, 0)));
        vel.current.multiplyScalar(Math.exp(-dt * 1.8));
      }
      if (s.rings > 0.02 && performance.now() - g.last > 1400) {
        Q.quaternion.slerp(IDENT, 1 - Math.exp(-dt * 1.6 * Math.max(0.3, s.rings)));
      }
    }
  });

  return (
    <group ref={place}>
      <group ref={user}>
        <group ref={pose} rotation={fixedPose ? [0, 0, 0] : [0.62, -0.35, 0]}>
          {/* substrate */}
          <RoundedBox args={[PKG, PKG_T, PKG]} radius={0.045} smoothness={3} material={mats.substrate} />
          <mesh rotation-x={-Math.PI / 2} position={[0, PKG_T / 2 + 0.001, 0]} material={mats.print} renderOrder={1}>
            <planeGeometry args={[PKG - 0.06, PKG - 0.06]} />
          </mesh>
          {/* solder balls */}
          <instancedMesh ref={ballRef} args={[undefined, mats.ball, layout.balls.length]}>
            <sphereGeometry args={[0.062, 12, 8]} />
          </instancedMesh>
          {/* capacitors */}
          <instancedMesh ref={bodyRef} args={[undefined, mats.capBody, layout.bodies.length]}>
            <boxGeometry args={[0.13, 0.07, 0.08]} />
          </instancedMesh>
          <instancedMesh ref={endRef} args={[undefined, mats.capEnd, layout.ends.length]}>
            <boxGeometry args={[0.035, 0.074, 0.084]} />
          </instancedMesh>
          {/* underfill and die */}
          <RoundedBox args={[DIE + 0.16, UNDER, DIE + 0.16]} radius={0.02} smoothness={2} position={[0, PKG_T / 2 + UNDER / 2, 0]} material={mats.under} />
          <mesh position={[0, PKG_T / 2 + UNDER + DIE_T / 2, 0]} material={mats.dieSide}>
            <boxGeometry args={[DIE, DIE_T, DIE]} />
          </mesh>
          <mesh rotation-x={-Math.PI / 2} position={[0, TOP + 0.001, 0]} material={mats.die}>
            <planeGeometry args={[DIE - 0.01, DIE - 0.01]} />
          </mesh>
        </group>
      </group>
    </group>
  );
}

/** A soft round glow behind the chip; falls to nothing well inside its quad. */
function Halo({ state }: { state: React.MutableRefObject<CoreState> }) {
  const ref = useRef<THREE.Mesh>(null);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uPower: { value: 0 }, uRings: { value: 0 } },
        vertexShader: /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform float uPower;
          uniform float uRings;
          void main() {
            float r = length(vUv - 0.5) * 2.0;
            float g = exp(-r * r * 7.0) * 0.8 + exp(-r * r * 30.0) * 0.6;
            g *= 1.0 - smoothstep(0.6, 0.95, r);
            vec3 c = mix(vec3(0.62, 0.9, 0.85), vec3(0.95, 0.97, 0.96), 0.45);
            gl_FragColor = vec4(c * g * (0.025 + uPower * (0.16 + 0.08 * uRings)), 1.0);
          }`,
      }),
    [],
  );
  const { size } = useThree();
  useFrame((_, dt) => {
    const s = state.current;
    mat.uniforms.uPower.value = s.power;
    mat.uniforms.uRings.value = s.rings;
    if (ref.current) {
      const narrow = size.width < size.height;
      ref.current.position.x = THREE.MathUtils.damp(ref.current.position.x, narrow ? 0 : s.shift * 2.4, 3, dt);
    }
  });
  return (
    <mesh ref={ref} position={[0, 0, -3]} material={mat}>
      <planeGeometry args={[18, 18]} />
    </mesh>
  );
}

/* ── Signal rings ────────────────────────────────────────────────────────── */

const ringVert = /* glsl */ `varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;

const ringFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime, uRings, uPower, uK, uN, uAmp, uSpeed;
  uniform vec3 uColor;

  void main() {
    vec2 p = (vUv - 0.5) * 34.0;
    float r = length(p);
    float a = atan(p.y, p.x);

    // a faint dot grid that wakes up with the chip
    vec2 dg = fract(p * 1.25) - 0.5;
    float dots = smoothstep(0.06, 0.0, length(dg)) * (0.025 + 0.06 * uPower) * (1.0 - smoothstep(3.0, 11.0, r));

    float warp = uAmp * sin(uN * a + uTime * 0.35) * (0.6 + 0.4 * sin(r * 0.35 - uTime * 0.5));
    float ph = uK * (r + warp * r * 0.22) - uTime * uSpeed * 3.0;
    float crest = pow(0.5 + 0.5 * cos(ph), 70.0);
    vec2 q = p - vec2(3.2 * sin(uTime * 0.13), 2.2 * cos(uTime * 0.11));
    float ph2 = uK * length(q) - uTime * uSpeed * 3.0;
    float crest2 = pow(0.5 + 0.5 * cos(ph2), 70.0);
    float wave = crest * 0.38 + crest * crest2 * 1.3 + crest2 * 0.05;
    // Rings spread outward from the chip as the beat opens, and thin out
    // long before the edges of the frame.
    float reach = 2.0 + uRings * 8.0;
    float fade = smoothstep(1.8, 2.8, r) * (1.0 - smoothstep(reach - 2.5, reach, r)) * (1.0 - smoothstep(4.0, 9.5, r) * 0.85);
    vec3 col = uColor * wave * fade * uRings * 0.85 + vec3(0.7, 0.85, 0.82) * dots;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function RingField({ state }: { state: React.MutableRefObject<CoreState> }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: ringVert,
        fragmentShader: ringFrag,
        uniforms: {
          uTime: { value: 0 },
          uRings: { value: 0 },
          uPower: { value: 0 },
          uK: { value: BASE_TUNE.k },
          uN: { value: BASE_TUNE.n },
          uAmp: { value: BASE_TUNE.amp },
          uSpeed: { value: BASE_TUNE.speed },
          uColor: { value: new THREE.Color(...BASE_TUNE.color) },
        },
      }),
    [],
  );
  const target = useMemo(() => new THREE.Color(), []);
  const phase = useRef(0);

  useFrame((_, dt) => {
    const s = state.current;
    const u = mat.uniforms;
    const tn = s.target;
    // ease towards the hovered skill's tuning; integrate time with speed so
    // retuning never makes the rings jump
    u.uK.value = THREE.MathUtils.damp(u.uK.value, tn.k, 3, dt);
    u.uN.value = THREE.MathUtils.damp(u.uN.value, tn.n, 3, dt);
    u.uAmp.value = THREE.MathUtils.damp(u.uAmp.value, tn.amp, 3, dt);
    u.uSpeed.value = THREE.MathUtils.damp(u.uSpeed.value, tn.speed, 3, dt);
    target.setRGB(...tn.color);
    (u.uColor.value as THREE.Color).lerp(target, 1 - Math.exp(-3 * dt));
    phase.current += dt;
    u.uTime.value = phase.current;
    u.uRings.value = THREE.MathUtils.damp(u.uRings.value, s.rings * s.power + s.power * 0.04, 2.5, dt);
    u.uPower.value = s.power;
  });

  return (
    <mesh position={[0, 0, -1.6]} material={mat}>
      <planeGeometry args={[34, 34]} />
    </mesh>
  );
}

/* ── Post ────────────────────────────────────────────────────────────────── */

function Post({ state }: { state: React.MutableRefObject<CoreState> }) {
  const bloom = useRef<{ intensity: number } | null>(null);
  useFrame((_, dt) => {
    if (bloom.current) {
      const s = state.current;
      bloom.current.intensity = THREE.MathUtils.damp(bloom.current.intensity, 0.5 + s.power * 0.45, 3, dt);
    }
  });
  return (
    <EffectComposer multisampling={4}>
      <Bloom ref={bloom as never} intensity={0.5} luminanceThreshold={0.62} luminanceSmoothing={0.3} mipmapBlur radius={0.72} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette eskil={false} offset={0.22} darkness={0.82} />
      <Noise premultiply blendFunction={BlendFunction.SCREEN} opacity={0.1} />
    </EffectComposer>
  );
}
