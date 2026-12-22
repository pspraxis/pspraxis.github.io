"use client";

/** What people left on the island: the lanterns, a footbridge and a cabin. */

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import * as THREE from "three";
import { rng } from "@/components/projects/stage/kit";
import { AIR_END, AIR_GLSL, withAir, type Air } from "./atmosphere";
import { BRIDGE, bridgeAt, CABIN, getWorld } from "./terrain";

type Part = { g: THREE.BufferGeometry; p?: [number, number, number]; r?: [number, number, number] };

function build(parts: Part[]) {
  const o = new THREE.Object3D();
  const gs = parts.map(({ g, p, r }) => {
    o.position.set(...(p ?? [0, 0, 0]));
    o.rotation.set(...(r ?? [0, 0, 0]));
    o.updateMatrix();
    const n = g.index ? g.toNonIndexed() : g;
    n.applyMatrix4(o.matrix);
    return n;
  });
  const m = mergeGeometries(gs)!;
  gs.forEach((g) => g.dispose());
  return m;
}
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const rod = (a: number, b: number, l: number, n = 8) => new THREE.CylinderGeometry(a, b, l, n);

function woodMaterial(air: Air, grain: string) {
  return withAir(new THREE.MeshStandardMaterial({ roughness: 0.95 }), air, {
    vertexHead: "varying vec3 vOp;",
    vertex: "vOp = position;",
    head: "varying vec3 vOp;",
    color: /* glsl */ `
      vec3 wg;
      vec4 wd = triNoise(vOp * ${grain}, abs(airN) + 0.01, wg);
      vec4 broad = triNoise(vWp * 0.4, airN, wg);
      vec3 wood = mix(vec3(0.055, 0.037, 0.025), vec3(0.22, 0.155, 0.1), wd.r * 0.75 + wd.a * 0.25);
      wood = mix(wood, vec3(0.2, 0.19, 0.18), broad.r * 0.35);
      float cap = smoothstep(0.72, 0.9, airN.y) * smoothstep(0.42, 0.58, broad.r * 0.6 + 0.24 + uCover);
      diffuseColor.rgb = mix(wood, vec3(0.8, 0.85, 0.93), cap);
      airN = normalize(airN - wg * 0.25);
    `,
  });
}

function snowMaterial(air: Air) {
  return withAir(new THREE.MeshStandardMaterial({ roughness: 0.85 }), air, {
    color: /* glsl */ `
      vec3 sg;
      vec4 sn = triNoise(vWp * 0.35, airN, sg);
      diffuseColor.rgb = vec3(0.8, 0.85, 0.93) * (0.9 + 0.14 * sn.r);
      airN = normalize(airN - sg * 0.35);
    `,
  });
}

