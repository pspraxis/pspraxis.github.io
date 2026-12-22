"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, useDarkGloss, type SceneProps } from "../kit";

/**
 * Sajag: a Raspberry Pi 4 on the desk with three streams flowing into it
 * (network packets, links, text messages). Most pass through clean; a threat
 * flares gold, and a small terminal writes the plain-language explanation.
 */
export default function SajagScene(props: SceneProps) {
  return (
    <div className="absolute inset-0">
      <Stage {...props} camera={[0, 4.6, 8.4]} target={[0, -0.4, 0]}>
        <Board />
        <Streams />
        <Label text="NET" color={C.iceSoft} height={0.2} position={[-5.0, 0.16, -1.95]} rotation-x={-Math.PI / 2} />
        <Label text="URL" color={C.iceSoft} height={0.2} position={[-5.0, 0.16, -0.35]} rotation-x={-Math.PI / 2} />
        <Label text="SMS" color={C.iceSoft} height={0.2} position={[-5.0, 0.16, 1.25]} rotation-x={-Math.PI / 2} />
        <Label text="RASPBERRY PI 4 · CORTEX-A72" color={C.iceSoft} height={0.18} position={[2.2, -0.34, 1.6]} rotation-x={-Math.PI / 2} />
      </Stage>
      <Terminal active={props.active && !props.reducedMotion} />
    </div>
  );
}

const PI = new THREE.Vector3(2.2, -0.4, 0);

function Board() {
  const gloss = useDarkGloss("#0a0f0d");
  const pins = useRef<THREE.InstancedMesh>(null);
  useEffect(() => {
    const m = pins.current;
    if (!m) return;
    const d = new THREE.Object3D();
    for (let i = 0; i < 40; i++) {
      d.position.set(-1.45 + (i % 20) * 0.15, 0.12, -1.05 + Math.floor(i / 20) * 0.13);
      d.updateMatrix();
      m.setMatrixAt(i, d.matrix);
    }
    m.instanceMatrix.needsUpdate = true;
  }, []);
  const soc = useRef<THREE.MeshStandardMaterial>(null);
  useFrame((st) => {
    if (soc.current) soc.current.emissiveIntensity = 0.25 + 0.2 * Math.sin(st.clock.elapsedTime * 3);
  });
  return (
    <group position={PI} rotation={[0, -0.25, 0]}>
      <mesh material={gloss}>
        <boxGeometry args={[3.4, 0.08, 2.3]} />
      </mesh>
      {/* SoC */}
      <mesh position={[-0.2, 0.1, 0.1]}>
        <boxGeometry args={[0.75, 0.1, 0.75]} />
        <meshStandardMaterial ref={soc} color="#111318" metalness={0.7} roughness={0.25} emissive={C.ice} emissiveIntensity={0.3} />
      </mesh>
      {/* RAM, RP1, ports */}
      <mesh position={[0.6, 0.09, 0.1]}>
        <boxGeometry args={[0.5, 0.08, 0.5]} />
        <meshStandardMaterial color="#0d0e12" metalness={0.5} roughness={0.4} />
      </mesh>
      <mesh position={[0.5, 0.08, 0.75]}>
        <boxGeometry args={[0.35, 0.06, 0.35]} />
        <meshStandardMaterial color="#0d0e12" metalness={0.5} roughness={0.4} />
      </mesh>
      {[-0.7, -0.05].map((z) => (
        <mesh key={z} position={[1.5, 0.22, z]}>
          <boxGeometry args={[0.55, 0.36, 0.5]} />
          <meshStandardMaterial color="#9aa1ad" metalness={0.9} roughness={0.35} />
        </mesh>
      ))}
      <mesh position={[1.5, 0.2, 0.62]}>
        <boxGeometry args={[0.6, 0.32, 0.55]} />
        <meshStandardMaterial color="#9aa1ad" metalness={0.9} roughness={0.35} />
      </mesh>
      <instancedMesh ref={pins} args={[undefined, undefined, 40]}>
        <boxGeometry args={[0.04, 0.16, 0.04]} />
        <meshStandardMaterial color={C.gold} metalness={0.9} roughness={0.3} />
      </instancedMesh>
    </group>
  );
}

const LANES = [-1.6, 0, 1.6];
const COUNT = 60;

