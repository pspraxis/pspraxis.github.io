"use client";
/* eslint-disable react-hooks/immutability -- three.js buffers and objects are mutated every frame by design */

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useSceneFrame as useFrame } from "./warm";
import {
  AMBER,
  BONE,
  GOLD,
  ICE,
  O,
  TMP,
  Ghost,
  Glows,
  Lit,
  Metal,
  Segs,
  Stage,
  clamp01,
  flush,
  fract,
  rng,
  setPoint,
  smooth,
  usePointBuffer,
  useRim,
  type SceneProps,
} from "./kit";

/* ── Mk · Timed-Lane Engine ─────────────────────────────────────────────────
 * Three lanes, each with its own clock. Bits ride them at different rates
 * and flare as they pass the shared timing ring. Past the ring the lanes are
 * still wireframe: the engine is being built.                              */
export function TimedLanes(p: SceneProps) {
  const LANES = [-0.95, 0, 0.95];
  const RATES = [0.55, 0.78, 0.4];
  const PER = 11;
  const N = LANES.length * PER;
  const bits = useRef<THREE.InstancedMesh>(null);
  const ring = useRef<THREE.Mesh>(null);
  const halo = usePointBuffer(LANES.length);
  const pattern = useMemo(() => {
    const r = rng(11);
    return Array.from({ length: N }, () => (r() > 0.5 ? 1 : 0));
  }, [N]);
  const acc = useMemo(() => new THREE.Color(p.accent), [p.accent]);
  const dim = useMemo(() => new THREE.Color(BONE).multiplyScalar(0.55), []);
  const RING_X = -0.4;
  const SOLID_END = 1.7;

  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const m = bits.current;
    if (!m) return;
    LANES.forEach((z, l) => {
      for (let k = 0; k < PER; k++) {
        const i = l * PER + k;
        const x = -4.2 + fract(t * RATES[l] * 0.22 + k / PER) * 8.4;
        const h = pattern[(i + Math.floor(t * RATES[l] * 2)) % N] ? 0.22 : 0.09;
        const past = smooth(SOLID_END - 0.3, SOLID_END + 1.2, x);
        const s = (1 - past * 0.85) * smooth(-4.2, -3.6, x);
        O.position.set(x, 0.07 + h / 2, z);
        O.scale.set(0.2 * s, h * s, 0.22 * s);
        O.rotation.set(0, 0, 0);
        O.updateMatrix();
        m.setMatrixAt(i, O.matrix);
        const near = Math.exp(-Math.pow((x - RING_X) / 0.35, 2));
        TMP.copy(dim).lerp(acc, near).multiplyScalar(1 + near * 2.2);
        m.setColorAt(i, TMP);
      }
    });
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    const tick = Math.pow(1 - fract(t * 1.6), 6);
    if (ring.current) ring.current.scale.setScalar(1 + tick * 0.06);
    LANES.forEach((z, l) => setPoint(halo, l, RING_X, 0.18, z, acc, 0.35 + tick * 0.9));
    flush(halo);
  });

  const solid = SOLID_END + 4.4;
  return (
    <Stage {...p} cam={[4.6, 4.2, 6.4]} target={[0, 0.2, 0]}>
      <mesh position={[0, -0.09, 0]}>
        <boxGeometry args={[9.4, 0.14, 3.7]} />
        <Metal color="#0c0e13" rough={0.55} />
      </mesh>
      {LANES.map((z) => (
        <group key={z} position={[0, 0, z]}>
          <mesh position={[(-4.4 + SOLID_END) / 2, 0.02, 0]}>
            <boxGeometry args={[solid, 0.05, 0.42]} />
            <Metal color="#1a1e27" rough={0.3} metal={0.8} />
          </mesh>
          {[-0.21, 0.21].map((e) => (
            <mesh key={e} position={[(-4.4 + SOLID_END) / 2, 0.05, e]}>
              <boxGeometry args={[solid, 0.012, 0.012]} />
              <Lit color={p.accent} k={0.9} />
            </mesh>
          ))}
          <mesh position={[(SOLID_END + 4.4) / 2, 0.02, 0]}>
            <boxGeometry args={[4.4 - SOLID_END, 0.05, 0.42, 6, 1, 2]} />
            <Ghost color={p.accent} opacity={0.3} />
          </mesh>
        </group>
      ))}
      <mesh ref={ring} position={[RING_X, 0.15, 0]} rotation-y={Math.PI / 2}>
        <torusGeometry args={[1.75, 0.03, 12, 96]} />
        <Lit color={p.accent} k={1.3} />
      </mesh>
      <mesh position={[RING_X, 0.15, 0]} rotation-y={Math.PI / 2}>
        <torusGeometry args={[1.92, 0.008, 8, 96]} />
        <Lit color={BONE} k={0.5} />
      </mesh>
      <instancedMesh ref={bits} args={[undefined, undefined, N]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <Glows geo={halo} size={1.4} />
    </Stage>
  );
}

