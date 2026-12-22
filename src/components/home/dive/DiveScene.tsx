"use client";
/* eslint-disable react-hooks/immutability -- three.js objects are mutated per frame by design */

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { EffectComposer, Bloom, ChromaticAberration, Vignette, ToneMapping, Noise } from "@react-three/postprocessing";
import { BlendFunction, ToneMappingMode, type BloomEffect } from "postprocessing";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { AutoDpr } from "@/components/gfx/AutoDpr";
import type { GpuTier } from "@/lib/gpu";
import { LAYERS, P, Z, chipPose, layerZ, span, tunnelZ, type DiveProgress } from "./dive";
import { holeCamera, inDisk, makeHoleMaterial } from "./blackhole";
import { CAVITY_HALF, DIE_HALF, FINGER_R, SUB_HALF, makeDieTexture, makeSubstrateTexture, padPositions, rng } from "./dieTexture";
import { Tunnel } from "./Tunnel";

interface Props {
  progress: React.MutableRefObject<DiveProgress>;
  tier: GpuTier;
  reducedMotion: boolean;
  active: boolean;
}

type Prog = React.MutableRefObject<DiveProgress>;

/** Uniforms shared by every chip material. */
const U = {
  time: { value: 0 },
  chip: { value: 0 }, // 0 while inside the black hole, 1 once the chip is lit
  dissolve: { value: 0 }, // the die surface breaking away tile by tile
  near: { value: 2.4 }, // fade geometry right in front of the lens
};

export default function DiveScene({ progress, tier, reducedMotion, active }: Props) {
  const fx = tier >= 2;
  const q = tier >= 3 ? 1 : tier === 2 ? 0.78 : 0.5;
  return (
    <Canvas
      frameloop={active ? "always" : "never"}
      dpr={tier >= 3 ? [1, 1.75] : tier === 2 ? [1, 1.4] : 1}
      gl={{ antialias: !fx, alpha: false, powerPreference: "high-performance", stencil: false }}
      camera={{ fov: 56, near: 0.3, far: 420, position: [0, 0, -36] }}
      style={{ position: "absolute", inset: 0 }}
    >
      <AutoDpr tier={tier} />
      <color attach="background" args={["#020203"]} />
      <fog attach="fog" args={["#030305", 30, 120]} />
      <Env />
      <Clock reducedMotion={reducedMotion} progress={progress} />
      <BlackHole progress={progress} tier={tier} reducedMotion={reducedMotion} />
      <Rig progress={progress} reducedMotion={reducedMotion} />
      <Lights progress={progress} />
      <Tunnel progress={progress} scale={q} />
      <Chip progress={progress}>
        <DieAndPackage progress={progress} tier={tier} />
        <MetalStack scale={q} />
        <Vias perGap={Math.round(70 * q)} scale={q} />
        <Motes count={Math.round(2200 * q)} />
        <Cells progress={progress} scale={q} />
      </Chip>
      <Veil progress={progress} />
      {fx && <Post progress={progress} tier={tier} />}
    </Canvas>
  );
}

/* ── Time, environment, lights ───────────────────────────────────────────── */

function Clock({ reducedMotion, progress }: { reducedMotion: boolean; progress: Prog }) {
  useFrame((state) => {
    U.time.value = reducedMotion ? 4 : state.clock.elapsedTime;
    U.chip.value = THREE.MathUtils.smoothstep(progress.current.value, P.die - 0.004, P.die + 0.03);
  }, -2);
  return null;
}

/** Studio reflections for the metal, made locally (no HDR download). */
function Env() {
  const gl = useThree((s) => s.gl);
  const tex = useMemo(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const t = pm.fromScene(new RoomEnvironment(), 0.035).texture;
    pm.dispose();
    return t;
  }, [gl]);
  return <primitive object={tex} attach="environment" />;
}

function Lights({ progress }: { progress: Prog }) {
  const key = useRef<THREE.DirectionalLight>(null);
  const rim = useRef<THREE.DirectionalLight>(null);
  const head = useRef<THREE.PointLight>(null);
  const scene = useThree((s) => s.scene);
  useFrame(({ camera }) => {
    const c = U.chip.value;
    const p = progress.current.value;
    // Over the cells the key light drops low and warm, like a sunset over a city.
    const low = span(p, P.layersEnd, 1);
    if (key.current) {
      key.current.intensity = 1.5 * c;
      key.current.position.set(-14, 18 + 30 * low, 22 - 14 * low);
    }
    if (rim.current) rim.current.intensity = 1.3 * c;
    if (head.current) {
      head.current.intensity = 34 * c;
      head.current.position.set(camera.position.x + 1.5, camera.position.y + 1, camera.position.z - 1.5);
    }
    scene.environmentIntensity = 0.24 * c;
  });
  return (
    <>
      <directionalLight ref={key} color="#ffe1b5" intensity={0} position={[-14, 18, 22]} />
      <directionalLight ref={rim} color="#8fb3ff" intensity={0} position={[18, -10, 12]} />
      <pointLight ref={head} color="#fff3e2" intensity={0} distance={0} decay={2} />
    </>
  );
}

/* ── Camera ──────────────────────────────────────────────────────────────── */

