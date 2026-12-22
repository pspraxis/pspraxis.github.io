"use client";

import React, { useEffect, useMemo, useRef } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { C, Label, Stage, rng, ss, type SceneProps } from "../kit";

/**
 * Mk IX · the water-curtain air purifier and cooler, as a side cut-away.
 * A fan turning in reverse sucks warm, dusty room air (gold) through the
 * inlet. It crosses a fast-falling curtain of water: the dust is caught and
 * falls into the sump, and the air leaves cool (blue) through the fan and
 * outlet. The pump keeps the same water looping until the temperature
 * sensor says it is too hot; then the drain opens, the dirty water leaves
 * and cold water refills the sump. The whole cycle repeats every 16 s.
 */
export default function AirScene(props: SceneProps) {
  return (
    <Stage {...props} camera={[0.2, 3.4, 17.5]} target={[-2.1, -1.5, 0]} bloom={0.8}>
      {/* three-quarter view, so the water curtain reads as a sheet */}
      <group rotation-y={-0.42}>
        <Machine />
        <Label text="INLET" color={C.iceSoft} height={0.2} position={[X_IN, 2.2, 0]} />
        <Label text="WATER CURTAIN" color={C.iceSoft} height={0.2} position={[X_CUR, 2.2, 0]} />
        <Label text="FAN · REVERSE SUCTION" color={C.iceSoft} height={0.2} position={[X_FAN, 2.2, 0]} />
        <Label text="OUTLET" color={C.iceSoft} height={0.2} position={[X_OUT + 0.8, 2.2, 0]} />
        <Label text="SUMP · TEMP SENSOR" color={C.iceSoft} height={0.17} position={[-1.3, -2.25, Z]} />
        <Label text="PUMP" color={C.iceSoft} height={0.17} position={[X_PUMP, -2.25, Z]} />
        <Label text="AUTO DRAIN" color={C.gold} height={0.17} position={[X_DRAIN, -3.1, Z]} />
        <Label text="LOW PRESSURE" color={C.ice} height={0.15} position={[0.55, -0.5, -1.2]} />
        <Label text="WATER-CURTAIN AIR WASHER · ARDUINO AUTO-DRAIN" color={C.gold} height={0.2} position={[2.4, -2.75, Z]} />
      </group>
    </Stage>
  );
}

/* layout, in scene units (x runs with the air) */
const X_IN = -3.6;
const X_CUR = -1.2;
const X_FAN = 2.2;
const X_OUT = 3.2;
const X_PUMP = 1.0;
const X_DRAIN = -2.7;
const Y_TOP = 1.8;
const Y_BOT = -1.8;
const Z = 1.25;
const SUMP_X0 = -3.5;
const SUMP_X1 = 0.7;
const LEVEL_FULL = -1.05;
const LEVEL_LOW = -1.7;

/* one 16 s cycle: run (water heats up) → drain → refill */
const CYCLE = 16;
function phase(t: number) {
  const c = t % CYCLE;
  const heat = c < 11 ? 0.12 + (c / 11) * 0.88 : c < 13 ? 1 : 1 - ss(13, 15.2, c) * 0.88;
  const level = c < 11 ? 1 : c < 13 ? 1 - ss(11, 12.6, c) : ss(13, 15.2, c);
  const draining = c >= 11 && c < 12.8;
  const refilling = c >= 13 && c < 15.2;
  const dirt = c < 11 ? c / 11 : c < 13 ? 1 : 0;
  return { heat, level, draining, refilling, dirt };
}
const surfaceAt = (level: number) => LEVEL_LOW + (LEVEL_FULL - LEVEL_LOW) * level;

const WARM = new THREE.Color(C.gold);
const COOL = new THREE.Color(C.ice);
const WATER = new THREE.Color("#4f86ff");
const MURKY = new THREE.Color("#6b5a3a");

function Machine() {
  return (
    <group>
      <Body />
      <AirFlow />
      <Curtain />
      <Sump />
      <PipeLoop />
      <Fan />
    </group>
  );
}

