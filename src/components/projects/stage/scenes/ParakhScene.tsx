"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, useDarkGloss, type SceneProps } from "../kit";

/**
 * Parakh: text messages slide along a lane into a gate on a Raspberry Pi 4.
 * The classifier sorts each one, on the device: safe messages rise into the
 * blue lane, scams drop into the gold one.
 */
export default function ParakhScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[0, 1.6, 12.5]} target={[0, 0, 0]}>
      <Gate />
      <Messages />
      <Label text="SAFE" color={C.iceSoft} height={0.24} position={[6.1, 1.55, 0]} />
      <Label text="SCAM" color={C.gold} height={0.24} position={[6.1, -1.55, 0]} />
      <Label text="RASPBERRY PI 4 · ON-DEVICE" color={C.iceSoft} height={0.18} position={[0, -1.55, 0.9]} />
    </Stage>
  );
}

const GATE_X = 0;

/** Fake message card: lines of grey bars, no real text. */
function useCardTexture(scam: boolean) {
  return useMemo(() => {
    const c = document.createElement("canvas");
    c.width = 256;
    c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#0d1016";
    g.beginPath();
    g.roundRect(4, 4, 248, 120, 22);
    g.fill();
    g.strokeStyle = scam ? "rgba(227,176,98,0.8)" : "rgba(143,179,255,0.7)";
    g.lineWidth = 3;
    g.stroke();
    g.fillStyle = "rgba(244,243,239,0.55)";
    [0.82, 0.64, 0.45].forEach((w, i) => g.fillRect(24, 30 + i * 26, 200 * w, 10));
    if (scam) {
      g.fillStyle = "rgba(227,176,98,0.9)";
      g.fillRect(24, 30 + 3 * 26 - 6, 90, 8);
    }
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, [scam]);
}

const COUNT = 14;

function Messages() {
  const safeTex = useCardTexture(false);
  const scamTex = useCardTexture(true);
  const refs = useRef<(THREE.Mesh | null)[]>([]);
  const isScam = useMemo(() => Array.from({ length: COUNT }, (_, i) => i % 4 === 1 || i % 7 === 3), []);
  useFrame((st) => {
    const t = st.clock.elapsedTime;
    refs.current.forEach((m, i) => {
      if (!m) return;
      const p = (t * 0.09 + i / COUNT) % 1;
      const x = -6 + p * 12;
      let y = 0;
      let rot = 0;
      if (x > GATE_X + 0.4) {
        const k = Math.min(1, (x - GATE_X - 0.4) / 2.2);
        const e = k * k * (3 - 2 * k);
        y = (isScam[i] ? -1 : 1) * e * 1.55;
        rot = (isScam[i] ? -1 : 1) * Math.sin(k * Math.PI) * 0.25;
      }
      m.position.set(x, y, 0);
      m.rotation.z = rot;
      const fade = Math.min(1, p * 8, (1 - p) * 8);
      const mat = m.material as THREE.MeshBasicMaterial;
      mat.opacity = fade;
      // classified only after the gate
      mat.map = x > GATE_X + 0.2 && isScam[i] ? scamTex : safeTex;
    });
  });
  return (
    <>
      {Array.from({ length: COUNT }, (_, i) => (
        <mesh
          key={i}
          ref={(el) => {
            refs.current[i] = el;
          }}
        >
          <planeGeometry args={[1.1, 0.55]} />
          <meshBasicMaterial map={safeTex} transparent toneMapped={false} depthWrite={false} />
        </mesh>
      ))}
    </>
  );
}

function Gate() {
  const ring = useRef<THREE.Mesh>(null);
  const gloss = useDarkGloss("#0b0e12");
  useFrame((st) => {
    if (ring.current) ring.current.rotation.x = st.clock.elapsedTime * 0.6;
  });
  const lanes = useMemo(() => {
    const mk = (pts: THREE.Vector3[], color: string) =>
      new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.3 }));
    const up = Array.from({ length: 30 }, (_, i) => {
      const k = i / 29;
      return new THREE.Vector3(GATE_X + 0.4 + k * 5.6, (k < 0.39 ? (k / 0.39) ** 2 * (3 - 2 * (k / 0.39)) : 1) * 1.55, -0.05);
    });
    const down = up.map((p) => new THREE.Vector3(p.x, -p.y, p.z));
    return [
      mk([new THREE.Vector3(-6, 0, -0.05), new THREE.Vector3(GATE_X + 0.4, 0, -0.05)], C.bone),
      mk(up, C.ice),
      mk(down, C.gold),
    ];
  }, []);
  return (
    <group>
      {lanes.map((l, i) => (
        <primitive key={i} object={l} />
      ))}
      <mesh ref={ring} position={[GATE_X, 0, 0]} rotation-y={Math.PI / 2}>
        <torusGeometry args={[0.85, 0.035, 12, 80]} />
        <meshBasicMaterial color={C.ice} toneMapped={false} />
      </mesh>
      <mesh position={[GATE_X, -1.15, 0]} material={gloss}>
        <boxGeometry args={[1.7, 0.1, 1.15]} />
      </mesh>
      <mesh position={[GATE_X - 0.2, -1.06, 0]}>
        <boxGeometry args={[0.32, 0.06, 0.32]} />
        <meshStandardMaterial color="#14161c" metalness={0.7} roughness={0.3} emissive={C.ice} emissiveIntensity={0.25} />
      </mesh>
    </group>
  );
}