function Streams() {
  const ref = useRef<THREE.InstancedMesh>(null);
  const flare = useRef<THREE.Mesh>(null);
  const flareMat = useRef<THREE.MeshBasicMaterial>(null);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const ice = useMemo(() => new THREE.Color(C.iceSoft), []);
  const gold = useMemo(() => new THREE.Color(C.gold), []);
  const curves = useMemo(
    () =>
      LANES.map(
        (z) =>
          new THREE.CubicBezierCurve3(
            new THREE.Vector3(-5.0, 0.15, z),
            new THREE.Vector3(-2.6, 0.15, z),
            new THREE.Vector3(-1.4, 0.1, z * 0.3),
            new THREE.Vector3(PI.x - 0.4, 0.05, PI.z + 0.1),
          ),
      ),
    [],
  );
  const tubes = useMemo(
    () =>
      curves.map(
        (c) =>
          new THREE.Line(
            new THREE.BufferGeometry().setFromPoints(c.getPoints(60)),
            new THREE.LineBasicMaterial({ color: C.ice, transparent: true, opacity: 0.14 }),
          ),
      ),
    [curves],
  );
  const pt = useMemo(() => new THREE.Vector3(), []);

  useFrame((st) => {
    const t = st.clock.elapsedTime;
    const m = ref.current;
    if (!m) return;
    let flash = 0;
    for (let i = 0; i < COUNT; i++) {
      const lane = i % 3;
      const p = (t * 0.16 + (i * 0.618) % 1) % 1;
      curves[lane].getPoint(p, pt);
      dummy.position.copy(pt);
      // packets are cubes, links are bars, messages are flat cards
      if (lane === 0) dummy.scale.set(0.09, 0.09, 0.09);
      else if (lane === 1) dummy.scale.set(0.22, 0.04, 0.05);
      else dummy.scale.set(0.2, 0.03, 0.13);
      dummy.updateMatrix();
      m.setMatrixAt(i, dummy.matrix);
      const threat = i % 11 === 4;
      col.copy(threat && p > 0.55 ? gold : ice).multiplyScalar(threat && p > 0.55 ? 1.6 : 0.8);
      m.setColorAt(i, col);
      if (threat && p > 0.93) flash = Math.max(flash, (p - 0.93) / 0.07);
    }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    if (flare.current && flareMat.current) {
      flare.current.scale.setScalar(0.5 + flash * 2.2);
      flareMat.current.opacity = flash > 0 ? (1 - flash) * 0.9 + 0.1 : 0;
    }
  });

  return (
    <group>
      {tubes.map((l, i) => (
        <primitive key={i} object={l} />
      ))}
      <instancedMesh ref={ref} args={[undefined, undefined, COUNT]}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <mesh ref={flare} position={[PI.x - 0.2, 0.2, PI.z + 0.1]} rotation-x={-Math.PI / 2}>
        <ringGeometry args={[0.45, 0.5, 64]} />
        <meshBasicMaterial ref={flareMat} color={C.gold} transparent opacity={0} toneMapped={false} />
      </mesh>
    </group>
  );
}

const LINES = [
  "> net   repeated SYN to many ports",
  "  verdict: PORT SCAN · blocked",
  "> url   secure-bank-login.example",
  "  verdict: PHISHING · look-alike domain",
  "> sms   'KYC expires today, tap link'",
  "  verdict: SCAM · urgency + unknown link",
];

/** Example output, typed out in a loop. */
function Terminal({ active }: { active: boolean }) {
  const [n, setN] = useState(LINES.join("\n").length);
  useEffect(() => {
    if (!active) return;
    const total = LINES.join("\n").length;
    let i = 0;
    const id = window.setInterval(() => {
      i = (i + 2) % (total + 60);
      setN(Math.min(i, total));
    }, 40);
    return () => window.clearInterval(id);
  }, [active]);
  const text = LINES.join("\n").slice(0, n);
  return (
    <div className="pointer-events-none absolute right-5 bottom-[16vh] hidden w-[340px] border border-line bg-black/70 p-4 backdrop-blur-sm sm:right-8 md:block">
      <p className="mb-3 flex justify-between font-mono-tech text-[9.5px] tracking-[0.2em] text-dust uppercase">
        <span>sajag · explain</span>
        <span>example output</span>
      </p>
      <pre className="font-mono-tech text-[11px] leading-[1.7] whitespace-pre-wrap text-sand">
        {text.split("\n").map((l, i) => (
          <span key={i} className={l.includes("verdict") ? "text-gold" : ""}>
            {l}
            {"\n"}
          </span>
        ))}
      </pre>
    </div>
  );
}
