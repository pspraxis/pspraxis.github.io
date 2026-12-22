"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, useLiveLine, type SceneProps } from "../kit";

/**
 * SC-CORDIC: a 60 GHz radar sends pulses at a chest and reads back its tiny
 * motion. On the right, the I/Q samples trace an arc whose centre drifts; the
 * self-calibrating CORDIC tracks that centre and rotates a vector to it in
 * micro-steps. Along the bottom, the recovered breathing and heartbeat.
 */
export default function CordicScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[0, 0.2, 11]} target={[0, -0.1, 0]}>
      <Antenna />
      <Pulses />
      <Chest />
      <IQPlane />
      <Vitals />
      <Label text="60 GHz FMCW" color={C.iceSoft} height={0.2} position={[-4.6, -1.0, 0]} />
      <Label text="I / Q · SELF-CALIBRATING CORDIC" color={C.iceSoft} height={0.2} position={[3.6, -1.75, 0]} />
      <Label text="BREATHING + HEARTBEAT" color={C.gold} height={0.18} position={[-4.9, -2.45, 0]} align="left" />
    </Stage>
  );
}

const ANT = new THREE.Vector3(-4.6, 0.3, 0);
const CHEST_X = -0.6;

const breath = (t: number) => Math.sin(t * 2 * Math.PI * 0.25);
const heart = (t: number) => {
  const ph = (t * 1.15) % 1;
  return Math.exp(-Math.pow((ph - 0.1) * 30, 2)) - 0.35 * Math.exp(-Math.pow((ph - 0.17) * 25, 2));
};

