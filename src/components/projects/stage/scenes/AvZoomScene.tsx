"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, useLiveLine, type SceneProps } from "../kit";

/**
 * Audio-visual zooming: a speaker and two noise sources around a two-mic
 * array. While the lips move, the visual voice-activity detector switches
 * the beamformer on and a narrow beam locks onto the speaker; the noise
 * waves outside it fade.
 */
export default function AvZoomScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[0, 5.2, 11]} target={[0, -0.6, -0.6]}>
      <Floor />
      <Face />
      <Noise x={-3.8} z={-1.2} />
      <Noise x={3.9} z={-2.0} />
      <Mics />
      <Label text="2-MIC ARRAY · MVDR BEAM" color={C.iceSoft} height={0.2} position={[0, -1.55, 2.9]} rotation-x={-1.0} />
    </Stage>
  );
}

const FACE = new THREE.Vector2(0.2, -2.4);
const N1 = new THREE.Vector2(-3.8, -1.2);
const N2 = new THREE.Vector2(3.9, -2.0);
const MIC = new THREE.Vector2(0, 2.0);
const FLOOR_Y = -1.6;

const speaking = (t: number) => (t % 5) < 3.2;

const floorFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime, uVad;
  uniform vec2 uFace, uN1, uN2, uMic;
  float ring(vec2 p, vec2 c, float speed, float k) {
    float r = length(p - c);
    return pow(0.5 + 0.5 * cos((r - uTime * speed) * k), 26.0) * smoothstep(6.0, 0.4, r);
  }
  void main() {
    vec2 p = (vUv - 0.5) * vec2(14.0, 10.0);
    p.y = -p.y;
    vec2 d = p - uMic;
    vec2 aim = normalize(uFace - uMic);
    float cosA = dot(normalize(d), aim);
    float lobe = pow(max(cosA, 0.0), 40.0) * smoothstep(0.0, 0.6, length(d)) * smoothstep(6.5, 3.0, length(d));
    float inBeam = mix(0.35, 1.0, lobe) ;
    vec3 col = vec3(0.0);
    col += vec3(0.56, 0.7, 1.0) * ring(p, uFace, 1.6, 7.0) * (0.25 + 0.75 * uVad);
    float noise = ring(p, uN1, 1.3, 6.0) + ring(p, uN2, 1.1, 6.5);
    col += vec3(0.5) * noise * mix(0.45, 0.08 + 0.9 * (1.0 - lobe), uVad);
    col += vec3(0.56, 0.7, 1.0) * lobe * 0.22 * uVad;
    float edge = abs(cosA - 0.92) < 0.004 ? 1.0 : 0.0;
    col += vec3(0.89, 0.69, 0.38) * edge * uVad * smoothstep(6.5, 1.0, length(d)) * 0.8;
    // floor grid
    vec2 g = abs(fract(p * 1.0) - 0.5);
    col += vec3(0.04, 0.05, 0.07) * smoothstep(0.03, 0.0, min(g.x, g.y)) * smoothstep(7.0, 2.0, length(p));
    gl_FragColor = vec4(col * inBeam, 1.0);
  }
`;

function Floor() {
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: floorFrag,
        uniforms: { uTime: { value: 0 }, uVad: { value: 0 }, uFace: { value: FACE }, uN1: { value: N1 }, uN2: { value: N2 }, uMic: { value: MIC } },
      }),
    [],
  );
  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    mat.uniforms.uTime.value = t;
    mat.uniforms.uVad.value = THREE.MathUtils.damp(mat.uniforms.uVad.value, speaking(t) ? 1 : 0, 4, dt);
  });
  return (
    <mesh position={[0, FLOOR_Y, 0]} rotation-x={-Math.PI / 2} material={mat}>
      <planeGeometry args={[14, 10]} />
    </mesh>
  );
}

/** Head outline with lips that move while speaking. */
function Face() {
  const head = useMemo(() => {
    const pts = Array.from({ length: 81 }, (_, i) => {
      const a = (i / 80) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * 0.62, Math.sin(a) * 0.82, 0);
    });
    return new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: C.bone, transparent: true, opacity: 0.7 }));
  }, []);
  const top = useLiveLine(24, C.gold, 1);
  const bot = useLiveLine(24, C.gold, 1);
  const vadRef = useRef<THREE.Mesh>(null);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    const open = speaking(t) ? Math.abs(Math.sin(t * 9)) * 0.09 + Math.abs(Math.sin(t * 3.3)) * 0.04 : 0.005;
    const a = top.geometry.attributes.position as THREE.BufferAttribute;
    const b = bot.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < 24; i++) {
      const u = i / 23 - 0.5;
      const x = u * 0.5;
      const curve = (1 - 4 * u * u);
      a.setXYZ(i, x, -0.38 + curve * open, 0.01);
      b.setXYZ(i, x, -0.38 - curve * open, 0.01);
    }
    a.needsUpdate = true;
    b.needsUpdate = true;
    if (vadRef.current) (vadRef.current.material as THREE.MeshBasicMaterial).opacity = speaking(t) ? 1 : 0.15;
  });
  return (
    <group position={[FACE.x, 0.2, FACE.y]}>
      <primitive object={head} />
      <primitive object={top} />
      <primitive object={bot} />
      <mesh ref={vadRef} position={[0.95, 0.6, 0]}>
        <circleGeometry args={[0.07, 20]} />
        <meshBasicMaterial color={C.ice} transparent toneMapped={false} />
      </mesh>
      <Label text="VISUAL VAD" color={C.iceSoft} height={0.17} position={[1.1, 0.6, 0]} align="left" />
    </group>
  );
}

function Noise({ x, z }: { x: number; z: number }) {
  const ref = useRef<THREE.Mesh>(null);
  useFrame((st) => {
    if (ref.current) ref.current.scale.setScalar(1 + Math.sin(st.clock.elapsedTime * 7 + x) * 0.12);
  });
  return (
    <group position={[x, -0.6, z]}>
      <mesh ref={ref}>
        <sphereGeometry args={[0.22, 20, 16]} />
        <meshStandardMaterial color="#2b2f38" metalness={0.3} roughness={0.5} emissive="#9aa1ad" emissiveIntensity={0.15} />
      </mesh>
      <Label text="NOISE" color="#8a8f99" height={0.15} position={[0, 0.45, 0]} />
    </group>
  );
}

function Mics() {
  return (
    <group position={[MIC.x, FLOOR_Y + 0.12, MIC.y]}>
      {[-0.28, 0.28].map((x) => (
        <mesh key={x} position={[x, 0, 0]}>
          <cylinderGeometry args={[0.09, 0.09, 0.22, 20]} />
          <meshStandardMaterial color="#0d0f14" metalness={0.8} roughness={0.25} emissive={C.ice} emissiveIntensity={0.4} />
        </mesh>
      ))}
    </group>
  );
}
