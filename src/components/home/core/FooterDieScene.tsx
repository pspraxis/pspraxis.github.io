"use client";
/* eslint-disable react-hooks/immutability -- three.js objects are mutated every frame by design */

import React, { useMemo, useRef } from "react";
import { Canvas, useFrame, useThree } from "@react-three/fiber";
import { Environment, Lightformer, RoundedBox } from "@react-three/drei";
import * as THREE from "three";
import { BASE_TUNE, type CoreState } from "./core";

/**
 * The footer's die: the original black glossy chip with its glowing die shot
 * (kept as it was when the home core got its new package). It turns slowly on
 * its own; a visitor can grab it and spin it any way, and once let go it
 * coasts, then eases back into its slow turn.
 */

const DIE = 3.0;
const THICK = 0.34;

const topVert = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

// Die shot: Manhattan routing, a few memory macros, a dense core of cells and
// a seal ring. Powering on lights it from the centre outwards, then a clock
// pulse keeps rippling across it and data dashes run along the tracks.
const topFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uPower;
  uniform float uTime;
  float hash(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }

  float track(float coord, float along, float rows, float seed, float width, out float rowId) {
    float g = coord * rows;
    rowId = floor(g);
    float f = fract(g);
    float seg = floor(along * (4.0 + floor(hash(vec2(rowId, seed)) * 6.0)) + hash(vec2(seed, rowId)) * 7.0);
    float on = step(0.42, hash(vec2(seg, rowId + seed)));
    return on * smoothstep(width, 0.0, abs(f - 0.5));
  }

  void main() {
    vec2 uv = vUv;
    vec2 c = uv - 0.5;
    float r = length(c) * 2.0;

    // seal ring and pad keep-out
    float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
    float seal = smoothstep(0.004, 0.0, abs(edge - 0.018));
    float inside = step(0.05, edge);

    float rowH, rowV;
    float h = track(uv.y, uv.x, 54.0, 1.7, 0.16, rowH) * inside;
    float v = track(uv.x, uv.y, 54.0, 9.3, 0.12, rowV) * inside;
    float fine = track(uv.y, uv.x, 160.0, 4.2, 0.22, rowH) * inside * 0.45;

    // memory macros: striped blocks on a coarse grid
    vec2 mg = uv * 5.0;
    vec2 mid = floor(mg);
    vec2 mf = fract(mg);
    float isMacro = step(0.72, hash(mid + 3.0)) * inside;
    float inBlock = step(0.12, mf.x) * step(mf.x, 0.88) * step(0.12, mf.y) * step(mf.y, 0.88);
    float stripes = 0.5 + 0.5 * sin(uv.y * 900.0);
    float macro = isMacro * inBlock;

    // the core: dense standard cells in the middle
    float core = step(abs(c.x), 0.17) * step(abs(c.y), 0.17);
    vec2 cg = uv * 120.0;
    float cell = step(0.35, hash(floor(cg))) * step(0.1, fract(cg.x)) * step(0.15, fract(cg.y));

    float wires = max(max(h, v), fine);
    wires *= 1.0 - macro;
    wires *= 1.0 - core;

    // off: faint etched look
    vec3 col = vec3(0.012, 0.013, 0.016);
    col += vec3(0.05, 0.055, 0.065) * wires;
    col += vec3(0.03) * macro * stripes;
    col += vec3(0.04) * core * cell;
    col += vec3(0.16, 0.13, 0.08) * seal;

    // on: light front spreads from the centre
    float front = uPower * 1.65;
    float lit = smoothstep(front, front - 0.25, r) * step(0.001, uPower);
    float rim = smoothstep(0.06, 0.0, abs(r - front)) * (1.0 - step(0.999, uPower));
    float pulse = exp(-pow((r - fract(uTime * 0.42) * 1.7) * 9.0, 2.0)) * uPower;
    float dashH = step(0.86, fract(uv.x * 7.0 - uTime * (0.6 + hash(vec2(rowH, 2.0))) + hash(vec2(rowH, 5.0)) * 9.0));
    float dashV = step(0.9, fract(uv.y * 6.0 + uTime * (0.5 + hash(vec2(rowV, 8.0))) + hash(vec2(rowV, 1.0)) * 9.0));

    vec3 ice = vec3(0.56, 0.70, 1.0);
    vec3 gold = vec3(0.89, 0.69, 0.38);
    vec3 wireCol = mix(ice, gold, step(0.8, hash(vec2(rowH, rowV))));
    vec3 glow = vec3(0.0);
    glow += wireCol * wires * (0.32 + 0.9 * pulse);
    glow += ice * (h * dashH + v * dashV) * 1.3;
    glow += ice * macro * stripes * (0.1 + 0.3 * pulse);
    glow += mix(ice, vec3(1.0), 0.5) * core * cell * (0.22 + 0.6 * pulse + 0.4 * step(0.93, hash(floor(cg) + floor(uTime * 6.0))));
    glow += gold * seal * 0.9;
    col += glow * lit;
    col += ice * rim * inside * 1.4;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function Die({ state, reducedMotion }: { state: React.MutableRefObject<CoreState>; reducedMotion: boolean }) {
  const group = useRef<THREE.Group>(null);
  const halo = useRef<THREE.Mesh>(null);
  const padMat = useRef<THREE.MeshStandardMaterial>(null);
  const { size } = useThree();

  const top = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: topVert,
        fragmentShader: topFrag,
        uniforms: { uPower: { value: 0 }, uTime: { value: 0 } },
      }),
    [],
  );

  // Bond pads round the top face.
  const pads = useMemo(() => {
    const out: THREE.Matrix4[] = [];
    const n = 15;
    const off = DIE / 2 - 0.16;
    const m = new THREE.Matrix4();
    for (let side = 0; side < 4; side++) {
      for (let i = 0; i < n; i++) {
        const t = (i / (n - 1) - 0.5) * (DIE - 0.62);
        const pos = new THREE.Vector3();
        const rot = new THREE.Euler();
        if (side === 0) pos.set(t, THICK / 2 + 0.008, off);
        if (side === 1) pos.set(t, THICK / 2 + 0.008, -off);
        if (side === 2) (pos.set(off, THICK / 2 + 0.008, t), rot.set(0, Math.PI / 2, 0));
        if (side === 3) (pos.set(-off, THICK / 2 + 0.008, t), rot.set(0, Math.PI / 2, 0));
        m.compose(pos, new THREE.Quaternion().setFromEuler(rot), new THREE.Vector3(1, 1, 1));
        out.push(m.clone());
      }
    }
    return out;
  }, []);

  const padRef = useRef<THREE.InstancedMesh>(null);
  React.useLayoutEffect(() => {
    const mesh = padRef.current;
    if (!mesh) return;
    pads.forEach((m, i) => mesh.setMatrixAt(i, m));
    mesh.instanceMatrix.needsUpdate = true;
  }, [pads]);

  const spin = useRef(0);
  useFrame((st, dt) => {
    const s = state.current;
    const g = group.current;
    if (!g) return;
    const t = st.clock.elapsedTime;
    top.uniforms.uPower.value = s.power;
    top.uniforms.uTime.value = t;
    if (padMat.current) padMat.current.emissiveIntensity = 0.05 + s.power * 0.8;

    const narrow = size.width < size.height;
    // Beat 3: three-quarter view, to the right of the words. Beat 4: top-down, centred.
    const tilt = THREE.MathUtils.lerp(0.62, Math.PI / 2, s.rings);
    if (!reducedMotion) spin.current += dt * (0.12 + s.power * 0.1) * (1 - s.rings);
    const yaw = Math.sin(spin.current) * 0.5 * (1 - s.rings) + (1 - s.rings) * -0.35;
    g.rotation.x = THREE.MathUtils.damp(g.rotation.x, tilt, 4, dt);
    g.rotation.y = THREE.MathUtils.damp(g.rotation.y, yaw, 4, dt);
    const x = narrow ? 0 : s.shift * 2.3;
    const y = narrow ? -0.6 * (1 - s.rings) : 0;
    g.position.x = THREE.MathUtils.damp(g.position.x, x, 4, dt);
    g.position.y = THREE.MathUtils.damp(g.position.y, y + (reducedMotion ? 0 : Math.sin(t * 0.8) * 0.05), 4, dt);
    const sc = THREE.MathUtils.lerp(1, 0.72, s.rings);
    g.scale.setScalar(THREE.MathUtils.damp(g.scale.x, sc, 4, dt));

    if (halo.current) {
      const m = halo.current.material as THREE.ShaderMaterial;
      m.uniforms.uPower.value = s.power;
    }
  });

  const haloMat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uPower: { value: 0 } },
        vertexShader: topVert,
        fragmentShader: /* glsl */ `
          varying vec2 vUv;
          uniform float uPower;
          void main() {
            vec2 c = vUv - 0.5;
            float d = max(abs(c.x), abs(c.y));
            float g = exp(-pow(max(d - 0.16, 0.0) * 9.0, 1.3));
            gl_FragColor = vec4(vec3(0.45, 0.6, 1.0) * g * uPower * 0.28, 1.0);
          }
        `,
      }),
    [],
  );

  return (
    <group ref={group} rotation={[0.62, -0.35, 0]}>
      <mesh ref={halo} rotation-x={-Math.PI / 2} position={[0, -THICK / 2 - 0.05, 0]} material={haloMat}>
        <planeGeometry args={[DIE * 3.2, DIE * 3.2]} />
      </mesh>
      <RoundedBox args={[DIE, THICK, DIE]} radius={0.06} smoothness={4}>
        <meshPhysicalMaterial color="#050507" metalness={0.55} roughness={0.2} clearcoat={1} clearcoatRoughness={0.08} envMapIntensity={1.1} />
      </RoundedBox>
      <mesh rotation-x={-Math.PI / 2} position={[0, THICK / 2 + 0.002, 0]} material={top}>
        <planeGeometry args={[DIE - 0.5, DIE - 0.5]} />
      </mesh>
      <instancedMesh ref={padRef} args={[undefined, undefined, pads.length]}>
        <boxGeometry args={[0.09, 0.012, 0.16]} />
        <meshStandardMaterial ref={padMat} color="#6b5532" metalness={0.9} roughness={0.3} emissive="#E3B062" emissiveIntensity={0.1} />
      </instancedMesh>
    </group>
  );
}