/** Chamber outline, inlet and outlet grilles, rubber-sheet back wall. */
function Body() {
  const box = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(X_OUT - X_IN, Y_TOP - Y_BOT, Z * 2)), []);
  const grille = useMemo(() => {
    const pts: THREE.Vector3[] = [];
    for (let i = -6; i <= 6; i++) pts.push(new THREE.Vector3(0, Y_BOT + 0.85, i * 0.2), new THREE.Vector3(0, Y_TOP - 0.1, i * 0.2));
    for (let j = 0; j <= 9; j++) {
      const y = Y_BOT + 0.85 + (j / 9) * (Y_TOP - 0.95 - Y_BOT);
      pts.push(new THREE.Vector3(0, y, -1.2), new THREE.Vector3(0, y, 1.2));
    }
    return new THREE.BufferGeometry().setFromPoints(pts);
  }, []);
  // diamond-pattern rubber sheet, drawn once
  const rubber = useMemo(() => {
    const c = document.createElement("canvas");
    c.width = c.height = 128;
    const g = c.getContext("2d")!;
    g.fillStyle = "#0c0e12";
    g.fillRect(0, 0, 128, 128);
    g.strokeStyle = "rgba(201,218,254,0.10)";
    g.lineWidth = 2;
    for (let k = -128; k <= 256; k += 32) {
      g.beginPath();
      g.moveTo(k, 0);
      g.lineTo(k + 128, 128);
      g.stroke();
      g.beginPath();
      g.moveTo(k, 128);
      g.lineTo(k + 128, 0);
      g.stroke();
    }
    const t = new THREE.CanvasTexture(c);
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(9, 4);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  }, []);
  useEffect(
    () => () => {
      box.dispose();
      grille.dispose();
      rubber.dispose();
    },
    [box, grille, rubber],
  );
  const cx = (X_IN + X_OUT) / 2;
  return (
    <group>
      <lineSegments geometry={box} position={[cx, 0, 0]}>
        <lineBasicMaterial color={C.ice} transparent opacity={0.16} />
      </lineSegments>
      <mesh position={[cx, 0, -Z - 0.01]}>
        <planeGeometry args={[X_OUT - X_IN, Y_TOP - Y_BOT]} />
        <meshStandardMaterial map={rubber} roughness={0.9} metalness={0} transparent opacity={0.85} />
      </mesh>
      <lineSegments geometry={grille} position={[X_IN, 0, 0]}>
        <lineBasicMaterial color={C.iceSoft} transparent opacity={0.45} />
      </lineSegments>
      <lineSegments geometry={grille} position={[X_OUT, 0, 0]}>
        <lineBasicMaterial color={C.iceSoft} transparent opacity={0.3} />
      </lineSegments>
    </group>
  );
}

/* ------------------------------------------------------------------ air */

const AIR = 1300;

function AirFlow() {
  const ref = useRef<THREE.Points>(null);
  const { seed, geo } = useMemo(() => {
    const r = rng("air-flow");
    const seed = new Float32Array(AIR * 5);
    for (let i = 0; i < AIR; i++) seed.set([r(), (r() - 0.5) * 2, (r() - 0.5) * 2, r(), r()], i * 5);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(AIR * 3), 3));
    geo.setAttribute("color", new THREE.BufferAttribute(new Float32Array(AIR * 3), 3));
    return { seed, geo };
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);
  const col = useMemo(() => new THREE.Color(), []);

  useFrame((st) => {
    const pts = ref.current;
    if (!pts) return;
    const t = st.clock.elapsedTime;
    const { heat, level } = phase(t);
    const surface = surfaceAt(level);
    const p = pts.geometry.attributes.position as THREE.BufferAttribute;
    const c = pts.geometry.attributes.color as THREE.BufferAttribute;
    for (let i = 0; i < AIR; i++) {
      const o = i * 5;
      const ph = seed[o];
      const y0 = seed[o + 1];
      const z0 = seed[o + 2];
      const dust = seed[o + 3] < 0.4;
      const jit = seed[o + 4];
      const s = (t * 0.085 + ph) % 1;
      // slow outside, faster as the fan pulls
      const u = s < 0.55 ? s / 0.55 : 1 + (s - 0.55) / 0.45;
      let x: number;
      let y = Y_BOT + 1.25 + (y0 * 0.5 + 0.5) * 2.2;
      let z = z0 * 1.05;
      let bright = 0.75;
      if (u <= 1) {
        x = -5.4 + u * (X_CUR - 0.15 + 5.4);
        // squeeze in through the inlet
        const k = ss(-5.4, X_IN, x);
        y = THREE.MathUtils.lerp(y0 * 2.3 + 0.3, y, k);
        z = THREE.MathUtils.lerp(z0 * 2.2, z, k);
      } else if (dust) {
        // caught by the water: falls with it into the sump
        x = X_CUR - 0.15 + jit * 0.25;
        y -= (u - 1) * 9;
        if (y < surface) {
          y = surface - 0.04 - jit * 0.3;
          bright = 0.35;
        }
      } else {
        x = X_CUR + (u - 1) * (6.4 - X_CUR);
        // funnel towards the fan disc, then spread out again
        const toFan = ss(X_CUR, X_FAN, x) * (1 - ss(X_FAN + 0.4, 6.4, x) * 0.6);
        y = THREE.MathUtils.lerp(y, 0.35 + y0 * 0.75, toFan);
        z = THREE.MathUtils.lerp(z, z0 * 0.75, toFan);
        y += Math.sin(t * 6 + jit * 30) * 0.03 * ss(X_FAN, X_OUT, x);
      }
      y += Math.sin(t * 1.7 + ph * 40) * 0.035;
      p.setXYZ(i, x, y, z);
      // warm and dusty before the curtain; after it, as cool as the water allows
      if (x < X_CUR - 0.1 || dust) col.copy(WARM).multiplyScalar(dust ? bright * 1.15 : bright * 0.8);
      else col.copy(COOL).lerp(WARM, heat * 0.55).multiplyScalar(0.9);
      c.setXYZ(i, col.r, col.g, col.b);
    }
    p.needsUpdate = true;
    c.needsUpdate = true;
  });

  return (
    <points ref={ref} geometry={geo} frustumCulled={false}>
      <pointsMaterial size={0.055} vertexColors transparent blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} sizeAttenuation />
    </points>
  );
}