function Rig({ progress, reducedMotion }: { progress: Prog; reducedMotion: boolean }) {
  const { camera, pointer } = useThree();
  const s = useRef({ z: -36, y: 0, pitch: 0.6, roll: 0.3, lx: 0, ly: 0, init: false });
  const fog = useThree((st) => st.scene.fog) as THREE.Fog | null;

  useFrame((state, dt) => {
    const p = progress.current.value;
    const st = s.current;
    const cam = camera as THREE.PerspectiveCamera;
    const sway0 = reducedMotion ? 0 : 1;
    const t0 = state.clock.elapsedTime;
    if (p >= P.ring - 0.002 && p < P.tunnelEnd) {
      // Falling down the tunnel inside the horizon: fast, wide lens, slow spin.
      const tt = span(p, P.ring, P.tunnelEnd);
      st.lx += (pointer.x - st.lx) * 0.05;
      st.ly += (pointer.y - st.ly) * 0.05;
      camera.position.set(
        (Math.sin(t0 * 0.7) * 0.7 + st.lx * 1.4) * sway0,
        (Math.cos(t0 * 0.5) * 0.5 + st.ly * 1.0) * sway0,
        tunnelZ(p),
      );
      // A faint high-frequency judder that grows with speed, like a camera
      // bolted to something falling too fast.
      const judder = (0.0015 + tt * tt * 0.004) * sway0;
      camera.rotation.set(
        st.ly * 0.05 * sway0 + Math.sin(t0 * 37.0) * judder,
        -st.lx * 0.06 * sway0 + Math.sin(t0 * 29.0 + 1.3) * judder,
        tt * 2.4 + t0 * 0.06 * sway0,
        "XYZ",
      );
      // The lens widens as you speed up.
      const fov = 70 + 16 * tt * tt;
      if (Math.abs(cam.fov - fov) > 0.01) {
        cam.fov = fov;
        cam.updateProjectionMatrix();
      }
      st.init = false;
      return;
    }
    if (Math.abs(cam.fov - 56) > 0.01) {
      cam.fov = 56;
      cam.updateProjectionMatrix();
    }
    const pose = chipPose(p);
    const k = st.init ? 1 - Math.exp(-dt * 5) : 1;
    st.init = true;
    st.z += (pose.z - st.z) * k;
    st.y += (pose.y - st.y) * k;
    st.pitch += (pose.pitch - st.pitch) * k;
    st.roll += (pose.roll - st.roll) * k;
    const sway = reducedMotion ? 0 : 1;
    st.lx += (pointer.x - st.lx) * k * 0.5;
    st.ly += (pointer.y - st.ly) * k * 0.5;
    const t = state.clock.elapsedTime;
    // On tall screens, frame the package a little higher, clear of the caption.
    const tall = state.size.width < state.size.height ? 1 - span(p, P.layersStart - 0.06, P.layersStart) : 0;
    const lift = tall * Math.max(0, st.z - Z.package) * 0.22;
    camera.position.set(
      (Math.sin(t * 0.29) * 0.35 + st.lx * 1.3) * sway,
      st.y - lift + (Math.cos(t * 0.21) * 0.25 + st.ly * 0.9) * sway,
      st.z,
    );
    camera.rotation.set(st.pitch + st.ly * 0.04 * sway, -st.lx * 0.05 * sway, st.roll + Math.sin(t * 0.12) * 0.025 * sway, "XYZ");

    if (fog) {
      // Clear air over the package, thicker between the layers, long view over the cells.
      const inMetal = span(p, P.layersStart - 0.04, P.layersStart + 0.02) * (1 - span(p, P.layersEnd - 0.02, P.layersEnd + 0.06));
      const over = span(p, P.layersEnd, 1);
      fog.near = THREE.MathUtils.lerp(30, 9, inMetal) + over * 6;
      fog.far = THREE.MathUtils.lerp(120, 62, inMetal) + over * 45;
    }
  });
  return null;
}

/* ── The black hole: traced into a float target, drawn behind everything ── */

const bgVert = /* glsl */ `
varying vec2 vUv;
void main() { vUv = uv; gl_Position = vec4(position.xy, 0.9999, 1.0); }`;
const bgFrag = /* glsl */ `
uniform sampler2D uTex;
uniform float uFade;
uniform float uHaze;
uniform float uTime;
varying vec2 vUv;
float h1(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(h1(i), h1(i + vec2(1, 0)), f.x), mix(h1(i + vec2(0, 1)), h1(i + vec2(1, 1)), f.x), f.y);
}
void main() {
  vec3 c = texture2D(uTex, vUv).rgb;
  // Passing through the disk: glowing gas drifting across the view. It
  // orbits the hole, so it moves sideways in long soft wisps, never as rays.
  if (uHaze > 0.002) {
    vec2 q = vUv - 0.5;
    vec2 g = vec2(q.x * 1.6 + uTime * 0.22, q.y * 9.0);
    float w = n2(g) * 0.55 + n2(g * vec2(2.1, 2.7) + 3.1) * 0.3 + n2(g * vec2(4.3, 5.9) + 7.7) * 0.15;
    float band = exp(-q.y * q.y * 7.0);
    float wisp = smoothstep(0.45, 0.95, w) * band;
    c = c * (1.0 - 0.25 * uHaze * band) + vec3(1.0, 0.6, 0.3) * wisp * 0.32 * uHaze;
  }
  c *= uFade;
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`;