/* ── Mk · Sajag ──────────────────────────────────────────────────────────────
 * A home under a glass shield. Messages stream in; scams break on the shield
 * in an amber flash, safe ones pass through. A scan ring sweeps the floor.  */
export function SajagShield(p: SceneProps) {
  const N = 30;
  const msgs = usePointBuffer(N);
  const bursts = usePointBuffer(N);
  const scan = useRef<THREE.Mesh>(null);
  const scanMat = useRef<THREE.MeshBasicMaterial>(null);
  const rim = useRim(p.accent, 1.1);
  const seeds = useMemo(() => {
    const r = rng(23);
    return Array.from({ length: N }, () => ({
      th: r() * Math.PI * 2,
      ph: 0.15 + r() * 1.0,
      sp: 0.16 + r() * 0.12,
      off: r(),
      threat: r() < 0.48,
    }));
  }, []);
  const R = 2.15;
  const safe = useMemo(() => new THREE.Color(p.accent), [p.accent]);
  const bad = useMemo(() => new THREE.Color(AMBER), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    seeds.forEach((s, i) => {
      const u = fract(t * s.sp + s.off);
      const r = 5.6 - u * 5.4;
      const dir = [Math.cos(s.th) * Math.cos(s.ph), Math.sin(s.ph), Math.sin(s.th) * Math.cos(s.ph)];
      if (s.threat) {
        const at = Math.max(r, R);
        const hit = r < R;
        setPoint(msgs, i, dir[0] * at, dir[1] * at + 0.1, dir[2] * at, bad, hit ? 0 : 0.9 * smooth(0, 0.1, u));
        const after = (R - r) / 0.9;
        setPoint(bursts, i, dir[0] * R, dir[1] * R + 0.1, dir[2] * R, bad, hit ? Math.max(0, 1 - after) * 2.2 : 0);
      } else {
        const fade = r < R ? smooth(0.5, R, r) : 1;
        setPoint(msgs, i, dir[0] * r, dir[1] * r + 0.1, dir[2] * r, safe, 0.9 * fade * smooth(0, 0.1, u));
        setPoint(bursts, i, 0, -9, 0, safe, 0);
      }
    });
    flush(msgs);
    flush(bursts);
    const u = fract(t / 2.6);
    if (scan.current) scan.current.scale.setScalar(0.4 + u * 2.6);
    if (scanMat.current) scanMat.current.opacity = 0.5 * (1 - u);
  });
  return (
    <Stage {...p} cam={[5.2, 3.6, 6.6]} target={[0, 0.7, 0]}>
      <mesh rotation-x={-Math.PI / 2} position={[0, -0.01, 0]}>
        <circleGeometry args={[3.4, 64]} />
        <Metal color="#0b0d12" rough={0.6} metal={0.4} />
      </mesh>
      <mesh rotation-x={-Math.PI / 2} position={[0, 0.005, 0]}>
        <ringGeometry args={[R - 0.02, R + 0.02, 96]} />
        <Lit color={p.accent} k={1} />
      </mesh>
      <mesh ref={scan} rotation-x={-Math.PI / 2} position={[0, 0.01, 0]}>
        <ringGeometry args={[0.96, 1, 96]} />
        <meshBasicMaterial ref={scanMat} color={p.accent} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      {/* the home */}
      <group position={[0, 0, 0]}>
        <mesh position={[0, 0.36, 0]}>
          <boxGeometry args={[1.05, 0.72, 0.82]} />
          <meshStandardMaterial color="#c9cdd2" roughness={0.7} metalness={0.05} />
        </mesh>
        <mesh position={[0, 0.98, 0]} rotation-y={Math.PI / 4} scale={[1.08, 1, 0.86]}>
          <coneGeometry args={[0.86, 0.56, 4]} />
          <meshStandardMaterial color="#2a2f38" roughness={0.5} metalness={0.3} />
        </mesh>
        {[-0.25, 0.25].map((x) => (
          <mesh key={x} position={[x, 0.42, 0.415]}>
            <planeGeometry args={[0.2, 0.2]} />
            <Lit color="#F2C98A" k={1.1} />
          </mesh>
        ))}
        <mesh position={[0, 0.2, 0.415]}>
          <planeGeometry args={[0.18, 0.4]} />
          <Lit color="#F2C98A" k={0.5} />
        </mesh>
      </group>
      {/* the shield */}
      <mesh material={rim}>
        <sphereGeometry args={[R, 64, 32, 0, Math.PI * 2, 0, Math.PI / 2]} />
      </mesh>
      <mesh>
        <sphereGeometry args={[R + 0.01, 18, 8, 0, Math.PI * 2, 0, Math.PI / 2]} />
        <Ghost color={p.accent} opacity={0.1} />
      </mesh>
      <Glows geo={msgs} size={0.55} />
      <Glows geo={bursts} size={1.5} />
    </Stage>
  );
}