function Antenna() {
  return (
    <group position={ANT}>
      <mesh>
        <boxGeometry args={[0.18, 0.9, 0.6]} />
        <meshStandardMaterial color="#0b0d12" metalness={0.6} roughness={0.3} />
      </mesh>
      {[-0.22, 0, 0.22].map((y) => (
        <mesh key={y} position={[0.1, y, 0]}>
          <boxGeometry args={[0.02, 0.12, 0.12]} />
          <meshBasicMaterial color={C.gold} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

const pulseFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform float uChest;
  void main() {
    vec2 p = (vUv - vec2(0.0, 0.5)) * vec2(5.0, 4.0);
    float r = length(p);
    float a = atan(p.y, p.x);
    float cone = smoothstep(0.55, 0.3, abs(a));
    // outgoing rings
    float out1 = pow(0.5 + 0.5 * cos((r - uTime * 2.2) * 9.0), 30.0) * step(r, uChest);
    // echoes coming back from the chest
    float back = abs(uChest - r);
    float r2 = uChest + back;
    float echo = pow(0.5 + 0.5 * cos((r2 - uTime * 2.2) * 9.0), 30.0) * step(r, uChest) * 0.45;
    float fade = smoothstep(0.0, 0.4, r) * smoothstep(uChest + 0.05, uChest - 0.4, r);
    vec3 col = vec3(0.56, 0.7, 1.0) * out1 * cone * fade + vec3(0.89, 0.69, 0.38) * echo * cone * fade * 0.8;
    gl_FragColor = vec4(col, 1.0);
  }
`;

function Pulses() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: pulseFrag,
        uniforms: { uTime: { value: 0 }, uChest: { value: CHEST_X - ANT.x } },
      }),
    [],
  );
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    mat.uniforms.uTime.value = t;
    mat.uniforms.uChest.value = CHEST_X - ANT.x - 0.1 + breath(t) * 0.06;
  });
  return (
    <mesh position={[ANT.x + 2.5, ANT.y, -0.01]} material={mat}>
      <planeGeometry args={[5, 4]} />
    </mesh>
  );
}

/** Side outline of a torso: the front edge moves with breath and pulse. */
function Chest() {
  const line = useLiveLine(64, C.bone, 0.75);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    const pos = line.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 64; i++) {
      const v = i / 63;
      const y = 1.9 - v * 3.6;
      // a simple profile: neck, chest, belly
      const bulge = 0.45 * Math.exp(-Math.pow((v - 0.38) * 3.2, 2)) + 0.25 * Math.exp(-Math.pow((v - 0.72) * 3, 2));
      const move = (breath(t) * 0.07 + heart(t) * 0.02) * Math.exp(-Math.pow((v - 0.4) * 3, 2));
      pos.setXYZ(i, CHEST_X - bulge - move + 0.4, y, 0);
    }
    pos.needsUpdate = true;
  });
  return <primitive object={line} />;
}

const IQ = new THREE.Vector3(3.6, 0.35, 0);
const STEPS = 10;

function IQPlane() {
  const circle = useMemo(() => {
    const pts = Array.from({ length: 97 }, (_, i) => {
      const a = (i / 96) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * 1.6, Math.sin(a) * 1.6, 0);
    });
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, []);
  const axes = useMemo(() => new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-1.9, 0, 0), new THREE.Vector3(1.9, 0, 0), new THREE.Vector3(0, -1.9, 0), new THREE.Vector3(0, 1.9, 0)]), []);
  const arc = useLiveLine(80, C.iceSoft, 0.9);
  const vec = useLiveLine(2, C.gold, 1);
  const trueC = useRef<THREE.Group>(null);
  const estC = useRef<THREE.Group>(null);
  const sample = useRef<THREE.Mesh>(null);
  const est = useRef(new THREE.Vector2());
  const ang = useRef(0);

  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    // the arc centre wanders (DC drift); the estimate chases it
    const cx = 0.35 * Math.sin(t * 0.17);
    const cy = 0.25 * Math.cos(t * 0.13);
    est.current.x = THREE.MathUtils.damp(est.current.x, cx, 1.6, dt);
    est.current.y = THREE.MathUtils.damp(est.current.y, cy, 1.6, dt);
    const R = 1.05;
    const phase = 0.9 + breath(t) * 0.75 + heart(t) * 0.12;
    const pos = arc.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 80; i++) {
      const a = 0.9 + (i / 79 - 0.5) * 1.6;
      pos.setXYZ(i, cx + Math.cos(a) * R, cy + Math.sin(a) * R, 0);
    }
    pos.needsUpdate = true;
    const sx = cx + Math.cos(phase) * R;
    const sy = cy + Math.sin(phase) * R;
    sample.current?.position.set(sx, sy, 0.02);
    // CORDIC: rotate towards the target angle in shrinking micro-steps
    const target = Math.atan2(sy - est.current.y, sx - est.current.x);
    let a = ang.current;
    for (let k = 0; k < STEPS; k++) {
      const step = Math.atan(Math.pow(2, -k));
      const diff = Math.atan2(Math.sin(target - a), Math.cos(target - a));
      a += Math.sign(diff) * step * Math.min(1, dt * 8);
    }
    ang.current = a;
    const len = Math.hypot(sx - est.current.x, sy - est.current.y);
    const v = vec.geometry.attributes.position as THREE.BufferAttribute;
    v.setXYZ(0, est.current.x, est.current.y, 0.01);
    v.setXYZ(1, est.current.x + Math.cos(a) * len, est.current.y + Math.sin(a) * len, 0.01);
    v.needsUpdate = true;
    trueC.current?.position.set(cx, cy, 0);
    estC.current?.position.set(est.current.x, est.current.y, 0.01);
  });

  const cross = useMemo(() => new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-0.12, 0, 0), new THREE.Vector3(0.12, 0, 0), new THREE.Vector3(0, -0.12, 0), new THREE.Vector3(0, 0.12, 0)]), []);

  return (
    <group position={IQ} rotation={[0, -0.35, 0]}>
      <lineLoop geometry={circle}>
        <lineBasicMaterial color={C.ice} transparent opacity={0.18} />
      </lineLoop>
      <lineSegments geometry={axes}>
        <lineBasicMaterial color={C.ice} transparent opacity={0.12} />
      </lineSegments>
      <primitive object={arc} />
      <primitive object={vec} />
      <mesh ref={sample}>
        <sphereGeometry args={[0.07, 12, 10]} />
        <meshBasicMaterial color={C.bone} toneMapped={false} />
      </mesh>
      <group ref={trueC}>
        <lineSegments geometry={cross}>
          <lineBasicMaterial color={C.gold} transparent opacity={0.5} />
        </lineSegments>
      </group>
      <group ref={estC}>
        <lineSegments geometry={cross}>
          <lineBasicMaterial color={C.ice} toneMapped={false} />
        </lineSegments>
      </group>
    </group>
  );
}

function Vitals() {
  const N = 220;
  const line = useLiveLine(N, C.gold, 0.95);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    const pos = line.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) {
      const x = -4.9 + (i / (N - 1)) * 9.8;
      const tt = t - (N - 1 - i) * 0.03;
      pos.setXYZ(i, x, -3.0 + breath(tt) * 0.28 + heart(tt) * 0.22, 0);
    }
    pos.needsUpdate = true;
  });
  return <primitive object={line} />;
}