type Grab = { dx: number; dy: number; down: boolean; last: number; x: number; y: number; id: number; touch: boolean };

export function FooterDieScene({ active }: { active: boolean }) {
  const state = useRef<CoreState>({
    p: 1,
    power: 1,
    rings: 0,
    shift: 0,
    target: BASE_TUNE,
    grab: { dx: 0, dy: 0, down: false, last: 0 },
  });
  const grab = useRef<Grab>({ dx: 0, dy: 0, down: false, last: 0, x: 0, y: 0, id: -1, touch: false });

  return (
    <div
      className="absolute inset-0 touch-pan-y cursor-grab active:cursor-grabbing"
      onPointerDown={(e) => {
        const g = grab.current;
        g.down = true;
        g.x = e.clientX;
        g.y = e.clientY;
        g.id = e.pointerId;
        g.touch = e.pointerType === "touch";
        g.last = performance.now();
        if (!g.touch) e.currentTarget.setPointerCapture(e.pointerId);
      }}
      onPointerMove={(e) => {
        const g = grab.current;
        if (!g.down || e.pointerId !== g.id) return;
        g.dx += e.clientX - g.x;
        if (!g.touch) g.dy += e.clientY - g.y;
        g.x = e.clientX;
        g.y = e.clientY;
        g.last = performance.now();
      }}
      onPointerUp={() => {
        grab.current.down = false;
        grab.current.last = performance.now();
      }}
      onPointerCancel={() => {
        grab.current.down = false;
        grab.current.last = performance.now();
      }}
    >
      <Canvas
        frameloop={active ? "always" : "never"}
        dpr={[1, 1.5]}
        gl={{ antialias: true, alpha: true, stencil: false }}
        camera={{ fov: 30, near: 0.1, far: 50, position: [0, 0, 11] }}
        style={{ position: "absolute", inset: 0 }}
      >
        <Environment resolution={128} frames={1}>
          <Lightformer form="rect" intensity={2.2} position={[0, 5, 2]} rotation-x={Math.PI / 2} scale={[8, 3, 1]} />
          <Lightformer form="rect" intensity={1.2} color="#8FB3FF" position={[-6, 1, 1]} rotation-y={Math.PI / 2} scale={[3, 6, 1]} />
          <Lightformer form="rect" intensity={0.8} color="#E3B062" position={[6, -1, 1]} rotation-y={-Math.PI / 2} scale={[3, 5, 1]} />
        </Environment>
        <Spin grab={grab}>
          <Die state={state} reducedMotion />
        </Spin>
      </Canvas>
    </div>
  );
}