/** Paper or glass with a flame behind it. */
function glowMaterial(air: Air, on: { value: number }, ribs: boolean) {
  return new THREE.ShaderMaterial({
    uniforms: { ...air, uOn: on, uHot: { value: 0 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv; varying vec3 vWp;
      void main() { vUv = uv; vec4 w = modelMatrix * vec4(position, 1.0); vWp = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: /* glsl */ `
      ${AIR_GLSL}
      varying vec2 vUv; varying vec3 vWp;
      uniform float uOn, uHot;
      void main() {
        float flick = 0.94 + 0.06 * sin(uTime * 9.0 + vWp.x) * sin(uTime * 5.3 + vWp.z * 2.0);
        ${
          ribs
            ? "float y = vUv.y; float body = 0.42 + 0.9 * exp(-pow((y - 0.4) / 0.3, 2.0)); float rib = 0.78 + 0.22 * smoothstep(0.0, 0.25, abs(fract(y * 9.0) - 0.5));"
            : "vec2 q = abs(fract(vUv * 2.0) - 0.5); float rib = 1.0 - 0.93 * smoothstep(0.43, 0.45, max(q.x, q.y)); float body = 0.75 + 0.35 * (1.0 - vUv.y);"
        }
        float paper = 0.86 + 0.28 * texture2D(uNoise, vUv * 1.7).r;
        vec3 c = mix(vec3(1.0, 0.47, 0.13), vec3(1.0, 0.74, 0.36), body) * body * rib * paper * flick * (0.12 + 3.4 * uOn) * (1.0 + 0.7 * uHot);
        c += vec3(0.75, 0.66, 0.52) * rib * (uAmb * 0.5 + uKey * 0.08);
        gl_FragColor = vec4(applyAir(c, vWp), 1.0);
        ${AIR_END}
      }`,
  });
}

function glowTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 128;
  const x = c.getContext("2d")!;
  const g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, "rgba(255,190,110,0.85)");
  g.addColorStop(0.18, "rgba(255,160,80,0.32)");
  g.addColorStop(0.5, "rgba(255,130,60,0.07)");
  g.addColorStop(1, "rgba(255,120,50,0)");
  x.fillStyle = g;
  x.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export const LAMP_HEIGHT = 2.75;

function Lantern({
  at,
  index,
  shared,
  hot,
  lampOn,
  lights,
}: {
  at: { x: number; y: number; z: number };
  index: number;
  shared: { post: THREE.BufferGeometry; snow: THREE.BufferGeometry; frame: THREE.BufferGeometry; paper: THREE.BufferGeometry; wood: THREE.Material; white: THREE.Material; glow: THREE.Texture };
  hot: React.MutableRefObject<number | null>;
  lampOn: { value: number };
  lights: { air: Air; real: boolean };
}) {
  const swing = useRef<THREE.Group>(null);
  const light = useRef<THREE.PointLight>(null);
  const halo = useRef<THREE.Sprite>(null);
  const heat = useRef(0);
  const paper = useMemo(() => glowMaterial(lights.air, lampOn, true), [lights.air, lampOn]);
  useEffect(() => () => paper.dispose(), [paper]);
  // turn the arm toward the middle of the island, so it reads from the front
  const turn = at.x > 0 ? 0.35 : Math.PI - 0.35;
  useFrame((st, dt) => {
    const t = lights.air.uTime.value;
    heat.current = THREE.MathUtils.damp(heat.current, hot.current === index ? 1 : 0, 6, dt);
    paper.uniforms.uHot.value = heat.current;
    if (swing.current) {
      swing.current.rotation.z = Math.sin(t * 1.1 + index * 2) * 0.05;
      swing.current.rotation.x = Math.sin(t * 0.83 + index) * 0.04;
    }
    const on = lampOn.value * (1 + heat.current * 0.5);
    if (light.current) light.current.intensity = 34 * on * (0.95 + 0.05 * Math.sin(t * 8 + index * 4));
    if (halo.current) {
      halo.current.material.opacity = Math.min(1, 0.1 + 0.9 * on);
      // never smaller than a clear point of light, even from across the valley
      halo.current.getWorldPosition(tmp);
      const d = tmp.distanceTo(st.camera.position);
      halo.current.scale.setScalar(Math.max(3.2, d * 0.085) * (1 + heat.current * 0.35));
    }
  });
  return (
    <group position={[at.x, at.y - 0.08, at.z]} rotation-y={turn}>
      <mesh geometry={shared.post} material={shared.wood} castShadow receiveShadow />
      <mesh geometry={shared.snow} material={shared.white} />
      <group ref={swing} position={[0.95, 3.42, 0]}>
        <mesh geometry={shared.frame} material={shared.wood} castShadow />
        <mesh geometry={shared.paper} material={paper} position-y={-0.67} />
        <sprite ref={halo} position-y={-0.67} renderOrder={6}>
          <spriteMaterial map={shared.glow} transparent depthWrite={false} blending={THREE.AdditiveBlending} fog={false} />
        </sprite>
        {lights.real && <pointLight ref={light} position-y={-0.67} color="#ffb066" distance={17} decay={1.75} intensity={0} />}
      </group>
    </group>
  );
}
const tmp = new THREE.Vector3();

const SMOKE_VERT = /* glsl */ `
attribute vec4 aSeed;
uniform float uTime;
varying vec2 vUv; varying vec3 vWp; varying float vA;
void main() {
  float t = fract(uTime * 0.075 + aSeed.x);
  vec3 c = (modelMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz + vec3(2.4 * t * t + sin(t * 7.0 + aSeed.y * 6.0) * 0.18, t * 5.2, 0.9 * t * t);
  vec4 mv = viewMatrix * vec4(c, 1.0);
  float a = aSeed.z * 6.28 + t;
  mv.xy += mat2(cos(a), -sin(a), sin(a), cos(a)) * position.xy * (0.4 + 2.1 * t);
  vUv = uv; vWp = c; vA = smoothstep(0.0, 0.1, t) * pow(1.0 - t, 1.6);
  gl_Position = projectionMatrix * mv;
}`;
const SMOKE_FRAG = /* glsl */ `
${AIR_GLSL}
varying vec2 vUv; varying vec3 vWp; varying float vA;
void main() {
  float r = length(vUv - 0.5) * 2.0;
  float n = texture2D(uNoise, vUv * 0.35 + vWp.y * 0.03).r;
  float a = smoothstep(1.0, 0.0, r + (n - 0.5) * 0.6) * vA * 0.38;
  gl_FragColor = vec4(applyAir(vec3(0.75, 0.78, 0.84) * (uAmb * 0.9 + uKey * 0.14), vWp), a);
  ${AIR_END}
}`;

function smokeGeometry(n: number) {
  const r = rng("smoke");
  const quad = new THREE.PlaneGeometry(1, 1);
  const g = new THREE.InstancedBufferGeometry();
  g.setAttribute("position", quad.attributes.position);
  g.setAttribute("uv", quad.attributes.uv);
  g.setIndex(quad.index);
  g.setAttribute("aSeed", new THREE.InstancedBufferAttribute(Float32Array.from({ length: n * 4 }, (_, i) => (i % 4 === 0 ? i / 4 / n : r())), 4));
  g.instanceCount = n;
  return g;
}

/* ── Cabin ──────────────────────────────────────────────────────────────── */

const W = 5.4;
const D = 4.4;
const H = 2.5;
const RIDGE = 2.1;

function cabinGeometry() {
  const logs: Part[] = [];
  const n = 9;
  const lr = H / n / 2 + 0.02;
  for (let i = 0; i < n; i++) {
    const y = lr + (i * H) / n;
    const over = i === n - 1 ? -0.3 : i % 2 ? 0.22 : 0.3;
    for (const s of [-1, 1]) {
      logs.push({ g: rod(lr, lr, W + over * 2, 8), p: [0, y, (s * D) / 2], r: [0, 0, Math.PI / 2] });
      logs.push({ g: rod(lr, lr, D + over * 2, 8), p: [(s * W) / 2, y + lr, 0], r: [Math.PI / 2, 0, 0] });
    }
  }
  // gables, closed with shortening logs
  for (let i = 0; i < 7; i++) {
    const t = (i + 0.5) / 7;
    for (const s of [-1, 1]) logs.push({ g: rod(0.16, 0.16, D * (1 - t), 8), p: [(s * W) / 2, H + t * RIDGE, 0], r: [Math.PI / 2, 0, 0] });
  }
  const slope = Math.atan2(RIDGE, D / 2);
  const len = Math.hypot(RIDGE, D / 2) + 0.75;
  for (const s of [-1, 1]) {
    logs.push({ g: box(W + 1.3, 0.1, len), p: [0, H + RIDGE - (Math.sin(slope) * len) / 2 + 0.12, (s * Math.cos(slope) * len) / 2], r: [s * slope, 0, 0] });
  }
  // porch, door frame, window frames, stacked wood
  logs.push({ g: box(W + 0.6, 0.16, 1.5), p: [0, 0.08, D / 2 + 0.75] });
  logs.push({ g: box(1.06, 2, 0.12), p: [-1.35, 1.08, D / 2 + 0.2] });
  for (const [x, w] of [
    [0.62, 0.09],
    [1.98, 0.09],
  ])
    logs.push({ g: box(w, 1.12, 0.16), p: [x, 1.45, D / 2 + 0.21] });
  for (const y of [0.92, 1.98]) logs.push({ g: box(1.45, 0.09, 0.18), p: [1.3, y, D / 2 + 0.21] });
  for (let i = 0; i < 14; i++) logs.push({ g: rod(0.1, 0.1, 0.6, 7), p: [W / 2 + 0.55, 0.12 + Math.floor(i / 5) * 0.19, -0.9 + (i % 5) * 0.21 + (Math.floor(i / 5) % 2) * 0.1], r: [0, 0, Math.PI / 2] });
  return build(logs);
}

function roofSnow() {
  const slope = Math.atan2(RIDGE, D / 2);
  const len = Math.hypot(RIDGE, D / 2) + 0.82;
  const parts: Part[] = [];
  for (const s of [-1, 1]) {
    const g = new THREE.BoxGeometry(W + 1.42, 0.3, len, 26, 2, 16);
    const p = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const z = p.getZ(i);
      if (p.getY(i) > 0) p.setY(i, 0.13 + 0.09 * Math.sin(x * 1.3 + s) + 0.05 * Math.sin(x * 3.1 + z * 2.2) - 0.07 * Math.pow(Math.abs(x) / (W / 2 + 0.71), 6));
      if (Math.abs(z) > len / 2 - 0.05 && s * z > 0) p.setZ(i, z + s * 0.09 * Math.sin(x * 2.1 + s * 2));
    }
    g.computeVertexNormals();
    parts.push({ g, p: [0, H + RIDGE - (Math.sin(slope) * len) / 2 + 0.3, (s * Math.cos(slope) * len) / 2], r: [s * slope, 0, 0] });
  }
  return build(parts);
}

/* ── Bridge ─────────────────────────────────────────────────────────────── */

function bridgeGeometry() {
  const r = rng("planks");
  const L = BRIDGE.half;
  const parts: Part[] = [];
  const rise = (x: number) => BRIDGE.rise * (1 - (x / L) * (x / L));
  const n = 34;
  for (let i = 0; i < n; i++) {
    const x = -L + ((i + 0.5) / n) * L * 2;
    const tilt = Math.atan((-2 * BRIDGE.rise * x) / (L * L));
    parts.push({ g: box((L * 2) / n - 0.035, 0.075, BRIDGE.wide * 2 + (r() - 0.5) * 0.14), p: [x, rise(x) - 0.04 + (r() - 0.5) * 0.015, (r() - 0.5) * 0.05], r: [0, (r() - 0.5) * 0.03, tilt] });
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const x = -L + ((i + 0.5) / 12) * L * 2;
      const tilt = Math.atan((-2 * BRIDGE.rise * x) / (L * L));
      const l = (L * 2) / 12 / Math.cos(tilt) + 0.05;
      parts.push({ g: rod(0.1, 0.1, l, 7), p: [x, rise(x) - 0.17, s * 0.85], r: [0, 0, Math.PI / 2 + tilt] });
      parts.push({ g: rod(0.045, 0.045, l, 7), p: [x, rise(x) + 0.95, s * (BRIDGE.wide - 0.02)], r: [0, 0, Math.PI / 2 + tilt] });
    }
    for (let i = 0; i < 6; i++) {
      const x = -L + 0.15 + (i / 5) * (L * 2 - 0.3);
      parts.push({ g: rod(0.06, 0.075, 1.75, 7), p: [x, rise(x) + 0.17, s * BRIDGE.wide], r: [(r() - 0.5) * 0.05, 0, (r() - 0.5) * 0.05] });
    }
  }
  return build(parts);
}

