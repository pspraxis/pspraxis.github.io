"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, rng, type SceneProps } from "../kit";

/**
 * Custom PCBs: a two-layer regulator board with its copper traces, a pair of
 * TO-220 regulators, electrolytic caps and headers. Current pulses run along
 * the traces from the input jack to the output pins.
 */
export default function PcbScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[0, 7.6, 9.4]} target={[0, -0.5, 0]}>
      <Board />
    </Stage>
  );
}

const BW = 7.2;
const BD = 4.6;

function Board() {
  const group = useRef<THREE.Group>(null);
  const traces = useMemo(() => {
    const r = rng("pcb");
    const segs: number[] = [];
    const along: number[] = [];
    const net = (pts: [number, number][], top: boolean) => {
      let acc = 0;
      const y = top ? 0.07 : 0.055;
      for (let i = 0; i < pts.length - 1; i++) {
        const [x1, z1] = pts[i];
        const [x2, z2] = pts[i + 1];
        const len = Math.hypot(x2 - x1, z2 - z1);
        segs.push(x1, y, z1, x2, y, z2);
        along.push(acc, acc + len);
        acc += len;
      }
    };
    // main power path: jack → 7805 / LM317 → caps → output header
    net([[-3.2, 0.6], [-2.2, 0.6], [-1.6, 1.2], [-0.4, 1.2]], true);
    net([[-3.2, -0.6], [-2.2, -0.6], [-1.6, -1.2], [-0.4, -1.2]], true);
    net([[0.6, 1.2], [1.6, 1.2], [2.2, 0.6], [3.0, 0.6]], true);
    net([[0.6, -1.2], [1.6, -1.2], [2.2, -0.6], [3.0, -0.6]], true);
    net([[-3.2, 0], [3.0, 0]], false);
    for (let n = 0; n < 26; n++) {
      const x = (r() - 0.5) * (BW - 1);
      const z = (r() - 0.5) * (BD - 1);
      const dx = (r() - 0.5) * 2.4;
      const dz = (r() - 0.5) * 1.6;
      net([[x, z], [x + dx, z], [x + dx + Math.sign(dz) * Math.abs(dz) * 0.5, z + dz]], r() > 0.4);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(segs, 3));
    g.setAttribute("aS", new THREE.Float32BufferAttribute(along, 1));
    return g;
  }, []);
  const mat = useMemo(
    () =>
      new THREE.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        uniforms: { uTime: { value: 0 } },
        vertexShader: `attribute float aS; varying float vS; void main(){ vS = aS; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
        fragmentShader: `varying float vS; uniform float uTime;
          void main(){ float pulse = pow(0.5 + 0.5 * cos((vS - uTime * 1.4) * 3.2), 18.0);
          vec3 copper = vec3(0.89, 0.62, 0.32);
          gl_FragColor = vec4(copper * (0.35 + pulse * 1.6) + vec3(0.6,0.75,1.0) * pulse * 0.4, 1.0); }`,
      }),
    [],
  );
  useFrame((st) => {
    mat.uniforms.uTime.value = st.clock.elapsedTime;
    if (group.current) group.current.rotation.y = Math.sin(st.clock.elapsedTime * 0.15) * 0.2 - 0.12;
  });

  return (
    <group ref={group} position={[0, -0.8, 0]}>
      {/* the board */}
      <mesh>
        <boxGeometry args={[BW, 0.1, BD]} />
        <meshStandardMaterial color="#0b1512" metalness={0.2} roughness={0.55} />
      </mesh>
      <lineSegments geometry={traces} material={mat} />
      {/* mounting holes */}
      {[
        [-1, -1],
        [1, -1],
        [-1, 1],
        [1, 1],
      ].map(([sx, sz]) => (
        <mesh key={`${sx}${sz}`} position={[sx * (BW / 2 - 0.35), 0.06, sz * (BD / 2 - 0.35)]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.12, 0.2, 24]} />
          <meshStandardMaterial color={C.gold} metalness={0.9} roughness={0.3} />
        </mesh>
      ))}
      {/* regulators */}
      {[1.2, -1.2].map((z, i) => (
        <group key={z} position={[0.1, 0.05, z]}>
          <mesh position={[0, 0.35, 0]}>
            <boxGeometry args={[0.8, 0.6, 0.35]} />
            <meshStandardMaterial color="#121317" metalness={0.3} roughness={0.5} />
          </mesh>
          <mesh position={[0, 0.85, -0.1]}>
            <boxGeometry args={[0.8, 0.55, 0.06]} />
            <meshStandardMaterial color="#b9bec8" metalness={0.95} roughness={0.25} />
          </mesh>
          <Label text={i === 0 ? "7805" : "LM317"} color={C.bone} height={0.16} position={[0, 0.4, 0.18]} />
        </group>
      ))}
      {/* electrolytic caps */}
      {[
        [-1.9, 1.7],
        [-1.9, -1.7],
        [2.0, 1.7],
        [2.0, -1.7],
      ].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.4, z]}>
          <cylinderGeometry args={[0.28, 0.28, 0.7, 28]} />
          <meshStandardMaterial color="#141822" metalness={0.5} roughness={0.35} emissive={C.ice} emissiveIntensity={0.03} />
        </mesh>
      ))}
      {/* input jack and output header */}
      <mesh position={[-3.25, 0.3, 0]}>
        <boxGeometry args={[0.6, 0.5, 1.0]} />
        <meshStandardMaterial color="#0d0d10" metalness={0.4} roughness={0.5} />
      </mesh>
      {[-0.6, 0, 0.6].map((z) => (
        <mesh key={z} position={[3.1, 0.3, z]}>
          <boxGeometry args={[0.08, 0.5, 0.08]} />
          <meshStandardMaterial color={C.gold} metalness={0.9} roughness={0.3} />
        </mesh>
      ))}
      <Label text="5 V / 3.3 V SELECTABLE" color={C.iceSoft} height={0.2} position={[0, 0.07, BD / 2 + 0.4]} rotation-x={-Math.PI / 2} />
      <Label text="IN" color={C.bone} height={0.18} position={[-3.25, 0.07, -0.85]} rotation-x={-Math.PI / 2} />
      <Label text="OUT" color={C.bone} height={0.18} position={[3.1, 0.07, -1.0]} rotation-x={-Math.PI / 2} />
    </group>
  );
}