/* ── Mk · Real-time audio-visual zooming ────────────────────────────────────
 * Two microphones 8 cm apart in a room with two voices. A beam reaches for
 * the talker; the interferer's waves fade before they get there.            */
export function VoiceBeam(p: SceneProps) {
  const RINGS = 6;
  const talker = useMemo(() => new THREE.Vector3(-1.9, 0.75, -1.7), []);
  const other = useMemo(() => new THREE.Vector3(2.1, 0.75, -1.9), []);
  const mic = useMemo(() => new THREE.Vector3(0, 0.45, 1.3), []);
  const ringsA = useRef<(THREE.Mesh | null)[]>([]);
  const ringsB = useRef<(THREE.Mesh | null)[]>([]);
  const lobe = useRef<THREE.Mesh>(null);
  const rim = useRim(p.accent, 0.42);
  const lights = usePointBuffer(2);
  const cT = useMemo(() => new THREE.Color(p.accent), [p.accent]);
  const cO = useMemo(() => new THREE.Color(AMBER), []);
  const lobeQ = useMemo(() => {
    const d = talker.clone().sub(mic).normalize();
    return new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
  }, [talker, mic]);
  const lobePos = useMemo(() => mic.clone().lerp(talker, 0.42), [mic, talker]);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let k = 0; k < RINGS; k++) {
      const u = fract(t * 0.32 + k / RINGS);
      const a = ringsA.current[k];
      const b = ringsB.current[k];
      if (a) {
        a.scale.setScalar(0.15 + u * 3.6);
        (a.material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - u) * smooth(0, 0.08, u);
      }
      const v = fract(t * 0.41 + k / RINGS + 0.3);
      if (b) {
        b.scale.setScalar(0.15 + v * 3.6);
        // the beam rejects it: these rings die before reaching the mics
        (b.material as THREE.MeshBasicMaterial).opacity = 0.5 * Math.pow(1 - v, 2.4) * smooth(0, 0.08, v);
      }
    }
    if (lobe.current) {
      const s = 1 + Math.sin(t * 2.2) * 0.04;
      lobe.current.scale.set(0.62 * s, 0.5 * s, 1.85 * s);
    }
    setPoint(lights, 0, talker.x, talker.y, talker.z, cT, 1.2 + Math.sin(t * 5) * 0.2);
    setPoint(lights, 1, other.x, other.y, other.z, cO, 0.7);
    flush(lights);
  });
  return (
    <Stage {...p} cam={[0.6, 4.6, 7.4]} target={[0, 0.4, -0.3]}>
      <mesh rotation-x={-Math.PI / 2}>
        <planeGeometry args={[12, 9]} />
        <Metal color="#0a0c10" rough={0.7} metal={0.3} />
      </mesh>
      {Array.from({ length: RINGS }).map((_, k) => (
        <mesh key={`a${k}`} ref={(m) => { ringsA.current[k] = m; }} position={[talker.x, 0.02, talker.z]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.97, 1, 96]} />
          <meshBasicMaterial color={p.accent} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
      ))}
      {Array.from({ length: RINGS }).map((_, k) => (
        <mesh key={`b${k}`} ref={(m) => { ringsB.current[k] = m; }} position={[other.x, 0.02, other.z]} rotation-x={-Math.PI / 2}>
          <ringGeometry args={[0.97, 1, 96]} />
          <meshBasicMaterial color={AMBER} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </mesh>
      ))}
      {/* voices */}
      <mesh position={talker}>
        <sphereGeometry args={[0.16, 32, 16]} />
        <Lit color={BONE} k={1.2} />
      </mesh>
      <mesh position={other}>
        <sphereGeometry args={[0.14, 32, 16]} />
        <Lit color={AMBER} k={0.8} />
      </mesh>
      {/* phone with two mics */}
      <group position={[0, 0.05, 1.3]}>
        <mesh position={[0, 0.03, 0]}>
          <boxGeometry args={[1.3, 0.06, 0.62]} />
          <Metal color="#14171e" rough={0.25} metal={0.7} />
        </mesh>
        {[-0.4, 0.4].map((x) => (
          <group key={x} position={[x, 0.24, 0]}>
            <mesh>
              <capsuleGeometry args={[0.06, 0.28, 6, 16]} />
              <Metal color="#2a2f39" rough={0.3} metal={0.9} />
            </mesh>
            <mesh position={[0, 0.22, 0]}>
              <sphereGeometry args={[0.05, 16, 8]} />
              <Lit color={p.accent} k={1.4} />
            </mesh>
          </group>
        ))}
      </group>
      <mesh ref={lobe} position={lobePos} quaternion={lobeQ} material={rim}>
        <sphereGeometry args={[1, 48, 24]} />
      </mesh>
      <Segs pts={[mic.x, mic.y, mic.z, talker.x, talker.y, talker.z]} color={p.accent} opacity={0.5} additive />
      <Glows geo={lights} size={1.3} />
    </Stage>
  );
}

