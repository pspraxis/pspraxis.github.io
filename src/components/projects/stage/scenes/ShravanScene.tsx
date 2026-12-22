"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, useLiveLine, type SceneProps } from "../kit";

/**
 * Shravan: sound comes in on the left, splits into frequency bands, and each
 * band gets the gain this listener needs. The gold curve is their hearing
 * loss; the blue bars fit themselves to mirror it, the way the self-fitting
 * routine does, and the output on the right comes out level.
 */
export default function ShravanScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[0, 0.4, 11]} target={[0, -0.1, 0]}>
      <Bands />
      <Label text="250 Hz" color={C.iceSoft} height={0.16} position={[-2.9, -2.25, 0]} />
      <Label text="6 kHz" color={C.iceSoft} height={0.16} position={[2.9, -2.25, 0]} />
      <Label text="IN" color={C.bone} height={0.18} position={[-5.2, 1.6, 0]} align="left" />
      <Label text="OUT" color={C.bone} height={0.18} position={[5.2, 1.6, 0]} align="right" />
      <Label text="ARIES v3 · THEJAS32 RISC-V · CONCEPT" color={C.iceSoft} height={0.18} position={[0, 2.55, 0]} />
    </Stage>
  );
}

const NB = 8; // eight compressive bands, as in the Shravan proposal
// a typical sloping high-frequency loss, in arbitrary units (0..1)
const LOSS = Array.from({ length: NB }, (_, i) => 0.12 + Math.pow(i / (NB - 1), 1.6) * 0.75);

function Bands() {
  const bars = useRef<THREE.InstancedMesh>(null);
  const lossLine = useLiveLine(NB, C.gold, 0.95);
  const inWave = useLiveLine(120, C.bone, 0.8);
  const outWave = useLiveLine(120, C.ice, 0.95);
  const gain = useMemo(() => new Float32Array(NB), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const ice = useMemo(() => new THREE.Color(C.ice), []);
  const bone = useMemo(() => new THREE.Color(C.iceSoft), []);
  const X = (i: number) => -2.9 + (i / (NB - 1)) * 5.8;

  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    // fitting cycle: gains start flat, then converge to the loss
    const cyc = t % 9;
    const fit = cyc < 1.2 ? 0 : Math.min(1, (cyc - 1.2) / 4);
    const level = Array.from({ length: NB }, (_, i) => 0.5 + 0.5 * Math.sin(t * (2 + i * 0.7) + i));
    const m = bars.current;
    if (m) {
      for (let i = 0; i < NB; i++) {
        const target = 0.2 + LOSS[i] * fit + (1 - fit) * 0.25;
        gain[i] += (target - gain[i]) * (1 - Math.exp(-dt * 4));
        const h = gain[i] * 3 * (0.75 + level[i] * 0.25);
        dummy.position.set(X(i), -2.0 + h / 2, 0);
        dummy.scale.set(1, h, 1);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
        col.copy(bone).lerp(ice, fit).multiplyScalar(0.55 + level[i] * 0.6);
        m.setColorAt(i, col);
      }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    const lp = lossLine.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < NB; i++) lp.setXYZ(i, X(i), -2.0 + (0.2 + LOSS[i]) * 3, 0.2);
    lp.needsUpdate = true;
    // waves: the input is lopsided (quiet highs), the output comes out even
    const ip = inWave.geometry.attributes.position as THREE.BufferAttribute;
    const op = outWave.geometry.attributes.position as THREE.BufferAttribute;
    for (let k = 0; k < 120; k++) {
      const u = k / 119;
      const tt = t * 2 - u * 6;
      const low = Math.sin(tt * 3) * 0.32;
      const high = Math.sin(tt * 23) * 0.3;
      ip.setXYZ(k, -5.2 + u * 1.9, 1.1 + low + high * 0.15, 0);
      op.setXYZ(k, 3.3 + u * 1.9, 1.1 + low * 0.8 + high * (0.15 + 0.6 * fit), 0);
    }
    ip.needsUpdate = true;
    op.needsUpdate = true;
  });

  return (
    <group>
      <instancedMesh ref={bars} args={[undefined, undefined, NB]}>
        <boxGeometry args={[0.5, 1, 0.5]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <primitive object={lossLine} />
      <primitive object={inWave} />
      <primitive object={outWave} />
      <mesh position={[0, -2.02, 0]}>
        <boxGeometry args={[6.6, 0.02, 0.6]} />
        <meshBasicMaterial color={C.ice} transparent opacity={0.2} />
      </mesh>
    </group>
  );
}
