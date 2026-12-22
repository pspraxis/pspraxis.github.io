"use client";

import React, { useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, type SceneProps } from "../kit";
import { COMPOSITES, TRACK_Y } from "../../cells/data";
import { buildLayout, type Shape } from "../../cells/geom";

/**
 * RTL Libraries: one command builds a cell. The D latch's four nand2 leaves
 * drop onto the die one after another and abut into one strip (rails and
 * N-well join), then the Metal2 risers and Metal3 tracks route them and
 * signals run along the tracks. Geometry is the library's layout plan.
 */
export default function CellScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[0.6, 6.6, 8.2]} target={[0.8, -0.4, 0]} bloom={0.75}>
      <group position={[1.5, 0.2, -0.4]} rotation={[0, -0.12, 0]} scale={0.92}>
        <Strip still={props.reducedMotion} />
        <Label text="$ bash rtl.sh run cmos/dlatch" color={C.iceSoft} height={0.26} align="left" position={[-4.3, 0.02, -2.15]} rotation={[-Math.PI / 2, 0, 0]} />
        <Label text="DLATCH_CMOS · 8.4 × 2.6 µm · 16 T" color={C.gold} height={0.2} align="left" position={[-4.3, 0.02, 1.75]} rotation={[-Math.PI / 2, 0, 0]} />
      </group>
    </Stage>
  );
}

const PERIOD = 15;
const LAYER_H: Record<string, [number, number]> = {
  tap: [0.0, 0.05],
  ndiff: [0.0, 0.06],
  pdiff: [0.0, 0.06],
  poly: [0.06, 0.1],
  m1: [0.12, 0.16],
  via: [0.12, 0.34],
  m2: [0.2, 0.24],
  m3: [0.3, 0.34],
};
const LAYER_COL: Record<string, string> = {
  tap: "#4a4f5a",
  ndiff: "#57c3a0",
  pdiff: "#d6a35e",
  poly: "#6fd67f",
  m1: C.ice,
  via: "#E8A86C",
  m2: "#E8A86C",
  m3: "#C9A2FF",
};

interface Box {
  layer: string;
  group: number;
  cx: number;
  cz: number;
  sx: number;
  sz: number;
}

const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

