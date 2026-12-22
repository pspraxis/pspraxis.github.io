"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, rng, type SceneProps } from "../kit";

/**
 * Backpropagation: a layered cloud of neurons. A forward pass flows right in
 * blue, then the error flows back left in gold, and the connections it
 * touches grow a little stronger each round.
 */
export default function BackpropScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[0.5, 1.2, 11]} target={[0, 0, 0]} bloom={0.85}>
      <Net />
    </Stage>
  );
}

const LAYERS = [6, 12, 12, 8, 3];
const GAP = 2.2;

function Net() {
  const group = useRef<THREE.Group>(null);
  const nodes = useRef<THREE.InstancedMesh>(null);
  const pulses = useRef<THREE.InstancedMesh>(null);
  const fwdLabel = useRef<THREE.Mesh>(null);
  const bwdLabel = useRef<THREE.Mesh>(null);

  const data = useMemo(() => {
    const rand = rng("backprop");
    const pos: THREE.Vector3[] = [];
    const layerOf: number[] = [];
    LAYERS.forEach((n, l) => {
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + l * 0.4;
        const rad = 0.4 + n * 0.11;
        pos.push(new THREE.Vector3((l - (LAYERS.length - 1) / 2) * GAP, Math.sin(a) * rad, Math.cos(a) * rad));
        layerOf.push(l);
      }
    });
    const edges: [number, number][] = [];
    let off = 0;
    for (let l = 0; l < LAYERS.length - 1; l++) {
      const next = off + LAYERS[l];
      for (let i = 0; i < LAYERS[l]; i++) for (let j = 0; j < LAYERS[l + 1]; j++) edges.push([off + i, next + j]);
      off = next;
    }
    const weight = edges.map(() => 0.15 + rand() * 0.35);
    const geo = new THREE.BufferGeometry();
    const p = new Float32Array(edges.length * 6);
    edges.forEach(([a, b], k) => {
      p.set([pos[a].x, pos[a].y, pos[a].z, pos[b].x, pos[b].y, pos[b].z], k * 6);
    });
    geo.setAttribute("position", new THREE.BufferAttribute(p, 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(edges.length * 6), 3));
    return { pos, layerOf, edges, weight, geo };
  }, []);

  const PULSES = 120;
  const pick = useMemo(() => {
    const rand = rng("pick");
    return Array.from({ length: PULSES }, () => rand());
  }, []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const col = useMemo(() => new THREE.Color(), []);
  const ice = useMemo(() => new THREE.Color(C.ice), []);
  const gold = useMemo(() => new THREE.Color(C.gold), []);
  const dim = useMemo(() => new THREE.Color("#2a3348"), []);
  const pulseMat = useMemo(() => new THREE.MeshBasicMaterial({ color: C.ice, toneMapped: false }), []);

  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    if (group.current) group.current.rotation.y = Math.sin(t * 0.12) * 0.35 - 0.25;
    const CYCLE = 4;
    const ph = (t % CYCLE) / CYCLE;
    const forward = ph < 0.5;
    const front = forward ? ph * 2 * (LAYERS.length - 1) : (1 - (ph - 0.5) * 2) * (LAYERS.length - 1);
    if (fwdLabel.current) fwdLabel.current.visible = forward;
    if (bwdLabel.current) bwdLabel.current.visible = !forward;

    // the backward pass strengthens weights a touch
    if (!forward) for (let k = 0; k < data.weight.length; k += 7) data.weight[k] = Math.min(0.95, data.weight[k] + dt * 0.01);
    if (t % (CYCLE * 12) < dt) for (let k = 0; k < data.weight.length; k++) data.weight[k] = 0.15 + ((k * 7919) % 100) / 300;

    const nm = nodes.current;
    if (nm) {
      data.pos.forEach((p, i) => {
        const l = data.layerOf[i];
        const lit = Math.exp(-Math.pow((front - l) * 2.2, 2));
        dummy.position.copy(p);
        dummy.scale.setScalar(1 + lit * 0.7);
        dummy.updateMatrix();
        nm.setMatrixAt(i, dummy.matrix);
        col.copy(dim).lerp(forward ? ice : gold, 0.25 + lit * 0.75);
        nm.setColorAt(i, col);
      });
      nm.instanceMatrix.needsUpdate = true;
      if (nm.instanceColor) nm.instanceColor.needsUpdate = true;
    }

    const c = data.geo.attributes.color as THREE.BufferAttribute;
    data.edges.forEach(([a], k) => {
      const l = data.layerOf[a] + 0.5;
      const lit = Math.exp(-Math.pow((front - l) * 2.4, 2));
      const w = data.weight[k];
      col.copy(forward ? ice : gold).multiplyScalar(w * 0.22 + lit * w * 0.55);
      c.setXYZ(k * 2, col.r, col.g, col.b);
      c.setXYZ(k * 2 + 1, col.r, col.g, col.b);
    });
    c.needsUpdate = true;

    const pm = pulses.current;
    if (pm) {
      pulseMat.color.set(forward ? C.ice : C.gold);
      for (let k = 0; k < PULSES; k++) {
        const layer = Math.min(LAYERS.length - 2, Math.max(0, Math.floor(front)));
        const local = forward ? front - layer : layer + 1 - front;
        let base = 0;
        for (let l = 0; l < layer; l++) base += LAYERS[l] * LAYERS[l + 1];
        const span = LAYERS[layer] * LAYERS[layer + 1];
        const e = data.edges[base + Math.floor(pick[k] * span)];
        if (!e) continue;
        const [a, b] = e;
        const s = Math.min(1, Math.max(0, local));
        dummy.position.lerpVectors(forward ? data.pos[a] : data.pos[b], forward ? data.pos[b] : data.pos[a], s);
        dummy.scale.setScalar(Math.sin(s * Math.PI) * 1.0);
        dummy.updateMatrix();
        pm.setMatrixAt(k, dummy.matrix);
      }
      pm.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <>
      <group ref={group}>
        <lineSegments geometry={data.geo}>
          <lineBasicMaterial vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
        </lineSegments>
        <instancedMesh ref={nodes} args={[undefined, undefined, data.pos.length]}>
          <sphereGeometry args={[0.1, 16, 12]} />
          <meshBasicMaterial toneMapped={false} />
        </instancedMesh>
        <instancedMesh ref={pulses} args={[undefined, undefined, PULSES]} material={pulseMat}>
          <sphereGeometry args={[0.045, 8, 6]} />
        </instancedMesh>
      </group>
      <Label ref={fwdLabel} text="FORWARD PASS →" color={C.iceSoft} height={0.2} position={[0, -2.7, 0]} />
      <Label ref={bwdLabel} text="← BACKWARD · ∂L/∂w" color={C.gold} height={0.2} position={[0, -2.7, 0]} />
    </>
  );
}
