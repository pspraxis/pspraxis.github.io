"use client";

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useSceneFrame as useFrame } from "./warm";
import { PerspectiveCamera } from "@react-three/drei";

/**
 * Shared parts for the Stage 08 mission scenes. Every scene is a small,
 * self-contained world rendered into its card through one shared canvas
 * (drei <View>), so the page holds a single WebGL context however many
 * missions are listed.
 */

export type Live = { mx: number; my: number; hover: number };
export type SceneProps = { accent: string; live: Live; unfinished: boolean };

export const BG = "#050609";
export const BONE = "#F4F3EF";
export const ICE = "#8FB3FF";
export const GOLD = "#E3B062";
export const AQUA = "#9EE6DA";
export const AMBER = "#E9A35A";

export const O = new THREE.Object3D();
export const TMP = new THREE.Color();

export const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
export const smooth = (a: number, b: number, x: number) => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};
export const fract = (x: number) => x - Math.floor(x);

export function rng(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

let glow: THREE.Texture | null = null;
/** Soft round sprite used for every glowing point. */
export function glowTex() {
  if (glow) return glow;
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  gr.addColorStop(0, "rgba(255,255,255,1)");
  gr.addColorStop(0.18, "rgba(255,255,255,0.7)");
  gr.addColorStop(0.45, "rgba(255,255,255,0.14)");
  gr.addColorStop(1, "rgba(255,255,255,0)");
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  glow = new THREE.CanvasTexture(c);
  glow.colorSpace = THREE.SRGBColorSpace;
  return glow;
}

/** A buffer of N glowing points; write positions and colours each frame. */
export function usePointBuffer(n: number) {
  return useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    return g;
  }, [n]);
}

export function setPoint(g: THREE.BufferGeometry, i: number, x: number, y: number, z: number, c: THREE.Color, k = 1) {
  const p = g.attributes.position.array as Float32Array;
  const col = g.attributes.color.array as Float32Array;
  p[i * 3] = x;
  p[i * 3 + 1] = y;
  p[i * 3 + 2] = z;
  col[i * 3] = c.r * k;
  col[i * 3 + 1] = c.g * k;
  col[i * 3 + 2] = c.b * k;
}

export function flush(g: THREE.BufferGeometry) {
  g.attributes.position.needsUpdate = true;
  g.attributes.color.needsUpdate = true;
}

export function Glows({ geo, size = 0.3 }: { geo: THREE.BufferGeometry; size?: number }) {
  return (
    <points geometry={geo} frustumCulled={false}>
      <pointsMaterial
        map={glowTex()}
        size={size}
        vertexColors
        transparent
        depthWrite={false}
        blending={THREE.AdditiveBlending}
        sizeAttenuation
        toneMapped={false}
      />
    </points>
  );
}

/** Static line segments from a flat [x,y,z, x,y,z, …] list. */
export function Segs({
  pts,
  color,
  opacity = 1,
  additive = false,
}: {
  pts: number[];
  color: string;
  opacity?: number;
  additive?: boolean;
}) {
  const geo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    return g;
  }, [pts]);
  return (
    <lineSegments geometry={geo} frustumCulled={false}>
      <lineBasicMaterial
        color={color}
        transparent
        opacity={opacity}
        depthWrite={false}
        blending={additive ? THREE.AdditiveBlending : THREE.NormalBlending}
        toneMapped={false}
      />
    </lineSegments>
  );
}

/** A line whose points are rewritten every frame. */
export function useLine(n: number) {
  return useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    return g;
  }, [n]);
}

const backVert = /* glsl */ `
varying vec3 vView;
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vView = mv.xyz;
  gl_Position = projectionMatrix * mv;
}`;
const backFrag = /* glsl */ `
uniform vec3 uAccent;
varying vec3 vView;
varying vec3 vDir;
void main() {
  float h = vDir.y * 0.5 + 0.5;
  vec3 c = mix(vec3(0.010, 0.011, 0.016), vec3(0.030, 0.034, 0.046), smoothstep(0.2, 0.9, h));
  float centre = dot(normalize(vView), vec3(0.0, 0.0, -1.0));
  c += uAccent * smoothstep(0.86, 1.0, centre) * 0.085;
  gl_FragColor = vec4(c, 1.0);
}`;

