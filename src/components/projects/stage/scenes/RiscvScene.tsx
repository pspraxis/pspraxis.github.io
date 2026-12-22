"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, type SceneProps } from "../kit";

/**
 * Single-cycle RV32I: the datapath as blocks on a board. Each clock, one
 * instruction travels the whole path in one go, PC to memory to registers to
 * ALU and back, and every block it passes lights up.
 */
export default function RiscvScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[0, 6.4, 10.8]} target={[0, -0.3, 0]}>
      <Datapath />
    </Stage>
  );
}

const BLOCKS = [
  { id: "PC", x: -4.4, z: 0, w: 0.9, d: 1.2 },
  { id: "IMEM", x: -2.7, z: 0, w: 1.4, d: 1.8 },
  { id: "REGFILE", x: -0.6, z: 0, w: 1.6, d: 2.0 },
  { id: "ALU", x: 1.5, z: 0, w: 1.2, d: 1.6 },
  { id: "DMEM", x: 3.4, z: 0, w: 1.4, d: 1.8 },
  { id: "IMM GEN", x: -0.6, z: 2.1, w: 1.3, d: 0.8 },
  { id: "CONTROL", x: -0.6, z: -2.1, w: 1.4, d: 0.8 },
];

const PATH = [
  [-4.4, 0],
  [-2.7, 0],
  [-0.6, 0],
  [1.5, 0],
  [3.4, 0],
  [4.6, 0],
  [4.6, -3.1],
  [-0.6, -3.1],
  [-0.6, -1.0],
] as const;

const INSTR = ["ADDI x5, x0, 12", "LW x6, 0(x5)", "ADD x7, x5, x6", "SW x7, 4(x5)", "BEQ x6, x7, +8", "JAL x1, +64"];

function Datapath() {
  const blockMats = useRef<(THREE.MeshStandardMaterial | null)[]>([]);
  const token = useRef<THREE.Group>(null);
  const labels = useRef<(THREE.Mesh | null)[]>([]);
  const curve = useMemo(() => new THREE.CatmullRomCurve3(PATH.map(([x, z]) => new THREE.Vector3(x, 0.45, z)), false, "catmullrom", 0.02), []);
  const wires = useMemo(() => {
    const pts = PATH.map(([x, z]) => new THREE.Vector3(x, 0.03, z));
    // PC + 4 feedback
    const extra = [new THREE.Vector3(-4.4, 0.03, 0), new THREE.Vector3(-4.4, 0.03, 1.6), new THREE.Vector3(-5.2, 0.03, 1.6), new THREE.Vector3(-5.2, 0.03, 0), new THREE.Vector3(-4.4, 0.03, 0)];
    const a = new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: C.ice, transparent: true, opacity: 0.35 }));
    const b = new THREE.Line(new THREE.BufferGeometry().setFromPoints(extra), new THREE.LineBasicMaterial({ color: C.gold, transparent: true, opacity: 0.35 }));
    return [a, b];
  }, []);
  const tmp = useMemo(() => new THREE.Vector3(), []);

  useFrame((st) => {
    const t = st.clock.elapsedTime;
    const CYC = 2.2;
    const k = Math.floor(t / CYC) % INSTR.length;
    const p = Math.min(1, (t % CYC) / (CYC * 0.8));
    curve.getPointAt(p, tmp);
    token.current?.position.copy(tmp);
    labels.current.forEach((l, i) => l && (l.visible = i === k));
    BLOCKS.forEach((b, i) => {
      const m = blockMats.current[i];
      if (!m) return;
      const d = Math.hypot(tmp.x - b.x, tmp.z - b.z);
      const side = b.id === "IMM GEN" || b.id === "CONTROL" ? (p > 0.25 && p < 0.45 ? 0.8 : 0) : 0;
      m.emissiveIntensity = 0.04 + Math.max(Math.exp(-d * d * 1.6), side) * 0.9;
    });
  });

  return (
    <group position={[0.2, -0.6, 0.4]}>
      <mesh position={[0, -0.04, 0]}>
        <boxGeometry args={[11.4, 0.06, 7.4]} />
        <meshStandardMaterial color="#05060a" metalness={0.5} roughness={0.45} />
      </mesh>
      {wires.map((w, i) => (
        <primitive key={i} object={w} />
      ))}
      {BLOCKS.map((b, i) => (
        <group key={b.id} position={[b.x, 0, b.z]}>
          <mesh position={[0, 0.2, 0]}>
            <boxGeometry args={[b.w, 0.4, b.d]} />
            <meshStandardMaterial
              ref={(m) => {
                blockMats.current[i] = m;
              }}
              color="#0b0e15"
              metalness={0.4}
              roughness={0.3}
              emissive={b.id === "ALU" ? C.gold : C.ice}
              emissiveIntensity={0.04}
            />
          </mesh>
          <Label text={b.id} color={C.bone} height={0.2} position={[0, 0.41, 0]} rotation-x={-Math.PI / 2} />
        </group>
      ))}
      <group ref={token}>
        <mesh>
          <boxGeometry args={[0.22, 0.22, 0.22]} />
          <meshBasicMaterial color={C.bone} toneMapped={false} />
        </mesh>
        <pointLight color={C.ice} intensity={6} distance={3} />
      </group>
      {INSTR.map((s, i) => (
        <Label
          key={s}
          ref={(el: THREE.Mesh | null) => {
            labels.current[i] = el;
          }}
          text={s}
          color={C.gold}
          height={0.3}
          position={[-5.4, 0.05, 3.05]}
          rotation-x={-Math.PI / 2}
          align="left"
        />
      ))}
      <Label text="ONE INSTRUCTION PER CLOCK" color={C.iceSoft} height={0.2} position={[5.4, 0.05, 3.1]} rotation-x={-Math.PI / 2} align="right" />
    </group>
  );
}
