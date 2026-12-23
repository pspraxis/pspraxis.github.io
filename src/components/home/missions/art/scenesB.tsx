"use client";
/* eslint-disable react-hooks/immutability -- three.js buffers and objects are mutated every frame by design */

import React, { useMemo, useRef } from "react";
import * as THREE from "three";
import { useSceneFrame as useFrame } from "./warm";
import {
  AMBER,
  AQUA,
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
  along,
  clamp01,
  flush,
  fract,
  rng,
  setPoint,
  smooth,
  useLine,
  usePointBuffer,
  type SceneProps,
} from "./kit";

/* ── Mk · YOLOv3-Tiny accelerator ───────────────────────────────────────────
 * A small FPGA looks up at a frame. Objects move; boxes snap onto them on
 * the detector's grid, every number in 16-bit fixed point.                */
export function FixedPointEyes(p: SceneProps) {
  const FR = { w: 3.8, h: 2.4 };
  const objs = useRef<(THREE.Mesh | null)[]>([]);
  const boxes = useRef<(THREE.LineLoop | null)[]>([]);
  const lag = useRef([
    [0, 0],
    [0, 0],
    [0, 0],
  ]);
  const gridPts = useMemo(() => {
    const pts: number[] = [];
    const nx = 13;
    const ny = 8;
    for (let i = 0; i <= nx; i++) {
      const x = -FR.w / 2 + (i / nx) * FR.w;
      pts.push(x, -FR.h / 2, 0, x, FR.h / 2, 0);
    }
    for (let j = 0; j <= ny; j++) {
      const y = -FR.h / 2 + (j / ny) * FR.h;
      pts.push(-FR.w / 2, y, 0, FR.w / 2, y, 0);
    }
    return pts;
  }, [FR.w, FR.h]);
  const loop = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute([-0.5, -0.5, 0, 0.5, -0.5, 0, 0.5, 0.5, 0, -0.5, 0.5, 0], 3));
    return g;
  }, []);
  const SIZES = [
    [0.7, 0.7],
    [0.62, 0.8],
    [0.8, 0.6],
  ];
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const path = [
      [Math.sin(t * 0.5) * 1.2, Math.sin(t * 0.8) * 0.5],
      [Math.cos(t * 0.37 + 1) * 1.3, Math.sin(t * 0.55 + 2) * 0.55],
      [Math.sin(t * 0.29 + 4) * 1.1, Math.cos(t * 0.71) * 0.5],
    ];
    path.forEach(([x, y], i) => {
      const o = objs.current[i];
      if (o) {
        o.position.set(x, y, 0.35);
        o.rotation.set(t * 0.6 + i, t * 0.4, 0);
      }
      // the detector's answer is a step behind and snaps to its grid
      const L = lag.current[i];
      const cell = FR.w / 13 / 2;
      const gx = Math.round(x / cell) * cell;
      const gy = Math.round(y / cell) * cell;
      L[0] += (gx - L[0]) * 0.18;
      L[1] += (gy - L[1]) * 0.18;
      const b = boxes.current[i];
      if (b) {
        b.position.set(L[0], L[1], 0.36);
        const pulse = 1 + Math.sin(t * 6 + i) * 0.02;
        b.scale.set(SIZES[i][0] * pulse, SIZES[i][1] * pulse, 1);
      }
    });
  });
  return (
    <Stage {...p} cam={[3.8, 3.4, 8.8]} target={[0, 0.9, 0]}>
      {/* board */}
      <mesh position={[0, -0.05, 0.9]}>
        <boxGeometry args={[4.6, 0.1, 2.6]} />
        <meshStandardMaterial color="#0b1612" roughness={0.45} metalness={0.2} />
      </mesh>
      <mesh position={[0, 0.07, 0.9]}>
        <boxGeometry args={[1.0, 0.14, 1.0]} />
        <Metal color="#12141a" rough={0.3} metal={0.6} />
      </mesh>
      <mesh position={[0, 0.145, 0.9]} rotation-x={-Math.PI / 2}>
        <planeGeometry args={[0.6, 0.6]} />
        <Lit color={p.accent} k={0.35} />
      </mesh>
      {Array.from({ length: 22 }).map((_, i) => (
        <mesh key={i} position={[-2.1 + i * 0.2, 0.02, 2.1]}>
          <boxGeometry args={[0.08, 0.04, 0.16]} />
          <meshStandardMaterial color={GOLD} metalness={1} roughness={0.25} />
        </mesh>
      ))}
      {/* view frustum from chip to frame */}
      <Segs
        pts={[0, 0.16, 0.9, -FR.w / 2, 1.1 - FR.h / 2, -0.6, 0, 0.16, 0.9, FR.w / 2, 1.1 - FR.h / 2, -0.6, 0, 0.16, 0.9, -FR.w / 2, 1.1 + FR.h / 2, -0.6, 0, 0.16, 0.9, FR.w / 2, 1.1 + FR.h / 2, -0.6]}
        color={p.accent}
        opacity={0.16}
        additive
      />
      {/* the frame it sees */}
      <group position={[0, 1.1, -0.6]}>
        <mesh>
          <planeGeometry args={[FR.w, FR.h]} />
          <meshStandardMaterial color="#0a0d14" roughness={0.6} metalness={0.2} transparent opacity={0.92} />
        </mesh>
        <group position={[0, 0, 0.01]}>
          <Segs pts={gridPts} color={ICE} opacity={0.1} />
        </group>
        {[0, 1, 2].map((i) => (
          <mesh key={i} ref={(m) => { objs.current[i] = m; }}>
            {i === 0 ? <icosahedronGeometry args={[0.26, 0]} /> : i === 1 ? <boxGeometry args={[0.36, 0.36, 0.36]} /> : <coneGeometry args={[0.24, 0.44, 5]} />}
            <meshStandardMaterial color={[BONE, "#bfc6d4", "#d8cfbf"][i]} roughness={0.35} metalness={0.3} />
          </mesh>
        ))}
        {[0, 1, 2].map((i) => (
          <lineLoop key={`b${i}`} ref={(l) => { boxes.current[i] = l; }} geometry={loop}>
            <lineBasicMaterial color={p.accent} toneMapped={false} />
          </lineLoop>
        ))}
      </group>
    </Stage>
  );
}