export function Props({
  air,
  spots,
  hot,
  lampOn,
  tier,
}: {
  air: Air;
  spots: { x: number; y: number; z: number }[];
  hot: React.MutableRefObject<number | null>;
  lampOn: { value: number };
  tier: number;
}) {
  const made = useMemo(() => {
    const paper = new THREE.CylinderGeometry(0.36, 0.3, 0.86, 6, 8, true);
    const pp = paper.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pp.count; i++) {
      // a soft belly, like stretched paper
      const y = pp.getY(i) / 0.43;
      const k = 1 + 0.16 * (1 - y * y);
      pp.setXYZ(i, pp.getX(i) * k, pp.getY(i), pp.getZ(i) * k);
    }
    const wood = woodMaterial(air, "vec3(1.6, 0.35, 1.6)");
    const plank = woodMaterial(air, "vec3(0.9, 1.2, 0.3)");
    return {
      shared: {
        post: build([
          { g: rod(0.085, 0.12, 3.75, 8), p: [0, 1.85, 0] },
          { g: rod(0.055, 0.065, 1.35, 7), p: [0.5, 3.55, 0], r: [0, 0, Math.PI / 2] },
          { g: rod(0.035, 0.035, 0.8, 6), p: [0.27, 3.27, 0], r: [0, 0, -Math.PI / 4] },
        ]),
        snow: build([
          { g: new THREE.SphereGeometry(0.13, 10, 6, 0, 6.3, 0, 1.6), p: [0, 3.7, 0] },
          { g: new THREE.SphereGeometry(0.36, 14, 7, 0, 6.3, 0, 1.45), p: [0.95, 3.2, 0] },
        ]),
        frame: build([
          { g: rod(0.012, 0.012, 0.26, 5), p: [0, -0.1, 0] },
          { g: new THREE.ConeGeometry(0.52, 0.2, 6), p: [0, -0.18, 0] },
          { g: rod(0.33, 0.33, 0.045, 6), p: [0, -1.12, 0] },
          { g: rod(0.02, 0.05, 0.16, 6), p: [0, -1.2, 0] },
        ]),
        paper,
        wood,
        white: snowMaterial(air),
        glow: glowTexture(),
      },
      plank,
      cabin: cabinGeometry(),
      roof: roofSnow(),
      stone: withAir(new THREE.MeshStandardMaterial({ roughness: 1 }), air, {
        color: "vec3 kg; vec4 kn = triNoise(vWp * 0.9, airN, kg); diffuseColor.rgb = mix(vec3(0.07), vec3(0.25, 0.235, 0.22), kn.a) ; airN = normalize(airN - kg * 0.8);",
      }),
      windows: glowMaterial(air, lampOn, false),
      bridge: bridgeGeometry(),
      smoke: new THREE.ShaderMaterial({ vertexShader: SMOKE_VERT, fragmentShader: SMOKE_FRAG, uniforms: { ...air }, transparent: true, depthWrite: false }),
      smokeGeo: smokeGeometry(18),
    };
  }, [air, lampOn]);
  useEffect(
    () => () => {
      const m = made;
      const s = m.shared;
      [s.post, s.snow, s.frame, s.paper, s.wood, s.white, s.glow, m.plank, m.cabin, m.roof, m.stone, m.windows, m.bridge, m.smoke, m.smokeGeo].forEach((x) => x.dispose());
    },
    [made],
  );
  const hearth = useRef<THREE.PointLight>(null);
  const lights = useMemo(() => ({ air, real: true }), [air]);
  useFrame(() => {
    if (hearth.current) hearth.current.intensity = 26 * lampOn.value;
  });
  const cabinY = getWorld().height(CABIN.x, CABIN.z) - 0.05;
  return (
    <>
      {spots.map((s, i) => (
        <Lantern key={i} at={s} index={i} shared={made.shared} hot={hot} lampOn={lampOn} lights={lights} />
      ))}
      <group position={[CABIN.x, cabinY, CABIN.z]} rotation-y={CABIN.turn}>
        <mesh geometry={made.cabin} material={made.plank} castShadow receiveShadow />
        <mesh geometry={made.roof} material={made.shared.white} castShadow receiveShadow />
        <mesh position={[1.3, 1.45, D / 2 + 0.19]} material={made.windows}>
          <planeGeometry args={[1.3, 1]} />
        </mesh>
        <mesh position={[W / 2 + 0.17, 1.5, 0]} rotation-y={Math.PI / 2} material={made.windows}>
          <planeGeometry args={[1.1, 0.9]} />
        </mesh>
        <mesh position={[-1.5, H + RIDGE + 0.2, -0.7]} material={made.stone} castShadow>
          <boxGeometry args={[0.7, 1.9, 0.7]} />
        </mesh>
        <mesh position={[-1.5, H + RIDGE + 1.2, -0.7]} geometry={made.smokeGeo} material={made.smoke} renderOrder={5} frustumCulled={false} />
        {tier >= 2 && <pointLight ref={hearth} position={[1, 1.5, D / 2 + 1.6]} color="#ff9d4d" distance={14} decay={1.7} intensity={0} />}
      </group>
      <mesh
        geometry={made.bridge}
        material={made.plank}
        position={[BRIDGE.x, BRIDGE.y, BRIDGE.z]}
        rotation-y={-Math.atan2(BRIDGE.az, BRIDGE.ax)}
        castShadow
        receiveShadow
      />
    </>
  );
}

export { bridgeAt };
