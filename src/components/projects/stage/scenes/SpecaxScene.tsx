"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, useLiveLine, type SceneProps } from "../kit";

/**
 * SpecAx: an ECG runs through a row of filter taps drawn as glowing bars.
 * Every few seconds the taps drop precision (bars snap to coarse steps, gold)
 * and the frequency response underneath bends, but stays inside its mask.
 */
export default function SpecaxScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[0, 0.5, 12.5]} target={[0, 0.3, 0]}>
      <Ecg />
      <Taps />
      <Label text="31 TAPS · APPROXIMATE MULTIPLIERS" color={C.iceSoft} height={0.17} position={[-4.4, 1.5, 0]} align="left" />
      <Label text="MIT-BIH ECG" color={C.iceSoft} height={0.17} position={[-4.6, 3.1, 0]} align="left" />
      <Label text="|H(f)| · 40 dB MASK" color={C.gold} height={0.17} position={[0.5, 1.5, 0]} align="left" />
    </Stage>
  );
}

const NT = 31;
const NF = 128;
const BASE = -0.25;
const RX = (k: number) => 0.5 + (k / (NF - 1)) * 4.1;
const RY = (db: number) => 1.1 + (db / 80) * 2.2;

/** Windowed-sinc low-pass taps. */
const EXACT = (() => {
  const fc = 0.12;
  const h = Array.from({ length: NT }, (_, n) => {
    const m = n - (NT - 1) / 2;
    const sinc = m === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * m) / (Math.PI * m);
    const w = 0.54 - 0.46 * Math.cos((2 * Math.PI * n) / (NT - 1));
    return sinc * w;
  });
  const s = h.reduce((a, b) => a + b, 0);
  return h.map((x) => x / s);
})();

/** Coarse version: fewer bits per coefficient. */
const APPROX = EXACT.map((x) => Math.round(x * 24) / 24);

function response(h: number[], out: Float32Array) {
  for (let k = 0; k < NF; k++) {
    const w = (Math.PI * k) / (NF - 1);
    let re = 0;
    let im = 0;
    for (let n = 0; n < h.length; n++) {
      re += h[n] * Math.cos(w * n);
      im -= h[n] * Math.sin(w * n);
    }
    out[k] = 20 * Math.log10(Math.max(1e-5, Math.hypot(re, im)));
  }
}

const ecgAt = (t: number) => {
  const ph = (t * 1.1) % 1;
  const g = (c: number, w: number, a: number) => a * Math.exp(-Math.pow((ph - c) / w, 2));
  return g(0.18, 0.035, 0.12) - g(0.29, 0.01, 0.12) + g(0.31, 0.012, 1) - g(0.335, 0.012, 0.25) + g(0.55, 0.06, 0.28);
};

function Ecg() {
  const N = 240;
  const line = useLiveLine(N, C.iceSoft, 0.95);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    const pos = line.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < N; i++) {
      const x = -4.6 + (i / (N - 1)) * 9.2;
      const tt = t * 0.9 - (N - 1 - i) * 0.012;
      // noisy on the left, filtered after the taps on the right
      const noisy = x < 0 ? (Math.sin(tt * 190) * 0.06 + Math.sin(tt * 77 + 1) * 0.04) * (1 - Math.max(0, x + 1) * 1) : 0;
      pos.setXYZ(i, x, 2.3 + ecgAt(tt) * 0.7 + noisy, 0);
    }
    pos.needsUpdate = true;
  });
  return <primitive object={line} />;
}

function Taps() {
  const bars = useRef<THREE.InstancedMesh>(null);
  const resp = useLiveLine(NF, C.ice, 1);
  const cur = useMemo(() => EXACT.slice(), []);
  const buf = useMemo(() => new Float32Array(NF), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const ice = useMemo(() => new THREE.Color(C.ice), []);
  const gold = useMemo(() => new THREE.Color(C.gold), []);
  const respMat = resp.material as THREE.LineBasicMaterial;

  // mask: flat pass band, then the stop band must sit below -40 dB
  const mask = useMemo(() => {
    const X = (k: number) => RX(k);
    const Y = (db: number) => RY(db);
    const geo = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(X(0), Y(1), 0),
      new THREE.Vector3(X(26), Y(1), 0),
      new THREE.Vector3(X(26), Y(1), 0),
      new THREE.Vector3(X(26), Y(-3), 0),
      new THREE.Vector3(X(42), Y(-40), 0),
      new THREE.Vector3(X(127), Y(-40), 0),
    ]);
    const l = new THREE.Line(geo, new THREE.LineDashedMaterial({ color: C.gold, transparent: true, opacity: 0.6, dashSize: 0.12, gapSize: 0.08 }));
    l.computeLineDistances();
    return l;
  }, []);

  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    const approx = t % 6 > 3;
    const target = approx ? APPROX : EXACT;
    const k = 1 - Math.exp(-dt * 10);
    for (let n = 0; n < NT; n++) cur[n] += (target[n] - cur[n]) * k;
    const m = bars.current;
    if (m) {
      for (let n = 0; n < NT; n++) {
        const h = cur[n] * 6;
        const x = -4.4 + (n / (NT - 1)) * 4.2;
        dummy.position.set(x, BASE + h / 2, 0);
        dummy.scale.set(1, Math.max(0.02, Math.abs(h)), 1);
        dummy.updateMatrix();
        m.setMatrixAt(n, dummy.matrix);
        const pulse = Math.exp(-Math.pow(((t * 1.8) % 1.4) * 22 - n, 2) / 4);
        col.copy(ice).lerp(gold, approx ? 0.85 : 0).multiplyScalar(0.55 + pulse * 0.9);
        m.setColorAt(n, col);
      }
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    response(cur, buf);
    const pos = resp.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < NF; i++) {
      const db = Math.max(-80, buf[i]);
      pos.setXYZ(i, RX(i), RY(db), 0);
    }
    pos.needsUpdate = true;
    respMat.color.set(approx ? C.gold : C.ice);
  });

  return (
    <group>
      <instancedMesh ref={bars} args={[undefined, undefined, NT]}>
        <boxGeometry args={[0.09, 1, 0.09]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <mesh position={[-2.3, BASE, -0.1]}>
        <boxGeometry args={[4.5, 0.015, 0.015]} />
        <meshBasicMaterial color={C.ice} transparent opacity={0.25} />
      </mesh>
      <primitive object={resp} />
      <primitive object={mask} />
    </group>
  );
}