/* ── Mk · Harvard processor ─────────────────────────────────────────────────
 * Instruction memory on one side, data memory on the other, each with its
 * own road to the core: the core never waits for one to use the other.     */
export function TwoRoads(p: SceneProps) {
  const N = 26;
  const flow = usePointBuffer(N * 2);
  const core = useRef<(THREE.Mesh | null)[]>([]);
  const ins = useMemo(() => new THREE.Color(ICE), []);
  const dat = useMemo(() => new THREE.Color(GOLD), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < N; i++) {
      // instruction fetches: one way, memory → core
      const u = fract(t * 0.45 + i / N);
      setPoint(flow, i, -2.3 + u * 1.65, 0.42, -0.12 + (i % 3) * 0.12, ins, 0.8 * Math.sin(u * Math.PI));
      // data: loads and stores, both ways, at the same time
      const back = i % 2 === 1;
      const v = fract(t * 0.38 + i / N);
      const x = back ? 0.65 + v * 1.65 : 2.3 - v * 1.65;
      setPoint(flow, N + i, x, 0.42, -0.12 + (i % 3) * 0.12, dat, 0.8 * Math.sin(v * Math.PI));
    }
    flush(flow);
    const breathe = 0.5 + 0.5 * Math.sin(t * 0.9);
    core.current.forEach((m, k) => {
      if (m) m.position.y = 0.12 + k * (0.09 + breathe * 0.07);
    });
  });
  const tower = (x: number, color: string) => (
    <group position={[x, 0, 0]}>
      {Array.from({ length: 9 }).map((_, k) => (
        <mesh key={k} position={[0, 0.1 + k * 0.13, 0]}>
          <boxGeometry args={[0.95, 0.07, 0.95]} />
          <meshStandardMaterial color={k % 2 ? "#151922" : "#1d2330"} roughness={0.3} metalness={0.75} emissive={color} emissiveIntensity={k === 8 ? 0.35 : 0.04} />
        </mesh>
      ))}
      <mesh position={[0, 0.7, 0]}>
        <boxGeometry args={[0.99, 1.3, 0.99]} />
        <Ghost color={color} opacity={0.12} />
      </mesh>
    </group>
  );
  const CORE_COLORS = ["#11141b", "#1b2029", "#2a2a26", "#4a3d22", GOLD];
  return (
    <Stage {...p} cam={[0.9, 4.4, 9.4]} target={[0, 0.5, 0]}>
      <mesh position={[0, -0.05, 0]}>
        <boxGeometry args={[7.4, 0.1, 3.4]} />
        <Metal color="#0b0d12" rough={0.55} />
      </mesh>
      {tower(-2.75, ICE)}
      {tower(2.75, GOLD)}
      {/* two separate buses */}
      {[-0.12, 0, 0.12].map((z) => (
        <React.Fragment key={z}>
          <mesh position={[-1.5, 0.42, z]}>
            <boxGeometry args={[1.75, 0.018, 0.018]} />
            <Lit color={ICE} k={0.35} />
          </mesh>
          <mesh position={[1.5, 0.42, z]}>
            <boxGeometry args={[1.75, 0.018, 0.018]} />
            <Lit color={GOLD} k={0.35} />
          </mesh>
        </React.Fragment>
      ))}
      {/* core die, layers easing apart and back */}
      {CORE_COLORS.map((c, k) => (
        <mesh key={k} ref={(m) => { core.current[k] = m; }} position={[0, 0.12 + k * 0.1, 0]}>
          <boxGeometry args={[1.2 - k * 0.06, 0.05, 1.2 - k * 0.06]} />
          <meshStandardMaterial color={c} roughness={0.28} metalness={0.85} emissive={k === 4 ? GOLD : "#000"} emissiveIntensity={k === 4 ? 0.3 : 0} />
        </mesh>
      ))}
      <Glows geo={flow} size={0.24} />
    </Stage>
  );
}