/* ── Mk · RTL Libraries ─────────────────────────────────────────────────────
 * One command, thirty cells. A script head moves over the floorplan and
 * drops each standard cell into its row: diffusion, poly, metal rails.     */
export function CellScript(p: SceneProps) {
  const COLS = 6;
  const ROWS = 5;
  const N = COLS * ROWS;
  const LOOP = 10;
  const base = useRef<THREE.InstancedMesh>(null);
  const poly = useRef<THREE.InstancedMesh>(null);
  const rails = useRef<THREE.InstancedMesh>(null);
  const head = useRef<THREE.Group>(null);
  const flash = usePointBuffer(N);
  const beam = useRef<THREE.Mesh>(null);
  const acc = useMemo(() => new THREE.Color(p.accent), [p.accent]);
  const cell = (i: number) => {
    const c = i % COLS;
    const r = Math.floor(i / COLS);
    // serpentine: the script walks each row and comes back on the next
    const cc = r % 2 ? COLS - 1 - c : c;
    return [(cc - (COLS - 1) / 2) * 1.02, (r - (ROWS - 1) / 2) * 0.92] as const;
  };
  useFrame(({ clock }) => {
    const t = clock.elapsedTime % LOOP;
    const sink = smooth(9.1, 9.8, t);
    for (let i = 0; i < N; i++) {
      const [x, z] = cell(i);
      const t0 = 0.5 + i * 0.27;
      const d = clamp01((t - t0) / 0.38);
      const drop = 1 - (1 - d) * (1 - d) * (1 - d);
      const y = (1 - drop) * 2.6 - sink * 0.4;
      const s = (d > 0 ? 1 : 0) * (1 - sink);
      O.rotation.set(0, (1 - drop) * 1.2, 0);
      O.position.set(x, y + 0.06, z);
      O.scale.set(0.86 * s, 0.1 * s, 0.78 * s);
      O.updateMatrix();
      base.current?.setMatrixAt(i, O.matrix);
      for (let k = 0; k < 3; k++) {
        O.position.set(x + (k - 1) * 0.24, y + 0.13, z);
        O.scale.set(0.06 * s, 0.06 * s, 0.66 * s);
        O.updateMatrix();
        poly.current?.setMatrixAt(i * 3 + k, O.matrix);
      }
      for (let k = 0; k < 2; k++) {
        O.position.set(x, y + 0.19, z + (k ? 0.33 : -0.33));
        O.scale.set(0.9 * s, 0.035 * s, 0.09 * s);
        O.updateMatrix();
        rails.current?.setMatrixAt(i * 2 + k, O.matrix);
      }
      const f = d > 0 ? Math.exp(-(t - t0 - 0.38) * 3.2) : 0;
      setPoint(flash, i, x, 0.3, z, acc, d >= 1 ? f * 1.4 : 0);
    }
    for (const m of [base.current, poly.current, rails.current]) if (m) m.instanceMatrix.needsUpdate = true;
    flush(flash);
    const cur = Math.min(N - 1, Math.max(0, Math.floor((t - 0.5) / 0.27)));
    const [hx, hz] = cell(cur);
    if (head.current) {
      head.current.position.x += (hx - head.current.position.x) * 0.25;
      head.current.position.z += (hz - head.current.position.z) * 0.25;
      head.current.visible = t < 0.5 + N * 0.27 + 0.4;
    }
    if (beam.current) (beam.current.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.25 * Math.sin(t * 20);
  });
  return (
    <Stage {...p} cam={[4.2, 6.2, 6.2]} target={[0, 0, 0.1]}>
      <mesh position={[0, -0.06, 0]}>
        <boxGeometry args={[7, 0.1, 5.4]} />
        <Metal color="#0c0e13" rough={0.5} />
      </mesh>
      <gridHelper args={[6.6, 22, "#1c2230", "#141821"]} position={[0, 0.0, 0]} />
      <instancedMesh ref={base} args={[undefined, undefined, N]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <Metal color="#1d2230" rough={0.35} metal={0.6} />
      </instancedMesh>
      <instancedMesh ref={poly} args={[undefined, undefined, N * 3]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <Lit color={ICE} k={0.55} />
      </instancedMesh>
      <instancedMesh ref={rails} args={[undefined, undefined, N * 2]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshStandardMaterial color={GOLD} roughness={0.25} metalness={1} emissive={GOLD} emissiveIntensity={0.25} />
      </instancedMesh>
      <group ref={head} position={[0, 0, 0]}>
        <mesh position={[0, 2.2, 0]}>
          <octahedronGeometry args={[0.16]} />
          <Lit color={p.accent} k={1.6} />
        </mesh>
        <mesh ref={beam} position={[0, 1.15, 0]}>
          <cylinderGeometry args={[0.012, 0.012, 2.1, 6]} />
          <meshBasicMaterial color={p.accent} transparent toneMapped={false} />
        </mesh>
      </group>
      <Glows geo={flash} size={1.2} />
    </Stage>
  );
}

/* ── Mk · Neural Nets from scratch ──────────────────────────────────────────
 * A network with no framework under it. Signals run forward through every
 * hand-written layer and light the symbol it reads: + − × ÷.               */
function Symbol({ kind, color }: { kind: number; color: string }) {
  const bar = (key: string, rz = 0, y = 0, w = 0.72) => (
    <mesh key={key} rotation-z={rz} position={[0, y, 0]}>
      <boxGeometry args={[w, 0.13, 0.13]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9} roughness={0.3} metalness={0.6} toneMapped={false} />
    </mesh>
  );
  const dot = (key: string, y: number) => (
    <mesh key={key} position={[0, y, 0]}>
      <sphereGeometry args={[0.1, 20, 10]} />
      <meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.9} toneMapped={false} />
    </mesh>
  );
  if (kind === 0) return <group>{[bar("h"), bar("v", Math.PI / 2)]}</group>;
  if (kind === 1) return <group>{bar("h")}</group>;
  if (kind === 2) return <group>{[bar("a", Math.PI / 4), bar("b", -Math.PI / 4)]}</group>;
  return <group>{[bar("h"), dot("u", 0.3), dot("d", -0.3)]}</group>;
}

export function ScratchNet(p: SceneProps) {
  const layers = useMemo(() => {
    const grid = (x: number, cols: number, rows: number, gap: number) => {
      const out: number[][] = [];
      for (let r = 0; r < rows; r++)
        for (let c = 0; c < cols; c++) out.push([x, (r - (rows - 1) / 2) * gap + 1.0, (c - (cols - 1) / 2) * gap]);
      return out;
    };
    return [grid(-2.5, 2, 3, 0.62), grid(-0.7, 2, 4, 0.55), grid(1.0, 2, 2, 0.62)];
  }, []);
  const nodes = useMemo(() => layers.flat(), [layers]);
  const edges = useMemo(() => {
    const pts: number[] = [];
    for (let l = 0; l < 2; l++) for (const a of layers[l]) for (const b of layers[l + 1]) pts.push(...a, ...b);
    return pts;
  }, [layers]);
  const P = 36;
  const pulses = usePointBuffer(P);
  const nodeMesh = useRef<THREE.InstancedMesh>(null);
  const sym = useRef<(THREE.Group | null)[]>([]);
  const routes = useMemo(() => {
    const r = rng(5);
    return Array.from({ length: P }, () => ({ a: Math.floor(r() * 6), b: Math.floor(r() * 8), off: r() * 0.4 }));
  }, []);
  const acc = useMemo(() => new THREE.Color(p.accent), [p.accent]);
  const bone = useMemo(() => new THREE.Color(BONE), []);
  const tmpV = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const CYCLE = 2.6;
    const active = Math.floor(t / CYCLE) % 4;
    const u = fract(t / CYCLE);
    routes.forEach((r, i) => {
      const v = clamp01((u - r.off * 0.3) / 0.75);
      const A = layers[0][r.a];
      const B = layers[1][r.b];
      const C = layers[2][active];
      if (v < 0.5) tmpV.fromArray(A).lerp(new THREE.Vector3().fromArray(B), v * 2);
      else tmpV.fromArray(B).lerp(new THREE.Vector3().fromArray(C), (v - 0.5) * 2);
      const k = v > 0 && v < 1 ? 1 : 0;
      setPoint(pulses, i, tmpV.x, tmpV.y, tmpV.z, v > 0.5 ? acc : bone, k * 0.9);
    });
    flush(pulses);
    const m = nodeMesh.current;
    if (m) {
      nodes.forEach((n, i) => {
        const out = i >= 14 ? i - 14 : -1;
        const on = out === active ? smooth(0.6, 0.85, u) : 0;
        O.position.fromArray(n);
        O.scale.setScalar(0.1 * (1 + on * 0.7));
        O.rotation.set(0, 0, 0);
        O.updateMatrix();
        m.setMatrixAt(i, O.matrix);
        TMP.copy(bone).multiplyScalar(0.55).lerp(acc, on).multiplyScalar(1 + on * 1.5);
        m.setColorAt(i, TMP);
      });
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    sym.current.forEach((g, k) => {
      if (!g) return;
      const on = k === active ? smooth(0.62, 0.8, u) * (1 - smooth(0.95, 1, u)) : 0;
      g.visible = on > 0.01;
      g.scale.setScalar(0.3 + on * 0.7);
      g.rotation.y = t * 0.8;
    });
  });
  return (
    <Stage {...p} cam={[1.4, 2.6, 7.8]} target={[0.2, 1.0, 0]}>
      <Segs pts={edges} color={ICE} opacity={0.13} additive />
      <instancedMesh ref={nodeMesh} args={[undefined, undefined, nodes.length]} frustumCulled={false}>
        <sphereGeometry args={[1, 24, 12]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <Glows geo={pulses} size={0.32} />
      <group position={[2.75, 1.0, 0]}>
        {[0, 1, 2, 3].map((k) => (
          <group key={k} ref={(g) => { sym.current[k] = g; }}>
            <Symbol kind={k} color={p.accent} />
          </group>
        ))}
      </group>
      <mesh position={[2.75, 1.0, 0]} rotation-y={Math.PI / 2}>
        <torusGeometry args={[0.72, 0.008, 8, 64]} />
        <Lit color={p.accent} k={0.5} />
      </mesh>
    </Stage>
  );
}

/* ── Mk · Air purifier & cooler ─────────────────────────────────────────────
 * Dusty air is pulled through a falling curtain of water. The dust drops
 * into the sump; cool, clean air leaves through the fan on the other side.  */
export function WaterCurtain(p: SceneProps) {
  const DROPS = 110;
  const AIR = 60;
  const drops = useRef<THREE.InstancedMesh>(null);
  const air = usePointBuffer(AIR);
  const dust = usePointBuffer(AIR);
  const fan = useRef<THREE.Group>(null);
  const seeds = useMemo(() => {
    const r = rng(31);
    return {
      d: Array.from({ length: DROPS }, () => [r() * 0.16 - 0.08, r() * 2.8 - 1.4, r(), 0.8 + r() * 0.5]),
      a: Array.from({ length: AIR }, () => [r() * 1.9 + 0.35, r() * 2.4 - 1.2, r(), 0.12 + r() * 0.05, r() < 0.6 ? 1 : 0]),
    };
  }, []);
  const dirty = useMemo(() => new THREE.Color(AMBER), []);
  const clean = useMemo(() => new THREE.Color(p.accent).lerp(new THREE.Color(BONE), 0.3), [p.accent]);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    const m = drops.current;
    if (m) {
      seeds.d.forEach(([x, z, off, sp], i) => {
        const y = 2.45 - fract(t * sp * 0.9 + off) * 2.3;
        O.position.set(x, y, z);
        O.rotation.set(0, 0, 0);
        O.scale.set(0.014, 0.24, 0.014);
        O.updateMatrix();
        m.setMatrixAt(i, O.matrix);
      });
      m.instanceMatrix.needsUpdate = true;
    }
    seeds.a.forEach(([y, z, off, sp, isDust], i) => {
      const u = fract(t * sp + off);
      const x = -4 + u * 8;
      const crossed = x > 0;
      TMP.copy(dirty).lerp(clean, smooth(-0.2, 0.6, x));
      setPoint(air, i, x, y + Math.sin(u * 9 + off * 6) * 0.05, z, TMP, 0.75 * smooth(0, 0.06, u) * (1 - smooth(0.92, 1, u)));
      if (isDust && crossed) {
        const fall = clamp01((x - 0) / 1.2);
        setPoint(dust, i, 0.05, y - (y - 0.18) * fall, z, dirty, (1 - fall) * 0.9);
      } else setPoint(dust, i, 0, -9, 0, dirty, 0);
    });
    flush(air);
    flush(dust);
    if (fan.current) fan.current.rotation.x += dt * 9;
  });
  return (
    <Stage {...p} cam={[3.2, 3.6, 8.6]} target={[0.5, 1.0, 0]}>
      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[9, 0.1, 4.2]} />
        <Metal color="#0b0d11" rough={0.65} metal={0.3} />
      </mesh>
      {/* sump */}
      <mesh position={[0, 0.08, 0]}>
        <boxGeometry args={[0.8, 0.18, 3.2]} />
        <Metal color="#1a1f28" rough={0.3} metal={0.8} />
      </mesh>
      <mesh position={[0, 0.18, 0]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.7, 3.1]} />
        <Lit color={p.accent} k={0.35} opacity={0.7} />
      </mesh>
      {/* spray bar */}
      <mesh position={[0, 2.5, 0]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.06, 0.06, 3.1, 16]} />
        <Metal color="#2b313d" rough={0.25} metal={0.9} />
      </mesh>
      {/* frame */}
      <Segs
        pts={[-0.4, 0.18, -1.6, -0.4, 2.55, -1.6, 0.4, 0.18, -1.6, 0.4, 2.55, -1.6, -0.4, 0.18, 1.6, -0.4, 2.55, 1.6, 0.4, 0.18, 1.6, 0.4, 2.55, 1.6, -0.4, 2.55, -1.6, 0.4, 2.55, -1.6, -0.4, 2.55, 1.6, 0.4, 2.55, 1.6]}
        color={BONE}
        opacity={0.2}
      />
      <instancedMesh ref={drops} args={[undefined, undefined, DROPS]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial color={p.accent} transparent opacity={0.6} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      {/* outlet fan, running in reverse to pull air through */}
      <group position={[2.4, 1.3, 0]} rotation-z={0}>
        <mesh rotation-y={Math.PI / 2}>
          <torusGeometry args={[0.95, 0.06, 12, 64]} />
          <Metal color="#2a2f3a" rough={0.3} metal={0.85} />
        </mesh>
        <group ref={fan}>
          {[0, 1, 2, 3, 4].map((k) => (
            <mesh key={k} rotation-x={(k / 5) * Math.PI * 2} position={[0, 0, 0]}>
              <boxGeometry args={[0.03, 0.82, 0.24]} />
              <meshStandardMaterial color="#3a414f" roughness={0.35} metalness={0.8} />
            </mesh>
          ))}
          <mesh rotation-z={Math.PI / 2}>
            <cylinderGeometry args={[0.13, 0.13, 0.14, 20]} />
            <Metal color="#4a5262" rough={0.3} metal={0.9} />
          </mesh>
        </group>
      </group>
      <Glows geo={air} size={0.22} />
      <Glows geo={dust} size={0.2} />
    </Stage>
  );
}

