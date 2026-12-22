"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, type SceneProps } from "../kit";

/**
 * YOLOv3-Tiny on the ZedBoard: a camera frame where detection boxes snap on
 * with labels, and tiles of the frame flying into a grid of multiply-
 * accumulate units that light up in diagonal waves as they compute.
 */
export default function YoloScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[0.6, 0.6, 11]} target={[0.6, 0, 0]}>
      <Feed />
      <MacArray />
      <Tiles />
      <Label text="ZYNQ-7020 · Q8.8 · 100 MHz" color={C.iceSoft} height={0.2} position={[3.1, -2.05, -0.6]} />
      <Label text="CAMERA FRAME" color={C.iceSoft} height={0.2} position={[-2.6, -1.95, 0.3]} />
    </Stage>
  );
}

const FW = 4.6;
const FH = 2.75;
const FEED_POS = new THREE.Vector3(-2.3, 0.05, 0);

const OBJECTS = [
  { name: "PERSON", conf: "0.99", size: [0.07, 0.24], color: C.ice },
  { name: "CAR", conf: "0.97", size: [0.17, 0.09], color: C.gold },
  { name: "DOG", conf: "0.94", size: [0.065, 0.055], color: C.iceSoft },
];

/** where each object sits in the frame (uv), over time */
function objAt(i: number, t: number): [number, number] {
  if (i === 0) return [0.3 + Math.sin(t * 0.21) * 0.08, 0.42];
  if (i === 1) return [0.66 + Math.sin(t * 0.13 + 1) * 0.12, 0.3];
  return [0.47 + Math.sin(t * 0.33 + 2) * 0.1, 0.25];
}

const feedFrag = /* glsl */ `
  precision highp float;
  varying vec2 vUv;
  uniform float uTime;
  uniform vec2 uP[3];
  uniform vec2 uS[3];
  float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
  void main() {
    vec2 uv = vUv;
    vec3 col = mix(vec3(0.018, 0.022, 0.03), vec3(0.05, 0.06, 0.08), uv.y);
    col += vec3(0.025) * smoothstep(0.205, 0.2, uv.y);
    // distant buildings
    float b = step(uv.y, 0.2 + 0.18 * step(0.5, hash(vec2(floor(uv.x * 14.0), 1.0))) * hash(vec2(floor(uv.x * 14.0), 2.0)));
    col = mix(col, vec3(0.03, 0.035, 0.045), b * step(0.2, uv.y));
    for (int i = 0; i < 3; i++) {
      vec2 d = (uv - uP[i]) / uS[i];
      col += vec3(0.13, 0.14, 0.16) * smoothstep(1.0, 0.55, length(d));
    }
    col *= 0.86 + 0.14 * sin(uv.y * 520.0);
    col += (hash(uv * 900.0 + floor(uTime * 24.0)) - 0.5) * 0.035;
    float edge = min(min(uv.x, 1.0 - uv.x), min(uv.y, 1.0 - uv.y));
    col += vec3(0.25, 0.32, 0.45) * smoothstep(0.006, 0.0, edge);
    gl_FragColor = vec4(col, 1.0);
  }
`;

function Feed() {
  const group = useRef<THREE.Group>(null);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: feedFrag,
        uniforms: {
          uTime: { value: 0 },
          uP: { value: OBJECTS.map(() => new THREE.Vector2()) },
          uS: { value: OBJECTS.map((o) => new THREE.Vector2(o.size[0], o.size[1])) },
        },
      }),
    [],
  );
  const boxes = useRef<(THREE.Group | null)[]>([]);
  const rect = useMemo(() => {
    const g = new THREE.BufferGeometry();
    const p = [-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0, -0.5, 0.5, 0, -0.5, -0.5, 0];
    g.setAttribute("position", new THREE.Float32BufferAttribute(p, 3));
    return g;
  }, []);

  useFrame((st) => {
    const t = st.clock.elapsedTime;
    mat.uniforms.uTime.value = t;
    // detection cycle: boxes snap on, hold, blink off, re-detect
    const cyc = t % 4.2;
    OBJECTS.forEach((o, i) => {
      const [u, v] = objAt(i, t);
      (mat.uniforms.uP.value as THREE.Vector2[])[i].set(u, v);
      const g = boxes.current[i];
      if (!g) return;
      const on = cyc > 0.25 + i * 0.18 && cyc < 3.9;
      const pop = Math.max(0, 1 - (cyc - (0.25 + i * 0.18)) * 6);
      g.visible = on;
      const w = o.size[0] * 2.2 * FW;
      const h = o.size[1] * 2.2 * FH;
      g.position.set((u - 0.5) * FW, (v - 0.5) * FH, 0.01);
      g.scale.setScalar(1 + pop * 0.18);
      const frame = g.children[0] as THREE.LineSegments;
      frame.scale.set(w, h, 1);
      const label = g.children[1];
      label.position.set(-w / 2, h / 2 + 0.1, 0);
    });
  });

  return (
    <group ref={group} position={FEED_POS} rotation={[0, 0.32, 0]}>
      <mesh material={mat}>
        <planeGeometry args={[FW, FH]} />
      </mesh>
      {OBJECTS.map((o, i) => (
        <group
          key={o.name}
          ref={(el) => {
            boxes.current[i] = el;
          }}
        >
          <lineSegments geometry={rect}>
            <lineBasicMaterial color={o.color} toneMapped={false} />
          </lineSegments>
          <Label text={`${o.name} ${o.conf}`} color={C.void} bg={o.color} height={0.17} align="left" />
        </group>
      ))}
    </group>
  );
}