/* ── Mk · TwinRail ──────────────────────────────────────────────────────────
 * One 9 V input splits into two regulated rails, 5 V and 3.3 V, each chosen
 * by its own jumper. Current flows as light along the copper.              */
export function TwinRails(p: SceneProps) {
  const IN = useMemo(() => [[-2.4, 0.07, 0], [-1.3, 0.07, 0]], []);
  const A = useMemo(() => [[-1.3, 0.07, 0], [-0.9, 0.07, -0.85], [1.9, 0.07, -0.85]], []);
  const B = useMemo(() => [[-1.3, 0.07, 0], [-0.9, 0.07, 0.85], [1.9, 0.07, 0.85]], []);
  const NI = 10;
  const NR = 18;
  const flow = usePointBuffer(NI + NR * 2);
  const jumpers = useRef<(THREE.Mesh | null)[]>([]);
  const cIn = useMemo(() => new THREE.Color(AMBER), []);
  const cA = useMemo(() => new THREE.Color(GOLD), []);
  const cB = useMemo(() => new THREE.Color(AQUA), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    for (let i = 0; i < NI; i++) {
      along(IN, fract(t * 0.6 + i / NI), v);
      setPoint(flow, i, v.x, v.y + 0.02, v.z, cIn, 0.9);
    }
    for (let i = 0; i < NR; i++) {
      const u = fract(t * 0.32 + i / NR);
      along(A, u, v);
      setPoint(flow, NI + i, v.x, v.y + 0.02, v.z, cA, u > 0.22 ? 0.95 : 0.4);
      const w = fract(t * 0.26 + i / NR);
      along(B, w, v);
      setPoint(flow, NI + NR + i, v.x, v.y + 0.02, v.z, cB, w > 0.22 ? 0.95 : 0.4);
    }
    flush(flow);
    const phase = Math.floor(t / 3) % 2;
    jumpers.current.forEach((m, k) => {
      if (!m) return;
      const target = (k === 0 ? phase : 1 - phase) ? 0.16 : -0.16;
      m.position.x += (2.25 + target - m.position.x) * 0.12;
    });
  });
  const trace = (pts: number[][], color: string) =>
    pts.slice(1).map((b, i) => {
      const a = pts[i];
      const len = Math.hypot(b[0] - a[0], b[2] - a[2]);
      return (
        <mesh key={i} position={[(a[0] + b[0]) / 2, 0.055, (a[2] + b[2]) / 2]} rotation-y={-Math.atan2(b[2] - a[2], b[0] - a[0])}>
          <boxGeometry args={[len + 0.06, 0.02, 0.07]} />
          <meshStandardMaterial color={color} metalness={1} roughness={0.3} emissive={color} emissiveIntensity={0.12} />
        </mesh>
      );
    });
  const regulator = (z: number) => (
    <group position={[0.2, 0.05, z]}>
      <mesh position={[0, 0.3, 0]}>
        <boxGeometry args={[0.42, 0.44, 0.16]} />
        <meshStandardMaterial color="#111318" roughness={0.6} metalness={0.1} />
      </mesh>
      <mesh position={[0, 0.66, -0.06]}>
        <boxGeometry args={[0.42, 0.34, 0.03]} />
        <meshStandardMaterial color="#9aa1ab" roughness={0.25} metalness={1} />
      </mesh>
      <mesh position={[0, 0.7, -0.04]} rotation-x={Math.PI / 2}>
        <torusGeometry args={[0.06, 0.014, 8, 24]} />
        <meshStandardMaterial color="#20242c" metalness={1} roughness={0.3} />
      </mesh>
    </group>
  );
  return (
    <Stage {...p} cam={[3.8, 5.6, 7.2]} target={[0.1, 0.1, 0]}>
      <mesh position={[0, -0.02, 0]}>
        <boxGeometry args={[5.4, 0.08, 3.4]} />
        <meshStandardMaterial color="#0b1a15" roughness={0.42} metalness={0.15} />
      </mesh>
      <Segs pts={[-2.6, 0.03, -1.6, 2.6, 0.03, -1.6, 2.6, 0.03, -1.6, 2.6, 0.03, 1.6, 2.6, 0.03, 1.6, -2.6, 0.03, 1.6, -2.6, 0.03, 1.6, -2.6, 0.03, -1.6]} color={BONE} opacity={0.18} />
      {trace(IN, "#c8963f")}
      {trace(A, GOLD)}
      {trace(B, "#b7c3c4")}
      {/* barrel jack */}
      <mesh position={[-2.45, 0.22, 0]}>
        <boxGeometry args={[0.5, 0.36, 0.5]} />
        <Metal color="#16181d" rough={0.5} metal={0.2} />
      </mesh>
      {regulator(-0.85)}
      {regulator(0.85)}
      {/* output headers + jumpers */}
      {[-0.85, 0.85].map((z, k) => (
        <group key={z}>
          {[-0.16, 0, 0.16].map((dx) => (
            <mesh key={dx} position={[2.25 + dx, 0.18, z]}>
              <boxGeometry args={[0.05, 0.3, 0.05]} />
              <meshStandardMaterial color={GOLD} metalness={1} roughness={0.25} />
            </mesh>
          ))}
          <mesh ref={(m) => { jumpers.current[k] = m; }} position={[2.25, 0.26, z]}>
            <boxGeometry args={[0.28, 0.16, 0.14]} />
            <Lit color={k ? AQUA : GOLD} k={0.55} />
          </mesh>
        </group>
      ))}
      {/* capacitors */}
      {[[-1.7, -0.5], [-1.7, 0.5], [1.2, -0.45], [1.2, 0.45]].map(([x, z]) => (
        <mesh key={`${x}${z}`} position={[x, 0.24, z]}>
          <cylinderGeometry args={[0.14, 0.14, 0.42, 24]} />
          <meshStandardMaterial color="#1d2a3a" roughness={0.35} metalness={0.5} />
        </mesh>
      ))}
      <Glows geo={flow} size={0.24} />
    </Stage>
  );
}