/* -------------------------------------------------------------- curtain */

const DROPS = 1500;

function Curtain() {
  const ref = useRef<THREE.Points>(null);
  const sheet = useRef<THREE.MeshBasicMaterial>(null);
  const { seed, geo } = useMemo(() => {
    const r = rng("curtain");
    const seed = new Float32Array(DROPS * 3);
    for (let i = 0; i < DROPS; i++) seed.set([r(), (r() - 0.5) * 2 * (Z - 0.1), (r() - 0.5) * 0.22], i * 3);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute("position", new THREE.BufferAttribute(new Float32Array(DROPS * 3), 3));
    return { seed, geo };
  }, []);
  useEffect(() => () => geo.dispose(), [geo]);

  useFrame((st) => {
    const pts = ref.current;
    if (!pts) return;
    const t = st.clock.elapsedTime;
    const { level } = phase(t);
    const on = 0.25 + 0.75 * level; // the pump starves while the sump is empty
    const surface = surfaceAt(level);
    const p = pts.geometry.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < DROPS; i++) {
      const o = i * 3;
      const s = (t * 1.6 + seed[o]) % 1;
      const y = Y_TOP - 0.25 - s * s * (Y_TOP - 0.25 - surface);
      p.setXYZ(i, X_CUR + seed[o + 2], seed[o] < on ? y : -50, seed[o + 1]);
    }
    p.needsUpdate = true;
    if (sheet.current) sheet.current.opacity = 0.05 + 0.05 * level + Math.sin(t * 9) * 0.01;
  });

  return (
    <group>
      {/* shower header with nozzles */}
      <mesh position={[X_CUR, Y_TOP - 0.15, 0]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.09, 0.09, Z * 2 - 0.1, 16]} />
        <meshStandardMaterial color="#2a2f3a" metalness={0.8} roughness={0.3} />
      </mesh>
      <mesh position={[X_CUR, (Y_TOP + LEVEL_FULL) / 2, 0]} rotation-y={Math.PI / 2}>
        <planeGeometry args={[Z * 2 - 0.2, Y_TOP - LEVEL_FULL - 0.3]} />
        <meshBasicMaterial ref={sheet} color={C.ice} transparent opacity={0.08} side={THREE.DoubleSide} depthWrite={false} blending={THREE.AdditiveBlending} toneMapped={false} />
      </mesh>
      <points ref={ref} geometry={geo} frustumCulled={false}>
        <pointsMaterial size={0.035} color={C.iceSoft} transparent opacity={0.85} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} sizeAttenuation />
      </points>
    </group>
  );
}

/* ----------------------------------------------------------------- sump */

const SPILL = 260;

