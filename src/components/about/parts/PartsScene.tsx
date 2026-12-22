"use client";

/**
 * About opening scene: a standing figure assembled from chip parts.
 * Dies, capacitors and solder balls start scattered on a contour-lined
 * ground, then fly up onto the surface of a figure (built from capsules)
 * as the section scrolls, feet first. A light beam from above grows with
 * the build and the camera cranes up from ground level to face height.
 *
 * Progress comes in through a ref, so scrolling never re-renders React.
 */

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, Vignette } from "@react-three/postprocessing";
import * as THREE from "three";
import { AutoDpr } from "@/components/gfx/AutoDpr";
import type { GpuTier } from "@/lib/gpu";
import { rng } from "@/components/projects/stage/kit";

type V3 = [number, number, number];

// Figure: capsules (a, b, radius), roughly 4.2 units tall, feet at y = 0.
const BODY: { a: V3; b: V3; r: number }[] = [
  { a: [0, 3.72, 0], b: [0, 3.86, 0.02], r: 0.3 }, // head
  { a: [0, 3.28, 0], b: [0, 3.42, 0], r: 0.11 }, // neck
  { a: [0, 2.3, 0], b: [0, 3.05, 0], r: 0.4 }, // chest
  { a: [-0.34, 3.08, 0], b: [0.34, 3.08, 0], r: 0.16 }, // shoulders
  { a: [0, 1.9, 0], b: [0, 2.3, 0], r: 0.33 }, // waist
  { a: [-0.2, 1.82, 0], b: [0.2, 1.82, 0], r: 0.24 }, // hips
  { a: [-0.5, 3.0, 0], b: [-0.66, 2.32, 0.04], r: 0.12 }, // upper arm L
  { a: [-0.66, 2.32, 0.04], b: [-0.74, 1.66, 0.16], r: 0.1 }, // forearm L
  { a: [0.5, 3.0, 0], b: [0.66, 2.32, 0.04], r: 0.12 },
  { a: [0.66, 2.32, 0.04], b: [0.74, 1.66, 0.16], r: 0.1 },
  { a: [-0.2, 1.7, 0], b: [-0.26, 0.92, 0.02], r: 0.16 }, // thigh L
  { a: [-0.26, 0.92, 0.02], b: [-0.3, 0.12, -0.02], r: 0.12 }, // shin L
  { a: [0.2, 1.7, 0], b: [0.26, 0.92, 0.02], r: 0.16 },
  { a: [0.26, 0.92, 0.02], b: [0.3, 0.12, -0.02], r: 0.12 },
  { a: [-0.3, 0.06, 0.02], b: [-0.32, 0.06, 0.26], r: 0.07 }, // feet
  { a: [0.3, 0.06, 0.02], b: [0.32, 0.06, 0.26], r: 0.07 },
];
const HEIGHT = 4.2;

interface Part {
  start: THREE.Vector3;
  end: THREE.Vector3;
  q0: THREE.Quaternion;
  q1: THREE.Quaternion;
  delay: number;
  arc: number;
  scale: number;
}

/** Points on the figure's surface, area-weighted, with outward normals. */
function sampleBody(n: number, r: () => number) {
  const areas = BODY.map((c) => {
    const len = new THREE.Vector3(...c.b).distanceTo(new THREE.Vector3(...c.a));
    return 2 * Math.PI * c.r * len + 4 * Math.PI * c.r * c.r;
  });
  const total = areas.reduce((s, a) => s + a, 0);
  const out: { p: THREE.Vector3; n: THREE.Vector3 }[] = [];
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const d = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    let x = r() * total;
    let k = 0;
    while (x > areas[k] && k < areas.length - 1) x -= areas[k++];
    const c = BODY[k];
    a.set(...c.a);
    b.set(...c.b);
    // random point on the capsule: a random direction around a random
    // point of the segment gives both the tube and the rounded ends
    const t = r();
    const axisP = a.clone().lerp(b, t);
    const u = r() * 2 - 1;
    const th = r() * Math.PI * 2;
    const s = Math.sqrt(1 - u * u);
    d.set(s * Math.cos(th), u, s * Math.sin(th));
    const len = b.distanceTo(a);
    if (len > 0.001) {
      const ax = b.clone().sub(a).normalize();
      // flatten most samples onto the tube so limbs read as limbs
      const along = d.dot(ax);
      const inner = t > 0.02 && t < 0.98;
      if (inner) d.addScaledVector(ax, -along).normalize();
    }
    out.push({ p: axisP.addScaledVector(d, c.r), n: d.clone() });
  }
  return out;
}

function buildParts(n: number, seed: string): Part[] {
  const r = rng(seed);
  const pts = sampleBody(n, r);
  const Y = new THREE.Vector3(0, 1, 0);
  return pts.map(({ p, n: nrm }) => {
    const ang = r() * Math.PI * 2;
    const rad = 2.6 + Math.pow(r(), 0.7) * 7.5;
    const start = new THREE.Vector3(Math.cos(ang) * rad, 0.03, Math.sin(ang) * rad - 1);
    const q0 = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, r() * Math.PI * 2, 0));
    const q1 = new THREE.Quaternion().setFromUnitVectors(Y, nrm);
    const h = p.y / HEIGHT;
    return {
      start,
      end: p,
      q0,
      q1,
      delay: h * 0.62 + r() * 0.16,
      arc: 0.8 + r() * 1.6,
      scale: 0.7 + r() * 0.6,
    };
  });
}