/* ── Mk · Shravan (concept) ─────────────────────────────────────────────────
 * A cochlea drawn in wire, not yet built. A test tone sweeps up the bands;
 * each of the eight bands answers in turn, the way the device would first
 * listen to its wearer before it helps them listen.                        */
export function ListeningSpiral(p: SceneProps) {
  const curve = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= 160; i++) {
      const t = i / 160;
      const a = t * Math.PI * 2 * 2.7;
      const r = 1.45 * (1 - t * 0.78);
      pts.push(new THREE.Vector3(Math.cos(a) * r, 0.25 + t * 1.6, Math.sin(a) * r));
    }
    return new THREE.CatmullRomCurve3(pts);
  }, []);
  const tube = useMemo(() => new THREE.TubeGeometry(curve, 220, 0.13, 10, false), [curve]);
  const bands = useRef<(THREE.Mesh | null)[]>([]);
  const lights = usePointBuffer(8);
  const wave = useLine(90);
  const acc = useMemo(() => new THREE.Color(p.accent), [p.accent]);
  const frames = useMemo(
    () =>
      Array.from({ length: 8 }, (_, k) => {
        const u = 0.08 + (k / 7) * 0.84;
        const pos = curve.getPointAt(u);
        const tan = curve.getTangentAt(u);
        const q = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 0, 1), tan);
        return { pos, q };
      }),
    [curve],
  );
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const band = Math.floor(t * 1.1) % 8;
    const sub = fract(t * 1.1);
    frames.forEach((f, k) => {
      const on = k === band ? Math.sin(sub * Math.PI) : 0;
      const m = bands.current[k];
      if (m) m.scale.setScalar(1 + on * 0.5);
      setPoint(lights, k, f.pos.x, f.pos.y, f.pos.z, acc, 0.25 + on * 1.4);
    });
    flush(lights);
    // the test tone: higher band, higher pitch
    const arr = wave.attributes.position.array as Float32Array;
    const freq = 2 + band * 1.2;
    for (let i = 0; i < 90; i++) {
      const x = -3.4 + (i / 89) * 2.1;
      arr[i * 3] = x;
      arr[i * 3 + 1] = 0.6 + Math.sin(x * freq * 2 - t * 8) * 0.18 * smooth(-3.4, -2.8, x);
      arr[i * 3 + 2] = 0.9;
    }
    wave.attributes.position.needsUpdate = true;
  });
  return (
    <Stage {...p} cam={[1.2, 3.4, 6.6]} target={[-0.4, 0.9, 0]}>
      <mesh rotation-x={-Math.PI / 2}>
        <circleGeometry args={[3.2, 64]} />
        <Metal color="#0a0c10" rough={0.7} metal={0.3} />
      </mesh>
      <mesh geometry={tube}>
        <Ghost color={p.accent} opacity={0.32} />
      </mesh>
      <mesh geometry={tube}>
        <meshBasicMaterial color={p.accent} transparent opacity={0.05} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      {frames.map((f, k) => (
        <mesh key={k} ref={(m) => { bands.current[k] = m; }} position={f.pos} quaternion={f.q}>
          <torusGeometry args={[0.22 - k * 0.012, 0.012, 8, 40]} />
          <Lit color={p.accent} k={0.9} />
        </mesh>
      ))}
      <line>
        <primitive object={wave} attach="geometry" />
        <lineBasicMaterial color={BONE} transparent opacity={0.7} toneMapped={false} />
      </line>
      <Glows geo={lights} size={0.8} />
    </Stage>
  );
}