const IDENT = new THREE.Quaternion();
const qd = new THREE.Quaternion();
const eul = new THREE.Euler();

/** Slow turntable, plus the visitor's own spin on top of it. */
function Spin({ grab, children }: { grab: React.MutableRefObject<Grab>; children: React.ReactNode }) {
  const user = useRef<THREE.Group>(null);
  const table = useRef<THREE.Group>(null);
  const vel = useRef(new THREE.Vector2());
  useFrame((_, dt) => {
    const g = grab.current;
    const U = user.current;
    if (!U || !table.current) return;
    // The slow turn pauses while someone has hold of it.
    if (!g.down) table.current.rotation.y += dt * 0.18;
    if (g.dx !== 0 || g.dy !== 0) {
      const k = 0.008;
      const ax = g.dy * k;
      const ay = g.dx * k;
      U.quaternion.premultiply(qd.setFromEuler(eul.set(ax, ay, 0)));
      const inv = 1 / Math.max(dt, 1 / 240);
      vel.current.set(THREE.MathUtils.lerp(vel.current.x, ax * inv, 0.5), THREE.MathUtils.lerp(vel.current.y, ay * inv, 0.5));
      g.dx = g.dy = 0;
    } else if (g.down) {
      vel.current.multiplyScalar(Math.exp(-dt * 12));
    } else {
      if (vel.current.lengthSq() > 1e-6) {
        U.quaternion.premultiply(qd.setFromEuler(eul.set(vel.current.x * dt, vel.current.y * dt, 0)));
        vel.current.multiplyScalar(Math.exp(-dt * 1.8));
      }
      // Once it has coasted, ease back into the original slow turn.
      if (performance.now() - g.last > 1800) U.quaternion.slerp(IDENT, 1 - Math.exp(-dt * 1.2));
    }
  });
  return (
    <group ref={user}>
      <group ref={table}>{children}</group>
    </group>
  );
}
