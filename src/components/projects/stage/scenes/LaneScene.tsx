"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { asset } from "@/lib/asset";
import { C, Label, Stage, useDarkGloss, useLiveLine, type SceneProps } from "../kit";
import { BLOCKS } from "../../tle/data";
import { WAVES } from "../../tle/waves";

/**
 * Timed-Lane Engine: the real die (rendered from the CI-built GDS, coloured by block) as a slab,
 * an NCO phase ring above each lane's timebase spinning at its own rate and
 * flashing on every bit tick, and each lane's real pad waveform (from the
 * repo's golden files) streaming out over the die.
 */

const DW = 8.6;
const DH = DW * (710.64 / 1724.16);

const LANES = [
  { lane: "0", wave: "uart", name: "LANE 0 · UART", color: C.iceSoft, rate: 1.1 },
  { lane: "1", wave: "can", name: "LANE 1 · CAN", color: C.gold, rate: 0.7 },
  { lane: "2", wave: "ws2812", name: "LANE 2 · WS2812", color: C.bone, rate: 1.6 },
];

function levelAt(key: string, frac: number) {
  const w = WAVES[key];
  const ln = w.lanes[0];
  const c = frac * w.cycles;
  let v = ln.init;
  for (const e of ln.edges) {
    if (e > c) break;
    v ^= 1;
  }
  return v;
}

export default function LaneScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[0.3, 6.4, 8.6]} target={[0, 0.1, -0.4]} bloom={0.55}>
      <group rotation={[0, -0.08, 0]}>
        <Die />
        {LANES.map((l, i) => (
          <LaneFx key={l.lane} idx={i} still={props.reducedMotion} />
        ))}
        <Label text="3 TIMED LANES · 60 MHz" color={C.gold} height={0.2} align="right" position={[DW / 2, 0.02, DH / 2 + 0.36]} rotation={[-Math.PI / 2, 0, 0]} />
      </group>
    </Stage>
  );
}

function Die() {
  const [tex, setTex] = useState<THREE.Texture | null>(null);
  useEffect(() => {
    let live = true;
    const loader = new THREE.TextureLoader();
    loader.load(asset("/projects/tle/die-func.webp"), (t) => {
      if (!live) {
        t.dispose();
        return;
      }
      t.colorSpace = THREE.SRGBColorSpace;
      t.anisotropy = 8;
      setTex(t);
    });
    return () => {
      live = false;
    };
  }, []);
  useEffect(() => () => tex?.dispose(), [tex]);
  const gloss = useDarkGloss("#0a0b10");
  return (
    <group>
      <mesh position={[0, -0.09, 0]} material={gloss}>
        <boxGeometry args={[DW + 0.3, 0.16, DH + 0.3]} />
      </mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.001, 0]}>
        <planeGeometry args={[DW, DH]} />
        {tex ? <meshBasicMaterial key="tex" map={tex} toneMapped={false} color="#8a92a6" /> : <meshBasicMaterial key="plain" color="#0b0d13" />}
      </mesh>
      {/* pad ring hint along the top edge, where the pins are */}
      {Array.from({ length: 24 }, (_, i) => (
        <mesh key={i} position={[-DW / 2 + 0.3 + (i * (DW - 0.6)) / 23, 0.01, -DH / 2 - 0.1]}>
          <boxGeometry args={[0.12, 0.02, 0.08]} />
          <meshBasicMaterial color={i < 8 ? "#5a6278" : i < 16 ? C.ice : C.gold} toneMapped={false} />
        </mesh>
      ))}
    </group>
  );
}

function LaneFx({ idx, still }: { idx: number; still: boolean }) {
  const l = LANES[idx];
  const b = BLOCKS.find((x) => x.k === "NCO" && x.lane === l.lane)!;
  const x0 = (b.x - 0.5) * DW;
  const z0 = (b.y - 0.5) * DH;
  const dot = useRef<THREE.Mesh>(null);
  const pulse = useRef<THREE.Mesh>(null);
  const pulseMat = useRef<THREE.MeshBasicMaterial>(null);
  const N = 220;
  const line = useLiveLine(N, l.color, 0.95);
  const beam = useLiveLine(2, l.color, 0.35);
  const lineRef = useRef<THREE.Line>(null);
  const beamRef = useRef<THREE.Line>(null);
  const last = useRef(0);
  const age = useRef(9);
  const H = 0.75 + idx * 0.18;
  const span = 2.8;
  const levels = useMemo(() => Array.from({ length: 600 }, (_, i) => levelAt(l.wave, i / 600)), [l.wave]);

  useFrame((st, dt) => {
    const t = still ? 2 : st.clock.elapsedTime;
    const ph = (t * l.rate) % 1;
    if (dot.current) dot.current.position.set(Math.sin(ph * Math.PI * 2) * 0.42, 0, -Math.cos(ph * Math.PI * 2) * 0.42);
    if (ph < last.current) age.current = 0;
    last.current = ph;
    age.current += dt;
    if (pulse.current && pulseMat.current) {
      const a = Math.min(1, age.current / 0.6);
      pulse.current.scale.setScalar(1 + a * 0.9);
      pulseMat.current.opacity = (1 - a) * 0.9;
    }
    // waveform wall above the lane, scrolling towards the pins
    if (!lineRef.current || !beamRef.current) return;
    const pos = lineRef.current.geometry.attributes.position as THREE.BufferAttribute;
    const off = (t * 0.06 * (1 + idx * 0.25)) % 1;
    for (let i = 0; i < N; i++) {
      const f = i / (N - 1);
      const k = Math.floor(((f * 0.5 + off) % 1) * levels.length);
      const v = levels[k];
      pos.setXYZ(i, x0 - span / 2 + f * span, H + v * 0.32, z0);
    }
    pos.needsUpdate = true;
    const bp = beamRef.current.geometry.attributes.position as THREE.BufferAttribute;
    bp.setXYZ(0, x0, 0.02, z0);
    bp.setXYZ(1, x0, H, z0);
    bp.needsUpdate = true;
  });

  return (
    <group>
      <primitive ref={lineRef} object={line} />
      <primitive ref={beamRef} object={beam} />
      <group position={[x0, 0.5 + idx * 0.04, z0]}>
        <mesh rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.4, 0.44, 64]} />
          <meshBasicMaterial color={l.color} transparent opacity={0.55} toneMapped={false} side={THREE.DoubleSide} />
        </mesh>
        <mesh ref={pulse} rotation={[-Math.PI / 2, 0, 0]}>
          <ringGeometry args={[0.44, 0.47, 64]} />
          <meshBasicMaterial ref={pulseMat} color={C.gold} transparent opacity={0} toneMapped={false} side={THREE.DoubleSide} depthWrite={false} />
        </mesh>
        <mesh ref={dot}>
          <sphereGeometry args={[0.05, 16, 16]} />
          <meshBasicMaterial color={C.bone} toneMapped={false} />
        </mesh>
        <mesh position={[0, 0, -0.42]}>
          <boxGeometry args={[0.02, 0.02, 0.1]} />
          <meshBasicMaterial color={C.gold} toneMapped={false} />
        </mesh>
      </group>
      <Label text={l.name} color={l.color} height={0.17} align="left" position={[x0 - span / 2, H + 0.55, z0]} />
    </group>
  );
}