/** Deep backdrop with a faint halo of the scene's accent behind the subject. */
function Backdrop({ accent }: { accent: string }) {
  const u = useMemo(() => ({ uAccent: { value: new THREE.Color(accent) } }), [accent]);
  return (
    <mesh frustumCulled={false} renderOrder={-10}>
      <sphereGeometry args={[30, 32, 16]} />
      <shaderMaterial vertexShader={backVert} fragmentShader={backFrag} uniforms={u} side={THREE.BackSide} depthWrite={false} fog={false} />
    </mesh>
  );
}

/** Slow drifting motes for depth. */
function Dust({ accent }: { accent: string }) {
  const N = 70;
  const geo = usePointBuffer(N);
  const seeds = useMemo(() => {
    const r = rng(7);
    return Array.from({ length: N }, () => [r() * 12 - 6, r() * 5 - 0.5, r() * 9 - 6, 0.04 + r() * 0.08, r()]);
  }, []);
  const c = useMemo(() => new THREE.Color(accent).lerp(new THREE.Color(BONE), 0.5), [accent]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    seeds.forEach(([x, y, z, v, ph], i) => {
      const yy = -0.5 + fract((y + 0.5) / 5 + t * v * 0.06) * 5;
      setPoint(geo, i, x + Math.sin(t * 0.2 + ph * 6) * 0.2, yy, z, c, 0.18 + 0.12 * Math.sin(t + ph * 9));
    });
    flush(geo);
  });
  return <Glows geo={geo} size={0.12} />;
}

/**
 * "Still being built": a faint plane sweeps up through scenes of ongoing or
 * concept missions, like a printer laying down the next layer.
 */
function BuildScan({ accent }: { accent: string }) {
  const ref = useRef<THREE.Group>(null);
  const fill = useRef<THREE.MeshBasicMaterial>(null);
  const edge = useRef<THREE.LineBasicMaterial>(null);
  const loop = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-3.6, 0, -2.6, 3.6, 0, -2.6, 3.6, 0, 2.6, -3.6, 0, 2.6, -3.6, 0, -2.6], 3));
    return g;
  }, []);
  useFrame(({ clock }) => {
    const u = fract(clock.elapsedTime / 5.5);
    if (ref.current) ref.current.position.y = -0.2 + u * 3.2;
    const a = Math.sin(u * Math.PI);
    if (fill.current) fill.current.opacity = 0.05 * a;
    if (edge.current) edge.current.opacity = 0.32 * a;
  });
  return (
    <group ref={ref}>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[7.2, 5.2]} />
        <meshBasicMaterial ref={fill} color={accent} transparent depthWrite={false} blending={THREE.AdditiveBlending} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <line>
        <primitive object={loop} attach="geometry" />
        <lineBasicMaterial ref={edge} color={accent} transparent depthWrite={false} toneMapped={false} />
      </line>
    </group>
  );
}

/** Turns the scene a little toward the pointer, and breathes when idle. */
function Rig({ live, children, sway = 0.1 }: { live: Live; children: React.ReactNode; sway?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }, dt) => {
    const g = ref.current;
    if (!g) return;
    const t = clock.elapsedTime;
    const k = 1 - Math.exp(-dt * 3);
    g.rotation.y += (live.mx * 0.42 + Math.sin(t * 0.17) * sway - g.rotation.y) * k;
    g.rotation.x += (live.my * 0.14 - g.rotation.x) * k;
    const s = 1 + live.hover * 0.035;
    g.scale.setScalar(g.scale.x + (s - g.scale.x) * k);
  });
  return <group ref={ref}>{children}</group>;
}