const smooth = (x: number) => (x <= 0 ? 0 : x >= 1 ? 1 : x * x * (3 - 2 * x));
const easeOut = (x: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, x)), 3);

function PartSet({ parts, geometry, material, progress }: { parts: Part[]; geometry: THREE.BufferGeometry; material: THREE.Material; progress: React.MutableRefObject<number> }) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const tmp = useMemo(() => ({ m: new THREE.Matrix4(), q: new THREE.Quaternion(), p: new THREE.Vector3(), s: new THREE.Vector3() }), []);
  const last = useRef(-1);
  useFrame((st) => {
    const mesh = ref.current;
    if (!mesh) return;
    const P = progress.current;
    const t = st.clock.elapsedTime;
    // once built, the figure breathes very slightly; otherwise skip work
    // when the scroll hasn't moved
    const built = P > 0.97;
    if (!built && Math.abs(P - last.current) < 1e-4) return;
    last.current = P;
    for (let i = 0; i < parts.length; i++) {
      const pt = parts[i];
      const lp = easeOut((P * 1.25 - pt.delay) / 0.3);
      tmp.p.lerpVectors(pt.start, pt.end, lp);
      tmp.p.y += Math.sin(Math.PI * lp) * pt.arc;
      if (built) tmp.p.addScaledVector(pt.end, Math.sin(t * 1.3 + pt.end.y * 2) * 0.004);
      tmp.q.slerpQuaternions(pt.q0, pt.q1, lp);
      tmp.s.setScalar(pt.scale);
      tmp.m.compose(tmp.p, tmp.q, tmp.s);
      mesh.setMatrixAt(i, tmp.m);
    }
    mesh.instanceMatrix.needsUpdate = true;
  });
  return <instancedMesh ref={ref} args={[geometry, material, parts.length]} frustumCulled={false} />;
}

const groundVert = /* glsl */ `
varying vec2 vXZ;
void main() {
  vec4 w = modelMatrix * vec4(position, 1.0);
  vXZ = w.xz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const groundFrag = /* glsl */ `
uniform float uP;
uniform float uT;
varying vec2 vXZ;
float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p) {
  vec2 i = floor(p); vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1, 0)), u.x), mix(hash(i + vec2(0, 1)), hash(i + vec2(1, 1)), u.x), u.y);
}
void main() {
  float r = length(vXZ + vec2(0.0, 1.0));
  float h = noise(vXZ * 0.18) * 0.6 + noise(vXZ * 0.45) * 0.25 + r * 0.06;
  float k = h * 14.0;
  float line = 1.0 - smoothstep(0.0, fwidth(k) * 1.2, abs(fract(k) - 0.5) - 0.44);
  float fade = smoothstep(16.0, 3.0, r);
  // a pool of light under the figure, growing with the build
  float pool = smoothstep(3.2, 0.0, r) * uP;
  vec3 ice = vec3(0.56, 0.70, 1.0);
  vec3 col = ice * line * (0.18 + pool * 0.6) * fade + vec3(0.9, 0.93, 1.0) * pool * 0.05;
  gl_FragColor = vec4(col, 1.0);
}`;

const beamVert = /* glsl */ `
varying float vY;
varying vec3 vN;
varying vec3 vV;
void main() {
  vY = uv.y;
  vec4 w = modelMatrix * vec4(position, 1.0);
  vN = normalize(mat3(modelMatrix) * normal);
  vV = normalize(cameraPosition - w.xyz);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const beamFrag = /* glsl */ `
uniform float uP;
varying float vY;
varying vec3 vN;
varying vec3 vV;
void main() {
  float rim = pow(1.0 - abs(dot(vN, vV)), 1.6);
  float core = 1.0 - rim;
  float a = (core * 0.55 + rim * 0.1) * smoothstep(0.0, 0.35, vY) * (0.25 + vY * 0.75);
  gl_FragColor = vec4(vec3(0.8, 0.87, 1.0) * a * 0.11 * uP, 1.0);
}`;

export function Ground({ progress }: { progress: React.MutableRefObject<number> }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: groundVert,
        fragmentShader: groundFrag,
        uniforms: { uP: { value: 0 }, uT: { value: 0 } },
      }),
    [],
  );
  useFrame((st) => {
    mat.uniforms.uP.value = smooth(progress.current * 1.2);
    mat.uniforms.uT.value = st.clock.elapsedTime;
  });
  return (
    <mesh rotation-x={-Math.PI / 2} material={mat}>
      <planeGeometry args={[40, 40, 1, 1]} />
    </mesh>
  );
}