/* ── Mk · SC-CORDIC ─────────────────────────────────────────────────────────
 * A phase vector closes in on its target by shift-and-add micro-rotations,
 * no multiplier anywhere. The angle it tracks is a chest breathing with a
 * heartbeat on top, drawn out to the right as it is read.                   */
export function CordicHeart(p: SceneProps) {
  const ITER = 9;
  const ghosts = useRef<THREE.InstancedMesh>(null);
  const arrow = useRef<THREE.Group>(null);
  const trace = useLine(120);
  const hist = useRef<number[]>(Array(120).fill(0));
  const lastT = useRef(0);
  const sig = (t: number) => 0.55 * Math.sin(t * 0.9) + 0.16 * Math.pow(Math.max(0, Math.sin(t * 6.2)), 12);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const target = sig(t);
    // CORDIC: start at 0 and rotate by ±atan(2^-k) toward the target
    const step = Math.min(ITER, Math.floor(fract(t / 1.4) * (ITER + 3)));
    let ang = 0;
    const m = ghosts.current;
    for (let k = 0; k < ITER; k++) {
      if (k < step) ang += (target > ang ? 1 : -1) * Math.atan(Math.pow(2, -k));
      if (m) {
        O.position.set(0, 1.2, 0);
        O.rotation.set(0, 0, k < step ? ang : 0);
        O.scale.set(1, k < step ? 1 : 0, 1);
        O.updateMatrix();
        m.setMatrixAt(k, O.matrix);
      }
    }
    if (m) m.instanceMatrix.needsUpdate = true;
    if (arrow.current) arrow.current.rotation.z += (ang - arrow.current.rotation.z) * 0.3;
    if (t - lastT.current > 1 / 30) {
      lastT.current = t;
      hist.current.shift();
      hist.current.push(target);
    }
    const arr = trace.attributes.position.array as Float32Array;
    hist.current.forEach((h, i) => {
      arr[i * 3] = 1.9 + (i / 119) * 2.4;
      arr[i * 3 + 1] = 1.2 + h * 1.1;
      arr[i * 3 + 2] = 0;
    });
    trace.attributes.position.needsUpdate = true;
  });
  const ticks = useMemo(() => {
    const pts: number[] = [];
    for (let k = 0; k < 48; k++) {
      const a = (k / 48) * Math.PI * 2;
      const r0 = k % 4 ? 1.5 : 1.42;
      pts.push(Math.cos(a) * r0, 1.2 + Math.sin(a) * r0, 0, Math.cos(a) * 1.58, 1.2 + Math.sin(a) * 1.58, 0);
    }
    return pts;
  }, []);
  return (
    <Stage {...p} cam={[1.2, 2.4, 8.4]} target={[0.9, 1.1, 0]} sway={0.06}>
      <mesh position={[0, 1.2, -0.05]}>
        <circleGeometry args={[1.62, 96]} />
        <meshStandardMaterial color="#0c0f15" roughness={0.4} metalness={0.6} />
      </mesh>
      <mesh position={[0, 1.2, 0]}>
        <torusGeometry args={[1.62, 0.02, 8, 120]} />
        <Lit color={p.accent} k={0.8} />
      </mesh>
      <Segs pts={ticks} color={BONE} opacity={0.35} />
      <instancedMesh ref={ghosts} args={[undefined, undefined, ITER]} frustumCulled={false}>
        <boxGeometry args={[2.8, 0.012, 0.012]} />
        <meshBasicMaterial color={p.accent} transparent opacity={0.22} depthWrite={false} toneMapped={false} />
      </instancedMesh>
      <group ref={arrow} position={[0, 1.2, 0.02]}>
        <mesh position={[0.7, 0, 0]}>
          <boxGeometry args={[1.4, 0.035, 0.035]} />
          <Lit color={BONE} k={1.2} />
        </mesh>
        <mesh position={[1.45, 0, 0]} rotation-z={-Math.PI / 2}>
          <coneGeometry args={[0.07, 0.18, 16]} />
          <Lit color={BONE} k={1.2} />
        </mesh>
      </group>
      <mesh position={[0, 1.2, 0.05]}>
        <sphereGeometry args={[0.06, 16, 8]} />
        <Lit color={p.accent} k={1.5} />
      </mesh>
      <line>
        <primitive object={trace} attach="geometry" />
        <lineBasicMaterial color={p.accent} toneMapped={false} />
      </line>
      <mesh position={[4.6, 1.2, 0]}>
        <boxGeometry args={[0.6, 2.4, 0.01, 3, 6, 1]} />
        <Ghost color={p.accent} opacity={0.14} />
      </mesh>
    </Stage>
  );
}