function BlackHole({ progress, tier, reducedMotion }: { progress: Prog; tier: GpuTier; reducedMotion: boolean }) {
  const { gl, size } = useThree();
  const pointer = useThree((s) => s.pointer);
  const quad = useRef<THREE.Mesh>(null);
  const look = useRef({ x: 0, y: 0 });
  const r = useMemo(() => {
    const mat = makeHoleMaterial();
    const scene = new THREE.Scene();
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), mat);
    mesh.frustumCulled = false;
    scene.add(mesh);
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    const rt = new THREE.WebGLRenderTarget(64, 64, { type: THREE.HalfFloatType, depthBuffer: false });
    const bg = new THREE.ShaderMaterial({
      vertexShader: bgVert,
      fragmentShader: bgFrag,
      uniforms: { uTex: { value: rt.texture }, uFade: { value: 1 }, uHaze: { value: 0 }, uTime: { value: 0 } },
      depthTest: false,
      depthWrite: false,
    });
    return { mat, scene, cam, rt, bg, pose: { pos: new THREE.Vector3(), rot: new THREE.Matrix3() } };
  }, []);

  React.useEffect(() => () => r.rt.dispose(), [r]);

  useFrame((state) => {
    const p = progress.current.value;
    const on = p < P.ring + 0.006;
    if (quad.current) quad.current.visible = on;
    if (!on) return;
    const scale = tier >= 3 ? 0.75 : tier === 2 ? 0.55 : 0.44;
    const dpr = Math.min(gl.getPixelRatio(), 1.5);
    const w = Math.max(96, Math.round(size.width * dpr * scale));
    const h = Math.max(96, Math.round(size.height * dpr * scale));
    if (r.rt.width !== w || r.rt.height !== h) r.rt.setSize(w, h);
    look.current.x += (pointer.x - look.current.x) * 0.05;
    look.current.y += (pointer.y - look.current.y) * 0.05;
    const time = reducedMotion ? 6 : state.clock.elapsedTime;
    const focal = holeCamera(p, time, reducedMotion ? 0 : look.current.x, reducedMotion ? 0 : look.current.y, r.pose);
    const u = r.mat.uniforms;
    u.uRes.value.set(w, h);
    u.uTime.value = time;
    u.uCamPos.value.copy(r.pose.pos);
    u.uCamRot.value.copy(r.pose.rot);
    u.uFocal.value = focal;
    u.uPix.value = 1 / (h * focal);
    u.uSteps.value = tier >= 3 ? 260 : tier === 2 ? 180 : 120;
    // Inside the disk gas the corona glows around you.
    const gas = inDisk(p);
    u.uCorona.value = 1 + gas * 3;
    r.bg.uniforms.uHaze.value = gas;
    r.bg.uniforms.uTime.value = time;
    // On narrow screens keep the hole a little higher, clear of the words.
    u.uShift.value.set(0, size.width < size.height ? 0.06 : 0);
    // Darken as the horizon closes over you.
    r.bg.uniforms.uFade.value = 1 - THREE.MathUtils.smoothstep(p, P.ring - 0.012, P.ring + 0.002);
    const prev = gl.getRenderTarget();
    gl.setRenderTarget(r.rt);
    gl.render(r.scene, r.cam);
    gl.setRenderTarget(prev);
  }, -1);

  return (
    <mesh ref={quad} renderOrder={-100} frustumCulled={false} material={r.bg}>
      <planeGeometry args={[2, 2]} />
    </mesh>
  );
}

/* ── Chip group: hidden until the horizon is crossed ─────────────────────── */

function Chip({ progress, children }: { progress: Prog; children: React.ReactNode }) {
  const g = useRef<THREE.Group>(null);
  useFrame(() => {
    if (g.current) g.current.visible = progress.current.value > P.die - 0.006;
  });
  return <group ref={g}>{children}</group>;
}

/* ── Material patch: signals, switching, near fade, die break-up ─────────── */

type Kind = "wire" | "via" | "gate" | "cellbase" | "rail" | "die";

const COMMON = /* glsl */ `
uniform float uTime;
uniform float uChip;
uniform float uNear;
uniform float uPulse;
uniform float uDissolve;
uniform vec3 uPulseColor;
varying float vAlong;
varying float vSeed;
varying float vLen;
varying float vViewZ;
varying vec2 vWorldXY;
varying float vFlip;
float hsh(float n) { return fract(sin(n) * 43758.5453123); }
`;

const DIE_TILE = /* glsl */ `
vec2 tile = floor(vMapUv * 30.0);
float th = hsh(dot(tile, vec2(12.9898, 78.233)));
float tk = th * 0.5 + length(tile / 30.0 - 0.5) * 0.7;
`;