export function Beam({ progress }: { progress: React.MutableRefObject<number> }) {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: beamVert,
        fragmentShader: beamFrag,
        uniforms: { uP: { value: 0 } },
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide,
      }),
    [],
  );
  const light = useRef<THREE.SpotLight>(null);
  useFrame(() => {
    const p = smooth(progress.current * 1.15);
    mat.uniforms.uP.value = p;
    if (light.current) light.current.intensity = 20 + p * 140;
  });
  return (
    <group>
      <mesh position={[0, 6, 0]} material={mat}>
        <cylinderGeometry args={[0.35, 2.4, 12, 48, 1, true]} />
      </mesh>
      <spotLight ref={light} position={[0, 11, 1.5]} angle={0.32} penumbra={0.8} distance={30} decay={1.4} color="#dfe7ff" />
    </group>
  );
}

/** Crane: from ground level, wide, up to face height and closer. */
export function Crane({ progress, still }: { progress: React.MutableRefObject<number>; still: boolean }) {
  const { camera, pointer } = useThree();
  const look = useMemo(() => new THREE.Vector3(), []);
  const cur = useRef(new THREE.Vector2());
  useFrame((st, dt) => {
    const p = smooth(progress.current);
    const ang = -0.75 + p * 0.95 + (still ? 0 : Math.sin(st.clock.elapsedTime * 0.2) * 0.04);
    const rad = 11.5 - p * 3.6;
    const y = 0.45 + p * 2.35;
    cur.current.x = THREE.MathUtils.damp(cur.current.x, still ? 0 : pointer.x * 0.5, 2, dt);
    cur.current.y = THREE.MathUtils.damp(cur.current.y, still ? 0 : pointer.y * 0.3, 2, dt);
    camera.position.set(Math.sin(ang) * rad + cur.current.x, y + cur.current.y, Math.cos(ang) * rad);
    look.set(0, 1.2 + p * 0.95, 0);
    camera.lookAt(look);
  });
  return null;
}

function Figure({ tier, progress }: { tier: GpuTier; progress: React.MutableRefObject<number> }) {
  const n = tier >= 3 ? 2600 : tier === 2 ? 1700 : 900;
  const sets = useMemo(() => {
    const all = buildParts(n, "piyush-parts");
    // 60% dies, 25% caps, 15% solder balls
    const dies = all.filter((_, i) => i % 20 < 12);
    const caps = all.filter((_, i) => i % 20 >= 12 && i % 20 < 17);
    const balls = all.filter((_, i) => i % 20 >= 17);
    return { dies, caps, balls };
  }, [n]);
  const kit = useMemo(
    () => ({
      die: new THREE.BoxGeometry(0.13, 0.025, 0.13),
      cap: new THREE.CylinderGeometry(0.03, 0.03, 0.11, 10).rotateZ(Math.PI / 2),
      ball: new THREE.IcosahedronGeometry(0.03, 1),
      dieM: new THREE.MeshStandardMaterial({ color: "#232733", metalness: 0.85, roughness: 0.32 }),
      capM: new THREE.MeshStandardMaterial({ color: "#8FB3FF", metalness: 0.3, roughness: 0.4, emissive: "#203a7a", emissiveIntensity: 0.6 }),
      ballM: new THREE.MeshStandardMaterial({ color: "#E3B062", metalness: 1, roughness: 0.2, emissive: "#6b4612", emissiveIntensity: 0.9 }),
    }),
    [],
  );
  return (
    <group>
      <PartSet parts={sets.dies} geometry={kit.die} material={kit.dieM} progress={progress} />
      <PartSet parts={sets.caps} geometry={kit.cap} material={kit.capM} progress={progress} />
      <PartSet parts={sets.balls} geometry={kit.ball} material={kit.ballM} progress={progress} />
    </group>
  );
}

export default function PartsScene({ tier, reducedMotion, active, progress }: { tier: GpuTier; reducedMotion: boolean; active: boolean; progress: React.MutableRefObject<number> }) {
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={tier >= 3 ? [1, 1.75] : tier === 2 ? [1, 1.4] : 1}
      gl={{ antialias: true, alpha: false, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: 38, near: 0.1, far: 80, position: [0, 0.5, 11] }}
      style={{ position: "absolute", inset: 0 }}
    >
      <AutoDpr tier={tier} />
      <color attach="background" args={["#020203"]} />
      <fog attach="fog" args={["#020203", 10, 26]} />
      <ambientLight intensity={0.18} />
      <directionalLight position={[-5, 4, 6]} intensity={0.5} color="#C9DAFE" />
      <pointLight position={[3, 1.2, 3]} intensity={6} color="#E3B062" distance={10} />
      <Crane progress={progress} still={reducedMotion} />
      <Ground progress={progress} />
      <Beam progress={progress} />
      <Figure tier={tier} progress={progress} />
      {tier >= 2 && (
        <EffectComposer multisampling={4}>
          <Bloom intensity={0.75} luminanceThreshold={0.3} luminanceSmoothing={0.3} mipmapBlur />
          <Vignette eskil={false} offset={0.2} darkness={0.9} />
        </EffectComposer>
      )}
    </Canvas>
  );
}