const N = 12;
const ARRAY_POS = new THREE.Vector3(3.1, 0.1, -0.8);

function MacArray() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const ice = useMemo(() => new THREE.Color(C.ice), []);
  const gold = useMemo(() => new THREE.Color(C.gold), []);
  const base = useMemo(() => new THREE.Color("#0d1018"), []);
  useFrame((st) => {
    const m = ref.current;
    if (!m) return;
    const t = st.clock.elapsedTime;
    let k = 0;
    for (let i = 0; i < N; i++) {
      for (let j = 0; j < N; j++) {
        const wave = (i + j) / (2 * N);
        const ph = (t * 0.55 - wave) % 1;
        const f = ph < 0 ? 0 : Math.exp(-Math.pow((ph - 0.05) * 9, 2));
        dummy.position.set((i - N / 2 + 0.5) * 0.24, (j - N / 2 + 0.5) * 0.24, f * 0.18);
        dummy.scale.set(1, 1, 1 + f * 2.5);
        dummy.updateMatrix();
        m.setMatrixAt(k, dummy.matrix);
        col.copy(base).lerp((i * 7 + j * 3) % 11 === 0 ? gold : ice, f * 0.95);
        m.setColorAt(k, col);
        k++;
      }
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
  });
  return (
    <group position={ARRAY_POS} rotation={[-0.55, -0.55, -0.1]}>
      <instancedMesh ref={ref} args={[undefined, undefined, N * N]}>
        <boxGeometry args={[0.17, 0.17, 0.06]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <mesh position={[0, 0, -0.06]}>
        <planeGeometry args={[N * 0.24 + 0.3, N * 0.24 + 0.3]} />
        <meshStandardMaterial color="#05060a" metalness={0.6} roughness={0.35} />
      </mesh>
    </group>
  );
}

/** Tiles of the frame flying into the array. */
function Tiles() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const COUNT = 18;
  const a = useMemo(() => new THREE.Vector3(), []);
  const b = useMemo(() => new THREE.Vector3(), []);
  useFrame((st) => {
    const m = ref.current;
    if (!m) return;
    const t = st.clock.elapsedTime;
    for (let i = 0; i < COUNT; i++) {
      const p = (t * 0.35 + i / COUNT) % 1;
      a.set(FEED_POS.x + 1.2 + ((i * 37) % 7) * 0.15 - 0.5, FEED_POS.y + (((i * 13) % 9) - 4) * 0.25, 0.3);
      b.set(ARRAY_POS.x - 1.2, ARRAY_POS.y + (((i * 7) % 12) - 6) * 0.22, ARRAY_POS.z + 0.5);
      dummy.position.lerpVectors(a, b, p);
      dummy.position.z += Math.sin(p * Math.PI) * 1.4;
      const s = Math.sin(p * Math.PI) * 0.16;
      dummy.scale.set(s, s, s);
      dummy.rotation.set(0, 0.3 - p * 0.8, 0);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  });
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, COUNT]}>
      <planeGeometry args={[1, 1]} />
      <meshBasicMaterial color={C.iceSoft} transparent opacity={0.55} side={THREE.DoubleSide} toneMapped={false} blending={THREE.AdditiveBlending} depthWrite={false} />
    </instancedMesh>
  );
}
