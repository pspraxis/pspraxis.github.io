"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, type SceneProps } from "../kit";

/**
 * 8 × 8 systolic array: rows of A stream in from the left, columns of B from
 * the top, skewed by one step each. Where they meet, a processing element
 * multiplies and adds, flashes, and its stack of results grows.
 */
export default function SystolicScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[4.2, 8.2, 10.6]} target={[0, -0.4, 0]}>
      <Array8 />
    </Stage>
  );
}

const N = 8;
const S = 0.78;
const STEP = 0.42;

function Array8() {
  const pes = useRef<THREE.InstancedMesh>(null);
  const aRef = useRef<THREE.InstancedMesh>(null);
  const bRef = useRef<THREE.InstancedMesh>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const ice = useMemo(() => new THREE.Color(C.ice), []);
  const gold = useMemo(() => new THREE.Color(C.gold), []);
  const dim = useMemo(() => new THREE.Color("#141926"), []);
  const pos = (i: number) => (i - (N - 1) / 2) * S;

  useFrame((st) => {
    const t = st.clock.elapsedTime;
    // one full multiply takes 3N-2 steps; then the stacks drain and it repeats
    const total = 3 * N + 4;
    const step = (t / STEP) % total;
    const m = pes.current;
    if (m) {
      let k = 0;
      for (let r = 0; r < N; r++)
        for (let c = 0; c < N; c++) {
          const first = r + c; // step at which data first meets here
          const done = Math.min(N, Math.max(0, step - first));
          const live = step - first >= 0 && step - first < N;
          const frac = step % 1;
          const flash = live ? Math.exp(-frac * 5) : 0;
          const h = 0.12 + (done / N) * 0.9 * (step < 3 * N ? 1 : Math.max(0, 1 - (step - 3 * N) / 4));
          dummy.position.set(pos(c), h / 2, pos(r));
          dummy.scale.set(1, h / 0.12, 1);
          dummy.updateMatrix();
          m.setMatrixAt(k, dummy.matrix);
          col.copy(dim).lerp(ice, Math.min(1, done / N) * 0.45).lerp(gold, flash * 0.9);
          m.setColorAt(k, col);
          k++;
        }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    // A values move along rows (row r delayed by r), B along columns
    const moveBits = (ref: THREE.InstancedMesh | null, alongRow: boolean) => {
      if (!ref) return;
      let k = 0;
      for (let line = 0; line < N; line++)
        for (let j = 0; j < N; j++) {
          const x = step - line - j - 1; // position index along the line
          const vis = x > -1 && x < N && step < 3 * N;
          const p = -(N - 1) / 2 * S - S + (x + 1) * S;
          if (alongRow) dummy.position.set(p, 0.5, pos(line));
          else dummy.position.set(pos(line), 0.62, p);
          dummy.scale.setScalar(vis ? 1 : 0.0001);
          dummy.updateMatrix();
          ref.setMatrixAt(k++, dummy.matrix);
        }
      ref.instanceMatrix.needsUpdate = true;
    };
    moveBits(aRef.current, true);
    moveBits(bRef.current, false);
  });

  return (
    <group position={[0, -0.8, 0]} rotation={[0, -0.25, 0]}>
      <mesh position={[0, -0.03, 0]}>
        <boxGeometry args={[N * S + 1.4, 0.05, N * S + 1.4]} />
        <meshStandardMaterial color="#05060a" metalness={0.5} roughness={0.45} />
      </mesh>
      <instancedMesh ref={pes} args={[undefined, undefined, N * N]}>
        <boxGeometry args={[0.58, 0.12, 0.58]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={aRef} args={[undefined, undefined, N * N]}>
        <boxGeometry args={[0.16, 0.16, 0.16]} />
        <meshBasicMaterial color={C.iceSoft} toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={bRef} args={[undefined, undefined, N * N]}>
        <boxGeometry args={[0.16, 0.16, 0.16]} />
        <meshBasicMaterial color={C.gold} toneMapped={false} />
      </instancedMesh>
      <Label text="A →" color={C.iceSoft} height={0.3} position={[-(N / 2) * S - 1.1, 0.05, 0]} rotation-x={-Math.PI / 2} />
      <Label text="B ↓" color={C.gold} height={0.3} position={[0, 0.05, -(N / 2) * S - 1.0]} rotation-x={-Math.PI / 2} />
      <Label text="C = A · B · 64 MACs" color={C.bone} height={0.24} position={[0, 0.05, (N / 2) * S + 0.95]} rotation-x={-Math.PI / 2} />
    </group>
  );
}
