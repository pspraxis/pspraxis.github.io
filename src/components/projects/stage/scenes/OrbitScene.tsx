"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, rng, type SceneProps } from "../kit";

/**
 * ORBIT: the gross code lives on a torus. 144 data qubits (two per site on a
 * 12 × 6 grid) and 144 checks. Errors flash gold on a qubit, the checks around
 * it light up as the syndrome, belief-propagation messages run along the
 * edges, and the decoder clears it.
 */
export default function OrbitScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[0, 2.6, 13]} target={[0, -0.2, 0]} bloom={0.8}>
      <Torus />
      <Label text="RELAY-BP · GROSS CODE [[144,12,12]]" color={C.iceSoft} height={0.22} position={[0, -3.3, 0]} />
    </Stage>
  );
}

const NU = 12;
const NV = 6;
const R = 3.1;
const r = 1.35;

function onTorus(u: number, v: number, out = new THREE.Vector3()) {
  const a = (u / NU) * Math.PI * 2;
  const b = (v / NV) * Math.PI * 2;
  return out.set((R + r * Math.cos(b)) * Math.cos(a), r * Math.sin(b), (R + r * Math.cos(b)) * Math.sin(a));
}

function Torus() {
  const group = useRef<THREE.Group>(null);
  const qRef = useRef<THREE.InstancedMesh>(null);
  const cRef = useRef<THREE.InstancedMesh>(null);
  const pRef = useRef<THREE.InstancedMesh>(null);

  const data = useMemo(() => {
    const q: THREE.Vector3[] = [];
    const qUV: [number, number][] = [];
    for (let i = 0; i < NU; i++)
      for (let j = 0; j < NV; j++) {
        q.push(onTorus(i, j));
        qUV.push([i, j]);
        q.push(onTorus(i + 0.5, j + 0.5));
        qUV.push([i + 0.5, j + 0.5]);
      }
    const c: THREE.Vector3[] = [];
    const cType: number[] = [];
    for (let i = 0; i < NU; i++)
      for (let j = 0; j < NV; j++) {
        c.push(onTorus(i + 0.5, j));
        cType.push(0);
        c.push(onTorus(i, j + 0.5));
        cType.push(1);
      }
    // each check touches its four nearest qubits plus two far ones (the
    // code's long-range connections, drawn as chords through the ring)
    const edges: [number, number][] = [];
    const rand = rng("gross");
    c.forEach((cp, ci) => {
      const d = q.map((qp, qi) => [qp.distanceToSquared(cp), qi] as [number, number]).sort((a, b) => a[0] - b[0]);
      for (let k = 0; k < 4; k++) edges.push([ci, d[k][1]]);
      for (let k = 0; k < 2; k++) edges.push([ci, Math.floor(rand() * q.length)]);
    });
    const pos: number[] = [];
    edges.forEach(([ci, qi]) => pos.push(c[ci].x, c[ci].y, c[ci].z, q[qi].x, q[qi].y, q[qi].z));
    const edgeGeo = new THREE.BufferGeometry();
    edgeGeo.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
    const byQubit: number[][] = q.map(() => []);
    edges.forEach(([ci, qi]) => byQubit[qi].push(ci));
    return { q, c, cType, edges, edgeGeo, byQubit, qUV };
  }, []);

  const state = useRef({ err: -1, at: -10 });
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const ice = useMemo(() => new THREE.Color(C.ice), []);
  const bone = useMemo(() => new THREE.Color(C.bone), []);
  const gold = useMemo(() => new THREE.Color(C.gold), []);
  const dimQ = useMemo(() => new THREE.Color("#3a4560"), []);
  const dimC = useMemo(() => new THREE.Color("#141824"), []);
  const PULSES = 90;
  const rand = useMemo(() => rng("pulses"), []);
  const pulseEdge = useMemo(() => Array.from({ length: PULSES }, () => Math.floor(rand() * data.edges.length)), [rand, data.edges.length]);

  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    if (group.current) group.current.rotation.y += dt * 0.08;
    const s = state.current;
    if (t - s.at > 2.6) {
      s.err = Math.floor(rand() * data.q.length);
      s.at = t;
    }
    const age = t - s.at;
    const errOn = age < 1.7 ? 1 : Math.max(0, 1 - (age - 1.7) * 3);
    const decoded = age > 1.2;
    const syn = new Set(s.err >= 0 ? data.byQubit[s.err] : []);

    const qm = qRef.current;
    if (qm) {
      data.q.forEach((p, i) => {
        const hit = i === s.err;
        dummy.position.copy(p);
        const sc = hit ? 1 + errOn * 1.6 : 1;
        dummy.scale.setScalar(sc);
        dummy.updateMatrix();
        qm.setMatrixAt(i, dummy.matrix);
        if (hit) col.copy(dimQ).lerp(decoded ? ice : gold, errOn);
        else col.copy(dimQ);
        qm.setColorAt(i, col);
      });
      qm.instanceMatrix.needsUpdate = true;
      if (qm.instanceColor) qm.instanceColor.needsUpdate = true;
    }
    const cm = cRef.current;
    if (cm) {
      data.c.forEach((p, i) => {
        dummy.position.copy(p);
        dummy.lookAt(0, p.y, 0);
        const lit = syn.has(i) ? errOn * (decoded ? 0.4 : 1) : 0;
        dummy.scale.setScalar(1 + lit * 0.8);
        dummy.updateMatrix();
        cm.setMatrixAt(i, dummy.matrix);
        col.copy(dimC).lerp(data.cType[i] ? bone : ice, 0.25).lerp(gold, lit);
        cm.setColorAt(i, col);
      });
      cm.instanceMatrix.needsUpdate = true;
      if (cm.instanceColor) cm.instanceColor.needsUpdate = true;
    }
    // belief-propagation messages: more of them around the error while decoding
    const pm = pRef.current;
    if (pm) {
      for (let k = 0; k < PULSES; k++) {
        const ph = (t * 0.7 + k / PULSES) % 1;
        if (ph < 0.02) {
          const pool = s.err >= 0 && k % 3 === 0 && age < 1.6 ? data.byQubit[s.err] : null;
          if (pool && pool.length) {
            const ci = pool[k % pool.length];
            const e = data.edges.findIndex(([c2]) => c2 === ci);
            pulseEdge[k] = e >= 0 ? e + (k % 6) : pulseEdge[k];
          } else pulseEdge[k] = Math.floor(rand() * data.edges.length);
          pulseEdge[k] = Math.min(pulseEdge[k], data.edges.length - 1);
        }
        const [ci, qi] = data.edges[pulseEdge[k]];
        const fwd = k % 2 === 0;
        dummy.position.lerpVectors(fwd ? data.c[ci] : data.q[qi], fwd ? data.q[qi] : data.c[ci], ph);
        dummy.scale.setScalar(Math.sin(ph * Math.PI) * 0.9);
        dummy.updateMatrix();
        pm.setMatrixAt(k, dummy.matrix);
      }
      pm.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group ref={group} rotation={[0.42, 0, 0.08]}>
      <lineSegments geometry={data.edgeGeo}>
        <lineBasicMaterial color={C.ice} transparent opacity={0.13} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </lineSegments>
      <instancedMesh ref={qRef} args={[undefined, undefined, data.q.length]}>
        <sphereGeometry args={[0.075, 14, 10]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={cRef} args={[undefined, undefined, data.c.length]}>
        <boxGeometry args={[0.1, 0.1, 0.1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <instancedMesh ref={pRef} args={[undefined, undefined, PULSES]}>
        <sphereGeometry args={[0.04, 8, 6]} />
        <meshBasicMaterial color={C.iceSoft} toneMapped={false} />
      </instancedMesh>
      <mesh rotation-x={Math.PI / 2}>
        <torusGeometry args={[R, r * 0.96, 24, 96]} />
        <meshBasicMaterial color="#0a0d14" transparent opacity={0.35} depthWrite={false} />
      </mesh>
    </group>
  );
}