const EMIT: Record<Kind, string> = {
  wire: /* glsl */ `{
    float carries = step(1.0 - uPulse, fract(vSeed * 13.17));
    float speed = (7.0 + 12.0 * fract(vSeed * 3.71)) / max(vLen, 1.0);
    float head = fract(uTime * speed * 0.12 + vSeed);
    float d = head - vAlong;
    float tail = d > 0.0 ? exp(-d * 7.0) : exp(d * 90.0);
    totalEmissiveRadiance += uPulseColor * carries * tail * 5.0 * uChip;
  }`,
  via: /* glsl */ `{
    float carries = step(0.55, fract(vSeed * 9.31));
    float head = fract(uTime * (0.25 + 0.4 * fract(vSeed * 5.1)) + vSeed);
    float d = abs(head - vAlong);
    totalEmissiveRadiance += uPulseColor * carries * exp(-d * 18.0) * 4.0 * uChip;
  }`,
  gate: /* glsl */ `{
    float dist = length(vWorldXY - vec2(0.0, -24.0));
    float front = mod(uTime * 16.0, 190.0);
    float wave = exp(-pow((dist - front) * 0.22, 2.0));
    float flip = vFlip;
    vec3 col = fract(vSeed * 7.7) > 0.55 ? vec3(1.0, 0.76, 0.40) : vec3(0.56, 0.72, 1.0);
    totalEmissiveRadiance += col * (wave * 2.4 + flip * 1.7) * uChip;
  }`,
  cellbase: /* glsl */ `{
    float dist = length(vWorldXY - vec2(0.0, -24.0));
    float front = mod(uTime * 16.0, 190.0);
    float wave = exp(-pow((dist - front) * 0.12, 2.0));
    totalEmissiveRadiance += vec3(0.35, 0.45, 0.7) * wave * 0.35 * uChip;
  }`,
  rail: /* glsl */ `{
    float head = fract(uTime * 0.05 + vSeed);
    float tail = exp(-fract(head - vAlong + 1.0) * 14.0) + exp(-fract(head + 0.5 - vAlong + 1.0) * 14.0);
    totalEmissiveRadiance += uPulseColor * tail * 2.6 * uChip;
  }`,
  die: /* glsl */ `{
    ${DIE_TILE}
    float edge = 1.0 - smoothstep(0.0, 0.08, tk - (uDissolve * 1.25 - 0.02));
    totalEmissiveRadiance += vec3(1.0, 0.7, 0.34) * edge * 6.0 * step(0.002, uDissolve);
  }`,
};

function patch<T extends THREE.MeshStandardMaterial>(mat: T, kind: Kind, pulse = "#ffffff", rate = 0.25): T {
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = U.time;
    sh.uniforms.uChip = U.chip;
    sh.uniforms.uNear = U.near;
    sh.uniforms.uDissolve = U.dissolve;
    sh.uniforms.uPulse = { value: rate };
    sh.uniforms.uPulseColor = { value: new THREE.Color(pulse) };
    const inst = kind !== "die";
    sh.vertexShader = sh.vertexShader
      .replace(
        "#include <common>",
        `#include <common>
${inst ? "attribute float aSeed;\nattribute float aLen;" : ""}
uniform float uTime;
varying float vAlong; varying float vSeed; varying float vLen; varying float vViewZ; varying vec2 vWorldXY; varying float vFlip;`,
      )
      .replace(
        "#include <begin_vertex>",
        `#include <begin_vertex>
vAlong = position.x + 0.5;
${inst ? "vFlip = step(0.86, fract(sin(aSeed * 91.7 + floor(uTime * (1.2 + aSeed * 2.6))) * 43758.5453));" : "vFlip = 0.0;"}
${inst ? "vSeed = aSeed; vLen = aLen; vWorldXY = (modelMatrix * instanceMatrix * vec4(position, 1.0)).xy;" : "vSeed = 0.0; vLen = 1.0; vWorldXY = (modelMatrix * vec4(position, 1.0)).xy;"}`,
      )
      .replace("#include <project_vertex>", "#include <project_vertex>\nvViewZ = -mvPosition.z;");
    const cut =
      kind === "die"
        ? `{ ${DIE_TILE} if (tk < uDissolve * 1.25 - 0.02) discard; }`
        : `if (vViewZ < uNear) { float n = hsh(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))); if (n > smoothstep(uNear * 0.35, uNear, vViewZ)) discard; }`;
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>\n${COMMON}`)
      .replace("#include <clipping_planes_fragment>", `#include <clipping_planes_fragment>\n${cut}`)
      .replace("#include <emissivemap_fragment>", `#include <emissivemap_fragment>\n${EMIT[kind]}`);
  };
  mat.customProgramCacheKey = () => `dive-${kind}`;
  return mat;
}

/** Instanced unit geometry with a per-instance seed and length. */
function Instances({
  geometry,
  material,
  mats,
  seeds,
  lens,
  position,
}: {
  geometry: THREE.BufferGeometry;
  material: THREE.Material;
  mats: THREE.Matrix4[];
  seeds: Float32Array;
  lens: Float32Array;
  position?: [number, number, number];
}) {
  const ref = useRef<THREE.InstancedMesh>(null);
  const geo = useMemo(() => {
    const g = geometry.clone();
    g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(seeds, 1));
    g.setAttribute("aLen", new THREE.InstancedBufferAttribute(lens, 1));
    return g;
  }, [geometry, seeds, lens]);
  React.useLayoutEffect(() => {
    const mesh = ref.current;
    if (!mesh) return;
    mats.forEach((m, k) => mesh.setMatrixAt(k, m));
    mesh.instanceMatrix.needsUpdate = true;
    mesh.computeBoundingSphere();
  }, [mats]);
  React.useEffect(() => () => geo.dispose(), [geo]);
  return <instancedMesh ref={ref} args={[geo, material, mats.length]} position={position} frustumCulled={false} />;
}

const unitBox = new THREE.BoxGeometry(1, 1, 1);

/* ── The package and the die ─────────────────────────────────────────────── */

type Part = { p: [number, number, number]; s: [number, number, number] };