/* ── Mk · ORBIT ──────────────────────────────────────────────────────────────
 * Qubits on a torus (the gross code lives on one). Errors light in pairs and
 * get matched; one small pattern repeats around the ring under cyclic
 * shifts, the symmetry the decoder is being built to exploit.              */
export function TorusCode(p: SceneProps) {
  const U = 30;
  const V = 9;
  const R = 1.9;
  const r = 0.72;
  const at = (u: number, v: number, lift = 0) => {
    const a = (u / U) * Math.PI * 2;
    const b = (v / V) * Math.PI * 2;
    const rr = r + lift;
    return [(R + rr * Math.cos(b)) * Math.cos(a), rr * Math.sin(b), (R + rr * Math.cos(b)) * Math.sin(a)];
  };
  const grid = useMemo(() => {
    const pts: number[] = [];
    for (let u = 0; u < U; u++)
      for (let v = 0; v < V; v++) {
        pts.push(...at(u, v), ...at(u + 1, v), ...at(u, v), ...at(u, v + 1));
      }
    return pts;
  }, []);
  const qubits = useRef<THREE.InstancedMesh>(null);
  const spin = useRef<THREE.Group>(null);
  const PAIRS = 4;
  const arcs = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(PAIRS * 16 * 2 * 3), 3));
    return g;
  }, []);
  const arcMat = useRef<THREE.LineBasicMaterial>(null);
  const acc = useMemo(() => new THREE.Color(p.accent), [p.accent]);
  const dim = useMemo(() => new THREE.Color(BONE).multiplyScalar(0.2), []);
  const err = useMemo(() => new THREE.Color(AMBER), []);
  const MOTIF = [
    [0, 0],
    [1, 1],
    [1, -1],
    [2, 0],
  ];
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime;
    if (spin.current) spin.current.rotation.y += dt * 0.12;
    const m = qubits.current;
    if (!m) return;
    const round = Math.floor(t / 1.6);
    const ru = fract(t / 1.6);
    const rr = rng(round * 97 + 3);
    const pairs = Array.from({ length: PAIRS }, () => {
      const u = Math.floor(rr() * U);
      const v = Math.floor(rr() * V);
      return [u, v, (u + 1 + Math.floor(rr() * 2)) % U, (v + Math.floor(rr() * 3) - 1 + V) % V];
    });
    const shift = Math.floor(t * 2.2) % (U / 3);
    const errOn = Math.sin(Math.min(1, ru * 1.4) * Math.PI);
    for (let u = 0; u < U; u++)
      for (let v = 0; v < V; v++) {
        const i = u * V + v;
        const [x, y, z] = at(u, v);
        let k = 0;
        const base = shift * 3;
        for (const [du, dv] of MOTIF) if ((base + du) % U === u && (dv + V) % V === v) k = 1;
        let e = 0;
        for (const [a, b, c, d] of pairs) if ((a === u && b === v) || (c === u && d === v)) e = errOn;
        O.position.set(x, y, z);
        O.scale.setScalar(0.055 * (1 + k * 0.8 + e * 0.9));
        O.rotation.set(0, 0, 0);
        O.updateMatrix();
        m.setMatrixAt(i, O.matrix);
        TMP.copy(dim).lerp(acc, k).lerp(err, e).multiplyScalar(1 + k * 1.2 + e * 1.6);
        m.setColorAt(i, TMP);
      }
    m.instanceMatrix.needsUpdate = true;
    if (m.instanceColor) m.instanceColor.needsUpdate = true;
    // matching arcs lifted off the surface
    const arr = arcs.attributes.position.array as Float32Array;
    let w = 0;
    for (const [a, b, c, d] of pairs) {
      for (let s = 0; s < 16; s++) {
        for (const q of [s, s + 1]) {
          const f = q / 16;
          const lift = Math.sin(f * Math.PI) * 0.35;
          let du = c - a;
          if (du > U / 2) du -= U;
          const pt = at(a + du * f, b + (d - b) * f, lift);
          arr[w++] = pt[0];
          arr[w++] = pt[1];
          arr[w++] = pt[2];
        }
      }
    }
    arcs.attributes.position.needsUpdate = true;
    if (arcMat.current) arcMat.current.opacity = 0.9 * smooth(0.3, 0.55, ru) * (1 - smooth(0.8, 1, ru));
  });
  return (
    <Stage {...p} cam={[0, 5.4, 8.6]} target={[0, 0.0, 0]} sway={0.05}>
      <group ref={spin} rotation-x={0.12}>
        <Segs pts={grid} color={ICE} opacity={0.16} additive />
        <mesh rotation-x={Math.PI / 2}>
          <torusGeometry args={[R, r - 0.03, 32, 96]} />
          <meshStandardMaterial color="#0d1018" roughness={0.35} metalness={0.7} transparent opacity={0.85} />
        </mesh>
        <mesh rotation-x={Math.PI / 2}>
          <torusGeometry args={[R, r + 0.32, 12, 48]} />
          <Ghost color={p.accent} opacity={0.08} />
        </mesh>
        <instancedMesh ref={qubits} args={[undefined, undefined, U * V]} frustumCulled={false}>
          <sphereGeometry args={[1, 12, 8]} />
          <meshBasicMaterial toneMapped={false} />
        </instancedMesh>
        <lineSegments geometry={arcs} frustumCulled={false}>
          <lineBasicMaterial ref={arcMat} color={GOLD} transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
        </lineSegments>
      </group>
    </Stage>
  );
}