function Strip({ still }: { still: boolean }) {
  const comp = COMPOSITES.find((c) => c.id === "dlatch")!;
  const geo = useMemo(() => buildLayout(comp), [comp]);
  const W = geo.W;
  const ox = -W / 2;
  const oz = 1.09; // layout y = 1.09 at the strip's middle

  const boxes = useMemo(() => {
    const out: Box[] = [];
    const add = (s: Shape, x1: number, y1: number, x2: number, y2: number) =>
      out.push({ layer: s.layer, group: s.group, cx: ox + (x1 + x2) / 2, cz: oz - (y1 + y2) / 2, sx: Math.max(0.03, Math.abs(x2 - x1)), sz: Math.max(0.03, Math.abs(y2 - y1)) });
    for (const s of geo.shapes) {
      if (s.t === "rect") add(s, s.x1, s.y1, s.x2, s.y2);
      else
        for (let i = 1; i < s.pts.length; i++) {
          const [a, b] = [s.pts[i - 1], s.pts[i]];
          const h = s.w / 2;
          add(s, Math.min(a[0], b[0]) - h, Math.min(a[1], b[1]) - h, Math.max(a[0], b[0]) + h, Math.max(a[1], b[1]) + h);
        }
    }
    return out;
  }, [geo, ox]);

  const mats = useMemo(() => {
    const m: Record<string, THREE.MeshStandardMaterial> = {};
    for (const [k, col] of Object.entries(LAYER_COL)) {
      m[k] = new THREE.MeshStandardMaterial({ color: col, emissive: col, emissiveIntensity: k === "m3" ? 0.55 : k === "m1" ? 0.25 : 0.35, roughness: 0.45, metalness: 0.3, transparent: true, opacity: 0.94 });
    }
    return m;
  }, []);
  const unit = useMemo(() => new THREE.BoxGeometry(1, 1, 1), []);
  const groups = useRef<(THREE.Group | null)[]>([]);
  const routing = useRef<THREE.Group>(null);
  const pulses = useRef<THREE.InstancedMesh>(null);
  const railMat = useMemo(() => new THREE.MeshStandardMaterial({ color: C.ice, emissive: C.ice, emissiveIntensity: 0.5, roughness: 0.4 }), []);
  const dummy = useMemo(() => new THREE.Object3D(), []);
  const NG = comp.cells.length;
  const tracks = Object.values(comp.tracks);

  useFrame((st) => {
    const t = still ? PERIOD * 0.6 : st.clock.elapsedTime % PERIOD;
    const fade = t > PERIOD - 1 ? 1 - (t - (PERIOD - 1)) : 1;
    for (let g = 0; g < NG; g++) {
      const grp = groups.current[g];
      if (!grp) continue;
      const k = ease((t - 0.4 - g * 0.9) / 0.9);
      grp.position.y = (1 - k) * 3.2 + (1 - fade) * 2.4;
      grp.visible = k > 0.001 && fade > 0.02;
    }
    const r = routing.current;
    if (r) {
      const k = ease((t - (0.6 + NG * 0.9)) / 1.4);
      r.scale.set(Math.max(0.001, k), 1, 1);
      r.position.x = ox * (1 - k);
      r.visible = k > 0.001 && fade > 0.02;
      r.position.y = (1 - fade) * 2.4;
    }
    const p = pulses.current;
    if (p) {
      const start = 0.6 + NG * 0.9 + 1.4;
      tracks.forEach((ti, i) => {
        const ph = (t - start - i * 0.35) / 1.6;
        const on = ph > 0 && fade > 0.5;
        const u = ((ph % 1) + 1) % 1;
        dummy.position.set(ox + 0.1 + u * (W - 0.2), 0.4, oz - TRACK_Y[ti]);
        dummy.scale.setScalar(on ? 0.075 : 0.0001);
        dummy.updateMatrix();
        p.setMatrixAt(i, dummy.matrix);
      });
      p.instanceMatrix.needsUpdate = true;
    }
  });

  return (
    <group>
      {/* die / substrate */}
      <mesh position={[0, -0.06, 0]}>
        <boxGeometry args={[W + 1.6, 0.08, 4.4]} />
        <meshStandardMaterial color="#07080c" roughness={0.9} metalness={0.2} />
      </mesh>
      {/* faint grid */}
      <gridHelper args={[W + 1.6, Math.round((W + 1.6) * 2), "#1b2030", "#11141d"]} position={[0, -0.015, 0]} scale={[1, 1, 4.4 / (W + 1.6)]} />
      {/* leaves */}
      {Array.from({ length: NG }, (_, g) => (
        <group key={g} ref={(el) => void (groups.current[g] = el)}>
          {/* this leaf's rails + n-well, so they join when leaves abut */}
          {(() => {
            let x0 = 0;
            for (let i = 0; i < g; i++) x0 += 2.1;
            const cx = ox + x0 + 1.05;
            return (
              <>
                <mesh position={[cx, 0.14, oz + 0.16]} scale={[2.1, 0.05, 0.12]} geometry={unit} material={railMat} />
                <mesh position={[cx, 0.14, oz - 2.34]} scale={[2.1, 0.05, 0.12]} geometry={unit} material={railMat} />
                <mesh position={[cx, 0.005, oz - 1.82]} scale={[2.1, 0.01, 1.16]} geometry={unit}>
                  <meshBasicMaterial color="#9b86ff" transparent opacity={0.08} depthWrite={false} />
                </mesh>
              </>
            );
          })()}
          {boxes
            .filter((b) => b.group === g)
            .map((b, i) => {
              const [y0, y1] = LAYER_H[b.layer];
              return <mesh key={i} geometry={unit} material={mats[b.layer]} position={[b.cx, (y0 + y1) / 2, b.cz]} scale={[b.sx, y1 - y0, b.sz]} />;
            })}
        </group>
      ))}
      {/* routing: metal2 risers, vias and metal3 tracks */}
      <group ref={routing}>
        {boxes
          .filter((b) => b.group === NG)
          .map((b, i) => {
            const [y0, y1] = LAYER_H[b.layer];
            return <mesh key={i} geometry={unit} material={mats[b.layer]} position={[b.cx, (y0 + y1) / 2, b.cz]} scale={[b.sx, y1 - y0, b.sz]} />;
          })}
      </group>
      <instancedMesh ref={pulses} args={[undefined, undefined, tracks.length]}>
        <sphereGeometry args={[1, 16, 16]} />
        <meshBasicMaterial color={C.gold} toneMapped={false} />
      </instancedMesh>
    </group>
  );
}