function DieAndPackage({ progress, tier }: { progress: Prog; tier: GpuTier }) {
  const group = useRef<THREE.Group>(null);
  const fingersRef = useRef<THREE.InstancedMesh>(null);
  const tex = useMemo(() => makeDieTexture(tier >= 2 ? 2048 : 1024), [tier]);
  const mats = useMemo(
    () => ({
      die: patch(
        new THREE.MeshPhysicalMaterial({
          map: tex,
          metalness: 0.35,
          roughness: 0.28,
          clearcoat: 0.8,
          clearcoatRoughness: 0.12,
          envMapIntensity: 1.25,
        }),
        "die",
      ),
      substrate: new THREE.MeshPhysicalMaterial({
        map: makeSubstrateTexture(tier >= 2 ? 2048 : 1024),
        transparent: true,
        depthWrite: false,
        roughness: 0.38,
        metalness: 0.35,
        clearcoat: 1,
        clearcoatRoughness: 0.08,
        envMapIntensity: 1.2,
      }),
      wall: new THREE.MeshStandardMaterial({ color: "#0b0c10", metalness: 0.4, roughness: 0.5, side: THREE.DoubleSide }),
      gold: new THREE.MeshStandardMaterial({ color: "#e3b062", metalness: 1, roughness: 0.24, envMapIntensity: 1.3 }),
      edge: new THREE.MeshStandardMaterial({ color: "#20232a", metalness: 0.6, roughness: 0.4, side: THREE.DoubleSide }),
    }),
    [tex, tier],
  );

  const built = useMemo(() => {
    // Package: a glass-black substrate that fades into the dark, an open
    // cavity for the die, and a gold seal ring around the cavity.
    const IN = CAVITY_HALF;
    const top = 0.55;
    const rw = 0.16;
    const R = IN + 0.05;
    const ring: Part[] = [
      { p: [0, R, top + 0.03], s: [2 * R + rw, rw, 0.06] },
      { p: [0, -R, top + 0.03], s: [2 * R + rw, rw, 0.06] },
      { p: [R, 0, top + 0.03], s: [rw, 2 * R, 0.06] },
      { p: [-R, 0, top + 0.03], s: [rw, 2 * R, 0.06] },
    ];

    // Bond fingers on the shelf, one per pad, fanned out; a gold wire to each.
    const fingers: THREE.Matrix4[] = [];
    const wires: THREE.BufferGeometry[] = [];
    const m = new THREE.Matrix4();
    const fz = top + 0.04;
    const fR = FINGER_R;
    for (const [x, y] of padPositions()) {
      const topBottom = Math.abs(y) >= Math.abs(x);
      const fx = topBottom ? x * 1.32 : Math.sign(x) * fR;
      const fy = topBottom ? Math.sign(y) * fR : y * 1.32;
      const dx = fx - x;
      const dy = fy - y;
      const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.atan2(-dx, dy));
      m.compose(new THREE.Vector3(fx, fy, fz), q, new THREE.Vector3(0.2, 1.2, 0.05));
      fingers.push(m.clone());
      const a = new THREE.Vector3(x, y, 0.22);
      const len = Math.hypot(dx, dy);
      const end = new THREE.Vector3(fx - (dx / len) * 0.45, fy - (dy / len) * 0.45, fz + 0.03);
      const c1 = new THREE.Vector3(x + dx * 0.12, y + dy * 0.12, 1.55);
      const c2 = new THREE.Vector3(end.x - dx * 0.18, end.y - dy * 0.18, 1.2);
      wires.push(new THREE.TubeGeometry(new THREE.CubicBezierCurve3(a, c1, c2, end), 20, 0.028, 5, false));
    }
    const wireGeo = mergeGeometries(wires);
    wires.forEach((w) => w.dispose());
    return { ring, fingers, wireGeo, top };
  }, []);

  React.useLayoutEffect(() => {
    const mesh = fingersRef.current;
    if (!mesh) return;
    built.fingers.forEach((mm, k) => mesh.setMatrixAt(k, mm));
    mesh.instanceMatrix.needsUpdate = true;
  }, [built]);

  useFrame(() => {
    const p = progress.current.value;
    const z = chipPose(p).z;
    // The surface breaks away in tiles as the camera reaches it.
    U.dissolve.value = THREE.MathUtils.clamp((-52.5 - z) / 8.5, 0, 1);
    if (group.current) group.current.visible = p < P.layersStart + 0.01 && z > Z.package - 1.2;
  });

  return (
    <group ref={group} position={[0, 0, Z.package]}>
      <mesh position={[0, 0, 0.2]} material={mats.die}>
        <planeGeometry args={[DIE_HALF * 2, DIE_HALF * 2]} />
      </mesh>
      {[0, 1, 2, 3].map((s) => (
        <mesh
          key={s}
          material={mats.edge}
          position={[s === 1 ? DIE_HALF : s === 3 ? -DIE_HALF : 0, s === 0 ? DIE_HALF : s === 2 ? -DIE_HALF : 0, -0.05]}
          rotation={[s % 2 === 0 ? Math.PI / 2 : 0, s % 2 === 1 ? Math.PI / 2 : 0, 0]}
        >
          <planeGeometry args={[DIE_HALF * 2, 0.5]} />
        </mesh>
      ))}
      <mesh position={[0, 0, built.top]} material={mats.substrate} renderOrder={2}>
        <planeGeometry args={[SUB_HALF * 2, SUB_HALF * 2]} />
      </mesh>
      {[0, 1, 2, 3].map((s) => (
        <mesh
          key={`w${s}`}
          material={mats.wall}
          position={[s === 1 ? CAVITY_HALF : s === 3 ? -CAVITY_HALF : 0, s === 0 ? CAVITY_HALF : s === 2 ? -CAVITY_HALF : 0, (built.top - 0.6) / 2]}
          rotation={[s % 2 === 0 ? Math.PI / 2 : 0, s % 2 === 1 ? Math.PI / 2 : 0, 0]}
        >
          <planeGeometry args={[CAVITY_HALF * 2, built.top + 0.6]} />
        </mesh>
      ))}
      {built.ring.map((b, i) => (
        <mesh key={`r${i}`} position={b.p} scale={b.s} geometry={unitBox} material={mats.gold} />
      ))}
      <instancedMesh ref={fingersRef} args={[unitBox, mats.gold, built.fingers.length]} />
      {/* Black ground around the package, so the metal below only shows through the die */}
      {[0, 1, 2, 3].map((s) => (
        <mesh
          key={`o${s}`}
          position={[s === 1 ? 105 + DIE_HALF : s === 3 ? -105 - DIE_HALF : 0, s === 0 ? 105 + DIE_HALF : s === 2 ? -105 - DIE_HALF : 0, -0.6]}
        >
          <planeGeometry args={s % 2 === 0 ? [420, 210] : [210, DIE_HALF * 2]} />
          <meshBasicMaterial color="#020203" />
        </mesh>
      ))}
      <mesh geometry={built.wireGeo} material={mats.gold} />
    </group>
  );
}