/* ── Mk · SpecAx ─────────────────────────────────────────────────────────────
 * Filter taps built from cheap, imperfect multipliers: each bar trembles
 * with its error. Behind them the filter's response stays under its mask,
 * because the error is planned, not hoped for.                             */
export function MaskedTaps(p: SceneProps) {
  const T = 29;
  const taps = useMemo(() => {
    const h: number[] = [];
    const fc = 0.18;
    for (let n = 0; n < T; n++) {
      const k = n - (T - 1) / 2;
      const s = k === 0 ? 2 * fc : Math.sin(2 * Math.PI * fc * k) / (Math.PI * k);
      const w = 0.54 - 0.46 * Math.cos((2 * Math.PI * n) / (T - 1));
      h.push(s * w);
    }
    return h;
  }, []);
  const bars = useRef<THREE.InstancedMesh>(null);
  const resp = useLine(80);
  const ecg = useLine(140);
  const acc = useMemo(() => new THREE.Color(p.accent), [p.accent]);
  const maskShape = useMemo(() => {
    const s = new THREE.Shape();
    const x0 = -2.8;
    const W = 5.6;
    s.moveTo(x0, 0);
    s.lineTo(x0, 1.62);
    s.lineTo(x0 + W * 0.36, 1.62);
    s.lineTo(x0 + W * 0.5, 0.28);
    s.lineTo(x0 + W, 0.28);
    s.lineTo(x0 + W, 0);
    s.lineTo(x0, 0);
    return new THREE.ShapeGeometry(s);
  }, []);
  const maskEdge = useMemo(() => [-2.8, 1.62, 0, -0.784, 1.62, 0, -0.784, 1.62, 0, 0, 0.28, 0, 0, 0.28, 0, 2.8, 0.28, 0], []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const m = bars.current;
    const r = rng(Math.floor(t * 8));
    const hq = taps.map((h) => h + (r() - 0.5) * 0.012);
    if (m) {
      hq.forEach((h, n) => {
        const x = -2.8 + (n / (T - 1)) * 5.6;
        const H = h * 5.2;
        O.position.set(x, H / 2, 0.9);
        O.scale.set(0.085, Math.max(0.01, Math.abs(H)), 0.085);
        O.rotation.set(0, 0, 0);
        O.updateMatrix();
        m.setMatrixAt(n, O.matrix);
        const e = Math.abs(hq[n] - taps[n]) / 0.006;
        TMP.set(BONE).multiplyScalar(0.7).lerp(acc, clamp01(e * 0.7));
        m.setColorAt(n, TMP);
      });
      m.instanceMatrix.needsUpdate = true;
      if (m.instanceColor) m.instanceColor.needsUpdate = true;
    }
    // |H(f)| of the approximate taps, drawn under the mask
    const arr = resp.attributes.position.array as Float32Array;
    for (let i = 0; i < 80; i++) {
      const f = (i / 79) * 0.5;
      let re = 0;
      let im = 0;
      hq.forEach((h, n) => {
        re += h * Math.cos(2 * Math.PI * f * n);
        im -= h * Math.sin(2 * Math.PI * f * n);
      });
      const mag = Math.hypot(re, im);
      arr[i * 3] = -2.8 + (i / 79) * 5.6;
      arr[i * 3 + 1] = 0.02 + Math.min(1.55, mag * 1.42);
      arr[i * 3 + 2] = -0.68;
    }
    resp.attributes.position.needsUpdate = true;
    // ECG running across the top
    const e = ecg.attributes.position.array as Float32Array;
    for (let i = 0; i < 140; i++) {
      const x = -2.8 + (i / 139) * 5.6;
      const ph = fract(i / 46 - t * 0.5);
      const q = -0.05 * Math.exp(-Math.pow((ph - 0.38) / 0.012, 2));
      const rr = 0.42 * Math.exp(-Math.pow((ph - 0.4) / 0.01, 2));
      const s = -0.1 * Math.exp(-Math.pow((ph - 0.42) / 0.012, 2));
      const pw = 0.05 * Math.exp(-Math.pow((ph - 0.25) / 0.04, 2));
      const tw = 0.09 * Math.exp(-Math.pow((ph - 0.65) / 0.06, 2));
      e[i * 3] = x;
      e[i * 3 + 1] = 2.35 + q + rr + s + pw + tw;
      e[i * 3 + 2] = 0.2;
    }
    ecg.attributes.position.needsUpdate = true;
  });
  return (
    <Stage {...p} cam={[2.4, 3.2, 8.6]} target={[0, 1.0, 0]}>
      <mesh position={[0, -0.05, 0.1]}>
        <boxGeometry args={[6.6, 0.1, 2.6]} />
        <Metal color="#0b0d12" rough={0.55} />
      </mesh>
      <mesh geometry={maskShape} position={[0, 0, -0.72]}>
        <meshBasicMaterial color={p.accent} transparent opacity={0.13} depthWrite={false} side={THREE.DoubleSide} toneMapped={false} />
      </mesh>
      <group position={[0, 0, -0.71]}>
        <Segs pts={maskEdge} color={p.accent} opacity={0.85} />
      </group>
      <line>
        <primitive object={resp} attach="geometry" />
        <lineBasicMaterial color={BONE} toneMapped={false} />
      </line>
      <instancedMesh ref={bars} args={[undefined, undefined, T]} frustumCulled={false}>
        <boxGeometry args={[1, 1, 1]} />
        <meshBasicMaterial toneMapped={false} />
      </instancedMesh>
      <line>
        <primitive object={ecg} attach="geometry" />
        <lineBasicMaterial color={ICE} transparent opacity={0.75} toneMapped={false} />
      </line>
    </Stage>
  );
}