export function Stage({
  cam,
  target = [0, 0.6, 0],
  fov = 30,
  accent,
  live,
  unfinished,
  sway,
  children,
}: {
  cam: [number, number, number];
  target?: [number, number, number];
  fov?: number;
  sway?: number;
  children: React.ReactNode;
} & SceneProps) {
  return (
    <>
      <color attach="background" args={[BG]} />
      <fog attach="fog" args={[BG, 11, 26]} />
      <PerspectiveCamera makeDefault position={cam} fov={fov} near={0.1} far={80} onUpdate={(c) => c.lookAt(...target)} />
      <Backdrop accent={accent} />
      <ambientLight intensity={0.35} />
      <hemisphereLight args={["#d8e0ff", "#030405", 0.55]} />
      <directionalLight position={[3, 7, 5]} intensity={2.1} color="#fff5e8" />
      <pointLight position={[-4, 2.5, -3]} intensity={40} distance={18} color={accent} />
      <pointLight position={[4, 1.2, 4]} intensity={10} distance={14} color="#cfd9ff" />
      <Rig live={live} sway={sway}>
        {children}
        {unfinished && <BuildScan accent={accent} />}
      </Rig>
      <Dust accent={accent} />
    </>
  );
}

/** Dark machined metal used for bases and bodies. */
export function Metal({ color = "#151820", rough = 0.42, metal = 0.55 }: { color?: string; rough?: number; metal?: number }) {
  return <meshStandardMaterial color={color} roughness={rough} metalness={metal} />;
}

/** Self-lit parts (LEDs, traces, signals). */
export function Lit({ color, k = 1, opacity = 1 }: { color: string; k?: number; opacity?: number }) {
  const c = useMemo(() => new THREE.Color(color).multiplyScalar(k), [color, k]);
  return <meshBasicMaterial color={c} toneMapped={false} transparent={opacity < 1} opacity={opacity} />;
}

/** Wireframe for parts that are not built yet. */
export function Ghost({ color, opacity = 0.22 }: { color: string; opacity?: number }) {
  return <meshBasicMaterial color={color} wireframe transparent opacity={opacity} depthWrite={false} toneMapped={false} />;
}

const rimVert = /* glsl */ `
varying vec3 vN;
varying vec3 vV;
void main() {
  vN = normalize(normalMatrix * normal);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  vV = normalize(-mv.xyz);
  gl_Position = projectionMatrix * mv;
}`;
const rimFrag = /* glsl */ `
uniform vec3 uColor;
uniform float uK;
varying vec3 vN;
varying vec3 vV;
void main() {
  float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.4);
  gl_FragColor = vec4(uColor * (0.04 + f) * uK, 1.0);
}`;

/** Glassy shell: bright at the edges, clear in the middle (additive). */
export function useRim(color: string, k = 1) {
  return useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: rimVert,
        fragmentShader: rimFrag,
        uniforms: { uColor: { value: new THREE.Color(color) }, uK: { value: k } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [color, k],
  );
}

/** Sample a polyline (flat xyz list) at u in [0, 1]. */
export function along(path: number[][], u: number, out: THREE.Vector3) {
  const lens: number[] = [];
  let total = 0;
  for (let i = 1; i < path.length; i++) {
    const l = Math.hypot(path[i][0] - path[i - 1][0], path[i][1] - path[i - 1][1], path[i][2] - path[i - 1][2]);
    lens.push(l);
    total += l;
  }
  let d = clamp01(u) * total;
  for (let i = 0; i < lens.length; i++) {
    if (d <= lens[i] || i === lens.length - 1) {
      const k = lens[i] ? d / lens[i] : 0;
      const a = path[i];
      const b = path[i + 1];
      return out.set(a[0] + (b[0] - a[0]) * k, a[1] + (b[1] - a[1]) * k, a[2] + (b[2] - a[2]) * k);
    }
    d -= lens[i];
  }
  return out;
}