/* ── Metal: one instanced mesh per layer, lit, with travelling signals ───── */

const HALF = 46;

interface Seg {
  across: number;
  a: number;
  b: number;
}

function buildLayer(i: number, scale: number) {
  const L = LAYERS[i];
  const r = rng(101 + i * 17);
  const tracks = Math.max(8, Math.round(L.tracks * (0.55 + 0.45 * scale)));
  const mats: THREE.Matrix4[] = [];
  const seeds: number[] = [];
  const lens: number[] = [];
  const byTrack: Seg[][] = [];
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  if (!L.horizontal) q.setFromAxisAngle(new THREE.Vector3(0, 0, 1), Math.PI / 2);
  const pitch = (HALF * 2) / tracks;
  for (let t = 0; t < tracks; t++) {
    const across = -HALF + pitch * (t + 0.5);
    const list: Seg[] = [];
    let x = -HALF + r() * 6;
    while (x < HALF) {
      const len = 5 + r() * 32;
      const end = Math.min(HALF, x + len);
      const seg = end - x;
      if (seg > 2 && r() > 0.1) {
        const mid = (x + end) / 2;
        const pos = L.horizontal ? new THREE.Vector3(mid, across, 0) : new THREE.Vector3(across, mid, 0);
        m.compose(pos, q, new THREE.Vector3(seg, L.width, L.height));
        mats.push(m.clone());
        seeds.push(r());
        lens.push(seg);
        list.push({ across, a: x, b: end });
      }
      x = end + 0.5 + r() * 4;
    }
    byTrack.push(list);
  }
  return { mats, seeds: new Float32Array(seeds), lens: new Float32Array(lens), byTrack, pitch };
}

const LAYER_DATA = new Map<string, ReturnType<typeof buildLayer>>();
function layerData(i: number, scale: number) {
  const key = `${i}:${scale}`;
  let d = LAYER_DATA.get(key);
  if (!d) {
    d = buildLayer(i, scale);
    LAYER_DATA.set(key, d);
  }
  return d;
}

function WireLayer({ index, scale }: { index: number; scale: number }) {
  const L = LAYERS[index];
  const data = useMemo(() => layerData(index, scale), [index, scale]);
  const material = useMemo(
    () =>
      patch(
        new THREE.MeshStandardMaterial({ color: L.color, metalness: 1, roughness: 0.2 + index * 0.012, envMapIntensity: 1.15 }),
        "wire",
        L.pulse,
        0.2 + index * 0.025,
      ),
    [L.color, L.pulse, index],
  );
  return (
    <Instances geometry={unitBox} material={material} mats={data.mats} seeds={data.seeds} lens={data.lens} position={[0, 0, layerZ(index)]} />
  );
}

function MetalStack({ scale }: { scale: number }) {
  return (
    <>
      {LAYERS.map((_, i) => (
        <WireLayer key={i} index={i} scale={scale} />
      ))}
    </>
  );
}

/* ── Vias: tungsten posts where a wire crosses the one below it ─────────── */

const viaGeo = (() => {
  const g = new THREE.CylinderGeometry(1, 1, 1, 12, 1, false);
  g.rotateZ(Math.PI / 2); // axis along local X, like the wire boxes
  return g;
})();

function Vias({ perGap, scale = 1 }: { perGap: number; scale?: number }) {
  const material = useMemo(
    () => patch(new THREE.MeshStandardMaterial({ color: "#c9ccd3", metalness: 1, roughness: 0.3, envMapIntensity: 1.1 }), "via", "#cfe0ff"),
    [],
  );
  const data = useMemo(() => {
    const r = rng(55);
    const mats: THREE.Matrix4[] = [];
    const seeds: number[] = [];
    const lens: number[] = [];
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2);
    for (let i = 0; i < LAYERS.length - 1; i++) {
      const up = layerData(i, scale);
      const dn = layerData(i + 1, scale);
      const upSegs = up.byTrack.flat();
      let placed = 0;
      for (let tries = 0; tries < perGap * 8 && placed < perGap; tries++) {
        const s = upSegs[Math.floor(r() * upSegs.length)];
        const along = s.a + 0.5 + r() * (s.b - s.a - 1);
        const j = Math.round((along + HALF) / dn.pitch - 0.5);
        if (j < 0 || j >= dn.byTrack.length) continue;
        const dAcross = -HALF + dn.pitch * (j + 0.5);
        if (dAcross < s.a + 0.2 || dAcross > s.b - 0.2) continue;
        if (!dn.byTrack[j].some((d) => d.a + 0.3 < s.across && d.b - 0.3 > s.across)) continue;
        const horiz = LAYERS[i].horizontal;
        const x = horiz ? dAcross : s.across;
        const y = horiz ? s.across : dAcross;
        const rad = Math.min(LAYERS[i].width, LAYERS[i + 1].width) * 0.36;
        const z = (layerZ(i) + layerZ(i + 1)) / 2;
        m.compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(Z.layerGap, rad, rad));
        mats.push(m.clone());
        seeds.push(r());
        lens.push(Z.layerGap);
        placed++;
      }
    }
    return { mats, seeds: new Float32Array(seeds), lens: new Float32Array(lens) };
  }, [perGap, scale]);
  return <Instances geometry={viaGeo} material={material} mats={data.mats} seeds={data.seeds} lens={data.lens} />;
}