function Sump() {
  const water = useRef<THREE.Mesh>(null);
  const mat = useRef<THREE.MeshStandardMaterial>(null);
  const flap = useRef<THREE.Group>(null);
  const thermo = useRef<THREE.Mesh>(null);
  const thermoMat = useRef<THREE.MeshBasicMaterial>(null);
  const spill = useRef<THREE.Points>(null);
  const refill = useRef<THREE.Points>(null);
  const tank = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(SUMP_X1 - SUMP_X0, LEVEL_FULL - Y_BOT + 0.15, Z * 2 - 0.1)), []);
  const { seed, spillGeo, refillGeo } = useMemo(() => {
    const r = rng("spill");
    const seed = new Float32Array(SPILL * 3);
    for (let i = 0; i < SPILL; i++) seed.set([r(), (r() - 0.5) * 0.4, (r() - 0.5) * 1.6], i * 3);
    const mk = () => {
      const g = new THREE.BufferGeometry();
      g.setAttribute("position", new THREE.BufferAttribute(new Float32Array(SPILL * 3), 3));
      return g;
    };
    return { seed, spillGeo: mk(), refillGeo: mk() };
  }, []);
  useEffect(
    () => () => {
      tank.dispose();
      spillGeo.dispose();
      refillGeo.dispose();
    },
    [tank, spillGeo, refillGeo],
  );
  const col = useMemo(() => new THREE.Color(), []);

  useFrame((st, dt) => {
    const t = st.clock.elapsedTime;
    const { level, heat, dirt, draining, refilling } = phase(t);
    const top = surfaceAt(level);
    const h = Math.max(0.02, top - Y_BOT);
    if (water.current) {
      water.current.scale.y = h;
      water.current.position.y = Y_BOT + h / 2;
    }
    if (mat.current) {
      col.copy(WATER).lerp(MURKY, dirt * 0.75).lerp(WARM, heat * 0.25);
      mat.current.color.copy(col);
      mat.current.emissive.copy(col).multiplyScalar(0.25);
    }
    if (flap.current) flap.current.rotation.z = THREE.MathUtils.damp(flap.current.rotation.z, draining ? -1.1 : 0, 6, dt);
    if (thermo.current) {
      const k = 0.1 + heat * 0.9;
      thermo.current.scale.y = k;
      thermo.current.position.y = -1.75 + k * 0.4;
    }
    if (thermoMat.current) thermoMat.current.color.copy(COOL).lerp(WARM, heat);
    const sp = spill.current?.geometry.attributes.position as THREE.BufferAttribute | undefined;
    const rf = refill.current?.geometry.attributes.position as THREE.BufferAttribute | undefined;
    for (let i = 0; i < SPILL; i++) {
      const o = i * 3;
      const s = (t * 1.4 + seed[o]) % 1;
      if (sp) sp.setXYZ(i, X_DRAIN + seed[o + 1], draining ? Y_BOT - 0.1 - s * 1.1 : -50, seed[o + 2]);
      if (rf) rf.setXYZ(i, SUMP_X0 + 0.25 + seed[o + 1] * 0.5, refilling ? LEVEL_FULL + 0.55 - s * (LEVEL_FULL + 0.55 - top) : -50, seed[o + 2] * 0.4);
    }
    if (sp) sp.needsUpdate = true;
    if (rf) rf.needsUpdate = true;
  });

  return (
    <group>
      <lineSegments geometry={tank} position={[(SUMP_X0 + SUMP_X1) / 2, (LEVEL_FULL + 0.15 + Y_BOT) / 2, 0]}>
        <lineBasicMaterial color={C.ice} transparent opacity={0.3} />
      </lineSegments>
      <mesh ref={water} position={[(SUMP_X0 + SUMP_X1) / 2, -1.4, 0]}>
        <boxGeometry args={[SUMP_X1 - SUMP_X0 - 0.06, 1, Z * 2 - 0.16]} />
        <meshStandardMaterial ref={mat} color={WATER} transparent opacity={0.42} roughness={0.15} metalness={0.1} depthWrite={false} />
      </mesh>
      {/* temperature sensor probe + thermometer bar */}
      <mesh position={[-0.2, -1.3, 0.9]}>
        <cylinderGeometry args={[0.035, 0.035, 0.9, 10]} />
        <meshStandardMaterial color={C.gold} metalness={0.8} roughness={0.3} emissive={C.gold} emissiveIntensity={0.2} />
      </mesh>
      <mesh position={[0.35, -1.35, 1.2]}>
        <boxGeometry args={[0.1, 0.82, 0.02]} />
        <meshBasicMaterial color="#1a1d24" />
      </mesh>
      <mesh ref={thermo} position={[0.35, -1.7, 1.22]}>
        <boxGeometry args={[0.07, 0.8, 0.02]} />
        <meshBasicMaterial ref={thermoMat} color={C.ice} toneMapped={false} />
      </mesh>
      {/* drain flap (the evacuation chamber's door) */}
      <group ref={flap} position={[X_DRAIN - 0.3, Y_BOT, 0]}>
        <mesh position={[0.3, -0.02, 0]}>
          <boxGeometry args={[0.6, 0.05, 1.4]} />
          <meshStandardMaterial color={C.gold} metalness={0.7} roughness={0.35} emissive={C.gold} emissiveIntensity={0.15} />
        </mesh>
      </group>
      <points ref={spill} geometry={spillGeo} frustumCulled={false}>
        <pointsMaterial size={0.05} color="#8a7650" transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </points>
      <points ref={refill} geometry={refillGeo} frustumCulled={false}>
        <pointsMaterial size={0.045} color={C.ice} transparent opacity={0.9} blending={THREE.AdditiveBlending} depthWrite={false} toneMapped={false} />
      </points>
    </group>
  );
}

