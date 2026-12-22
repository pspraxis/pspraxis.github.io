"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, rng, type SceneProps } from "../kit";
import { genMlp, SYMS } from "../../ann/symbols";

/**
 * Math-symbol detector: a noisy 40 × 40 symbol lights up on the left, its
 * pixels feed ten hidden neurons, and the matching one of four outputs
 * (+ − × ÷) fires. A new symbol arrives every few seconds.
 */
export default function NeuralScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[0.2, 0.2, 13]} target={[0, -0.2, 0]} bloom={0.8}>
      <group position={[1.4, 0.9, 0]} scale={0.82}>
        <Net />
        <Label text="10 HIDDEN" color={C.iceSoft} height={0.2} position={[HX, -2.75, 0]} />
        <Label text="4 OUTPUTS" color={C.gold} height={0.2} position={[OX + 0.3, -2.0, 0]} />
      </group>
    </Stage>
  );
}

const G = 40;
const PX = 0.11;
const GX = -3.6;
const HX = 1.4;
const OX = 4.6;
const HY = Array.from({ length: 10 }, (_, i) => (i - 4.5) * 0.46);
const OY = [1.2, 0.4, -0.4, -1.2];
const GLYPH = ["+", "−", "×", "÷"];
const PERIOD = 3.2;

const pixPos = (i: number) => new THREE.Vector3(GX + ((i % G) - G / 2 + 0.5) * PX, -(Math.floor(i / G) - G / 2 + 0.5) * PX, 0);
const IMAGES = SYMS.map((s, k) => genMlp(s, 100 + k));

/** For each hidden neuron, a few pixels it listens to (drawn as lines). */
const FAN = (() => {
  const r = rng("fan");
  return HY.map(() => Array.from({ length: 14 }, () => Math.floor(r() * G * G)));
})();

function Net() {
  const pix = useRef<THREE.InstancedMesh>(null);
  const hid = useRef<THREE.InstancedMesh>(null);
  const out = useRef<THREE.InstancedMesh>(null);
  const pulses = useRef<THREE.InstancedMesh>(null);
  const laid = useRef(false);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const ice = useMemo(() => new THREE.Color(C.ice), []);
  const gold = useMemo(() => new THREE.Color(C.gold), []);
  const dark = useMemo(() => new THREE.Color("#10131b"), []);

  const lines = useMemo(() => {
    const pts: number[] = [];
    HY.forEach((y, h) => {
      for (const p of FAN[h]) {
        const a = pixPos(p);
        pts.push(a.x, a.y, 0, HX, y, 0);
      }
      OY.forEach((oy) => pts.push(HX, y, 0, OX, oy, 0));
    });
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.Float32BufferAttribute(pts, 3));
    const mat = new THREE.LineBasicMaterial({ color: C.ice, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false });
    return new THREE.LineSegments(geo, mat);
  }, []);

  useFrame((st) => {
    const t = st.clock.elapsedTime;
    const k = Math.floor(t / PERIOD) % 4;
    const ph = (t % PERIOD) / PERIOD;
    const img = IMAGES[k];
    const fireH = Math.min(1, Math.max(0, (ph - 0.25) / 0.2));
    const fireO = Math.min(1, Math.max(0, (ph - 0.5) / 0.15)) * (1 - Math.max(0, (ph - 0.9) / 0.1));

    const m = pix.current;
    if (m && !laid.current) {
      for (let i = 0; i < G * G; i++) {
        dummy.position.copy(pixPos(i));
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        m.setMatrixAt(i, dummy.matrix);
      }
      m.instanceMatrix.needsUpdate = true;
      laid.current = true;
    }
    if (m) {
      for (let i = 0; i < G * G; i++) {
        const flick = 0.85 + 0.15 * Math.sin(t * 7 + i);
        const v = img[i] * Math.min(1, ph * 6) * (1 - Math.max(0, (ph - 0.92) / 0.08));
        col.copy(dark).lerp(ice, Math.min(1, v * flick));
        m.setColorAt(i, col);
      }
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    const h = hid.current;
    if (h) {
      HY.forEach((y, i) => {
        const a = fireH * (0.35 + 0.65 * Math.abs(Math.sin(i * 1.7 + k * 2.3)));
        dummy.position.set(HX, y, 0);
        dummy.scale.setScalar(1 + a * 0.5);
        dummy.updateMatrix();
        h.setMatrixAt(i, dummy.matrix);
        col.copy(dark).lerp(ice, a);
        h.setColorAt(i, col);
      });
      h.instanceMatrix.needsUpdate = true;
      if (h.instanceColor) h.instanceColor.needsUpdate = true;
    }
    const o = out.current;
    if (o) {
      OY.forEach((y, i) => {
        const a = i === k ? fireO : fireO * 0.08;
        dummy.position.set(OX, y, 0);
        dummy.scale.setScalar(1 + a * 0.8);
        dummy.updateMatrix();
        o.setMatrixAt(i, dummy.matrix);
        col.copy(dark).lerp(i === k ? gold : ice, 0.15 + a * 0.85);
        o.setColorAt(i, col);
      });
      o.instanceMatrix.needsUpdate = true;
      if (o.instanceColor) o.instanceColor.needsUpdate = true;
    }
    const p = pulses.current;
    if (p) {
      let n = 0;
      HY.forEach((y, i) => {
        // first leg: pixels → hidden
        const u = Math.min(1, Math.max(0, (ph - 0.08) / 0.2));
        const a = pixPos(FAN[i][(k * 3) % 14]);
        dummy.position.set(a.x + (HX - a.x) * u, a.y + (y - a.y) * u, 0.01);
        dummy.scale.setScalar(u > 0 && u < 1 ? 1 : 0.0001);
        dummy.updateMatrix();
        p.setMatrixAt(n++, dummy.matrix);
        // second leg: hidden → winning output
        const v = Math.min(1, Math.max(0, (ph - 0.42) / 0.14));
        dummy.position.set(HX + (OX - HX) * v, y + (OY[k] - y) * v, 0.01);
        dummy.scale.setScalar(v > 0 && v < 1 ? 1 : 0.0001);
        dummy.updateMatrix();
        p.setMatrixAt(n++, dummy.matrix);
      });
      p.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      <primitive object={lines} />
      <instancedMesh ref={pix} args={[undefined, undefined, G * G]}>
        <planeGeometry args={[PX * 0.82, PX * 0.82]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={hid} args={[undefined, undefined, 10]}>
        <sphereGeometry args={[0.13, 20, 14]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={out} args={[undefined, undefined, 4]}>
        <sphereGeometry args={[0.2, 24, 16]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={pulses} args={[undefined, undefined, 20]}>
        <sphereGeometry args={[0.045, 10, 8]} />
        <meshBasicMaterial color={C.gold} toneMapped={false} />
      </instancedMesh>
      {OY.map((y, i) => (
        <Label key={i} text={GLYPH[i]} color={C.bone} height={0.42} position={[OX + 0.62, y, 0]} />
      ))}
    </group>
  );
}