/* ── Dust in the dielectric: soft motes that give the fall its depth ─────── */

const moteVert = /* glsl */ `
attribute float aSeed;
uniform float uTime;
uniform float uPx;
varying float vA;
varying float vWarm;
void main() {
  vec3 p = position;
  p.x += sin(uTime * 0.2 + aSeed * 40.0) * 0.6;
  p.y += cos(uTime * 0.17 + aSeed * 30.0) * 0.6;
  vec4 mv = modelViewMatrix * vec4(p, 1.0);
  float d = -mv.z;
  gl_PointSize = uPx * (0.5 + aSeed) * 26.0 / max(d, 0.5);
  vA = smoothstep(1.0, 4.0, d) * (1.0 - smoothstep(26.0, 60.0, d)) * (0.5 + 0.5 * sin(uTime * (0.6 + aSeed) + aSeed * 20.0));
  vWarm = step(0.62, aSeed);
  gl_Position = projectionMatrix * mv;
}`;
const moteFrag = /* glsl */ `
uniform float uChip;
varying float vA;
varying float vWarm;
void main() {
  vec2 c = gl_PointCoord - 0.5;
  float a = exp(-dot(c, c) * 18.0);
  vec3 col = mix(vec3(0.62, 0.76, 1.0), vec3(1.0, 0.8, 0.5), vWarm);
  gl_FragColor = vec4(col * a * vA * uChip * 0.9, 1.0);
}`;