/* ---------------------------------------------------------- pipe + pump */

const PIPE: [number, number, number][] = [
  [0.4, -1.55, -0.9],
  [X_PUMP, -1.55, -0.9],
  [X_PUMP, Y_TOP - 0.15, -0.9],
  [X_CUR + 0.25, Y_TOP - 0.15, -0.9],
];
const PULSES = 10;

function PipeLoop() {
  const { curve, tube } = useMemo(() => {
    const curve = new THREE.CurvePath<THREE.Vector3>();
    const pts = PIPE.map((p) => new THREE.Vector3(...p));
    for (let i = 0; i < pts.length - 1; i++) curve.add(new THREE.LineCurve3(pts[i], pts[i + 1]));
    return { curve, tube: new THREE.TubeGeometry(curve, 64, 0.06, 8, false) };
  }, []);
  useEffect(() => () => tube.dispose(), [tube]);
  const dots = useRef<THREE.Group>(null);
  const v = useMemo(() => new THREE.Vector3(), []);
  useFrame((st) => {
    const g = dots.current;
    if (!g) return;
    const t = st.clock.elapsedTime;
    const { level } = phase(t);
    g.children.forEach((m, i) => {
      const u = (t * 0.45 + i / PULSES) % 1;
      m.position.copy(curve.getPointAt(u, v));
      m.visible = level > 0.3;
    });
  });
  return (
    <group>
      <mesh geometry={tube}>
        <meshStandardMaterial color="#1f2430" metalness={0.6} roughness={0.35} transparent opacity={0.85} />
      </mesh>
      <group ref={dots}>
        {Array.from({ length: PULSES }, (_, i) => (
          <mesh key={i}>
            <sphereGeometry args={[0.05, 10, 10]} />
            <meshBasicMaterial color={C.ice} toneMapped={false} />
          </mesh>
        ))}
      </group>
      {/* pump */}
      <mesh position={[X_PUMP, -1.55, -0.9]} rotation-x={Math.PI / 2}>
        <cylinderGeometry args={[0.24, 0.24, 0.36, 24]} />
        <meshStandardMaterial color="#2a2f3a" metalness={0.8} roughness={0.3} emissive={C.ice} emissiveIntensity={0.08} />
      </mesh>
    </group>
  );
}

/* ------------------------------------------------------------------ fan */

function Fan() {
  const rotor = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    // reversed: the blades pull air through the chamber instead of pushing it in
    if (rotor.current) rotor.current.rotation.x -= dt * 14;
  });
  return (
    <group position={[X_FAN, 0.35, 0]}>
      <mesh rotation-y={Math.PI / 2}>
        <torusGeometry args={[1.15, 0.06, 12, 60]} />
        <meshStandardMaterial color="#1a1d24" metalness={0.8} roughness={0.3} />
      </mesh>
      <group ref={rotor}>
        {Array.from({ length: 5 }, (_, i) => (
          <group key={i} rotation-x={(i / 5) * Math.PI * 2}>
            <mesh position={[0, 0.55, 0]} rotation-y={0.5}>
              <boxGeometry args={[0.04, 0.95, 0.42]} />
              <meshStandardMaterial color="#3a3f52" metalness={0.6} roughness={0.35} emissive={C.ice} emissiveIntensity={0.1} />
            </mesh>
          </group>
        ))}
        <mesh rotation-z={Math.PI / 2}>
          <cylinderGeometry args={[0.2, 0.2, 0.24, 24]} />
          <meshStandardMaterial color={C.gold} metalness={0.9} roughness={0.3} />
        </mesh>
      </group>
    </group>
  );
}