/* ── Mk · Backpropagation ───────────────────────────────────────────────────
 * Signals run forward, then the error walks back the same roads and every
 * connection it crosses brightens: learning as walking your mistakes back. */
export function WalkBack(p: SceneProps) {
  const layers = useMemo(() => {
    const L = [
      [3, 3],
      [3, 4],
      [3, 4],
      [1, 2],
    ];
    return L.map(([c, r], l) => {
      const out: number[][] = [];
      for (let i = 0; i < r; i++) for (let j = 0; j < c; j++) out.push([-2.4 + l * 1.6, 1.1 + (i - (r - 1) / 2) * 0.5, (j - (c - 1) / 2) * 0.5]);
      return out;
    });
  }, []);
  const edges = useMemo(() => {
    const list: { a: number[]; b: number[]; l: number }[] = [];
    for (let l = 0; l < layers.length - 1; l++) for (const a of layers[l]) for (const b of layers[l + 1]) list.push({ a, b, l });
    return list;
  }, [layers]);
  const edgeGeo = useMemo(() => {
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.Float32BufferAttribute(edges.flatMap((e) => [...e.a, ...e.b]), 3));
    g.setAttribute("color", new THREE.BufferAttribute(new Float32Array(edges.length * 6), 3));
    return g;
  }, [edges]);
  const nodes = useMemo(() => layers.flat(), [layers]);
  const P = 40;
  const pulses = usePointBuffer(P);
  const picks = useMemo(() => {
    const r = rng(17);
    return Array.from({ length: P }, () => Math.floor(r() * edges.length));
  }, [edges]);
  const fwd = useMemo(() => new THREE.Color(BONE), []);
  const back = useMemo(() => new THREE.Color(p.accent), [p.accent]);
  const base = useMemo(() => new THREE.Color(ICE).multiplyScalar(0.09), []);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime;
    const CY = 4.2;
    const u = fract(t / CY);
    const forward = u < 0.5;
    // wave position in layers: 0 → 3 forward, 3 → 0 backward
    const wave = forward ? (u / 0.5) * 3 : 3 - ((u - 0.5) / 0.5) * 3;
    const col = edgeGeo.attributes.color.array as Float32Array;
    edges.forEach((e, i) => {
      const d = Math.abs(wave - (e.l + 0.5));
      const k = Math.exp(-d * d * 3) * (forward ? 0.35 : 0.9);
      TMP.copy(base).lerp(forward ? fwd : back, k);
      col[i * 6] = col[i * 6 + 3] = TMP.r;
      col[i * 6 + 1] = col[i * 6 + 4] = TMP.g;
      col[i * 6 + 2] = col[i * 6 + 5] = TMP.b;
    });
    edgeGeo.attributes.color.needsUpdate = true;
    picks.forEach((ei, i) => {
      const e = edges[ei];
      const local = wave - e.l;
      if (local < 0 || local > 1) {
        setPoint(pulses, i, 0, -9, 0, fwd, 0);
        return;
      }
      const f = forward ? local : local;
      v.fromArray(e.a).lerp(new THREE.Vector3().fromArray(e.b), f);
      setPoint(pulses, i, v.x, v.y, v.z, forward ? fwd : back, 0.8);
    });
    flush(pulses);
  });
  return (
    <Stage {...p} cam={[1.6, 3.0, 8.0]} target={[0, 1.1, 0]}>
      <lineSegments geometry={edgeGeo} frustumCulled={false}>
        <lineBasicMaterial vertexColors transparent depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </lineSegments>
      {nodes.map((n, i) => (
        <mesh key={i} position={n as [number, number, number]}>
          <sphereGeometry args={[0.075, 16, 8]} />
          <meshStandardMaterial color="#cfd5e2" roughness={0.3} metalness={0.4} emissive={BONE} emissiveIntensity={0.15} />
        </mesh>
      ))}
      <mesh position={[2.4, 1.1, 0]}>
        <boxGeometry args={[0.5, 1.4, 0.9, 2, 4, 3]} />
        <Ghost color={p.accent} opacity={0.12} />
      </mesh>
      <Glows geo={pulses} size={0.3} />
    </Stage>
  );
}