function Motes({ count }: { count: number }) {
  const gl = useThree((s) => s.gl);
  const { geo, mat } = useMemo(() => {
    const r = rng(31);
    const pos = new Float32Array(count * 3);
    const seed = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      pos[i * 3] = (r() * 2 - 1) * 34;
      pos[i * 3 + 1] = (r() * 2 - 1) * 34;
      pos[i * 3 + 2] = -50 - r() * 150;
      seed[i] = r();
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("aSeed", new THREE.BufferAttribute(seed, 1));
    const m = new THREE.ShaderMaterial({
      vertexShader: moteVert,
      fragmentShader: moteFrag,
      uniforms: { uTime: U.time, uChip: U.chip, uPx: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    return { geo: g, mat: m };
  }, [count]);
  useFrame(() => {
    mat.uniforms.uPx.value = gl.getPixelRatio();
  });
  return <points geometry={geo} material={mat} frustumCulled={false} />;
}

/* ── Standard cells: the floor of the chip ───────────────────────────────── */

type Batch = { mats: THREE.Matrix4[]; seeds: number[]; lens: number[] };

function Cells({ progress, scale }: { progress: Prog; scale: number }) {
  const group = useRef<THREE.Group>(null);
  const mats = useMemo(
    () => ({
      base: patch(new THREE.MeshStandardMaterial({ color: "#1b1e26", metalness: 0.55, roughness: 0.42, envMapIntensity: 0.9 }), "cellbase"),
      gate: patch(new THREE.MeshStandardMaterial({ color: "#6d7895", metalness: 0.8, roughness: 0.42, envMapIntensity: 0.8 }), "gate"),
      rail: patch(new THREE.MeshStandardMaterial({ color: "#e3b062", metalness: 1, roughness: 0.22, envMapIntensity: 1.3 }), "rail", "#ffcf87"),
      pin: patch(new THREE.MeshStandardMaterial({ color: "#e8bd7a", metalness: 1, roughness: 0.25, envMapIntensity: 1.2 }), "wire", "#fff0d6", 0.35),
    }),
    [],
  );
  const data = useMemo(() => {
    const r = rng(909);
    const rowH = 1.7;
    const pitch = 0.34;
    const yMin = -44;
    const yMax = -44 + Math.round(150 * scale);
    const W = 50;
    const out: Record<"base" | "gate" | "rail" | "pin", Batch> = {
      base: { mats: [], seeds: [], lens: [] },
      gate: { mats: [], seeds: [], lens: [] },
      rail: { mats: [], seeds: [], lens: [] },
      pin: { mats: [], seeds: [], lens: [] },
    };
    const m = new THREE.Matrix4();
    const q = new THREE.Quaternion();
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
    const push = (k: keyof typeof out, pos: THREE.Vector3, s: THREE.Vector3, seed: number, len: number) => {
      m.compose(pos, q, s);
      out[k].mats.push(m.clone());
      out[k].seeds.push(seed);
      out[k].lens.push(len);
    };
    for (let y = yMin; y < yMax; y += rowH) {
      push("rail", v(0, y - rowH / 2, 0.1), v(W * 2, 0.2, 0.2), r(), W * 2);
      let x = -W;
      // Far rows get coarser cells, so the horizon stays cheap.
      const coarse = y > 40 ? 2 : 1;
      while (x < W) {
        const n = (2 + Math.floor(r() * r() * 9)) * coarse;
        const w = n * pitch;
        const seed = r();
        if (r() > 0.05) {
          push("base", v(x + w / 2, y, 0.08), v(w - 0.07, rowH * 0.64, 0.16), seed, w);
          for (let gI = 1; gI < n; gI += coarse) push("gate", v(x + gI * pitch, y, 0.2), v(0.08, rowH * 0.82, 0.18), (seed * 17.3 + gI * 0.137) % 1, 1);
          if (r() < 0.45) push("pin", v(x + w * (0.2 + r() * 0.6), y + (r() - 0.5) * rowH * 0.36, 0.36), v(0.9 + r() * 2.4, 0.12, 0.12), r(), 2);
        }
        x += w;
      }
    }
    const f = (o: Batch) => ({ mats: o.mats, seeds: new Float32Array(o.seeds), lens: new Float32Array(o.lens) });
    return { base: f(out.base), gate: f(out.gate), rail: f(out.rail), pin: f(out.pin) };
  }, [scale]);

  useFrame(() => {
    if (group.current) group.current.visible = progress.current.value > P.layersStart + 0.3;
  });

  return (
    <group ref={group} position={[0, 0, Z.cells]}>
      <Instances geometry={unitBox} material={mats.base} {...data.base} />
      <Instances geometry={unitBox} material={mats.gate} {...data.gate} />
      <Instances geometry={unitBox} material={mats.rail} {...data.rail} />
      <Instances geometry={unitBox} material={mats.pin} {...data.pin} />
    </group>
  );
}

/* ── Veil: the white flash out of the tunnel, and the fade into the next section ── */

const veilVert = /* glsl */ `void main() { gl_Position = vec4(position.xy, 0.0, 1.0); }`;
const veilFrag = /* glsl */ `
uniform vec3 uColor;
uniform float uAlpha;
void main() { gl_FragColor = vec4(uColor, uAlpha); }`;

function Veil({ progress }: { progress: Prog }) {
  const flash = useRef<THREE.Mesh>(null);
  const fade = useRef<THREE.Mesh>(null);
  const mats = useMemo(
    () => ({
      flash: new THREE.ShaderMaterial({
        vertexShader: veilVert,
        fragmentShader: veilFrag,
        uniforms: { uColor: { value: new THREE.Color(1.6, 1.42, 1.18) }, uAlpha: { value: 0 } },
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
      fade: new THREE.ShaderMaterial({
        vertexShader: veilVert,
        fragmentShader: veilFrag,
        uniforms: { uColor: { value: new THREE.Color("#020203") }, uAlpha: { value: 0 } },
        transparent: true,
        depthTest: false,
        depthWrite: false,
      }),
    }),
    [],
  );
  useFrame(() => {
    const p = progress.current.value;
    // Up fast into white as the core fills the frame, then ease off onto the die.
    const f = p < P.tunnelEnd ? Math.pow(span(p, P.tunnelEnd - 0.022, P.tunnelEnd), 2) : 1 - span(p, P.tunnelEnd, P.tunnelEnd + 0.03);
    mats.flash.uniforms.uAlpha.value = f;
    if (flash.current) flash.current.visible = f > 0.001;
    const o = THREE.MathUtils.smoothstep(p, P.exit, 0.99);
    mats.fade.uniforms.uAlpha.value = o;
    if (fade.current) fade.current.visible = o > 0.001;
  });
  return (
    <>
      <mesh ref={flash} material={mats.flash} renderOrder={1000} frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
      </mesh>
      <mesh ref={fade} material={mats.fade} renderOrder={1001} frustumCulled={false}>
        <planeGeometry args={[2, 2]} />
      </mesh>
    </>
  );
}

/* ── Post: bloom, a colour split and flash at the horizon, film tone ─────── */

function Post({ progress, tier }: { progress: Prog; tier: GpuTier }) {
  const bloom = useRef<BloomEffect>(null);
  const offset = useMemo(() => new THREE.Vector2(0.0005, 0.0005), []);
  useFrame(() => {
    const p = progress.current.value;
    const peak = Math.exp(-Math.pow((p - P.ring) / 0.012, 2));
    // In the tunnel the colour split grows with speed, like a lens at its limit.
    const tunnel = p > P.ring && p < P.tunnelEnd ? Math.sin(span(p, P.ring, P.tunnelEnd) * Math.PI) : 0;
    const exitPeak = Math.exp(-Math.pow((p - P.tunnelEnd) / 0.01, 2));
    const s = 0.0004 + peak * 0.012 + tunnel * 0.0065 + exitPeak * 0.006;
    offset.set(s, s * 0.6);
    if (bloom.current) bloom.current.intensity = 0.95 + peak * 3 + tunnel * 0.35 + exitPeak * 2;
  });
  return (
    <EffectComposer multisampling={tier >= 3 ? 4 : 0}>
      <Bloom ref={bloom} intensity={0.95} luminanceThreshold={0.85} luminanceSmoothing={0.28} mipmapBlur radius={0.78} />
      <ChromaticAberration offset={offset} radialModulation modulationOffset={0.2} blendFunction={BlendFunction.NORMAL} />
      <ToneMapping mode={ToneMappingMode.ACES_FILMIC} />
      <Vignette eskil={false} offset={0.24} darkness={0.8} />
      <Noise premultiply blendFunction={BlendFunction.SCREEN} opacity={0.12} />
    </EffectComposer>
  );
}
